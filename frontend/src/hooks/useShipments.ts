import { useEffect, useState } from 'react'
import { getShipments, type Shipment } from '../api/client'

//loads shipments from the backend and tracks loading/error state.
//each component that calls this gets its own state and does its own fetch.
//call refresh() to load again without clearing what's on screen.
export function useShipments() {
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [loading, setLoading] = useState(true) //first load only
  const [refreshing, setRefreshing] = useState(false) //later reloads
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false

    getShipments()
      .then((data) => {
        if (ignore) return
        setShipments(data)
        setError(null)
        setLastUpdated(new Date())
      })
      .catch(() => {
        if (ignore) return
        setError("Couldn't load shipments. Is the backend running?")
      })
      .finally(() => {
        if (ignore) return
        setLoading(false)
        setRefreshing(false)
      })

    return () => {
      ignore = true
    }
  }, [reloadCount])

  function refresh() {
    setRefreshing(true)
    setReloadCount((n) => n + 1)
  }

  return { shipments, loading, refreshing, error, lastUpdated, refresh }
}