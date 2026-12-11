// Thin wrapper around fetch for talking to the backend REST API.
// All requests go to /api/*, which Vite proxies to the backend in development.

const API_BASE = '/api'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw new ApiError(res.status, `GET ${path} failed with ${res.status}`)
  }
  return res.json() as Promise<T>
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    //FastAPI explains errors in "detail" (e.g. "Shipment email sending is disabled")
    const data = await res.json().catch(() => null)
    const detail =
      typeof data?.detail === 'string' ? data.detail : `POST ${path} failed with ${res.status}`
    throw new ApiError(res.status, detail)
  }
  return res.json() as Promise<T>
}

export type HealthResponse = { status: string }

export function getHealth() {
  return apiGet<HealthResponse>('/health')
}

export type Shipment = {
  orderkey: string
  order_number: string
  status: string
  status_label: string
  carrier: string
  ship_date: string | null
  order_date: string | null
  requested_ship_date: string | null
  delivery_date: string | null
  planned_ship_date: string | null
  scheduled_ship_date: string | null
  load_id: string
  customer: string
  warehouse: string
  destination: string
  quantity: number | null
  pallet_count: number | null
}

export function getShipments() {
  return apiGet<Shipment[]>('/shipments')
}

export function getShipment(orderkey: string) {
  return apiGet<Shipment>(`/shipments/${encodeURIComponent(orderkey)}`)
}

export type EmailResult = { status: string; message: string; orderkey: string }

export function sendShipmentEmail(orderkey: string, draft: { subject: string; body: string }) {
  return apiPost<EmailResult>(`/shipments/${encodeURIComponent(orderkey)}/email`, draft)
}