import httpx
from fastapi import FastAPI, HTTPException
from infor_client import InforClient
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

app = FastAPI(
    title="Bloem Warehouse Visibility API",
    description="Backend API for the Bloem warehouse visibility and scheduling project",
    version="0.1.0"
)


# Shipment status codes provided by Bloem
SHIPMENT_STATUSES = {
    "00": "Empty Order",
    "02": "Created Externally",
    "04": "Created Internally",
    "06": "Did Not Allocate",
    "09": "Not Started",
    "14": "Part Allocated",
    "17": "Allocated",
    "22": "Part Released",
    "29": "Released",
    "51": "Part Picked",
    "52": "Part Picked",
    "55": "Picked Complete",
    "61": "Picked Complete",
    "68": "Pack Complete",
    "75": "Staged",
    "82": "In Loading",
    "88": "Loaded",
    "92": "Part Shipped",
    "95": "Shipped Complete",
    "99": "Cancelled Internally"
}

# Warehouse codes provided by Bloem
WAREHOUSES = {
    "WMWHSE1": "PRODUCTION 01",
    "WM01": "APOPKA",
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

    # Converting warehouse ids into string
    warehouse_id = s.get("whseid") or ""
    warehouse_id = str(warehouse_id).strip().upper()

    return {
        "orderkey": s.get("orderkey"),
        "order_number": s.get("externorderkey") or s.get("orderkey") or "",
        "status": status,
        "status_label": SHIPMENT_STATUSES.get(status, "Unknown"),
        "carrier": s.get("carriername") or "",
        "order_date":s.get("orderdate") or None, 
        "requested_ship_date": s.get("requestedshipdate") or None,
        "ship_date": s.get("actualshipdate") or None,
        "load_id": s.get("loadid") or "",
        "customer": customer,
        "warehouse": WAREHOUSES.get(warehouse_id, warehouse_id),
        "destination": destination,
        "quantity": s.get("totalqty"),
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

                    # Get requested ship date from shipment details
                    requested_ship_date = detail.get("requestedshipdate")
                    if requested_ship_date:
                        shipment["requested_ship_date"] = requested_ship_date

                    shipment["pallet_count"] = (
                        detail.get("totalpalletestimate")
                    )

                    # Update quantity if available in shipment details
                    quantity = detail.get("totalqty")
                    if quantity is not None:
                        shipment["quantity"] = quantity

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


#send Ready for Pickup
@app.get("api/shipments{orderkey}")
def send_email(orderkey: str, sender_email_address: str, sender_email_password: str):
        try: 
            
            client = InforClient()

            #setting warehouse address based on ID
            warehouse_address = ""
            if (int(client.warehouse_id[-1:]) == 1):
                warehouse_address = "3000 W Orange Ave\nApopka, FL 32703\nShipping Hours: 7am to 4:30pm M-F. Last driver check-in preferred at 4:00 pm"
            elif (int(client.warehouse_id[-1:]) == 4):
                warehouse_address = "1515 Lake St\n MI\nShipping Hours: 7am to 10pm M-F APPT Required"
            elif (int(client.warehouse_id[-1:]) == 8):
                warehouse_address = "90 Spring St Ste B\n Kent City, MI\nShipping Hours: 7am to 2pm FCFS"
            elif (int(client.warehouse_id[-1:]) == 9):
                warehouse_address = "3068 Highland Dr\nHudsonville, MI, 49426\nShipping Hours: 7am to 4 pm Monday through Friday, FCFS"

            #setting up strings to later set as the recipients, title, and body of the email
            ##modify the below line of code to include the emails to which the message will be sent in the list [final recipients unknown]
            recipients = ["[INTENDED RECIPIENTS]"]
            title = (f"Subject: Ready for Pickup - {client.customer} PO#{orderkey} ({WAREHOUSES.get(client.warehouse_id, client.warehouse_id)})")
            body = (
                f"THIS IS AN AUTOMATED MESSAGE TO NOTIFYING ALL RECIPIENTS THAT THE GIVEN ORDER IS READY FOR PICKUP\n" 
                f"PO {orderkey} is ready to ship.\n"
                ##"Attached is the packing slip"
                "Please provide any information needed for this order to be comepleted.\n\n"
                "\330[1"
                "Pickup Location:"
                "\330[0"
                f"\n {WAREHOUSES.get(client.warehouse_id, client.warehouse_id)}\n"
                f"{warehouse_address}\n\n"
                "Ship To:"
                f"\n{client.customer}\n"
                f"{client.destination}\n\n"
                "Shipment Breakdown:"
                f"PO: {orderkey}\n"
                f"Total Pallets: {client.get("totalpalletestimate")}\n\n"
                f"Load ID: {client.get("loadid")}"
                )

            #creating and setting the email and its parts
            email = MIMEText(body)
            email['From'] = sender_email_address
            email['To'] = ','.join(recipients)
            email['Subject'] = title
            email = MIMEText(body)

            #sending the email
            send = smtplib.SMTP("smtp.gmail.com", 587)
            send.connect()
            send.starttls()
            send.login(sender_email_address, sender_email_password)
            send.sendmail(sender_email_address, email["To"], email.as_string)
    
        except(httpx.HTTPError, ValueError, KeyError):
            raise HTTPException(
                detail = "Email failed to send."
            )
                
                        