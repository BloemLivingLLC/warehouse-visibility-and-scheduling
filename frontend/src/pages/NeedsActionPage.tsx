import { useState } from 'react'
import { type Shipment } from '../api/client'
import ShipmentDetails from '../components/ShipmentDetails'
import ShipmentsTable from '../components/ShipmentsTable'
import { useShipments } from '../hooks/useShipments'
import { needsAction, noCarrier } from '../utils/shipmentStage'
import RefreshBar from '../components/RefreshBar'

//due date has passed and the order still hasn't shipped
//today's date as YYYY-MM-DD in local time, to compare against due dates
function todayString() {
  const d = new Date()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

//due date is before today and the order still hasn't shipped
function isOverdue(s: Shipment) {
  return s.delivery_date !== null && s.delivery_date.slice(0, 10) < todayString()
}

//due today: not late yet, but it needs to go out
function isDueToday(s: Shipment) {
  return s.delivery_date !== null && s.delivery_date.slice(0, 10) === todayString()
}

export default function NeedsActionPage() {
  const { shipments, loading, refreshing, error, lastUpdated, refresh } = useShipments()
  const [warehouseFilter, setWarehouseFilter] = useState('All')
  const [customerFilter, setCustomerFilter] = useState('All')
  const [dueFrom, setDueFrom] = useState('')
  const [dueTo, setDueTo] = useState('')
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null)

  if (loading) return <p>Loading orders…</p>
  if (error && !lastUpdated) return <p>{error}</p>

  //only orders still in the warehouse
  const openOrders = shipments.filter(needsAction)

  //dropdown options come from the open orders, so every choice has results
  const warehouseOptions = Array.from(new Set(openOrders.map((s) => s.warehouse))).filter(Boolean).sort()
  const customerOptions = Array.from(new Set(openOrders.map((s) => s.customer))).filter(Boolean).sort()

  const visibleOrders = openOrders
    .filter((s) => {
      //"2022-01-03T05:00:00..." -> "2022-01-03", the same format a date input gives
      const due = s.delivery_date?.slice(0, 10) ?? ''
      const matchesWarehouse = warehouseFilter === 'All' || s.warehouse === warehouseFilter
      const matchesCustomer = customerFilter === 'All' || s.customer === customerFilter
      const matchesFrom = !dueFrom || (due !== '' && due >= dueFrom)
      const matchesTo = !dueTo || (due !== '' && due <= dueTo)
      return matchesWarehouse && matchesCustomer && matchesFrom && matchesTo
    })
    //earliest due date first; orders without a due date go last
    .sort((a, b) => (a.delivery_date ?? '9999').localeCompare(b.delivery_date ?? '9999'))

  const overdueCount = visibleOrders.filter(isOverdue).length
  const dueTodayCount = visibleOrders.filter(isDueToday).length
  const noCarrierCount = visibleOrders.filter(noCarrier).length

  return (
    <section>
      <div className="page-header">
        <h1 className="page-title">Needs Action</h1>
        <RefreshBar
          lastUpdated={lastUpdated}
          refreshing={refreshing}
          error={error}
          onRefresh={refresh}
        />
      </div>

      <div className="toolbar">
        <select
          className="filter-select"
          value={warehouseFilter}
          onChange={(e) => setWarehouseFilter(e.target.value)}
        >
          <option value="All">All warehouses</option>
          {warehouseOptions.map((warehouse) => (
            <option key={warehouse} value={warehouse}>
              {warehouse}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={customerFilter}
          onChange={(e) => setCustomerFilter(e.target.value)}
        >
          <option value="All">All customers</option>
          {customerOptions.map((customer) => (
            <option key={customer} value={customer}>
              {customer}
            </option>
          ))}
        </select>

        <label className="date-filter">
          Due from
          <input
            className="filter-select"
            type="date"
            value={dueFrom}
            onChange={(e) => setDueFrom(e.target.value)}
          />
        </label>

        <label className="date-filter">
          to
          <input
            className="filter-select"
            type="date"
            value={dueTo}
            onChange={(e) => setDueTo(e.target.value)}
          />
        </label>

        <p className="result-count">
          {visibleOrders.length} open · {overdueCount} overdue · {dueTodayCount} due today ·{' '}
          {noCarrierCount} without carrier
        </p>
      </div>

      <div className={selectedShipment ? 'schedule-layout schedule-layout--open' : 'schedule-layout'}>
        <ShipmentsTable
          shipments={visibleOrders}
          selectedKey={selectedShipment?.orderkey ?? null}
          onSelect={setSelectedShipment}
          dateLabel="Due"
          getDate={(s) => s.delivery_date}
          isFlagged={isOverdue}
          isWarning={isDueToday}
          emptyMessage={openOrders.length === 0 ? 'No open orders. Everything has shipped.' : 'No orders match your filters.'}
        />

        {selectedShipment && (
          <ShipmentDetails shipment={selectedShipment} onClose={() => setSelectedShipment(null)} />
        )}
      </div>
    </section>
  )
}