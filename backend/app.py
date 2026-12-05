import httpx
from fastapi import FastAPI, HTTPException
from infor_client import InforClient

app = FastAPI(
    title="Bloem Warehouse Visibility API",
    description="Backend API for the Bloem warehouse visibility and scheduling project",
    version="0.1.0"
)


# Shipment status codes provided by Bloem
# commented out the statuses that were not listed in the list that Paul sent -Emmit
SHIPMENT_STATUSES = {
    "00": "Empty Order",
    "02": "Created Externally",
    ## "04": "Created Internally",
    "06": "Did Not Allocate",
    "09": "Not Started",
    "14": "Part Allocated",
    "17": "Allocated",
    ## "22": "Part Released",
    "29": "Released",
    "51": "Part Picked",
    "52": "Part Picked",
    "55": "Picked Complete",
    "61": "Picked Complete",
    "68": "Pack Complete",
    "75": "Staged",
    ##line below used to be "In Loading", which wasn't in the list, so I changed it to "In Packing" since I think that was a typo -Emmit
    "82": "In Packing",
    "88": "Loaded",
    #"92": "Part Shipped",
    "95": "Shipped Complete",
    "99": "Cancelled Internally"
}

#added this block here for warehouse integration -Emmit
WAREHOUSES = {
    "WM01": "PRODUCTION 01",
    "WM04": "CUSTOMPAK",
    "WM08": "KENT CITY",
    "WM09": "HOLLAND SPECIAL DELIVERY"
}


@app.get("/")
def home():
    return {
        "message": "Bloem Warehouse Visibility API"
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "message": "Backend is running"
    }


# Convert Infor shipment data into the format our frontend uses
def format_shipment(s):
    # Handle field names from both list and detail responses
    customer = s.get("c_company") or s.get("ccompany") or ""
    city = s.get("c_city") or s.get("ccity") or ""
    state = s.get("c_state") or s.get("cstate") or ""

    destination = ", ".join(
        part for part in [city, state] if part
    )

    # Convert shipment status into a two-digit string
    raw_status = s.get("status")
    status = str(raw_status).zfill(2) if raw_status is not None and str(raw_status) != "" else ""

    # Converting warehouse ids into string -Emmit
    warehouse_id = s.get("whsid")
    status = str(warehouse_id).zfill(4) if warehouse_id is not None and str(warehouse_id) != "" else ""

    return {
        "orderkey": s.get("orderkey"),
        "order_number": s.get("externorderkey") or s.get("orderkey") or "",
        "status": status,
        "status_label": SHIPMENT_STATUSES.get(status, "Unknown"),
        "carrier": s.get("carriername") or "",
        ##line below added by emmit
        "order_date":s.get("orderdate") or None, 
        ##line below added by emmit
        "requested_ship_date": s.get("requestedshipdate") or None,
        "ship_date": s.get("actualshipdate") or None,
        "load_id": s.get("loadid") or "",
        "customer": customer,
        ##line below edited by emmit
        "warehouse": WAREHOUSES.get("whseid") or "",
        "destination": destination,
        ##line below added by emmit
        "quantity": s.get("quantity"),
        "pallet_count": s.get("totalpalletestimate")
    }


# Get shipments from Infor WMS
@app.get("/api/shipments")
def get_shipments():
    try:
        client = InforClient()

        records = client.post(
            "bodlist/showshipmentorderlist?recordcount=5"
        )

        shipments = []

        for record in records:
            shipment = format_shipment(record)
            orderkey = record.get("orderkey")

            # Get additional details for this shipment
            if orderkey:
                try:
                    detail = client.get(f"shipments/{orderkey}")

                    if isinstance(detail, list):
                        detail = detail[0] if detail else {}

                    if isinstance(detail, dict):
                        shipment["ship_date"] = (
                            detail.get("actualshipdate") or None
                        )

                        shipment["pallet_count"] = (
                            detail.get("totalpalletestimate")
                        )

                        # Keep weight empty until its unit is confirmed
                        shipment["quantity"] = (
                            detail.get("quantity") or None
                        )

                except httpx.HTTPError:
                    # Keep the basic shipment if details fail
                    pass

            shipments.append(shipment)

        return shipments

    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve shipments from Infor WMS"
        )


# Get one shipment by orderkey
@app.get("/api/shipments/{orderkey}")
def get_shipment(orderkey: str):
    try:
        client = InforClient()

        shipment = client.get(f"shipments/{orderkey}")

        if isinstance(shipment, list):
            if not shipment:
                raise HTTPException(
                    status_code=404,
                    detail="Shipment not found"
                )
            shipment = shipment[0]

        return format_shipment(shipment)

    except httpx.HTTPStatusError as e:
        if e.response.status_code == 404:
            raise HTTPException(
                status_code=404,
                detail="Shipment not found"
            )

        raise HTTPException(
            status_code=502,
            detail="Infor WMS request failed"
        )

    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve shipment from Infor WMS"
        )
