import { useState } from 'react'
import { useShipments } from '../hooks/useShipments'
import { type Shipment } from '../api/client'
import ShipmentDetails from '../components/ShipmentDetails'
import ShipmentsTable from '../components/ShipmentsTable'

export default function ShipmentsPage() {
  const { shipments, loading, error } = useShipments()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null)
  const [carrierFilter, setCarrierFilter] = useState('All')

  if (loading) return <p>Loading shipments…</p>
  if (error) return <p>{error}</p>

  //recalculated on every render from shipments + search, so it never goes stale
  const query = search.trim().toLowerCase()
  const filteredShipments = shipments.filter((s) => {
    const matchesStatus = statusFilter === 'All' || s.status === statusFilter
    const matchesCarrier = carrierFilter === 'All' || s.carrier.trim() === carrierFilter
    const matchesSearch =
      (s.order_number ?? '').toLowerCase().includes(query) ||
      (s.customer ?? '').toLowerCase().includes(query) ||
      (s.load_id ?? '').toLowerCase().includes(query) ||
      (s.destination ?? '').toLowerCase().includes(query)
    return matchesStatus && matchesCarrier && matchesSearch  
  })
    
  //one [code, label] pair per status in the data, in lifecycle order
  const statusOptions = Array.from(new Map(shipments.map((s) => [s.status, s.status_label])))
    .filter(([code]) => code)
    .sort(([a], [b]) => a.localeCompare(b))
  //one entry per carrier in the data, alphabetical; blank carriers are left out
  const carrierOptions = Array.from(new Set(shipments.map((s) => s.carrier.trim())))
    .filter(Boolean)
    .sort()
  return (
    <section>
      <h1 className="page-title">Shipment Visibility</h1>

      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order #, customer, load ID, destination…"
        />
        <select
          className="filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All statuses</option>
          {statusOptions.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
        <select
          className="filter-select"
          value={carrierFilter}
          onChange={(e) => setCarrierFilter(e.target.value)}
        >
          <option value="All">All carriers</option>
          {carrierOptions.map((carrier) => (
            <option key={carrier} value={carrier}>
              {carrier}
            </option>
          ))}
        </select>
        <p className="result-count">
          {filteredShipments.length} of {shipments.length} shipments
        </p>
      </div>

      <div className={selectedShipment ? 'schedule-layout schedule-layout--open' : 'schedule-layout'}>
        <ShipmentsTable
          shipments={filteredShipments}
          selectedKey={selectedShipment?.orderkey ?? null}
          onSelect={setSelectedShipment}
          dateLabel="Ship Date"
          getDate={(s) => s.ship_date}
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
