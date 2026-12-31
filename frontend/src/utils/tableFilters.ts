import { isoDate } from './dashboardFilters'

export interface FilterChoice<T> {
  value: string
  label: string
  matches: (row: T) => boolean
}

export interface TableFilter<T> {
  key: string
  label: string
  /** The value to filter by; the dropdown lists every distinct value found in the data. */
  value?: (row: T) => unknown
  /** Names the option for rows without a value. */
  blankLabel?: string
  /** Fixed choices, such as ranges, used instead of the values found in the data. */
  choices?: FilterChoice<T>[]
}

const BLANK = '__blank__'

/** Pages show a dash for missing values, so it counts as blank here too. */
const normalize = (value: unknown) => {
  const text = String(value ?? '').trim()
  return text === '' || text === '—' ? BLANK : text.toLowerCase()
}

/** Choices offered by a filter. Values that differ only in letter case are one choice. */
export function getFilterChoices<T>(filter: TableFilter<T>, rows: T[]): FilterChoice<T>[] {
  if (filter.choices) return filter.choices
  const getValue = filter.value
  if (!getValue) return []

  const labels = new Map<string, string>()
  for (const row of rows) {
    const value = getValue(row)
    const key = normalize(value)
    if (!labels.has(key)) labels.set(key, key === BLANK ? filter.blankLabel ?? 'Not recorded' : String(value).trim())
  }
  return [...labels]
    .sort(([a, aLabel], [b, bLabel]) =>
      Number(a === BLANK) - Number(b === BLANK) || aLabel.localeCompare(bLabel, undefined, { numeric: true }))
    .map(([value, label]) => ({ value, label, matches: (row) => normalize(getValue(row)) === value }))
}

const isMissing = (value: unknown) => value === null || value === undefined || value === '' || !Number.isFinite(Number(value))

/** Usage bands matching the colours of the utilization bars: red above the limit, amber within 10 points of it. */
export const usageChoices = <T>(getPercentage: (row: T) => unknown, limit: number): FilterChoice<T>[] => {
  const band = (matches: (percentage: number) => boolean) => (row: T) => {
    const value = getPercentage(row)
    return !isMissing(value) && matches(Number(value))
  }
  return [
    { value: 'over', label: `Above ${limit}%`, matches: band((value) => value > limit) },
    { value: 'near', label: `${limit - 10}% to ${limit}%`, matches: band((value) => value >= limit - 10 && value <= limit) },
    { value: 'normal', label: `Below ${limit - 10}%`, matches: band((value) => value < limit - 10) },
    { value: 'missing', label: 'Not reported', matches: (row) => isMissing(getPercentage(row)) },
  ]
}

/** Compares a measured recovery time or data loss window with what the application requires. */
export const requirementChoices = <T>(getActual: (row: T) => unknown, getRequired: (row: T) => unknown): FilterChoice<T>[] => {
  const comparable = (row: T) => !isMissing(getActual(row)) && !isMissing(getRequired(row))
  return [
    { value: 'met', label: 'Requirement met', matches: (row) => comparable(row) && Number(getActual(row)) <= Number(getRequired(row)) },
    { value: 'missed', label: 'Requirement missed', matches: (row) => comparable(row) && Number(getActual(row)) > Number(getRequired(row)) },
    { value: 'unmeasured', label: 'Not measured', matches: (row) => !comparable(row) },
  ]
}

/** For calendar dates (YYYY-MM-DD) that fall due, such as reviews and contract expiry. */
export const dueDateChoices = <T>(getDate: (row: T) => unknown, pastLabel: string): FilterChoice<T>[] => {
  const dateOf = (row: T) => String(getDate(row) ?? '').slice(0, 10)
  const within = (days: number) => (row: T) => dateOf(row) >= isoDate() && dateOf(row) <= isoDate(-days)
  return [
    { value: 'past', label: pastLabel, matches: (row) => dateOf(row) !== '' && dateOf(row) < isoDate() },
    { value: '30', label: 'Within 30 days', matches: within(30) },
    { value: '90', label: 'Within 90 days', matches: within(90) },
    { value: 'later', label: 'After 90 days', matches: (row) => dateOf(row) > isoDate(-90) },
    { value: 'missing', label: 'Not recorded', matches: (row) => dateOf(row) === '' },
  ]
}

/** For timestamps that show how recently something was recorded. */
export const ageChoices = <T>(getTime: (row: T) => unknown): FilterChoice<T>[] => {
  const ageInDays = (row: T) => (Date.now() - Date.parse(String(getTime(row) ?? ''))) / 86_400_000
  return [
    { value: '1', label: 'Last 24 hours', matches: (row) => ageInDays(row) <= 1 },
    { value: '7', label: 'Last 7 days', matches: (row) => ageInDays(row) <= 7 },
    { value: '30', label: 'Last 30 days', matches: (row) => ageInDays(row) <= 30 },
    { value: 'older', label: 'Older than 30 days', matches: (row) => ageInDays(row) > 30 },
  ]
}

export const presenceChoices = <T>(isPresent: (row: T) => boolean, presentLabel: string, absentLabel: string): FilterChoice<T>[] => [
  { value: 'yes', label: presentLabel, matches: isPresent },
  { value: 'no', label: absentLabel, matches: (row) => !isPresent(row) },
]
