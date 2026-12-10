import { useEffect, useState } from 'react'
import { ApiError, getShipment, type Shipment } from '../api/client'

//loads one shipment by its order key, and loads again whenever the key changes
export function useShipment(orderkey: string | undefined) {
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(Boolean(orderkey))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!orderkey) return

    //if the key changes before this request finishes, ignore its late answer
    let ignore = false
    setShipment(null)
    setLoading(true)
    setError(null)

    getShipment(orderkey)
      .then((data) => {
        if (ignore) return
        setShipment(data)
        setLoading(false)
      })
      .catch((err) => {
        if (ignore) return
        setError(
          err instanceof ApiError && err.status === 404
            ? `Order ${orderkey} wasn't found.`
            : "Couldn't load this order. Is the backend running?",
        )
        setLoading(false)
      })

    return () => {
      ignore = true
    }
  }, [orderkey])

  return { shipment, loading, error }
}