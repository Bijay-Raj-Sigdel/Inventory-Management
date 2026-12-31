import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Boxes,
  ChevronRight,
  CircleCheck,
  CircleOff,
  Clock,
  Cloud,
  Gauge,
  HardDrive,
  RefreshCw,
  Server,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react'
import { applicationApi, type ApplicationRecord } from '../api/applicationApi'
import { backupApi, type BackupRecord, type BackupRun } from '../api/backupApi'
import { drApi, type DrDrill, type DrIssue, type DrSetup, type DrStatusLog } from '../api/drApi'
import { monitoringApi, type ResourceSnapshot } from '../api/monitoringApi'
import { serverApi, type ServerRecord } from '../api/serverApi'
import { computerApi } from '../api/computerApi'
import { systemDashboardApi, type SystemIndicator } from '../api/systemDashboardApi'
import type { ApiRecord } from '../api/systemsApiUtils'
import { Button } from '../components/Button'
import { DonutChart, type DonutSegment } from '../components/DonutChart'
import { StatusBadge } from '../components/StatusBadge'
import { PATHS } from '../routes/paths'
import { indicatorLink, isActiveStatus, isInactiveStatus, isUnresolvedIssue, OVERVIEW_LINKS } from '../utils/dashboardFilters'
import { timeAgo } from '../utils/timeAgo'

const STORAGE_LIMIT = 80
const RAM_LIMIT = 85

type ComputerName = { id: number; host_name?: string; ims_code?: string }

interface SystemsData {
  applications: ApplicationRecord[]
  servers: ServerRecord[]
  computers: ComputerName[]
  snapshots: ResourceSnapshot[]
  policies: BackupRecord[]
  runs: BackupRun[]
  setups: DrSetup[]
  statusLogs: DrStatusLog[]
  drills: DrDrill[]
  issues: DrIssue[]
  indicators: SystemIndicator[]
}

type Source = keyof SystemsData

const emptyData: SystemsData = {
  applications: [], servers: [], computers: [], snapshots: [], policies: [],
  runs: [], setups: [], statusLogs: [], drills: [], issues: [], indicators: [],
}

const sourceLabels: Record<Source, string> = {
  applications: 'applications',
  servers: 'servers',
  computers: 'computers',
  snapshots: 'resource snapshots',
  policies: 'backup policies',
  runs: 'backup runs',
  setups: 'DR setups',
  statusLogs: 'DR status logs',
  drills: 'DR drills',
  issues: 'DR issues',
  indicators: 'dashboard indicators',
}

const upper = (value: unknown) => String(value ?? '').trim().toUpperCase()
const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** Maps each parent id to its most recent child record. */
function latestBy<T extends ApiRecord>(records: T[], parentOf: (record: T) => string, dateField: string) {
  const latest = new Map<string, T>()
  for (const record of records) {
    const parent = parentOf(record)
    const current = latest.get(parent)
    if (!current || String(record[dateField]) > String(current[dateField])) latest.set(parent, record)
  }
  return latest
}

function LiveClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-100 dark:border-zinc-800 bg-violet-50/60 dark:bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:text-zinc-300">
      <Clock className="h-3 w-3 text-violet-500 dark:text-zinc-400" />
      <span>{now.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</span>
      <span className="opacity-40">|</span>
      <span className="font-mono text-violet-800 dark:text-zinc-200">{now.toLocaleTimeString('en-US')}</span>
    </span>
  )
}

function AlertCard({ to, icon: Icon, title, detail }: { to: string; icon: LucideIcon; title: string; detail: string }) {
  return (
    <Link
      to={to}
      className="group flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 transition-all duration-200 hover:border-red-300 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-100 transition-transform group-hover:scale-105 dark:bg-rose-500/10">
          <Icon className="h-4 w-4 text-red-600 dark:text-rose-400" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-red-800 group-hover:underline dark:text-zinc-200">{title}</p>
          <p className="mt-0.5 truncate text-xs text-red-600 dark:text-zinc-400">{detail}</p>
        </div>
      </div>
      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-red-400 transition-transform group-hover:translate-x-0.5 dark:text-zinc-400" />
    </Link>
  )
}

