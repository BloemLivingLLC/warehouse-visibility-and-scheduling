import { useState } from 'react'
import { type Shipment } from '../api/client'
import ShipmentDetails from '../components/ShipmentDetails'
import ShipmentsTable from '../components/ShipmentsTable'
import { useShipments } from '../hooks/useShipments'
import { isShipped } from '../utils/shipmentStage'
import RefreshBar from '../components/RefreshBar'

export default function ShippedPage() {
  const { shipments, loading, refreshing, error, lastUpdated, refresh } = useShipments()
  const [search, setSearch] = useState('')
  const [carrierFilter, setCarrierFilter] = useState('All')
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null)

  if (loading) return <p>Loading shipments…</p>
  if (error && !lastUpdated) return <p>{error}</p>

  //only orders that have fully shipped, most recently shipped first
  const shippedOrders = shipments
    .filter(isShipped)
    .sort((a, b) => (b.ship_date ?? '').localeCompare(a.ship_date ?? ''))

  //recalculated on every render from the shipped orders + filters, so it never goes stale
  const query = search.trim().toLowerCase()
  const filteredShipments = shippedOrders.filter((s) => {
    const matchesCarrier = carrierFilter === 'All' || s.carrier.trim() === carrierFilter
    const matchesSearch =
      s.order_number.toLowerCase().includes(query) ||
      s.customer.toLowerCase().includes(query) ||
      s.load_id.toLowerCase().includes(query) ||
      s.destination.toLowerCase().includes(query)
    return matchesCarrier && matchesSearch
  })

  //one entry per carrier among shipped orders, alphabetical; blank carriers are left out
  const carrierOptions = Array.from(new Set(shippedOrders.map((s) => s.carrier.trim())))
    .filter(Boolean)
    .sort()

  return (
    <section>
      <div className="page-header">
        <h1 className="page-title">Shipped</h1>
        <RefreshBar
          lastUpdated={lastUpdated}
          refreshing={refreshing}
          error={error}
          onRefresh={refresh}
        />
      </div>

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
          {filteredShipments.length} of {shippedOrders.length} shipped orders
        </p>
      </div>

      <div className={selectedShipment ? 'schedule-layout schedule-layout--open' : 'schedule-layout'}>
        <ShipmentsTable
          shipments={filteredShipments}
          selectedKey={selectedShipment?.orderkey ?? null}
          onSelect={setSelectedShipment}
          dateLabel="Shipped"
          getDate={(s) => s.ship_date}
          emptyMessage={shippedOrders.length === 0 ? 'No shipped orders yet.' : 'No shipped orders match your filters.'}
        />

        {selectedShipment && (
          <ShipmentDetails shipment={selectedShipment} onClose={() => setSelectedShipment(null)} />
        )}
      </div>
    </section>
  )
}