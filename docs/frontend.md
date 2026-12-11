# Frontend Guide

This guide explains how the frontend of the Bloem warehouse visibility and scheduling app works, so Bloem's team can run it, use it, and keep building on it.

For setup commands only, see [`frontend/README.md`](../frontend/README.md). For the Infor WMS API, see [`infor-wms-api-notes.md`](infor-wms-api-notes.md).

## Contents

1. [Overview](#overview)
2. [Running it locally](#running-it-locally)
3. [Pages](#pages)
4. [How data flows](#how-data-flows)
5. [Code layout](#code-layout)
6. [Business rules](#business-rules)
7. [Email: how sending works](#email-how-sending-works)
8. [Styling](#styling)
9. [Common changes](#common-changes)
10. [Known limitations](#known-limitations)
11. [Troubleshooting](#troubleshooting)

---

## Overview

The frontend is a single-page app built with **React 19**, **TypeScript** and **Vite**. It has no database of its own. All shipment data comes from the FastAPI backend (`backend/app.py`), which reads it live from Infor WMS.

| Library | Used for |
|---|---|
| `react-router-dom` | Page routing (`/`, `/schedule`, `/shipped`, `/bookings/...`) |
| `@fullcalendar/*` | The calendar on the Dock Schedule |
| `oxlint` | Linting |

The frontend **only reads** from Infor. Nothing in the app creates, edits or saves orders. The one action that changes anything is **Send to shipping list**, which asks the backend to send an email.

---

## Running it locally

You need **Node.js 20+** and the backend running (see the root `README.md` and `backend/.env.example`).

```bash
cd frontend
npm install
cp .env.example .env   # optional; only needed if the backend is not on localhost:8000
npm run dev            # opens on http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-checks (`tsc -b`) and builds to `frontend/dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Runs oxlint |

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_PROXY_TARGET` | `http://localhost:8000` | Where the dev server forwards `/api` requests |

The frontend never holds credentials. Infor and email settings live only in `backend/.env`.

### How the frontend reaches the backend

Every request goes to a relative URL under `/api` (for example `/api/shipments`). In development, `vite.config.ts` forwards these to `VITE_API_PROXY_TARGET`. The backend's routes also start with `/api`, so the path is passed through unchanged.

In production, serve `frontend/dist/` and route `/api/*` to the backend from the same domain (for example with a reverse proxy). Then no code changes are needed.

The header shows **Backend connected** or **Backend unreachable**, based on `GET /api/health` when the app first loads.

---

## Pages

The navigation bar (`components/Layout.tsx`) links to four pages.

### Needs Action (`/`): home page

Orders that are **still in the warehouse**: every order that is not Shipped Complete (95) and not Cancelled (99).

- **Filters:** warehouse, customer, and a due-date range ("Due from / to"). The dropdowns only list values that appear in open orders, so every choice returns results.
- **Summary line:** `X open · X overdue · X due today · X without carrier`. It counts what's currently filtered.
- **Sort order:** earliest due date first; orders with no due date go last.
- **Row markers:**
  - **Red bar:** overdue. The due date (`delivery_date`) is before today.
  - **Amber bar:** due today.
- Clicking a row opens the **details panel** on the right. Open orders show a **Book carrier** button there.

### Dock Schedule (`/schedule`)

A calendar of orders by day, built with FullCalendar.

- Opens in **week view** on the current week. Switch to month view at the top right.
- **Earliest order** jumps to the first date that has an order. This helps when the data is older than today, as in the training environment.
- Event colors follow the order's status group (see [Status colors](#status-colors)).
- Clicking an event opens the same details panel.
- Orders with no usable date are not on the calendar. The page shows how many with *"N orders not shown (no ship or due date yet)"*.

The date each order appears on is explained in [Which date the schedule uses](#which-date-the-schedule-uses).

### Shipped (`/shipped`)

Orders that are **Shipped Complete (95)**, most recently shipped first.

- **Search** by order number, customer, load ID or destination.
- **Carrier filter.**
- Shows `X of Y shipped orders`.

### Carrier Booking Workbench (`/bookings/:orderkey`)

Opened with **Book carrier** in the details panel. It helps the user book a pickup with a carrier for one order. It has two cards.

**Load details** lists the fields a carrier usually asks for, each with a **Copy** button: PO / order #, load ID, customer, ship from, ship to, delivery due, scheduled ship, pallets, quantity and carrier. Empty fields show `N/A`.

**Email draft** is a "Ready for pickup" email pre-filled from the order. All fields are editable.

| Button | What it does |
|---|---|
| **Copy message** | Copies the message body to the clipboard |
| **Open in email app** | Opens the user's own email app with To, Subject and Message filled in (a `mailto:` link) |
| **Send to shipping list** | Sends the edited subject and body through the backend to the **approved shipping list** |

The **To** field is only used by *Open in email app*. *Send to shipping list* always goes to the recipients configured on the server. See [Email: how sending works](#email-how-sending-works).

Going to `/bookings` without an order shows a short message pointing to Needs Action and the Dock Schedule.

---

## How data flows

```
Infor WMS  ──>  FastAPI backend (/api/...)  ──>  api/client.ts  ──>  hooks  ──>  pages  ──>  components
```

1. **`api/client.ts`** is the only file that calls `fetch`. It defines the `Shipment` type and one function per endpoint.
2. **Hooks** load the data and track loading and error state:
   - `useShipments()` loads the order list. It returns `{ shipments, loading, refreshing, error, lastUpdated, refresh }`.
   - `useShipment(orderkey)` loads one order for the workbench and shows a "not found" message on a 404.
3. **Pages** call a hook, apply their own filters and sorting, and pass the result to shared components.

### Refresh

Each list page has a **Refresh** button and an *"Updated 2:14 PM"* time (`components/RefreshBar.tsx`). Refresh loads the data again **without clearing the page**. If a refresh fails, the old data stays on screen and the error is shown next to the button.

Each page fetches its own data when opened. There is no shared cache, so switching pages always loads fresh data.

### Backend endpoints used

| Function in `client.ts` | Request | Used by |
|---|---|---|
| `getHealth()` | `GET /api/health` | Header status indicator |
| `getShipments()` | `GET /api/shipments` | Needs Action, Dock Schedule, Shipped |
| `getShipment(orderkey)` | `GET /api/shipments/{orderkey}` | Booking Workbench |
| `sendShipmentEmail(orderkey, { subject, body })` | `POST /api/shipments/{orderkey}/email` | Send to shipping list |

### The `Shipment` object

These are the fields the backend returns (defined in `api/client.ts`). Dates are ISO strings from Infor, or `null` when Infor has no value.

| Field | Meaning |
|---|---|
| `orderkey` | Infor's internal order key; used in URLs and API calls |
| `order_number` | Customer PO / external order number shown to users |
| `status`, `status_label` | Infor status code (for example `"95"`) and its readable label |
| `carrier`, `load_id` | Carrier and load (may be blank) |
| `customer`, `warehouse`, `destination` | Who it's for, where it ships from and to |
| `order_date` | When the order was placed |
| `delivery_date` | **Due date** used for overdue and due today |
| `scheduled_ship_date`, `planned_ship_date` | Planned ship dates (often empty; see below) |
| `ship_date` | When it actually shipped |
| `requested_ship_date` | Mapped, but was always `null` in the training data |
| `quantity`, `pallet_count` | Units and pallets |

---

## Code layout

```
frontend/src/
├── main.tsx                 App entry point
├── App.tsx                  Routes
├── index.css                All styles
├── api/
│   └── client.ts            fetch wrappers, Shipment type, endpoint functions
├── hooks/
│   ├── useShipments.ts      Loads the order list (+ refresh)
│   └── useShipment.ts       Loads one order by orderkey
├── pages/
│   ├── NeedsActionPage.tsx  /
│   ├── SchedulePage.tsx     /schedule
│   ├── ShippedPage.tsx      /shipped
│   ├── BookingsPage.tsx     /bookings and /bookings/:orderkey
│   └── NotFoundPage.tsx     Any other URL
├── components/
│   ├── Layout.tsx           Header, navigation, page outlet
│   ├── BackendStatus.tsx    "Backend connected" indicator
│   ├── RefreshBar.tsx       Refresh button + last updated time
│   ├── ShipmentsTable.tsx   Table shared by Needs Action and Shipped
│   ├── ShipmentDetails.tsx  Side panel with every field + Book carrier
│   ├── EmailDraft.tsx       Editable email + send/copy/open buttons
│   └── CopyButton.tsx       Copy-to-clipboard button
└── utils/
    ├── shipmentStage.ts     Which orders are open, shipped, cancelled; schedule date
    ├── statusTone.ts        Status code -> color group
    ├── formatDate.ts        ISO date -> "Oct 20, 2026"
    └── bookingEmail.ts      Booking fields and the email template
```

**Rule of thumb:** business rules live in `utils/`, data loading lives in `hooks/` and `api/`, and pages combine them. If you need to change *what counts as* overdue, shipped or open, look in `utils/` or at the top of the page file first.

---

## Business rules

### Open vs. shipped (`utils/shipmentStage.ts`)

| Function | Rule |
|---|---|
| `isShipped` | Status `95` (Shipped Complete) |
| `isCancelled` | Status `99` |
| `needsAction` | Not shipped and not cancelled |
| `noCarrier` | Carrier is blank |

**Part Shipped (92)** counts as *open*, because freight for that order is still in the warehouse.

### Overdue and due today (`pages/NeedsActionPage.tsx`)

Both compare the first 10 characters of `delivery_date` (`YYYY-MM-DD`) with today's date **in the user's local time**:

- **Overdue:** due date is before today.
- **Due today:** due date equals today.

Orders with no `delivery_date` are never marked.

### Which date the schedule uses

`scheduleDate()` in `utils/shipmentStage.ts` decides which day an order appears on:

1. **Shipped orders:** the day they shipped (`ship_date`).
2. **Open orders:** `scheduled_ship_date`, otherwise `planned_ship_date`, otherwise `delivery_date`.
3. If none of these is set, the order is left off the calendar and counted in the "not shown" message.

These fallbacks exist because Infor fills in these fields inconsistently. In a sample of 10 training orders, `delivery_date` was filled on all 10, `planned_ship_date` on 6 and `scheduled_ship_date` on 4. **Bloem should confirm which date should drive the dock schedule** once production data is available. It's a one-line change in `scheduleDate()`.

### Status colors

`utils/statusTone.ts` groups Infor's status codes into four color groups. The badge text always shows the exact Infor label; the color only shows the general stage.

| Group | Codes | Meaning |
|---|---|---|
| `open` | below 14 (except 00 and 06) | Order created, not yet being worked |
| `active` | 14 and above (except 95 and 99) | Being picked, packed, loaded |
| `shipped` | 95 | Shipped Complete |
| `problem` | 00, 06, 99 | Needs attention (for example Cancelled) |

---

## Email: how sending works

**Send to shipping list** calls `POST /api/shipments/{orderkey}/email` with the **subject and body as edited** in the draft.

- **Recipients are set only on the server**, in `EMAIL_RECIPIENTS` in `backend/.env`. The frontend cannot choose who receives the email. This prevents the app from being used to send email to arbitrary addresses.
- If the subject or body is blank, the backend uses its own default Ready for Pickup template.
- Line breaks are removed from the subject on the server, so extra email headers can't be added through it.
- Sending only works when `ENABLE_SHIPMENT_EMAILS=true` in `backend/.env`. When it is off, the backend answers **503** and the workbench shows the message *"Shipment email sending is disabled"*.

Keep `ENABLE_SHIPMENT_EMAILS=false` during development, and only send real shipment information to approved recipients.

**Open in email app** does not go through the backend at all. It builds a `mailto:` link, so the email is sent from the user's own email account to whatever they type in **To**.

To change the default email wording, edit `buildBookingEmail()` in `utils/bookingEmail.ts`. To change the list of copyable fields, edit `bookingFields()` in the same file. Both the Load details card and the email body use it.

---

## Styling

All styles are in `src/index.css`, using plain CSS with BEM-style class names (for example `.email-draft__send`). Shared colors are CSS variables at the top of the file.

| Class | Used for |
|---|---|
| `.status--open`, `--active`, `--shipped`, `--problem` | Status badges and calendar event colors |
| `.is-selected` | Selected table row |
| `.is-flagged` | Red overdue bar on a row |
| `.is-warning` | Amber due-today bar (`--status-warning`) |
| `.schedule-layout--open` | Table/calendar + details panel side by side |

---

## Common changes

**Add a column to the tables.** Add a `<th>` and a `<td>` in `components/ShipmentsTable.tsx`. If it's a new field, first add it to the backend's `format_shipment` and to the `Shipment` type in `api/client.ts`.

**Add a new page.**
1. Create `src/pages/MyPage.tsx` and load data with `useShipments()`.
2. Add a `<Route>` in `App.tsx`.
3. Add a link to `navItems` in `components/Layout.tsx`.

**Change what "open" or "shipped" means.** Edit `utils/shipmentStage.ts`. Needs Action, Shipped, the Dock Schedule and the Book carrier button all use it.

**Add a backend call.** Add a typed function to `api/client.ts` using `apiGet` or `apiPost`, then call it from a hook or page. Don't call `fetch` directly from components.

**Change the overdue rule** (for example, to use the ship date instead of the due date). Edit `isOverdue` and `isDueToday` at the top of `NeedsActionPage.tsx`.

---

## Known limitations

- **Only the first 10 orders are loaded.** The backend requests `recordcount=10` from Infor. Production use will need a larger limit and, most likely, pagination or server-side filtering.
- **Nothing is saved.** Bookings, edits in the workbench and carrier choices are not stored or written back to Infor. Refreshing the workbench resets the draft.
- **Training data only.** The app has been tested against Bloem's Infor training environment, where most orders are already shipped and some date fields are empty.
- **No sign-in.** The frontend has no authentication or user roles. Add these before deploying beyond a trusted network.
- **Due dates use the browser's local time.** Users in different time zones could see "due today" change at different times.
- **Email recipients and allowed statuses are not final.** Bloem still needs to confirm the approved recipient list and which statuses should allow a Ready for Pickup email.

---

## Troubleshooting

| What you see | Likely cause |
|---|---|
| "Backend unreachable" in the header | The backend isn't running, or `VITE_API_PROXY_TARGET` points to the wrong place |
| "Couldn't load shipments. Is the backend running?" | Same as above, or the backend couldn't reach Infor (check the backend logs) |
| `POST /api/shipments/.../email failed with 502` | The dev server couldn't reach the backend while sending |
| "Shipment email sending is disabled" | `ENABLE_SHIPMENT_EMAILS` is not `true` in `backend/.env` (expected during development) |
| "Email configuration is missing" | Sending is enabled, but `SMTP_EMAIL`, `SMTP_PASSWORD` or `EMAIL_RECIPIENTS` is empty in `backend/.env` |
| "Order X wasn't found." on the workbench | The orderkey in the URL doesn't exist in Infor |
| Needs Action is empty | Every loaded order is shipped or cancelled. Only 10 orders are loaded (see limitations) |
| Dock Schedule looks empty | The data may be in an earlier week. Click **Earliest order** |
