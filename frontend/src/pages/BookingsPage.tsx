import { Link, useParams } from 'react-router-dom'
import CopyButton from '../components/CopyButton'
import { useShipment } from '../hooks/useShipment'
import { bookingFields } from '../utils/bookingEmail'
import { statusTone } from '../utils/statusTone'
import EmailDraft from '../components/EmailDraft'

export default function BookingsPage() {
  // the :orderkey part of /bookings/:orderkey; undefined on plain /bookings
  const { orderkey } = useParams()
  const { shipment, loading, error } = useShipment(orderkey)

  if (!orderkey) {
    return (
      <section>
        <h1 className="page-title">Carrier Booking</h1>
        <p>
          Pick an open order on <Link to="/">Needs Action</Link> or the{' '}
          <Link to="/schedule">Dock Schedule</Link> and click "Book carrier".
        </p>
      </section>
    )
  }

  if (loading) return <p>Loading order…</p>
  if (error || !shipment) return <p>{error ?? 'Order not found.'}</p>

  return (
    <section>
      <h1 className="page-title">Book carrier · {shipment.order_number}</h1>
      <span className={`status status--${statusTone(shipment.status)}`}>{shipment.status_label}</span>

      <div className="workbench">
        <div className="workbench__card">
          <h2>Load details</h2>
          <dl className="copy-list">
            {bookingFields(shipment).map((field) => (
              <div key={field.label} className="copy-list__row">
                <dt>{field.label}</dt>
                <dd>{field.value || 'N/A'}</dd>
                <CopyButton text={field.value} />
              </div>
            ))}
          </dl>
        </div>

        <div className="workbench__card">
          <h2>Email draft</h2>
          <EmailDraft key={shipment.orderkey} shipment={shipment} />
        </div>
      </div>
    </section>
  )
}