export type TimeRangeKey = 'All' | '1d' | '7d' | '1m' | '3m' | '6m' | '1y' | '3y' | '5y'

export const TIME_RANGE_OPTIONS: TimeRangeKey[] = [
  'All',
  '1d',
  '7d',
  '1m',
  '3m',
  '6m',
  '1y',
  '3y',
  '5y',
]

/**
 * Checks whether a date string falls within the selected relative time range
 * or custom [startDate, endDate] window.
 */
export function isWithinTimeRange(
  dateValue: string | null | undefined,
  timeRange?: string,
  startDate?: string,
  endDate?: string,
  referenceDate: Date = new Date()
): boolean {
  // If custom date range is provided
  if (startDate || endDate) {
    if (!dateValue) return false
    const normalized = dateValue.includes(' ') ? dateValue.replace(' ', 'T') : dateValue
    const itemDate = new Date(normalized)
    const itemTime = itemDate.getTime()
    if (isNaN(itemTime)) return false

    if (startDate) {
      const startTime = new Date(`${startDate}T00:00:00`).getTime()
      if (!isNaN(startTime) && itemTime < startTime) return false
    }
    if (endDate) {
      const endTime = new Date(`${endDate}T23:59:59`).getTime()
      if (!isNaN(endTime) && itemTime > endTime) return false
    }
    return true
  }

  // If no time range or 'ALL', include all
  if (!timeRange || timeRange.toLowerCase() === 'all') {
    return true
  }

  if (!dateValue) return false
  const normalized = dateValue.includes(' ') ? dateValue.replace(' ', 'T') : dateValue
  const itemDate = new Date(normalized)
  const itemTime = itemDate.getTime()
  if (isNaN(itemTime)) return false

  const nowTime = referenceDate.getTime()
  const diffMs = nowTime - itemTime
  const DAY_MS = 24 * 60 * 60 * 1000

  // Allow small margin of 5 mins for slightly future clocks
  const adjustedDiff = diffMs >= -300000 ? Math.max(0, diffMs) : diffMs

  switch (timeRange.toLowerCase()) {
    case '1d':
      return adjustedDiff >= 0 && adjustedDiff <= 1 * DAY_MS
    case '7d':
      return adjustedDiff >= 0 && adjustedDiff <= 7 * DAY_MS
    case '1m':
      return adjustedDiff >= 0 && adjustedDiff <= 30 * DAY_MS
    case '3m':
      return adjustedDiff >= 0 && adjustedDiff <= 90 * DAY_MS
    case '6m':
      return adjustedDiff >= 0 && adjustedDiff <= 180 * DAY_MS
    case '1y':
      return adjustedDiff >= 0 && adjustedDiff <= 365 * DAY_MS
    case '3y':
      return adjustedDiff >= 0 && adjustedDiff <= 3 * 365 * DAY_MS
    case '5y':
      return adjustedDiff >= 0 && adjustedDiff <= 5 * 365 * DAY_MS
    default:
      return true
  }
}

/**
 * Checks if at least one candidate date matches the filter criteria.
 */
export function matchesDateFilter(
  dates: (string | null | undefined)[],
  timeRange?: string,
  startDate?: string,
  endDate?: string
): boolean {
  if (!timeRange || timeRange.toLowerCase() === 'all') {
    if (!startDate && !endDate) return true
  }
  const validDates = dates.filter(Boolean)
  if (validDates.length === 0) return false
  return validDates.some((d) => isWithinTimeRange(d, timeRange, startDate, endDate))
}
