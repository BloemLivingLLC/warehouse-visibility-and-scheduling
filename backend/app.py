import httpx
from fastapi import FastAPI, HTTPException
from infor_client import InforClient
import smtplib
from email.mime.text import MIMEText
from pydantic import BaseModel

# Kevin: added imports for secure email credentials and SSL connection
import os
import ssl
import certifi
from dotenv import load_dotenv

load_dotenv()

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
        "order_date": s.get("orderdate") or None,
        "requested_ship_date": s.get("requestedshipdate") or None,
        "delivery_date": s.get("deliverydate") or None,
        "planned_ship_date": s.get("plannedshipdate") or None,
        "scheduled_ship_date": s.get("scheduledshipdate") or None,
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
            "bodlist/showshipmentorderlist?recordcount=10"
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

                    # Kevin: corrected indentation for detail fields
                    if isinstance(detail, dict):
                        shipment["ship_date"] = (
                            detail.get("actualshipdate") or None
                        )

                        # get requested ship date from shipment details
                        requested_ship_date = detail.get("requestedshipdate")
                        if requested_ship_date:
                            shipment["requested_ship_date"] = requested_ship_date
                        #CK: planned and scheduled ship dates only if exists in shipment details
                        shipment["planned_ship_date"] = detail.get("plannedshipdate") or None
                        shipment["scheduled_ship_date"] = detail.get("scheduledshipdate") or None

                        shipment["pallet_count"] = (
                            detail.get("totalpalletestimate")
                        )

                        # update quantity if available in shipment details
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

# CK: optional edited draft from the booking workbench.
# any field left out or blank falls back to the standard template below.
class EmailDraft(BaseModel):
    subject: str | None = None
    body: str | None = None

# Send Ready for Pickup email
# Kevin: changed to POST and created a separate email endpoint
@app.post("/api/shipments/{orderkey}/email")
def send_email(orderkey: str, draft: EmailDraft | None = None):

    # Kevin: get email credentials and recipients from .env
    sender_email_address = os.getenv("SMTP_EMAIL")
    sender_email_password = os.getenv("SMTP_PASSWORD")
    recipient_emails = os.getenv("EMAIL_RECIPIENTS", "")

    recipients = [
        address.strip()
        for address in recipient_emails.split(",")
        if address.strip()
    ]

    # Kevin: prevent actual shipment emails until approved
    if os.getenv("ENABLE_SHIPMENT_EMAILS", "false").lower() != "true":
        raise HTTPException(
            status_code=503,
            detail="Shipment email sending is disabled"
        )

    if not sender_email_address or not sender_email_password or not recipients:
        raise HTTPException(
            status_code=503,
            detail="Email configuration is missing"
        )

    try:
        client = InforClient()

        # Kevin: retrieve actual shipment details using the orderkey
        detail = client.get(f"shipments/{orderkey}")

        if isinstance(detail, list):
            detail = detail[0] if detail else {}

        if not isinstance(detail, dict) or not detail.get("orderkey"):
            raise HTTPException(
                status_code=404,
                detail="Shipment not found"
            )

        # Kevin: reuse our existing shipment formatting function
        shipment = format_shipment(detail)

        warehouse_id = str(detail.get("whseid") or "").strip().upper()
        warehouse_name = shipment["warehouse"]

        # Setting warehouse address based on ID
        # Kevin: use the shipment warehouse instead of the client
        warehouse_address = ""

        if warehouse_id in ["WMWHSE1", "WM01"]:
            warehouse_address = "3000 W Orange Ave\nApopka, FL 32703\nShipping Hours: 7am to 4:30pm M-F. Last driver check-in preferred at 4:00 pm"

        elif warehouse_id in ["WMWHSE4", "WM04"]:
            warehouse_address = "1515 Lake St\nMI\nShipping Hours: 7am to 10pm M-F APPT Required"

        elif warehouse_id in ["WMWHSE8", "WM08"]:
            warehouse_address = "90 Spring St Ste B\nKent City, MI\nShipping Hours: 7am to 2pm FCFS"

        elif warehouse_id in ["WMWHSE9", "WM09"]:
            warehouse_address = "3068 Highland Dr\nHudsonville, MI, 49426\nShipping Hours: 7am to 4 pm Monday through Friday, FCFS"

        if not warehouse_address:
            raise HTTPException(
                status_code=422,
                detail="Pickup address is not configured for this warehouse"
            )

        # Kevin: use the formatted shipment fields in the email
        order_number = shipment["order_number"]
        customer = shipment["customer"]
        destination = shipment["destination"]
        pallets = shipment["pallet_count"]
        load_id = shipment["load_id"]

        if pallets is None:
            pallets = "Not available"

        title = f"Ready for Pickup - {customer} PO#{order_number} ({warehouse_name})"

        body = (
            "THIS IS AN AUTOMATED MESSAGE NOTIFYING ALL RECIPIENTS THAT THE GIVEN ORDER IS READY FOR PICKUP\n\n"
            f"PO #{order_number} is ready to ship.\n\n"
            "Please provide any information needed for this order to be completed.\n\n"
            "Pickup Location:\n"
            f"{warehouse_name}\n"
            f"{warehouse_address}\n\n"
            "Ship To:\n"
            f"{customer}\n"
            f"{destination}\n\n"
            "Shipment Breakdown:\n"
            f"PO: {order_number}\n"
            f"Total Pallets: {pallets}\n"
            f"Load ID: {load_id or 'Not available'}"
        )

        # CK: if the workbench sent an edited draft, use it instead of the template
        if draft and draft.subject and draft.subject.strip():
            # a subject must be one line; extra line breaks could inject email headers
            title = " ".join(draft.subject.split())
        if draft and draft.body and draft.body.strip():
            body = draft.body

        # Kevin: removed duplicate MIMEText that erased email headers
        email = MIMEText(body)
        email["From"] = sender_email_address
        email["To"] = ", ".join(recipients)
        email["Subject"] = title

        # Kevin: added certifi SSL fix from successful email test
        context = ssl.create_default_context(cafile=certifi.where())

        # Kevin: replaced SMTP logic with the tested version
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as send:
            send.ehlo()
            send.starttls(context=context)
            send.ehlo()
            send.login(sender_email_address, sender_email_password)
            send.sendmail(
                sender_email_address,
                recipients,
                email.as_string()
            )

        # Kevin: return confirmation for the frontend
        return {
            "status": "success",
            "message": "Ready for Pickup email submitted successfully",
            "orderkey": orderkey
        }

    # Kevin: added proper error handling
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

    except (smtplib.SMTPException, OSError):
        raise HTTPException(
            status_code=502,
            detail="Email failed to send"
        )

    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve shipment information"
        )
