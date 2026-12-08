import type { Shipment } from '../api/client'
import { formatDate } from '../utils/formatDate'
import { statusTone } from '../utils/statusTone'
import { Link } from 'react-router-dom'
import { needsAction } from '../utils/shipmentStage'

type ShipmentDetailsProps = {
  shipment: Shipment
  onClose: () => void
}

//side panel showing every field of one shipment.
export default function ShipmentDetails({ shipment, onClose }: ShipmentDetailsProps) {
  return (
    <aside className="details-panel">
      <div className="details-panel__header">
        <h2>{shipment.order_number}</h2>
        <button type="button" className="details-panel__close" onClick={onClose}>
          Close
        </button>
      </div>

      <span className={`status status--${statusTone(shipment.status)}`}>
        {shipment.status_label}
      </span>

      <dl className="details-list">
        <dt>Customer</dt>
        <dd>{shipment.customer || 'N/A'}</dd>
        <dt>Order date</dt>
        <dd>{shipment.order_date ? formatDate(shipment.order_date) : 'N/A'}</dd>
        <dt>Delivery due</dt>
        <dd>{shipment.delivery_date ? formatDate(shipment.delivery_date) : 'N/A'}</dd>
        <dt>Scheduled ship</dt>
        <dd>{shipment.scheduled_ship_date ?? shipment.planned_ship_date ? 
        formatDate((shipment.scheduled_ship_date ?? shipment.planned_ship_date) as string) : 'N/A'}</dd>
        <dt>Shipped</dt>
        <dd>{shipment.ship_date ? formatDate(shipment.ship_date) : 'Not yet'}</dd>
        <dt>Carrier</dt>
        <dd>{shipment.carrier?.trim() || 'N/A'}</dd>
        <dt>Load ID</dt>
        <dd>{shipment.load_id || 'N/A'}</dd>
        <dt>Warehouse</dt>
        <dd>{shipment.warehouse || 'N/A'}</dd>
        <dt>Destination</dt>
        <dd>{shipment.destination || 'N/A'}</dd>
        <dt>Pallets</dt>
        <dd>{shipment.pallet_count ?? 'N/A'}</dd>
        <dt>Quantity</dt>
        <dd>{shipment.quantity?.toLocaleString() ?? 'N/A'}</dd>
      </dl>
      {needsAction(shipment) && (
        <Link className="details-panel__action" to={`/bookings/${encodeURIComponent(shipment.orderkey)}`}>
          Book carrier
        </Link>
      )}
    </aside>
  )
}
