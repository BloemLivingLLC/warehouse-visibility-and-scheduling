type RefreshBarProps = {
  lastUpdated: Date | null
  refreshing: boolean
  error: string | null
  onRefresh: () => void
}

//"Updated 2:14 PM  [Refresh]" — shows the error instead of the time if the last load failed
export default function RefreshBar({ lastUpdated, refreshing, error, onRefresh }: RefreshBarProps) {
  return (
    <div className="refresh-bar">
      {error ? (
        <span className="refresh-bar__error">{error}</span>
      ) : (
        lastUpdated && (
          <span>
            Updated {lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </span>
        )
      )}
      <button type="button" className="refresh-button" onClick={onRefresh} disabled={refreshing}>
        {refreshing ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>
  )
}