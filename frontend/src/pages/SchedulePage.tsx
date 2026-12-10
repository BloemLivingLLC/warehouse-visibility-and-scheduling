import type { EventClickArg, EventInput } from '@fullcalendar/core'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import FullCalendar from '@fullcalendar/react'
import { useEffect, useRef, useState } from 'react'
import type { Shipment } from '../api/client'
import ShipmentDetails from '../components/ShipmentDetails'
import { useShipments } from '../hooks/useShipments'
import { statusTone } from '../utils/statusTone'
import { scheduleDate } from '../utils/shipmentStage'
import RefreshBar from '../components/RefreshBar'

//converts a shipment into the event shape FullCalendar expects
//the full shipment rides along in extendedProps so a click can show its details later
function toCalendarEvent(shipment: Shipment): EventInput {
  return {
    id: String(shipment.orderkey),
    title: shipment.customer ? `${shipment.order_number} · ${shipment.customer}` : shipment.order_number,
    start: scheduleDate(shipment) ?? undefined,
    allDay: true,
    classNames: [`event--${statusTone(shipment.status)}`],
    extendedProps: { shipment },
  }
}

export default function SchedulePage() {
  const { shipments, loading, refreshing, error, lastUpdated, refresh } = useShipments()
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null)
  const calendarRef = useRef<FullCalendar>(null)

  //fullCalendar only re-measures on window resize, so tell it to resize
  // whenever the details panel opens or closes and changes its width
  useEffect(() => {
    calendarRef.current?.getApi().updateSize()
  }, [selectedShipment])

  if (loading) return <p>Loading schedule…</p>
  if (error && !lastUpdated) return <p>{error}</p>

  const datedShipments = shipments.filter((s) => scheduleDate(s))
  const undatedCount = shipments.length - datedShipments.length
  const events = datedShipments.map(toCalendarEvent)

  // earliest scheduled day in the data, for the "Earliest order" button;
  // ISO date strings sort correctly as plain text
  const earliestDate = datedShipments.map((s) => scheduleDate(s) as string).sort()[0]

  //fullCalendar passes the clicked event; we stored the shipment on it in toCalendarEvent
  function handleEventClick(info: EventClickArg) {
    setSelectedShipment(info.event.extendedProps.shipment as Shipment)
  }

  return (
    <section>
      <div className="page-header">
        <h1 className="page-title">Dock Schedule</h1>
        <RefreshBar
          lastUpdated={lastUpdated}
          refreshing={refreshing}
          error={error}
          onRefresh={refresh}
        />
      </div>
      {undatedCount > 0 && (
        <p className="result-count">
          {undatedCount} order{undatedCount === 1 ? '' : 's'} not shown (no ship or due date yet)
        </p>
      )}
      <div className={selectedShipment ? 'schedule-layout schedule-layout--open' : 'schedule-layout'}>
        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, interactionPlugin]}
          initialView="dayGridWeek"
          customButtons={{
            earliest: {
              text: 'Earliest order',
              click: () => {
                if (earliestDate) calendarRef.current?.getApi().gotoDate(earliestDate)
              },
            },
          }}
          headerToolbar={{
            left: 'prev,next today earliest',
            center: 'title',
            right: 'dayGridWeek,dayGridMonth',
          }}
          events={events}
          eventClick={handleEventClick}
          height="auto"
        />
        {selectedShipment && (
          <ShipmentDetails
            shipment={selectedShipment}
            onClose={() => setSelectedShipment(null)}
          />
        )}
      </div>
    </section>
  )
}
