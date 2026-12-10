import { type Shipment } from "../api/client"

//ship status Shipped Complete 95 means the entire order has left 
//Part shipped 92 means there are parts/freight in the warehouse still, so it stays on Needs Action page. 

export function isShipped(s: Shipment) {
    return s.status === '95'
}

export function isCancelled(s: Shipment) {
    return s.status === '99'
}

//orders still in the warehouse: Needs Action page depending on their status
export function needsAction(s: Shipment) {
    return !isShipped(s) && !isCancelled(s)
}

//no carrier assigned yet 
export function noCarrier(s: Shipment) {
    return !s.carrier.trim()
}

//best known ship date for scheduling: schedule it then planned 
export function plannedShipDate(s: Shipment) {
    return s.scheduled_ship_date ?? s.planned_ship_date
}