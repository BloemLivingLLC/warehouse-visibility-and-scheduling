# Backend Documentation

## Overview

The backend of the Warehouse Visibility and Scheduling Platform is built using Python and FastAPI. It is responsible for connecting to Bloem's Infor WMS, retrieving and formatting shipment information, providing data to the frontend, and handling shipment-related email notifications.

The application retrieves data directly from Bloem's existing Infor WMS rather than maintaining a separate database.

## Technologies Used

- Python
- FastAPI
- Uvicorn
- HTTPX
- Python-dotenv
- SMTP
- Infor ION API Gateway

## File Structure

| File | Description |
|---|---|
| `app.py` | Main FastAPI application containing API endpoints, shipment data mapping, status definitions, and email functionality. |
| `infor_client.py` | Handles Infor authentication, access token management, and API requests. |
| `requirements.txt` | Contains the Python dependencies required by the backend. |
| `.env.example` | Provides a template for configuring environment variables without exposing credentials. |
| `test_infor_client.py` | Used to test the Infor API client during development. |
| `email_send_test.py` | Standalone script used to test email configuration and delivery. |

## Getting Started

### 1. Navigate to the backend directory

From the root of the project repository:

```bash
cd backend
```

### 2. Create a Python virtual environment

```bash
python -m venv .venv
```

Activate the virtual environment.

Windows (Git Bash):

```bash
source .venv/Scripts/activate
```

Windows (PowerShell):

```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:

```bash
source .venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file inside the backend directory using `.env.example` as a reference.

The following environment variables are required for the Infor WMS connection:

| Variable | Purpose |
|---|---|
| `INFOR_BASE_URL` | Base URL for the Infor WMS API, including the appropriate warehouse path. |
| `INFOR_TOKEN_URL` | OAuth authentication endpoint. |
| `INFOR_CLIENT_ID` | OAuth client identifier. |
| `INFOR_CLIENT_SECRET` | OAuth client secret. |
| `INFOR_USERNAME` | Authorized service account username. |
| `INFOR_PASSWORD` | Authorized service account password. |

Additional environment variables for email configuration are documented in `.env.example`.

Actual credentials should never be committed to GitHub. The `.env` file should remain excluded from version control.

### 5. Start the backend

```bash
uvicorn app:app --reload
```

The backend will be available at:

http://localhost:8000

Interactive API documentation is available through FastAPI's Swagger interface:

http://localhost:8000/docs

The `--reload` option is intended for local development.

## System Architecture

The backend acts as the connection between the React frontend and Bloem's Infor WMS.

```mermaid
flowchart TD
    A[React Frontend] <-->|REST API| B[FastAPI Backend]
    B <--> C[Infor API Client]
    C <--> D[Infor ION API Gateway]
    D <--> E[Infor WMS]
    B --> F[SMTP Email Service]
    F --> G[Configured Email Recipients]
```

The frontend does not communicate directly with Infor or have access to WMS credentials. All authentication and external API requests are handled by the backend.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Returns basic application information. |
| GET | `/api/health` | Confirms that the backend is running. |
| GET | `/api/shipments` | Retrieves and formats shipment records from Infor WMS. |
| GET | `/api/shipments/{orderkey}` | Retrieves detailed information about an individual shipment. |
| POST | `/api/shipments/{orderkey}/email` | Sends a Ready for Pickup email for the selected shipment. |

Refer to the Swagger documentation at `/docs` for the current request and response formats.

## Infor WMS Integration

### Authentication

The Infor API client is located in `infor_client.py`.

The current training environment uses the OAuth password grant with the service account credentials provided by Bloem.

The authentication process works as follows:

1. The backend reads the Infor credentials from the environment variables.
2. The client requests an OAuth access token from Infor.
3. The access token is stored in memory by the client.
4. API requests include the bearer token and required Username header.
5. The client requests a new token when the current token is approaching expiration.

The client is configured to refresh its access token 60 seconds before expiration.

### Infor API Endpoints

The following Infor WMS endpoints are currently used by the shipment integration:

| Method | Infor Endpoint | Purpose |
|---|---|---|
| POST | `bodlist/showshipmentorderlist` | Retrieves a list of outbound shipment orders. |
| GET | `shipments/{orderkey}` | Retrieves additional information about a specific shipment. |

Although the shipment list endpoint uses POST, it is a data retrieval operation.

The current WMS integration is read-only and does not create, update, or delete shipment records in Infor.

### Shipment Retrieval Process

The shipment list endpoint provides basic order and shipment information. Additional information is retrieved through the individual shipment endpoint when needed.

The backend combines and formats these responses before returning them to the frontend.

If an individual shipment detail request fails, the backend can retain the basic shipment information retrieved from the list response.

## Shipment Data Mapping

