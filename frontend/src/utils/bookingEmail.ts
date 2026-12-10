import { type Shipment } from '../api/client'
import { formatDate } from './formatDate'
import { plannedShipDate } from './shipmentStage'

//the details a carrier asks for when booking a pickup.
//empty values stay empty; the page decides how to show them.
export function bookingFields(s: Shipment) {
  const scheduled = plannedShipDate(s)
  return [
    { label: 'PO / Order #', value: s.order_number },
    { label: 'Load ID', value: s.load_id.trim() },
    { label: 'Customer', value: s.customer },
    { label: 'Ship from', value: s.warehouse },
    { label: 'Ship to', value: s.destination },
    { label: 'Delivery due', value: s.delivery_date ? formatDate(s.delivery_date) : '' },
    { label: 'Scheduled ship', value: scheduled ? formatDate(scheduled) : '' },
    { label: 'Pallets', value: s.pallet_count != null ? String(s.pallet_count) : '' },
    { label: 'Quantity', value: s.quantity != null ? s.quantity.toLocaleString() : '' },
    { label: 'Carrier', value: s.carrier.trim() },
  ]
}