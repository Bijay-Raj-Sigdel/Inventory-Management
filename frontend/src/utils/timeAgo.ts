export function timeAgo(dateStr?: string | null, nowMs: number = Date.now()): string {
  if (!dateStr) return 'Recently'
  const normalizedStr = dateStr.includes(' ') ? dateStr.replace(' ', 'T') : dateStr
  const dateObj = new Date(normalizedStr)
  const timeMs = dateObj.getTime()
  if (isNaN(timeMs)) return 'Recently'

  const diff = nowMs - timeMs
  const mins = Math.floor(diff / 60000)
  const hrs = Math.floor(mins / 60)
  const days = Math.floor(hrs / 24)

  if (diff < 0 || mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  if (hrs < 24) return `${hrs}h ago`
  if (days < 30) return `${days}d ago`

  return dateObj.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}
