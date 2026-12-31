import { PATHS } from '../routes/paths'

/**
 * Links from dashboard figures to the page listing the records behind them.
 * The thresholds and rules mirror SystemsSummaryView in backend/api/views.py; keep both in step.
 */
const withQuery = (path: string, params: Record<string, string>) => `${path}?${new URLSearchParams(params)}`

const INDICATOR_LINKS: Record<string, string> = {
  'TOTAL APPLICATIONS': withQuery(PATHS.SYSTEMS_INVENTORY, { tab: 'applications' }),
  'TOTAL PRODUCTION SERVERS': withQuery(PATHS.SYSTEMS_INVENTORY, { tab: 'servers', filter: 'production' }),
  'TOTAL VIRTUAL MACHINES': withQuery(PATHS.SYSTEMS_INVENTORY, { tab: 'servers', filter: 'vm' }),
  'OPERATIONAL SYSTEMS': withQuery(PATHS.SYSTEMS_INVENTORY, { filter: 'operational' }),
  'SYSTEMS WITH CRITICAL ISSUES': withQuery(PATHS.SYSTEMS_INVENTORY, { filter: 'critical' }),
  'SYSTEMS WITH WARNING STATUS': withQuery(PATHS.SYSTEMS_INVENTORY, { filter: 'warning' }),
  'BACKUP SUCCESS RATE (%)': withQuery(PATHS.BACKUP_MONITORING, { filter: 'successful' }),
  'DR SYNCHRONIZATION COMPLIANCE (%)': withQuery(PATHS.DR_BCP_MONITORING, { filter: 'synced' }),
  'SYSTEMS WITH STORAGE ABOVE 80%': withQuery(PATHS.INFRASTRUCTURE_MONITORING, { filter: 'storage' }),
  'SYSTEMS WITH RAM ABOVE 85%': withQuery(PATHS.INFRASTRUCTURE_MONITORING, { filter: 'ram' }),
  'OPEN CRITICAL INCIDENTS': withQuery(PATHS.DR_BCP_MONITORING, { filter: 'critical' }),
  'PENDING MAINTENANCE ACTIVITIES': withQuery(PATHS.LOGS, { tab: 'ALL', type: 'MAINTENANCE', status: 'OPEN' }),
  'OVERDUE ACTION ITEMS': withQuery(PATHS.DR_BCP_MONITORING, { filter: 'overdue' }),
  'DR DRILL COMPLIANCE': withQuery(PATHS.DR_BCP_MONITORING, { filter: 'drill-passed' }),
}

export const indicatorLink = (name: string) => INDICATOR_LINKS[name] ?? PATHS.SYSTEMS_INVENTORY

export const computersLink = (params: Record<string, string>) => withQuery(PATHS.COMPUTERS, params)
export const printersLink = (params: Record<string, string>) => withQuery(PATHS.PRINTERS, params)

export const CRITICAL_LOGS_LINK = withQuery(PATHS.LOGS, { tab: 'ALL', status: 'OPEN', search: 'critical' })
export const CRITICAL_RESOURCES_LINK = withQuery(PATHS.INFRASTRUCTURE_MONITORING, { filter: 'critical' })
/** Links used by the Systems Overview page. */
export const OVERVIEW_LINKS = {
  activeSystems: withQuery(PATHS.SYSTEMS_INVENTORY, { filter: 'active' }),
  inactiveSystems: withQuery(PATHS.SYSTEMS_INVENTORY, { filter: 'inactive' }),
  applications: withQuery(PATHS.SYSTEMS_INVENTORY, { tab: 'applications' }),
  servers: withQuery(PATHS.SYSTEMS_INVENTORY, { tab: 'servers' }),
  virtualServers: withQuery(PATHS.SYSTEMS_INVENTORY, { tab: 'servers', filter: 'vm' }),
  physicalServers: withQuery(PATHS.SYSTEMS_INVENTORY, { tab: 'servers', filter: 'physical' }),
  overLimit: withQuery(PATHS.INFRASTRUCTURE_MONITORING, { filter: 'over-limit' }),
  successfulBackups: withQuery(PATHS.BACKUP_MONITORING, { filter: 'latest-successful' }),
  failedBackups: withQuery(PATHS.BACKUP_MONITORING, { filter: 'latest-failed' }),
  syncedSetups: withQuery(PATHS.DR_BCP_MONITORING, { filter: 'synced' }),
  openIssues: withQuery(PATHS.DR_BCP_MONITORING, { filter: 'open-issues' }),
  overdueIssues: withQuery(PATHS.DR_BCP_MONITORING, { filter: 'past-target' }),
}

export const WARNING_RESOURCES_LINK = withQuery(PATHS.INFRASTRUCTURE_MONITORING, { filter: 'warning' })

interface Usage {
  mounted_total_bytes?: number
  mounted_used_bytes?: number
  ram_total_mb?: number
  ram_used_mb?: number
}

const ratio = (used?: number, total?: number) => (Number(total) > 0 ? Number(used) / Number(total) : 0)
const storageRatio = (usage: Usage) => ratio(usage.mounted_used_bytes, usage.mounted_total_bytes)
const ramRatio = (usage: Usage) => ratio(usage.ram_used_mb, usage.ram_total_mb)

export const resourceFilters = {
  storage: (usage: Usage) => storageRatio(usage) > 0.8,
  ram: (usage: Usage) => ramRatio(usage) > 0.85,
  'over-limit': (usage: Usage) => storageRatio(usage) > 0.8 || ramRatio(usage) > 0.85,
  warning: (usage: Usage) => storageRatio(usage) >= 0.8 || ramRatio(usage) >= 0.85,
  critical: (usage: Usage) => storageRatio(usage) >= 0.95 || ramRatio(usage) >= 0.95,
}

export const equalsIgnoreCase = (value: unknown, expected: string) =>
  String(value ?? '').toUpperCase() === expected.toUpperCase()

/** In service, whatever its health. Systems in maintenance or without a status are neither active nor inactive. */
export const isActiveStatus = (status: unknown) =>
  /^(active|healthy|operational|warning|critical)$/i.test(String(status ?? '').trim())
export const isInactiveStatus = (status: unknown) => /^inactive$/i.test(String(status ?? '').trim())

/** Not yet resolved, including issues in progress; isOpenIssue matches only the OPEN status. */
export const isUnresolvedIssue = (issue: Record<string, unknown>) => !/resolved|closed/i.test(String(issue.status))

export const isOpenIssue = (issue: Record<string, unknown>) => equalsIgnoreCase(issue.status, 'OPEN')

export const isOpenCriticalIssue = (issue: Record<string, unknown>) =>
  isOpenIssue(issue) && /critical/i.test(String(issue.description ?? ''))

/** Local calendar date as YYYY-MM-DD, optionally some days ago. */
export const isoDate = (daysAgo = 0) => {
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Reads a known filter name from the URL; anything else means no filter. */
export const parseFilter = <T extends string>(value: string | null, labels: Record<T, string>): T | null =>
  value !== null && Object.hasOwn(labels, value) ? (value as T) : null