Infor's API responses contain different field names depending on the endpoint being used. The backend normalizes these fields through the `format_shipment()` function in `app.py`.

| Application Field | Infor WMS Field |
|---|---|
| Order Key | `orderkey` |
| Order Number | `externorderkey` |
| Customer | `c_company` or `ccompany` |
| Status | `status` |
| Status Label | Mapped from shipment status code |
| Carrier | `carriername` |
| Order Date | `orderdate` |
| Requested Ship Date | `requestedshipdate` |
| Actual Ship Date | `actualshipdate` |
| Load ID | `loadid` |
| Warehouse | `whseid` |
| Destination | Customer city and state fields |
| Quantity | `totalqty` |
| Pallet Count | `totalpalletestimate` |

Some fields are only available through the individual shipment endpoint. Other fields may be empty depending on the information available in Infor.

Missing values should remain empty or null rather than being replaced with assumed values.

### Shipment Status Codes

Infor returns numeric shipment status codes rather than descriptive labels.

The `SHIPMENT_STATUSES` dictionary in `app.py` maps these codes to readable descriptions using the status definitions provided by Bloem.

Examples include:

| Code | Description |
|---|---|
| 09 | Not Started |
| 17 | Allocated |
| 29 | Released |
| 55 | Picked Complete |
| 68 | Pack Complete |
| 75 | Staged |
| 82 | In Loading |
| 88 | Loaded |
| 95 | Shipped Complete |
| 99 | Cancelled Internally |

The backend also normalizes single-digit status codes into two-digit strings.

Any future changes to these mappings should be confirmed with Bloem's technical and operations teams.

### Warehouse Mapping

The `WAREHOUSES` dictionary in `app.py` maps warehouse identifiers returned by Infor to readable warehouse names.

Warehouse identifiers are normalized before being matched against the dictionary.

The warehouse being queried is determined by the configured Infor base URL. Adding a warehouse to the dictionary does not automatically enable shipment retrieval from that warehouse.

## Ready for Pickup Email Functionality

The backend includes functionality for generating and sending Ready for Pickup notifications using shipment information directly from Infor WMS.

The email may contain:

- Order or purchase order number
- Customer information
- Warehouse and pickup location
- Shipping hours
- Shipment destination
- Estimated pallet count
- Load ID

The frontend can also provide an edited subject and body when submitting the email request, allowing users to customize the message before sending it.

### Email Configuration

Email credentials and recipients are configured through environment variables. Refer to `.env.example` for the required configuration.

During development, Gmail's SMTP service was used to test email delivery.

The backend includes an email enable/disable setting to prevent accidental email delivery during development and testing.

Before using this functionality in production, Bloem should configure:

- An approved company email account or email service
- Appropriate email recipients
- Approved email templates
- Warehouse pickup addresses and shipping hours
- Business rules determining when notifications should be sent
- Appropriate user permissions

### Email Testing

The standalone email testing script can be run from the backend directory:

```bash
python email_send_test.py
```

Review the email configuration and confirm that only approved test recipients are configured before running this script.

The actual backend email endpoint can also be tested through FastAPI's Swagger documentation or the frontend.

## Security Considerations

- Infor and email credentials are stored in environment variables.
- Sensitive configuration is excluded from GitHub.
- Infor API requests are authenticated using OAuth bearer tokens.
- WMS shipment retrieval is read-only.
- Email sending can be disabled during development.
- Test emails should only be sent to approved recipients.
- Production deployment should include application-level authentication, authorization, and audit logging.

## Known Limitations

The application was developed and tested using Bloem's Infor WMS training environment.

The following limitations should be considered when continuing development:

- Some shipment fields may be unavailable or null in Infor's responses.
- Requested ship dates were unavailable in the shipment records sampled during development.
- The shipment list endpoint has limited filtering capabilities.
- Retrieving additional shipment details requires separate API requests, which may increase loading times.
- Shipment retrieval has primarily been tested against the configured training warehouse.
- Large-scale pagination and automatic detection of shipment updates require further development and validation.
- The full Synergy workflow has not been implemented.
- The email functionality has been tested using development email accounts and has not been validated for production use.

## Future Development

Recommended areas for continued backend development include:

- Work with Bloem's technical and operations teams to clarify and implement the complete Synergy workflow.
- Expand shipment retrieval across additional warehouses as needed.
- Implement serialkey-based pagination for larger shipment volumes.
- Improve shipment refresh and update detection.
- Optimize API performance and reduce unnecessary individual shipment requests.
- Establish production email configuration and notification rules.
- Implement user authentication, authorization, and audit logging.
- Conduct additional integration and production-readiness testing.

The current backend is intended to provide a foundation that Bloem can continue building upon as its transportation management requirements evolve.