interface PanelProps {
  title: string
  subtitle: string
  icon: LucideIcon
  iconBg: string
  to: string
  isLoading: boolean
  /** Shown instead of the content when there is nothing to display. */
  message?: string | null
  children: ReactNode
}

function Panel({ title, subtitle, icon: Icon, iconBg, to, isLoading, message, children }: PanelProps) {
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg dark:bg-zinc-800 dark:text-zinc-300 ${iconBg}`}>
            <Icon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">{title}</h2>
            <p className="text-xs text-gray-500 dark:text-zinc-400">{subtitle}</p>
          </div>
        </div>
        <Link
          to={to}
          aria-label={`Open ${title}`}
          className="flex shrink-0 items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-zinc-300"
        >
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-gray-50 dark:bg-zinc-800/50" />
          ))}
        </div>
      ) : message ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-gray-400 dark:text-zinc-500">
          <Icon className="mb-2 h-8 w-8 opacity-40" />
          <p className="text-sm">{message}</p>
        </div>
      ) : (
        children
      )}
    </section>
  )
}

function Usage({ value, limit }: { value?: number | null; limit: number }) {
  if (value === null || value === undefined) return <span className="text-xs text-gray-400 dark:text-zinc-500">—</span>
  const pct = Math.max(0, Math.min(100, Number(value)))
  const color = pct > limit ? 'bg-red-500' : pct >= limit - 10 ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-16 overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-medium tabular-nums ${pct > limit ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-zinc-300'}`}>
        {pct.toFixed(0)}%
      </span>
    </div>
  )
}

function PanelTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 dark:border-zinc-800">
            {headers.map((header) => (
              <th key={header} className="pb-2 pr-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 dark:divide-zinc-800/60">{children}</tbody>
      </table>
    </div>
  )
}

const rowClass = 'transition-colors hover:bg-gray-50/80 dark:hover:bg-zinc-800/30'
const nameClass = 'block max-w-[160px] truncate text-xs font-medium text-gray-800 dark:text-zinc-200'
const badgeClass = '!px-2 !py-0.5 !text-[10px] whitespace-nowrap'

export default function SystemsOverview() {
  const navigate = useNavigate()
  const [data, setData] = useState<SystemsData>(emptyData)
  const [failed, setFailed] = useState<Source[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadedAt, setLoadedAt] = useState(() => Date.now())

  const loadData = useCallback(async () => {
    setIsLoading(true)
    const failures: Source[] = []
    // One failing service should not hide the others, but it must not look like "zero" either.
    const fetchList = async <T,>(source: Source, request: Promise<T[]>): Promise<T[]> => {
      try {
        const result = await request
        return Array.isArray(result) ? result : []
      } catch (err) {
        console.error(err)
        failures.push(source)
        return []
      }
    }
    const [applications, servers, computers, snapshots, policies, runs, setups, statusLogs, drills, issues, indicators] = await Promise.all([
      fetchList('applications', applicationApi.list()),
      fetchList('servers', serverApi.list()),
      fetchList<ComputerName>('computers', computerApi.list()),
      fetchList('snapshots', monitoringApi.list()),
      fetchList('policies', backupApi.records()),
      fetchList('runs', backupApi.runs()),
      fetchList('setups', drApi.setups()),
      fetchList('statusLogs', drApi.statusLogs()),
      fetchList('drills', drApi.drills()),
      fetchList('issues', drApi.issues()),
      fetchList('indicators', systemDashboardApi.summary().then((summary) => summary.indicators)),
    ])
    setData({ applications, servers, computers, snapshots, policies, runs, setups, statusLogs, drills, issues, indicators })
    setFailed(failures)
    setLoadedAt(Date.now())
    setIsLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData()
  }, [loadData])

  const names = useMemo(() => {
    const applications = new Map(data.applications.map((app) => [String(app.id), app.name || `Application #${app.id}`]))
    const servers = new Map(data.servers.map((server) => [String(server.id), server.name || server.ims_code || `Server #${server.id}`]))
    const computers = new Map(data.computers.map((pc) => [String(pc.id), pc.host_name || pc.ims_code || `Computer #${pc.id}`]))
    return {
      application: (id: unknown) => applications.get(String(id)) ?? `Application #${id}`,
      target: (snapshot: ResourceSnapshot) =>
        snapshot.server
          ? servers.get(String(snapshot.server)) ?? `Server #${snapshot.server}`
          : computers.get(String(snapshot.computer)) ?? `Computer #${snapshot.computer}`,
    }
  }, [data.applications, data.servers, data.computers])

  const unavailable = (...sources: Source[]) => sources.some((source) => failed.includes(source))

  /* ── System Overview ── */
  const activeServers = data.servers.filter((server) => /^(active|healthy|operational)$/i.test(String(server.status))).length
  // A system is an application or a server. Those in maintenance or without a status are neither active nor inactive.
  const applicationStatuses = data.applications.map((app) => upper(app.system_status))
  const serverStatuses = data.servers.map((server) => upper(server.status))
  const activeAppCount = applicationStatuses.filter(isActiveStatus).length
  const activeServerCount = serverStatuses.filter(isActiveStatus).length
  const activeSystems = activeAppCount + activeServerCount
  const inactiveSystems = [...applicationStatuses, ...serverStatuses].filter(isInactiveStatus).length
  const unclassifiedSystems = data.applications.length + data.servers.length - activeSystems - inactiveSystems
  const criticalApps = data.applications.filter((app) => upper(app.business_criticality) === 'CRITICAL').length
  const vmCount = data.servers.filter((server) => upper(server.server_type) === 'VM').length
  const physicalCount = data.servers.filter((server) => upper(server.server_type) === 'PHYSICAL').length
  const otherCount = data.servers.length - vmCount - physicalCount

  const serverTypes: DonutSegment[] = [
    { id: 'vm', label: 'Virtual', value: vmCount, color: '#3B82F6', gradientFrom: '#60A5FA', gradientTo: '#2563EB', icon: Cloud, to: OVERVIEW_LINKS.virtualServers },
    { id: 'physical', label: 'Physical', value: physicalCount, color: '#A855F7', gradientFrom: '#C084FC', gradientTo: '#9333EA', icon: Server, to: OVERVIEW_LINKS.physicalServers },
    ...(otherCount > 0
      ? [{ id: 'other', label: 'Other', value: otherCount, color: '#9CA3AF', gradientFrom: '#D1D5DB', gradientTo: '#6B7280', icon: Boxes }]
      : []),
  ]

  /* ── Infrastructure Monitoring ── */
  const monitored = useMemo(() => {
    const latest = latestBy(
      data.snapshots,
      (snapshot) => (snapshot.server ? `server:${snapshot.server}` : `computer:${snapshot.computer}`),
      'collected_at'
    )
    return [...latest.entries()]
      .map(([key, snapshot]) => {
        const ram = Number(snapshot.ram_utilization_pct ?? 0)
        const storage = Number(snapshot.storage_utilization_pct ?? 0)
        return {
          key,
          snapshot,
          name: names.target(snapshot),
          peak: Math.max(ram, storage),
          overLimit: ram > RAM_LIMIT || storage > STORAGE_LIMIT,
        }
      })
      .sort((a, b) => Number(b.overLimit) - Number(a.overLimit) || b.peak - a.peak)
  }, [data.snapshots, names])
  const overLimit = monitored.filter((system) => system.overLimit)

  /* ── Backup Monitoring ── */
  const backups = useMemo(() => {
    const latest = latestBy(data.runs, (run) => String(run.backup_record), 'started_at')
    return data.policies.map((policy) => ({
      name: names.application(policy.application),
      status: upper(latest.get(String(policy.id))?.status),
    }))
  }, [data.policies, data.runs, names])
  const countBackups = (...statuses: string[]) => backups.filter((backup) => statuses.includes(backup.status)).length
  const failedBackups = backups.filter((backup) => ['FAILED', 'FAIL'].includes(backup.status))
  const successfulBackups = countBackups('SUCCESS')
  const warningBackups = countBackups('WARNING')
  const neverRun = countBackups('')
  const otherBackups = backups.length - successfulBackups - warningBackups - failedBackups.length - neverRun

  const backupOutcomes = [
    { status: 'SUCCESS', label: 'Success', count: successfulBackups, color: 'bg-emerald-500' },
    { status: 'WARNING', label: 'Warning', count: warningBackups, color: 'bg-amber-500' },
    { status: 'FAIL', label: 'Failed', count: failedBackups.length, color: 'bg-red-500' },
    { status: 'INACTIVE', label: 'No runs yet', count: neverRun, color: 'bg-gray-400' },
    ...(otherBackups > 0 ? [{ status: 'INACTIVE', label: 'Other', count: otherBackups, color: 'bg-gray-400' }] : []),
  ]

  /* ── DR / BCP Monitoring ── */
  const drRows = useMemo(() => {
    const latestLogs = latestBy(data.statusLogs, (log) => String(log.dr_setup), 'checked_at')
    const latestDrills = latestBy(data.drills, (drill) => String(drill.dr_setup), 'drill_date')
    return data.setups.map((setup) => {
      const log = latestLogs.get(String(setup.id))
      return {
        id: setup.id,
        name: names.application(setup.application),
        sync: upper(log?.sync_status),
        readiness: upper(log?.failover_readiness),
        drill: upper(latestDrills.get(String(setup.id))?.result),
      }
    })
  }, [data.setups, data.statusLogs, data.drills, names])
  const syncedSetups = drRows.filter((row) => row.sync === 'SYNCED').length
  const readySetups = drRows.filter((row) => row.readiness === 'READY').length
  const openIssues = data.issues.filter(isUnresolvedIssue)
  const today = new Date(loadedAt).toLocaleDateString('en-CA') // YYYY-MM-DD, as the API returns it
  const overdueIssues = openIssues.filter((issue) => issue.target_resolution_date && String(issue.target_resolution_date) < today)

  /* ── Dashboard Indicators ── */
  const loadedDate = new Date(loadedAt)
  const monthStart = Date.UTC(loadedDate.getUTCFullYear(), loadedDate.getUTCMonth(), 1)
  const previousMonthStart = Date.UTC(loadedDate.getUTCFullYear(), loadedDate.getUTCMonth() - 1, 1)
  const runTimes = data.runs.map((run) => new Date(String(run.started_at)).getTime())
  const hasRunsThisMonth = runTimes.some((time) => time >= monthStart)
  const hasRunsLastMonth = runTimes.some((time) => time >= previousMonthStart && time < monthStart)
  const indicators = data.indicators.map((indicator) => {
    const isRate = indicator.name.includes('(%)') || indicator.name.includes('COMPLIANCE')
    const isBackup = indicator.name.startsWith('BACKUP')
    // The service reports 0% when there is nothing to measure, which would read as a failure.
    const noSetups = !unavailable('setups') && data.setups.length === 0
    const noCurrent = isRate && (isBackup ? !unavailable('runs') && !hasRunsThisMonth : noSetups)
    // Counts have no stored history: the service repeats the current value, so only rates have a real previous month.
    const noPrevious = !isRate || (isBackup ? !unavailable('runs') && !hasRunsLastMonth : noSetups)
    const format = (value: number | string) => `${value.toLocaleString()}${isRate ? '%' : ''}`
    return {
      name: indicator.name,
      remarks: indicator.remarks,
      current: noCurrent ? '—' : format(indicator.current_value),
      previous: noPrevious ? '—' : format(indicator.previous_month),
      status: noCurrent ? 'INACTIVE' : indicator.status,
      statusLabel: noCurrent ? 'No data' : undefined,
    }
  })

  /* ── Recent Activity ── */
  const recentActivity = useMemo(() => {
    const policyNames = new Map(data.policies.map((policy) => [String(policy.id), names.application(policy.application)]))
    const setupNames = new Map(data.setups.map((setup) => [String(setup.id), names.application(setup.application)]))
    return [
      ...data.snapshots.map((snapshot) => ({
        key: `snapshot-${snapshot.id}`, kind: 'Resource snapshot', icon: Activity, path: PATHS.INFRASTRUCTURE_MONITORING,
        name: names.target(snapshot), status: '', date: String(snapshot.collected_at ?? ''),
      })),
      ...data.runs.map((run) => ({
        key: `run-${run.id}`, kind: 'Backup run', icon: HardDrive, path: PATHS.BACKUP_MONITORING,
        name: policyNames.get(String(run.backup_record)) ?? `Policy #${run.backup_record}`, status: upper(run.status), date: String(run.started_at ?? ''),
      })),
      ...data.statusLogs.map((log) => ({
        key: `log-${log.id}`, kind: 'DR check', icon: ShieldAlert, path: PATHS.DR_BCP_MONITORING,
        name: setupNames.get(String(log.dr_setup)) ?? `DR setup #${log.dr_setup}`, status: upper(log.sync_status), date: String(log.checked_at ?? ''),
      })),
    ]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6)
  }, [data, names])

  /* ── Values that depend on a failed request are shown as unavailable, never as zero ── */
  const show = (value: string | number, ...sources: Source[]) =>
    isLoading ? '…' : unavailable(...sources) ? '—' : value.toLocaleString()
  const panelMessage = (isEmpty: boolean, emptyText: string, ...sources: Source[]) =>
    unavailable(...sources) ? 'This data could not be loaded' : isEmpty ? emptyText : null

  const cards = [
    {
      title: 'Total Active Systems',
      to: OVERVIEW_LINKS.activeSystems,
      subtitle: 'Applications & servers in service',
      value: show(activeSystems, 'applications', 'servers'),
      icon: CircleCheck,
      iconBg: 'bg-emerald-50 dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400',
      footerLeft: 'Applications / servers',
      footerRight: show(`${activeAppCount} / ${activeServerCount}`, 'applications', 'servers'),
      dot: 'bg-emerald-500',
    },
    {
      title: 'Total Inactive Systems',
      to: OVERVIEW_LINKS.inactiveSystems,
      subtitle: 'Applications & servers marked inactive',
      value: show(inactiveSystems, 'applications', 'servers'),
      icon: CircleOff,
      iconBg: 'bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300',
      footerLeft: 'Maintenance or no status',
      footerRight: show(unclassifiedSystems, 'applications', 'servers'),
      dot: 'bg-gray-400',
    },
    {
      title: 'Applications',
      to: OVERVIEW_LINKS.applications,
      subtitle: 'Registered business systems',
      value: show(data.applications.length, 'applications'),
      icon: Boxes,
      iconBg: 'bg-purple-50 dark:bg-zinc-800 text-[#7C3AED] dark:text-zinc-200',
      footerLeft: 'Business critical',
      footerRight: show(criticalApps, 'applications'),
      dot: 'bg-purple-500',
    },
    {
      title: 'Servers',
      to: OVERVIEW_LINKS.servers,
      subtitle: 'Physical & virtual servers',
      value: show(data.servers.length, 'servers'),
      icon: Server,
      iconBg: 'bg-blue-50 dark:bg-zinc-800 text-blue-600 dark:text-blue-400',
      footerLeft: 'Operational',
      footerRight: show(activeServers, 'servers'),
      dot: 'bg-blue-500',
    },
    {
      title: 'Monitored Systems',
      to: PATHS.INFRASTRUCTURE_MONITORING,
      subtitle: 'Systems with a resource snapshot',
      value: show(monitored.length, 'snapshots'),
      icon: Activity,
      iconBg: 'bg-sky-50 dark:bg-zinc-800 text-sky-600 dark:text-sky-400',
      footerLeft: 'Over RAM or storage limit',
      footerRight: show(overLimit.length, 'snapshots'),
      dot: overLimit.length > 0 ? 'bg-red-500' : 'bg-sky-500',
    },
    {
      title: 'Backup Health',
      to: OVERVIEW_LINKS.successfulBackups,
      subtitle: 'Policies whose latest run succeeded',
      value: show(backups.length ? `${percent(successfulBackups, backups.length)}%` : '—', 'policies', 'runs'),
      icon: HardDrive,
      iconBg: 'bg-emerald-50 dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400',
      footerLeft: 'Successful policies',
      footerRight: show(`${successfulBackups} of ${backups.length}`, 'policies', 'runs'),
      dot: failedBackups.length > 0 ? 'bg-red-500' : 'bg-emerald-500',
    },
    {
      title: 'DR Synchronization',
      to: OVERVIEW_LINKS.syncedSetups,
      subtitle: 'DR setups currently in sync',
      value: show(drRows.length ? `${percent(syncedSetups, drRows.length)}%` : '—', 'setups', 'statusLogs'),
      icon: RefreshCw,
      iconBg: 'bg-indigo-50 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400',
      footerLeft: 'Ready for failover',
      footerRight: show(`${readySetups} of ${drRows.length}`, 'setups', 'statusLogs'),
      dot: 'bg-indigo-500',
    },
    {
      title: 'Open DR Issues',
      to: OVERVIEW_LINKS.openIssues,
      subtitle: 'Issues not yet resolved',
      value: show(openIssues.length, 'issues'),
      icon: ShieldAlert,
      iconBg: 'bg-amber-50 dark:bg-zinc-800 text-amber-600 dark:text-amber-400',
      footerLeft: 'Past target date',
      footerRight: show(overdueIssues.length, 'issues'),
      dot: overdueIssues.length > 0 ? 'bg-red-500' : 'bg-amber-500',
    },
  ]

  const hasAlerts = overLimit.length > 0 || failedBackups.length > 0 || overdueIssues.length > 0

  return (
    <div className="space-y-6 pb-6">
      {/* ── Header Bar ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-3xl">Systems Overview</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-gray-500 dark:text-zinc-400">Systems, infrastructure, backup and DR at a glance</p>
            <span className="text-gray-300 dark:text-zinc-700">·</span>
            <LiveClock />
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadData} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {!isLoading && failed.length > 0 && (
        <div role="alert" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Could not load {failed.map((source) => sourceLabels[source]).join(', ')}. Use Refresh to try again.</span>
        </div>
      )}

      {/* ── Attention Alerts ── */}
      {!isLoading && hasAlerts && (
        <div className="grid grid-cols-3 gap-3 animate-fade-in-up">
          {overLimit.length > 0 && (
            <AlertCard
              to={OVERVIEW_LINKS.overLimit}
              icon={Activity}
              title={`${plural(overLimit.length, 'System')} Over Limit`}
              detail={overLimit.map((system) => system.name).join(', ')}
            />
          )}
          {failedBackups.length > 0 && (
            <AlertCard
              to={OVERVIEW_LINKS.failedBackups}
              icon={HardDrive}
              title={`${plural(failedBackups.length, 'Failed Backup')}`}
              detail={failedBackups.map((backup) => backup.name).join(', ')}
            />
          )}
          {overdueIssues.length > 0 && (
            <AlertCard
              to={OVERVIEW_LINKS.overdueIssues}
              icon={ShieldAlert}
              title={`${plural(overdueIssues.length, 'Overdue DR Issue')}`}
              detail={overdueIssues.map((issue) => String(issue.description)).join(', ')}
            />
          )}
        </div>
      )}

      {/* ── Metric Cards ── */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group flex flex-col justify-between rounded-2xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-5 shadow-2xs transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg dark:hover:border-zinc-700"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">{card.title}</span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconBg}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="my-3">
                <span className="text-3xl font-bold text-gray-900 dark:text-zinc-100">{card.value}</span>
                <p className="mt-0.5 text-xs text-gray-400 dark:text-zinc-500">{card.subtitle}</p>
              </div>
              <div className="flex items-center justify-between border-t border-gray-50 pt-2.5 text-xs dark:border-zinc-800/60">
                <div className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-zinc-300">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${card.dot}`} />
                  <span>{card.footerLeft}</span>
                </div>
                <span className="font-normal text-gray-400 dark:text-zinc-500">{card.footerRight}</span>
              </div>
            </Link>
          )
        })}
      </div>

      {/* ── Dashboard Indicators ── */}
      <section className="rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 dark:bg-zinc-800 text-violet-600 dark:text-zinc-300">
            <Gauge className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">Dashboard Indicators</h2>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Previous month is shown where past records exist</p>
          </div>
        </div>
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(14)].map((_, i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-gray-50 dark:bg-zinc-800/50" />
            ))}
          </div>
        ) : indicators.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-400 dark:text-zinc-500">
            {panelMessage(true, 'No indicators available', 'indicators')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-190 text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 dark:border-zinc-800">
                  {['Dashboard Indicator', 'Current Value', 'Previous Month', 'Status', 'Remarks'].map((header) => (
                    <th key={header} scope="col" className="whitespace-nowrap py-2.5 pr-4 font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/60">
                {indicators.map((indicator) => (
                  <tr key={indicator.name} onClick={() => navigate(indicatorLink(indicator.name))} className={`group cursor-pointer ${rowClass}`}>
                    <th scope="row" className="py-2.5 pr-4 font-semibold text-gray-800 dark:text-zinc-200">
                      <Link to={indicatorLink(indicator.name)} onClick={(event) => event.stopPropagation()} className="group-hover:underline">{indicator.name}</Link>
                    </th>
                    <td className="py-2.5 pr-4 text-sm font-bold tabular-nums text-gray-900 dark:text-zinc-100">{indicator.current}</td>
                    <td className="py-2.5 pr-4 text-sm tabular-nums text-gray-500 dark:text-zinc-400">{indicator.previous}</td>
                    <td className="py-2.5 pr-4"><StatusBadge status={indicator.status} label={indicator.statusLabel} className={badgeClass} /></td>
                    <td className="py-2.5 text-gray-500 dark:text-zinc-400">{indicator.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── The four areas ── */}
      <div className="grid grid-cols-2 gap-6">
        <Panel
          title="System Overview"
          subtitle="Servers by type"
          icon={Server}
          iconBg="bg-blue-50 text-blue-600"
          to={PATHS.SYSTEMS_INVENTORY}
          isLoading={isLoading}
          message={panelMessage(data.servers.length === 0, 'No servers registered', 'servers')}
        >
          <DonutChart data={serverTypes} totalLabel="Total Servers" centerValue={data.servers.length} />
        </Panel>

        <Panel
          title="Infrastructure Monitoring"
          subtitle={`Highest usage first · limits: RAM ${RAM_LIMIT}%, storage ${STORAGE_LIMIT}%`}
          icon={Activity}
          iconBg="bg-sky-50 text-sky-600"
          to={PATHS.INFRASTRUCTURE_MONITORING}
          isLoading={isLoading}
          message={panelMessage(monitored.length === 0, 'No resource snapshots recorded', 'snapshots')}
        >
          <PanelTable headers={['System', 'RAM', 'Storage']}>
            {monitored.slice(0, 8).map((system) => (
              <tr key={system.key} className={rowClass}>
                <td className="py-2.5 pr-3"><span className={nameClass} title={system.name}>{system.name}</span></td>
                <td className="py-2.5 pr-3"><Usage value={system.snapshot.ram_utilization_pct} limit={RAM_LIMIT} /></td>
                <td className="py-2.5 pr-3"><Usage value={system.snapshot.storage_utilization_pct} limit={STORAGE_LIMIT} /></td>
              </tr>
            ))}
          </PanelTable>
        </Panel>

        <Panel
          title="Backup Monitoring"
          subtitle="Latest run of each backup policy"
          icon={HardDrive}
          iconBg="bg-emerald-50 text-emerald-600"
          to={PATHS.BACKUP_MONITORING}
          isLoading={isLoading}
          message={panelMessage(backups.length === 0, 'No backup policies defined', 'policies', 'runs')}
        >
          <div className="flex flex-1 flex-col justify-around space-y-4">
            {backupOutcomes.map((outcome) => {
              const pct = percent(outcome.count, backups.length)
              return (
                <div key={outcome.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <StatusBadge status={outcome.status} label={outcome.label} />
                    <span className="font-semibold text-gray-900 dark:text-zinc-200">
                      {outcome.count} <span className="font-normal text-gray-400 dark:text-zinc-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800">
                    <div className={`h-full rounded-full ${outcome.color} transition-all duration-300`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>

        <Panel
          title="DR / BCP Monitoring"
          subtitle="Latest check and drill per DR setup"
          icon={ShieldAlert}
          iconBg="bg-rose-50 text-rose-600"
          to={PATHS.DR_BCP_MONITORING}
          isLoading={isLoading}
          message={panelMessage(drRows.length === 0, 'No DR setups defined', 'setups', 'statusLogs', 'drills')}
        >
          <PanelTable headers={['Application', 'Sync', 'Failover', 'Drill']}>
            {drRows.map((row) => (
              <tr key={row.id} className={rowClass}>
                <td className="py-2.5 pr-3"><span className={nameClass} title={row.name}>{row.name}</span></td>
                <td className="py-2.5 pr-3"><StatusBadge status={row.sync === 'SYNCED' ? 'HEALTHY' : row.sync} label={row.sync === 'SYNCED' ? 'Synced' : undefined} className={badgeClass} /></td>
                <td className="py-2.5 pr-3">
                  <StatusBadge
                    status={row.readiness === 'READY' ? 'HEALTHY' : row.readiness === 'NOT_READY' ? 'CRITICAL' : row.readiness}
                    label={row.readiness === 'READY' ? 'Ready' : row.readiness === 'NOT_READY' ? 'Not ready' : undefined}
                    className={badgeClass}
                  />
                </td>
                <td className="py-2.5 pr-3"><StatusBadge status={row.drill} className={badgeClass} /></td>
              </tr>
            ))}
          </PanelTable>
        </Panel>
      </div>

      {/* ── Recent Activity ── */}
      <section className="rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
        <div className="mb-5 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 dark:bg-zinc-800 text-violet-600 dark:text-zinc-300">
            <Clock className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">Recent Activity</h2>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Latest snapshots, backup runs and DR checks</p>
          </div>
        </div>
        {isLoading ? (
          <div className="grid grid-cols-3 gap-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-50 dark:bg-zinc-800/50" />
            ))}
          </div>
        ) : recentActivity.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-gray-400 dark:text-zinc-500">
            <Clock className="mb-2 h-8 w-8 opacity-40" />
            <p className="text-sm">No recent activity found</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {recentActivity.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className="group flex items-center gap-3 rounded-xl border border-gray-50 dark:border-zinc-800/70 bg-gray-50/50 dark:bg-zinc-900/50 p-3 transition-all duration-200 hover:border-gray-200 hover:bg-gray-100/70 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/60"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 dark:bg-zinc-800 text-violet-600 dark:text-zinc-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-gray-800 dark:text-zinc-200">{item.name}</p>
                      {item.status && (
                        <StatusBadge
                          status={item.status === 'SYNCED' ? 'HEALTHY' : item.status === 'FAILED' ? 'FAIL' : item.status}
                          label={item.status === 'SYNCED' ? 'Synced' : item.status === 'FAILED' ? 'Failed' : undefined}
                          className={`shrink-0 ${badgeClass}`}
                        />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-gray-400 dark:text-zinc-500">
                      {item.kind} · {timeAgo(item.date, loadedAt)}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
