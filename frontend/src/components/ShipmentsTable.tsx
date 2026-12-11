import { type Shipment } from "../api/client"
import { formatDate } from "../utils/formatDate"
import { statusTone } from "../utils/statusTone"

type ShipmentsTableProps = {
    shipments: Shipment[]
    selectedKey: string | null
    onSelect: (shipment: Shipment) => void 
    dateLabel: string 
    getDate: (shipment: Shipment) => string | null
    isFlagged?: (shipment: Shipment) => boolean
    isWarning?: (shipment: Shipment) => boolean
    emptyMessage?: string
}

//the shipments table is shared by Needs Action and Shipped Pages 
//each page decides which column to show through dateLabel and getDate
export default function ShipmentsTable({shipments, selectedKey, onSelect, dateLabel, getDate,
    isFlagged, isWarning, emptyMessage = 'No shipments match your filters.'}: ShipmentsTableProps) {
    return (
        <div className="table-wrap">
            <table className="shipments-table">
                <thead>
                    <tr>
                        <th>Order #</th>
                        <th>Customer</th>
                        <th>Status</th>
                        <th>{dateLabel}</th>
                        <th>Carrier</th>
                        <th>Load ID</th>
                        <th>Warehouse</th>
                        <th>Destination</th>
                        <th className="num">Pallets</th>
                        <th className="num">Quantity</th>
                    </tr>
                </thead>
                <tbody>
                    {shipments.map((shipment) => {
                        const date = getDate(shipment)
                        //a row can be selected, flagged (red) or warning (amber), in any combination
                        const rowClasses = [
                            selectedKey === shipment.orderkey ? 'is-selected' : '',
                            isFlagged?.(shipment) ? 'is-flagged' : '',
                            isWarning?.(shipment) ? 'is-warning' : '',
                        ]
                        .filter(Boolean)
                        .join(' ')

                        return (
                            <tr
                                key={shipment.orderkey}
                                onClick={() => onSelect(shipment)}
                                className={rowClasses || undefined}
                            >
                                <td className="order-number">{shipment.order_number}</td>
                                <td>{shipment.customer || 'N/A'}</td>
                                <td>
                                    <span className={`status status--${statusTone(shipment.status)}`}>
                                        {shipment.status_label}</span>
                                </td>
                            <td>{date ? formatDate(date) : 'N/A'}</td>
                            <td>{shipment.carrier.trim() || 'N/A'}</td>
                            <td>{shipment.load_id.trim() || 'N/A'}</td>
                            <td>{shipment.warehouse || 'N/A'}</td>
                            <td>{shipment.destination || 'N/A'}</td>
                            <td className="num">{shipment.pallet_count ?? 'N/A'}</td>
                            <td className="num">{shipment.quantity?.toLocaleString() ?? 'N/A'}</td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>

            {shipments.length === 0 && (
                <p className="empty-state">{emptyMessage}</p>
            )}
        </div>
    )
}