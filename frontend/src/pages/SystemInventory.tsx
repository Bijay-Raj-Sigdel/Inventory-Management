import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Server, Boxes, Pencil, Plus } from 'lucide-react'
import { applicationApi, type ApplicationPayload, type ApplicationRecord } from '../api/applicationApi'
import { backupApi } from '../api/backupApi'
import { dataCenterApi } from '../api/dataCenterApi'
import { departmentService } from '../api/department'
import { drApi } from '../api/drApi'
import { monitoringApi } from '../api/monitoringApi'
import { serverApi, type ServerPayload } from '../api/serverApi'
import { staffApi } from '../api/staffApi'
import type { ApiRecord } from '../api/systemsApiUtils'
import { AutofillSuggestions } from '../components/AutofillSuggestions'
import { Button } from '../components/Button'
import { DashboardFilterBanner } from '../components/DashboardFilterBanner'
import { Input } from '../components/Input'
import { Modal } from '../components/Modal'
import { OperationalTable } from '../components/OperationalTable'
import { Select } from '../components/Select'
import { StatusBadge } from '../components/StatusBadge'
import type { Column } from '../components/Table'
import { useAuth } from '../context/AuthContext'
import { extractApiError, isItDepartmentStaff } from '../utils/accessControl'
import { normalizeText, type AutofillCandidate } from '../utils/autofill'
import {
  CRITICAL_LOGS_LINK, CRITICAL_RESOURCES_LINK, equalsIgnoreCase, isActiveStatus, isInactiveStatus, isOpenCriticalIssue, parseFilter, resourceFilters,
  WARNING_RESOURCES_LINK,
} from '../utils/dashboardFilters'
import { showErrorAlert, showTopRightToast } from '../utils/sweetalert'
import { dueDateChoices, presenceChoices, usageChoices, type TableFilter } from '../utils/tableFilters'

type InventoryRow = ApiRecord & Record<string, unknown>

const asText = (input: unknown) => input === null || input === undefined || input === '' ? '—' : String(input)

const fields: [string, string][] = [
  ['ims_code', 'IMS code'], ['name', 'Server'], ['department_name', 'Department'], ['hosting_type', 'Hosting'],
  ['server_type', 'Server type'], ['environment', 'Environment'], ['status', 'Server status'], ['ownership_type', 'Ownership'],
  ['operating_system', 'Operating system'], ['provider', 'Provider'], ['region', 'Region'], ['vendor', 'Vendor ID'],
  ['application_name', 'Application'], ['business_criticality', 'Criticality'], ['rpo_requirement_min', 'RPO req. (min)'], ['rto_requirement_min', 'RTO req. (min)'],
  ['snapshot_collected_at', 'Snapshot time'], ['physical_disk_bytes', 'Physical disk (bytes)'], ['mounted_used_bytes', 'Mounted used (bytes)'], ['mounted_total_bytes', 'Mounted total (bytes)'],
  ['storage_utilization_pct', 'Storage used'], ['ram_used_mb', 'RAM used (MB)'], ['ram_total_mb', 'RAM total (MB)'], ['ram_utilization_pct', 'RAM used'],
  ['backup_type', 'Backup type'], ['backup_category', 'Backup category'], ['backup_frequency', 'Backup frequency'], ['destination', 'Backup destination'], ['offsite_status', 'Offsite'], ['immutable_status', 'Immutable'],
  ['replication_method', 'Replication'], ['primary_dc_name', 'Primary DC'], ['dr_dc_name', 'DR DC'], ['replication_lag_sec', 'Sync lag (sec)'],
]

const groups = [
  { label: 'Server inventory', span: 12 },
  { label: 'Application', span: 4 },
  { label: 'Latest resource snapshot', span: 8 },
  { label: 'Backup policy', span: 6 },
  { label: 'DR topology', span: 4 },
]

const appFields: [keyof ApplicationRecord, string][] = [
  ['application_code', 'Application ID'],
  ['name', 'Application Name'],
  ['business_function', 'Business Function'],
  ['business_criticality', 'System Criticality'],
  ['application_owner', 'Application Owner'],
  ['technical_focal_person', 'Technical Focal Person'],
  ['environment', 'Environment'],
  ['server_name', 'Server Name'],
  ['hostname', 'Hostname'],
  ['vm_name', 'VM Name'],
  ['vm_host', 'VM Host / Hypervisor'],
  ['operating_system', 'Operating System'],
  ['os_version', 'OS Version'],
  ['primary_dc', 'Primary DC'],
  ['dr_site', 'DR Site'],
  ['internal_ip', 'Internal IP'],
  ['public_ip', 'Public IP'],
  ['cpu_vcpu', 'CPU / vCPU'],
  ['total_ram_gb', 'Total RAM (GB)'],
  ['total_storage_gb', 'Total Storage (GB)'],
  ['used_storage_gb', 'Used Storage (GB)'],
  ['free_storage_gb', 'Free Storage (GB)'],
  ['storage_utilization_pct', 'Storage Utilization (%)'],
  ['database_type', 'Database Type'],
  ['application_version', 'Application Version'],
  ['dependencies', 'Dependencies'],
  ['fallback_system', 'Fallback System'],
  ['vendor_name', 'Vendor'],
  ['support_contract_expiry', 'Support Contract Expiry'],
  ['production_go_live_date', 'Production Go-Live Date'],
  ['last_review_date', 'Last Review Date'],
  ['system_status', 'System Status'],
  ['remarks', 'Remarks'],
]

const appColumnGroups = [
  { label: 'Application & Ownership', span: 6 },
  { label: 'Infrastructure & OS', span: 9 },
  { label: 'Network & Capacity', span: 8 },
  { label: 'Stack & Dependencies', span: 4 },
  { label: 'Vendor & Lifecycle', span: 6 },
]

const appFilters: TableFilter<ApplicationRecord>[] = [
  { key: 'business_criticality', label: 'Criticality', value: (app) => app.business_criticality },
  { key: 'system_status', label: 'System status', value: (app) => app.system_status },
  { key: 'environment', label: 'Environment', value: (app) => app.environment },
  { key: 'application_owner', label: 'Application owner', value: (app) => app.application_owner },
  { key: 'operating_system', label: 'Operating system', value: (app) => app.operating_system },
  { key: 'database_type', label: 'Database type', value: (app) => app.database_type },
  { key: 'primary_dc', label: 'Primary DC', value: (app) => app.primary_dc },
  { key: 'dr_site', label: 'DR site', value: (app) => app.dr_site },
  { key: 'vendor_name', label: 'Vendor', value: (app) => app.vendor_name },
  { key: 'support_contract_expiry', label: 'Support contract expiry', choices: dueDateChoices((app) => app.support_contract_expiry, 'Expired') },
  { key: 'storage', label: 'Storage used', choices: usageChoices((app) => app.storage_utilization_pct, 80) },
]

const serverFilters: TableFilter<InventoryRow>[] = [
  { key: 'department', label: 'Department', value: (server) => server.department_name },
  { key: 'environment', label: 'Environment', value: (server) => server.environment },
  { key: 'status', label: 'Server status', value: (server) => server.status },
  { key: 'server_type', label: 'Server type', value: (server) => server.server_type },
  { key: 'hosting_type', label: 'Hosting', value: (server) => server.hosting_type },
  { key: 'operating_system', label: 'Operating system', value: (server) => server.operating_system },
  { key: 'ownership_type', label: 'Ownership', value: (server) => server.ownership_type },
  { key: 'business_criticality', label: 'Application criticality', value: (server) => server.business_criticality, blankLabel: 'No linked application' },
  { key: 'storage', label: 'Storage used', choices: usageChoices((server) => server.storage_utilization_pct, 80) },
  { key: 'ram', label: 'RAM used', choices: usageChoices((server) => server.ram_utilization_pct, 85) },
  { key: 'backup', label: 'Backup policy', choices: presenceChoices((server) => Boolean(server.backup_type), 'Has a policy', 'No policy') },
  { key: 'dr', label: 'DR setup', choices: presenceChoices((server) => Boolean(server.replication_method), 'Has a setup', 'No setup') },
]

const initialAppForm = {
  application_code: '',
  name: '',
  business_function: '',
  business_criticality: '',
  application_owner: '',
  technical_focal_person: '',
  environment: 'Linux',
  server_name: '',
  hostname: '',
  vm_name: '',
  vm_host: '',
  operating_system: '',
  os_version: '',
  primary_dc: '',
  dr_site: '',
  internal_ip: '',
  public_ip: '',
  cpu_vcpu: '',
  total_ram_gb: '',
  total_storage_gb: '',
  used_storage_gb: '',
  database_type: '',
  application_version: '',
  dependencies: '',
  fallback_system: '',
  vendor_name: '',
  support_contract_expiry: '',
  production_go_live_date: '',
  last_review_date: '',
  system_status: 'HEALTHY',
  remarks: '',
  rpo_requirement_min: '60',
  rto_requirement_min: '120',
}

const initialServerForm = {
  ims_code: '',
  name: '',
  department: '',
  hosting_type: 'On-Premise',
  server_type: 'VM',
  provider: '',
  region: '',
  operating_system: 'Ubuntu 22.04 LTS',
  environment: 'production',
  ownership_type: 'NRB Owned',
  status: 'ACTIVE',
}

type AppForm = typeof initialAppForm
type ServerForm = typeof initialServerForm

// What the user types in these fields is compared with existing records to offer autofill.
const appMatchFields = ['name', 'server_name', 'hostname', 'vm_name'] as const
const serverMatchFields = ['name'] as const

const appChoices = {
  business_criticality: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
  system_status: ['HEALTHY', 'WARNING', 'CRITICAL', 'MAINTENANCE', 'INACTIVE'],
}
const serverChoices = {
  server_type: ['VM', 'PHYSICAL'],
  environment: ['production', 'staging', 'development', 'dr'],
  status: ['ACTIVE', 'INACTIVE', 'MAINTENANCE'],
}

// Unique to each record, or notes about that record only, so never copied to a new one.
const appFieldsNotCopied = new Set<string>(['application_code', 'remarks'])
const serverFieldsNotCopied = new Set<string>(['ims_code'])

const toForm = <F extends Record<string, string>>(defaults: F, record: Record<string, unknown>) =>
  Object.fromEntries(Object.keys(defaults).map((field) => [field, String(record[field] ?? '')])) as F

/** Keeps a recorded value selectable when it is not one of the standard options. */
const withCurrent = (options: { value: string; label: string }[], current: string) =>
  !current || options.some((option) => option.value === current) ? options : [...options, { value: current, label: current }]

function EditedInfo({ at, by }: { at?: unknown; by?: unknown }) {
  if (!at) return <>—</>
  return (
    <div className="text-xs">
      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">Edited</span>
      <p className="mt-1 text-gray-700 dark:text-zinc-300">
        {new Date(String(at)).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
      </p>
      {by ? <p className="text-gray-500 dark:text-zinc-400">by {String(by)}</p> : null}
    </div>
  )
}

const summarize = (...parts: unknown[]) => parts.filter(Boolean).join(' · ')

// Text fields in the Add Application form that suggest previously recorded values.
const suggestedAppFields = [
  'name', 'business_function', 'application_owner', 'technical_focal_person', 'environment', 'server_name',
  'hostname', 'vm_name', 'vm_host', 'operating_system', 'os_version', 'primary_dc', 'dr_site', 'internal_ip',
  'public_ip', 'cpu_vcpu', 'database_type', 'application_version', 'dependencies', 'fallback_system', 'vendor_name',
] as const

type SuggestedAppField = (typeof suggestedAppFields)[number]

/** Trims, drops blanks, removes case-insensitive duplicates, and sorts. */
const uniqueValues = (values: unknown[]) => {
  const seen = new Map<string, string>()
  for (const value of values) {
    const key = normalizeText(value)
    if (key && !seen.has(key)) seen.set(key, String(value).trim())
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
}

const filterLabels = {
  production: 'production servers',
  vm: 'virtual machines',
  physical: 'physical servers',
  active: 'systems in service',
  inactive: 'inactive systems',
  operational: 'operational systems',
  critical: 'systems with critical issues',
  warning: 'systems with warning status',
}
type InventoryFilter = keyof typeof filterLabels

const relatedLinks: Partial<Record<InventoryFilter, { label: string; to: string }[]>> = {
  critical: [
    { label: 'monitored systems at 95% capacity', to: CRITICAL_RESOURCES_LINK },
    { label: 'critical computer logs', to: CRITICAL_LOGS_LINK },
  ],
  warning: [{ label: 'monitored systems near capacity', to: WARNING_RESOURCES_LINK }],
}

/** Ids of systems flagged by linked monitoring and DR records, not by their own status. */
interface FlaggedSystems {
  apps: Set<string>
  servers: Set<string>
}
const noneFlagged: FlaggedSystems = { apps: new Set(), servers: new Set() }

export default function SystemInventory() {
  const { user } = useAuth()
  const canPost = isItDepartmentStaff(user)

  const [searchParams, setSearchParams] = useSearchParams()
  const filter = parseFilter(searchParams.get('filter'), filterLabels)
  const urlTab = searchParams.get('tab')
  const [chosenTab, setActiveTab] = useState<'servers' | 'applications' | null>(
    urlTab === 'servers' || urlTab === 'applications' ? urlTab : null
  )
  const [flagged, setFlagged] = useState<{ critical: FlaggedSystems; warning: FlaggedSystems }>({ critical: noneFlagged, warning: noneFlagged })
  const [rows, setRows] = useState<InventoryRow[]>([])
  const [applications, setApplications] = useState<ApplicationRecord[]>([])
  const [departments, setDepartments] = useState<{ id: number | string; name: string }[]>([])
  const [dataCenterNames, setDataCenterNames] = useState<string[]>([])
  const [staffNames, setStaffNames] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  const [serverModalOpen, setServerModalOpen] = useState(false)
  const [appModalOpen, setAppModalOpen] = useState(false)
  const [editingServerId, setEditingServerId] = useState<number | string | null>(null)
  const [editingAppId, setEditingAppId] = useState<number | string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [serverForm, setServerForm] = useState(initialServerForm)

  const [appForm, setAppForm] = useState(initialAppForm)

  const load = useCallback(async () => {
    setLoading(true)
    const [servers, appsList, snapshots, backups, setups, statusLogs, issues, depts, dcs, staff] = await Promise.all([
      serverApi.list().catch(() => []), applicationApi.list().catch(() => []), monitoringApi.list().catch(() => []),
      backupApi.records().catch(() => []), drApi.setups().catch(() => []), drApi.statusLogs().catch(() => []),
      drApi.issues().catch(() => []),
      departmentService.list().catch(() => []), dataCenterApi.list().catch(() => []),
      staffApi.list().catch(() => []),
    ])
    const deptList = Array.isArray(depts) ? depts : []
    setDepartments(deptList)
    setApplications(appsList)
    setDataCenterNames(dcs.map((dc) => dc.name))
    setStaffNames(staff.map((person) => person.name))

    const deptMap = new Map(deptList.map((d: { id: number | string; name: string }) => [String(d.id), d.name]))
    const dcMap = new Map(dcs.map((d) => [String(d.id), d.name]))
    const appMap = new Map(appsList.map((item) => [String(item.id), item]))
    const latestBy = <T extends ApiRecord>(records: T[], key: string, match: unknown) => records
      .filter((record) => String(record[key] ?? '') === String(match))
      .sort((a, b) => String(b.collected_at ?? b.checked_at ?? '').localeCompare(String(a.collected_at ?? a.checked_at ?? '')))[0]
    const latestSnapshots = servers.flatMap((server) => latestBy(snapshots, 'server', server.id) ?? [])
    const setupApps = new Map(setups.map((setup) => [String(setup.id), String(setup.application)]))
    const appsOf = (records: Record<string, unknown>[]) => new Set(records.flatMap((record) => setupApps.get(String(record.dr_setup)) ?? []))
    setFlagged({
      critical: {
        apps: appsOf([...statusLogs.filter((log) => equalsIgnoreCase(log.sync_status, 'CRITICAL')), ...issues.filter(isOpenCriticalIssue)]),
        servers: new Set(latestSnapshots.filter(resourceFilters.critical).map((snapshot) => String(snapshot.server))),
      },
      warning: {
        apps: appsOf(statusLogs.filter((log) => equalsIgnoreCase(log.sync_status, 'WARNING'))),
        servers: new Set(latestSnapshots.filter(resourceFilters.warning).map((snapshot) => String(snapshot.server))),
      },
    })

    setRows(servers.map((server) => {
      const snapshot = latestBy(snapshots, 'server', server.id)
      const backup = backups.find((item) => String(item.server) === String(server.id))
      const setup = setups.find((item) => String(item.primary_server) === String(server.id) || String(item.dr_server) === String(server.id))
      const app = appMap.get(String(backup?.application ?? setup?.application))
      const statusLog = setup ? latestBy(statusLogs, 'dr_setup', setup.id) : undefined
      return {
        ...server,
        id: server.id,
        department_name: deptMap.get(String(server.department)) || server.department,
        application_name: app?.name,
        business_criticality: app?.business_criticality,
        rpo_requirement_min: app?.rpo_requirement_min,
        rto_requirement_min: app?.rto_requirement_min,
        snapshot_collected_at: snapshot?.collected_at,
        physical_disk_bytes: snapshot?.physical_disk_bytes,
        mounted_used_bytes: snapshot?.mounted_used_bytes,
        mounted_total_bytes: snapshot?.mounted_total_bytes,
        storage_utilization_pct: snapshot?.storage_utilization_pct,
        ram_used_mb: snapshot?.ram_used_mb,
        ram_total_mb: snapshot?.ram_total_mb,
        ram_utilization_pct: snapshot?.ram_utilization_pct,
        backup_type: backup?.backup_type,
        backup_category: backup?.backup_category,
        backup_frequency: backup?.backup_frequency,
        destination: backup?.destination,
        offsite_status: backup?.offsite_status,
        immutable_status: backup?.immutable_status,
        replication_method: setup?.replication_method,
        primary_dc_name: setup?.primary_dc ? (dcMap.get(String(setup.primary_dc)) || setup.primary_dc) : undefined,
        dr_dc_name: setup?.dr_dc ? (dcMap.get(String(setup.dr_dc)) || setup.dr_dc) : undefined,
        replication_lag_sec: statusLog?.replication_lag_sec,
      }
    }))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const appSuggestions = useMemo(() => {
    const related: Partial<Record<SuggestedAppField, unknown[]>> = {
      application_owner: departments.map((department) => department.name),
      technical_focal_person: staffNames,
      server_name: rows.map((server) => server.name),
      operating_system: rows.map((server) => server.operating_system),
      primary_dc: dataCenterNames,
      dr_site: dataCenterNames,
    }
    return Object.fromEntries(
      suggestedAppFields.map((field) => [
        field,
        uniqueValues([...applications.map((app) => app[field]), ...(related[field] ?? [])]),
      ])
    ) as Record<SuggestedAppField, string[]>
  }, [applications, departments, staffNames, rows, dataCenterNames])

  const appCandidates = useMemo<AutofillCandidate<AppForm>[]>(() => {
    const copied = (Object.keys(initialAppForm) as (keyof AppForm)[]).filter((field) => !appFieldsNotCopied.has(field))
    return [
      ...applications.map((app) => ({
        id: `application-${app.id}`,
        title: app.name || `Application ${app.id}`,
        detail: summarize('Application', app.business_function, app.hostname, app.operating_system),
        values: Object.fromEntries(copied.map((field) => [field, app[field]])),
      })),
      ...rows.map((server) => ({
        id: `server-${server.id}`,
        title: String(server.name ?? server.ims_code ?? server.id),
        detail: summarize('Server', server.environment, server.operating_system),
        values: {
          server_name: server.name,
          environment: server.environment,
          operating_system: server.operating_system,
        },
      })),
    ]
  }, [applications, rows])

  const serverCandidates = useMemo<AutofillCandidate<ServerForm>[]>(
    () =>
      rows.map((server) => ({
        id: `server-${server.id}`,
        title: String(server.name ?? server.ims_code ?? server.id),
        detail: summarize(server.ims_code, server.department_name, server.operating_system),
        values: Object.fromEntries(
          Object.keys(initialServerForm)
            .filter((field) => !serverFieldsNotCopied.has(field))
            .map((field) => [field, server[field]])
        ),
      })),
    [rows]
  )

  const appNameExists =
    normalizeText(appForm.name) !== '' && applications.some((app) => app.id !== editingAppId && normalizeText(app.name) === normalizeText(appForm.name))

  const openServerEdit = (row: InventoryRow) => {
    setServerForm(toForm(initialServerForm, row))
    setEditingServerId(row.id)
    setServerModalOpen(true)
  }

  // A new record's draft is kept when the form is closed; an edit is discarded.
  const closeServerModal = () => {
    setServerModalOpen(false)
    if (editingServerId === null) return
    setEditingServerId(null)
    setServerForm(initialServerForm)
  }

  const openAppEdit = (app: ApplicationRecord) => {
    setAppForm(toForm(initialAppForm, app))
    setEditingAppId(app.id)
    setAppModalOpen(true)
  }

  const closeAppModal = () => {
    setAppModalOpen(false)
    if (editingAppId === null) return
    setEditingAppId(null)
    setAppForm(initialAppForm)
  }

  const handleSaveServer = async (e: FormEvent) => {
    e.preventDefault()
    if (!serverForm.department) {
      await showErrorAlert('Validation Error', 'Please select a department.')
      return
    }
    setSubmitting(true)
    try {
      const payload: ServerPayload = {
        ims_code: serverForm.ims_code.trim(),
        name: serverForm.name.trim(),
        department: Number(serverForm.department),
        hosting_type: serverForm.hosting_type.trim(),
        server_type: serverForm.server_type,
        provider: serverForm.provider.trim() || null,
        region: serverForm.region.trim() || null,
        operating_system: serverForm.operating_system.trim(),
        environment: serverForm.environment,
        ownership_type: serverForm.ownership_type.trim(),
        status: serverForm.status,
      }
      if (editingServerId !== null) {
        await serverApi.update(editingServerId, payload)
        showTopRightToast('Server updated successfully')
        closeServerModal()
        await load()
        return
      }
      await serverApi.create(payload)
      showTopRightToast('Server added successfully')
      setServerModalOpen(false)
      setServerForm((prev) => ({ ...prev, ims_code: '', name: '', provider: '', region: '' }))
      setActiveTab('servers')
      await load()
    } catch (err) {
      await showErrorAlert(editingServerId !== null ? 'Failed to Update Server' : 'Failed to Add Server', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveApplication = async (e: FormEvent) => {
    e.preventDefault()
    const totalStorage = appForm.total_storage_gb !== '' ? Number(appForm.total_storage_gb) : null
    const usedStorage = appForm.used_storage_gb !== '' ? Number(appForm.used_storage_gb) : null
    if (totalStorage !== null && usedStorage !== null && usedStorage > totalStorage) {
      await showErrorAlert('Validation Error', 'Used Storage (GB) cannot exceed Total Storage (GB).')
      return
    }
    setSubmitting(true)
    try {
      const payload: ApplicationPayload = {
        name: appForm.name.trim(),
        business_criticality: appForm.business_criticality,
        rpo_requirement_min: Number(appForm.rpo_requirement_min || 60),
        rto_requirement_min: Number(appForm.rto_requirement_min || 120),
        application_code: appForm.application_code.trim() || null,
        business_function: appForm.business_function.trim() || null,
        application_owner: appForm.application_owner.trim() || null,
        technical_focal_person: appForm.technical_focal_person.trim() || null,
        environment: appForm.environment.trim() || null,
        server_name: appForm.server_name.trim() || null,
        hostname: appForm.hostname.trim() || null,
        vm_name: appForm.vm_name.trim() || null,
        vm_host: appForm.vm_host.trim() || null,
        operating_system: appForm.operating_system.trim() || null,
        os_version: appForm.os_version.trim() || null,
        primary_dc: appForm.primary_dc.trim() || null,
        dr_site: appForm.dr_site.trim() || null,
        internal_ip: appForm.internal_ip.trim() || null,
        public_ip: appForm.public_ip.trim() || null,
        cpu_vcpu: appForm.cpu_vcpu.trim() || null,
        total_ram_gb: appForm.total_ram_gb !== '' ? Number(appForm.total_ram_gb) : null,
        total_storage_gb: totalStorage,
        used_storage_gb: usedStorage,
        database_type: appForm.database_type.trim() || null,
        application_version: appForm.application_version.trim() || null,
        dependencies: appForm.dependencies.trim() || null,
        fallback_system: appForm.fallback_system.trim() || null,
        vendor_name: appForm.vendor_name.trim() || null,
        support_contract_expiry: appForm.support_contract_expiry || null,
        production_go_live_date: appForm.production_go_live_date || null,
        last_review_date: appForm.last_review_date || null,
        system_status: appForm.system_status || null,
        remarks: appForm.remarks.trim() || null,
      }
      if (editingAppId !== null) {
        await applicationApi.update(editingAppId, payload)
        showTopRightToast('Application updated successfully')
        closeAppModal()
        await load()
        return
      }
      await applicationApi.create(payload)
      showTopRightToast('Application added successfully')
      setAppModalOpen(false)
      setAppForm(initialAppForm)
      setActiveTab('applications')
      await load()
    } catch (err) {
      await showErrorAlert(editingAppId !== null ? 'Failed to Update Application' : 'Failed to Add Application', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const serverColumns: Column<InventoryRow>[] = [
    ...(canPost
      ? [{
          key: 'actions',
          header: 'Action',
          render: (row: InventoryRow) => (
            <Button type="button" variant="outline" size="sm" onClick={() => openServerEdit(row)} aria-label={`Edit ${asText(row.name)}`}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          ),
        }]
      : []),
    { key: 'edited_at', header: 'Edited', className: 'whitespace-nowrap', render: (row) => <EditedInfo at={row.edited_at} by={row.edited_by} /> },
    ...fields.map(([key, header]): Column<InventoryRow> => ({
    key,
    header,
    className: 'whitespace-nowrap',
    render: (row) => {
      if (key === 'status') return <StatusBadge status={asText(row[key])} />
      if (key === 'storage_utilization_pct' || key === 'ram_utilization_pct') {
        const amount = Number(row[key])
        return Number.isFinite(amount) ? `${amount.toFixed(1)}%` : '—'
      }
      if (key === 'snapshot_collected_at') return row[key] ? new Date(String(row[key])).toLocaleString() : '—'
      return asText(row[key])
    },
  })),
  ]

  const appColumns: Column<ApplicationRecord>[] = [
    ...(canPost
      ? [{
          key: 'actions',
          header: 'Action',
          render: (row: ApplicationRecord) => (
            <Button type="button" variant="outline" size="sm" onClick={() => openAppEdit(row)} aria-label={`Edit ${asText(row.name)}`}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          ),
        }]
      : []),
    { key: 'edited_at', header: 'Edited', className: 'whitespace-nowrap', render: (row) => <EditedInfo at={row.edited_at} by={row.edited_by} /> },
    ...appFields.map(([key, header]): Column<ApplicationRecord> => ({
    key: String(key),
    header,
    className: 'whitespace-nowrap',
    render: (row) => {
      const value = row[key]
      if (key === 'name') return <span className="font-semibold text-gray-900 dark:text-white">{asText(value)}</span>
      if (key === 'business_criticality' || key === 'system_status') return <StatusBadge status={asText(value)} />
      if (key === 'storage_utilization_pct') {
        const pct = Number(value)
        return value !== null && value !== undefined && Number.isFinite(pct) ? `${pct.toFixed(1)}%` : '—'
      }
      return asText(value)
    },
  })),
  ]

  const visibleApps = applications.filter((app) => {
    if (filter === 'active') return isActiveStatus(app.system_status)
    if (filter === 'inactive') return isInactiveStatus(app.system_status)
    if (filter === 'operational') return equalsIgnoreCase(app.system_status, 'HEALTHY')
    if (filter === 'critical' || filter === 'warning') return equalsIgnoreCase(app.system_status, filter) || flagged[filter].apps.has(String(app.id))
    return filter === null
  })
  const visibleServers = rows.filter((server) => {
    if (filter === 'production') return equalsIgnoreCase(server.environment, 'production')
    if (filter === 'vm') return equalsIgnoreCase(server.server_type, 'VM')
    if (filter === 'physical') return equalsIgnoreCase(server.server_type, 'PHYSICAL')
    if (filter === 'active') return isActiveStatus(server.status)
    if (filter === 'inactive') return isInactiveStatus(server.status)
    if (filter === 'operational') return /^(active|healthy|operational)$/i.test(String(server.status))
    if (filter === 'critical' || filter === 'warning') return flagged[filter].servers.has(String(server.id))
    return true
  })
  // Until a tab is picked, open the one that has matches.
  const activeTab = chosenTab ?? (visibleApps.length === 0 && visibleServers.length > 0 && filter ? 'servers' : 'applications')

  const clearFilter = () => {
    setActiveTab(activeTab)
    setSearchParams({})
  }

  const recordGroup = { label: 'Record', span: canPost ? 2 : 1 }

  const totalStoragePreview = appForm.total_storage_gb !== '' ? Number(appForm.total_storage_gb) : null
  const usedStoragePreview = appForm.used_storage_gb !== '' ? Number(appForm.used_storage_gb) : null
  const freeStoragePreview =
    totalStoragePreview !== null && usedStoragePreview !== null && Number.isFinite(totalStoragePreview - usedStoragePreview)
      ? (totalStoragePreview - usedStoragePreview).toFixed(2)
      : '—'
  const utilPreview =
    totalStoragePreview && usedStoragePreview !== null && totalStoragePreview > 0
      ? `${((usedStoragePreview / totalStoragePreview) * 100).toFixed(1)}%`
      : '—'

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 pb-4 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-md bg-emerald-100 p-2 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><Server className="h-5 w-5" /></span>
          <div><h1 className="text-xl font-bold text-gray-900 dark:text-white">Systems Inventory</h1><p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">Applications and servers with full infrastructure, capacity, dependency, and lifecycle records.</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-zinc-400"><Boxes className="h-4 w-4" />{applications.length} apps · {rows.length} servers</div>
          {canPost && (
            <>
              <Button variant="outline" size="sm" onClick={() => setAppModalOpen(true)}>
                <Plus className="h-4 w-4" /> Add Application
              </Button>
              <Button variant="primary" size="sm" onClick={() => setServerModalOpen(true)}>
                <Plus className="h-4 w-4" /> Add Server
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${activeTab === 'applications' ? 'border-[#7C3AED] text-[#7C3AED] dark:border-white dark:text-white' : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-zinc-400'}`}
        >
          Applications ({visibleApps.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('servers')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${activeTab === 'servers' ? 'border-[#7C3AED] text-[#7C3AED] dark:border-white dark:text-white' : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-zinc-400'}`}
        >
          Servers ({visibleServers.length})
        </button>
      </div>

      {filter && <DashboardFilterBanner label={filterLabels[filter]} onClear={clearFilter} related={relatedLinks[filter]} />}

      {activeTab === 'applications' ? (
        <OperationalTable key="applications" columns={appColumns} data={visibleApps} isLoading={loading} filters={appFilters} searchPlaceholder="Search applications, owners, hosts, IPs, and vendors" emptyTitle={filter ? 'No matching applications' : 'No applications registered yet'} columnGroups={[recordGroup, ...appColumnGroups]} />
      ) : (
        <OperationalTable key="servers" columns={serverColumns} data={visibleServers} isLoading={loading} filters={serverFilters} searchPlaceholder="Search servers and linked operational records" emptyTitle={filter ? 'No matching servers' : 'No server inventory records'} columnGroups={[recordGroup, ...groups]} />
      )}

      <Modal isOpen={serverModalOpen} onClose={closeServerModal} title={editingServerId !== null ? 'Edit Server' : 'Add Server'} subtitle="IT Systems Inventory" icon={Server}>
        <form onSubmit={handleSaveServer} className="space-y-4 p-6">
          {editingServerId === null && <AutofillSuggestions form={serverForm} defaults={initialServerForm} candidates={serverCandidates} matchFields={serverMatchFields} choices={serverChoices} onChange={setServerForm} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="IMS Code *" required value={serverForm.ims_code} onChange={(e) => setServerForm({ ...serverForm, ims_code: e.target.value })} placeholder="e.g. SRV-PROD-01" />
            <Input label="Server Name *" required value={serverForm.name} onChange={(e) => setServerForm({ ...serverForm, name: e.target.value })} placeholder="e.g. mbs-app-01" />
            <Select
              label="Department *"
              required
              placeholder="Select department"
              value={serverForm.department}
              onChange={(e) => setServerForm({ ...serverForm, department: e.target.value })}
              options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
            />
            <Select
              label="Server Type *"
              value={serverForm.server_type}
              onChange={(e) => setServerForm({ ...serverForm, server_type: e.target.value })}
              options={withCurrent([{ value: 'VM', label: 'VM' }, { value: 'PHYSICAL', label: 'Physical' }], serverForm.server_type)}
            />
            <Select
              label="Environment *"
              value={serverForm.environment}
              onChange={(e) => setServerForm({ ...serverForm, environment: e.target.value })}
              options={withCurrent([
                { value: 'production', label: 'Production' },
                { value: 'staging', label: 'Staging' },
                { value: 'development', label: 'Development' },
                { value: 'dr', label: 'DR' },
              ], serverForm.environment)}
            />
            <Select
              label="Status *"
              value={serverForm.status}
              onChange={(e) => setServerForm({ ...serverForm, status: e.target.value })}
              options={withCurrent([
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
                { value: 'MAINTENANCE', label: 'Maintenance' },
              ], serverForm.status)}
            />
            <Input label="Hosting Type *" required value={serverForm.hosting_type} onChange={(e) => setServerForm({ ...serverForm, hosting_type: e.target.value })} placeholder="On-Premise / Cloud" />
            <Input label="Operating System *" required value={serverForm.operating_system} onChange={(e) => setServerForm({ ...serverForm, operating_system: e.target.value })} placeholder="e.g. Ubuntu 22.04 LTS" />
            <Input label="Ownership Type *" required value={serverForm.ownership_type} onChange={(e) => setServerForm({ ...serverForm, ownership_type: e.target.value })} placeholder="NRB Owned / Vendor" />
            <Input label="Provider" value={serverForm.provider} onChange={(e) => setServerForm({ ...serverForm, provider: e.target.value })} placeholder="e.g. VMware / AWS" />
            <Input label="Region / DC Location" value={serverForm.region} onChange={(e) => setServerForm({ ...serverForm, region: e.target.value })} placeholder="e.g. Baluwatar DC" />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={closeServerModal}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>{editingServerId !== null ? 'Save Changes' : 'Save Server'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={appModalOpen} onClose={closeAppModal} title={editingAppId !== null ? 'Edit Application' : 'Add Application'} subtitle="System Inventory (All 33 Fields)" icon={Boxes} maxWidth="max-w-5xl">
        <form onSubmit={handleSaveApplication} className="space-y-6 p-6">
          {editingAppId === null && <AutofillSuggestions form={appForm} defaults={initialAppForm} candidates={appCandidates} matchFields={appMatchFields} choices={appChoices} onChange={setAppForm} />}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">1. Application &amp; Ownership</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input label="Application ID" value={appForm.application_code} onChange={(e) => setAppForm({ ...appForm, application_code: e.target.value })} placeholder="Auto (e.g. APP-001)" />
              <Input label="Application Name *" required suggestions={appSuggestions.name} value={appForm.name} onChange={(e) => setAppForm({ ...appForm, name: e.target.value })} placeholder="e.g. MBS" helperText={appNameExists ? 'An application with this name is already registered.' : undefined} />
              <Input label="Business Function" suggestions={appSuggestions.business_function} value={appForm.business_function} onChange={(e) => setAppForm({ ...appForm, business_function: e.target.value })} placeholder="e.g. Core Banking" />
              <Select
                label="System Criticality"
                value={appForm.business_criticality}
                onChange={(e) => setAppForm({ ...appForm, business_criticality: e.target.value })}
                options={withCurrent([
                  { value: '', label: 'Not Specified' },
                  { value: 'CRITICAL', label: 'Critical' },
                  { value: 'HIGH', label: 'High' },
                  { value: 'MEDIUM', label: 'Medium' },
                  { value: 'LOW', label: 'Low' },
                ], appForm.business_criticality)}
              />
              <Input label="Application Owner" suggestions={appSuggestions.application_owner} value={appForm.application_owner} onChange={(e) => setAppForm({ ...appForm, application_owner: e.target.value })} placeholder="e.g. Banking Dept" />
              <Input label="Technical Focal Person" suggestions={appSuggestions.technical_focal_person} value={appForm.technical_focal_person} onChange={(e) => setAppForm({ ...appForm, technical_focal_person: e.target.value })} placeholder="e.g. Ram Sharma" />
            </div>
          </section>

          <section className="space-y-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">2. Infrastructure &amp; OS</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input label="Environment" suggestions={appSuggestions.environment} value={appForm.environment} onChange={(e) => setAppForm({ ...appForm, environment: e.target.value })} placeholder="e.g. Linux / Android / Production" />
              <Input label="Server Name" suggestions={appSuggestions.server_name} value={appForm.server_name} onChange={(e) => setAppForm({ ...appForm, server_name: e.target.value })} placeholder="e.g. mbs-app-01" />
              <Input label="Hostname" suggestions={appSuggestions.hostname} value={appForm.hostname} onChange={(e) => setAppForm({ ...appForm, hostname: e.target.value })} placeholder="e.g. app.example.com" />
              <Input label="VM Name" suggestions={appSuggestions.vm_name} value={appForm.vm_name} onChange={(e) => setAppForm({ ...appForm, vm_name: e.target.value })} placeholder="e.g. VM-MBS-PROD" />
              <Input label="VM Host / Hypervisor" suggestions={appSuggestions.vm_host} value={appForm.vm_host} onChange={(e) => setAppForm({ ...appForm, vm_host: e.target.value })} placeholder="e.g. ESXi-01 / Nutanix" />
              <Input label="Operating System" suggestions={appSuggestions.operating_system} value={appForm.operating_system} onChange={(e) => setAppForm({ ...appForm, operating_system: e.target.value })} placeholder="e.g. Ubuntu / RHEL / Windows" />
              <Input label="OS Version" suggestions={appSuggestions.os_version} value={appForm.os_version} onChange={(e) => setAppForm({ ...appForm, os_version: e.target.value })} placeholder="e.g. 22.04 LTS" />
              <Input label="Primary DC" suggestions={appSuggestions.primary_dc} value={appForm.primary_dc} onChange={(e) => setAppForm({ ...appForm, primary_dc: e.target.value })} placeholder="e.g. Baluwatar DC" />
              <Input label="DR Site" suggestions={appSuggestions.dr_site} value={appForm.dr_site} onChange={(e) => setAppForm({ ...appForm, dr_site: e.target.value })} placeholder="e.g. Biratnagar DR" />
            </div>
          </section>

          <section className="space-y-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">3. Network &amp; Capacity</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input label="Internal IP" suggestions={appSuggestions.internal_ip} value={appForm.internal_ip} onChange={(e) => setAppForm({ ...appForm, internal_ip: e.target.value })} placeholder="e.g. 192.0.2.15" />
              <Input label="Public IP" suggestions={appSuggestions.public_ip} value={appForm.public_ip} onChange={(e) => setAppForm({ ...appForm, public_ip: e.target.value })} placeholder="e.g. 202.45.144.10" />
              <Input label="CPU / vCPU" suggestions={appSuggestions.cpu_vcpu} value={appForm.cpu_vcpu} onChange={(e) => setAppForm({ ...appForm, cpu_vcpu: e.target.value })} placeholder="e.g. 16 vCPU" />
              <Input label="Total RAM (GB)" type="number" step="0.01" min={0} value={appForm.total_ram_gb} onChange={(e) => setAppForm({ ...appForm, total_ram_gb: e.target.value })} placeholder="e.g. 64" />
              <Input label="Total Storage (GB)" type="number" step="0.01" min={0} value={appForm.total_storage_gb} onChange={(e) => setAppForm({ ...appForm, total_storage_gb: e.target.value })} placeholder="e.g. 1000" />
              <Input label="Used Storage (GB)" type="number" step="0.01" min={0} value={appForm.used_storage_gb} onChange={(e) => setAppForm({ ...appForm, used_storage_gb: e.target.value })} placeholder="e.g. 400" helperText={`Free: ${freeStoragePreview} GB · Utilization: ${utilPreview}`} />
            </div>
          </section>

          <section className="space-y-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">4. Stack, Vendor &amp; Lifecycle</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input label="Database Type" suggestions={appSuggestions.database_type} value={appForm.database_type} onChange={(e) => setAppForm({ ...appForm, database_type: e.target.value })} placeholder="e.g. PostgreSQL 16" />
              <Input label="Application Version" suggestions={appSuggestions.application_version} value={appForm.application_version} onChange={(e) => setAppForm({ ...appForm, application_version: e.target.value })} placeholder="e.g. v4.2.1" />
              <Input label="Dependencies" suggestions={appSuggestions.dependencies} value={appForm.dependencies} onChange={(e) => setAppForm({ ...appForm, dependencies: e.target.value })} placeholder="e.g. SSO, AD, Payment GW" />
              <Input label="Fallback System" suggestions={appSuggestions.fallback_system} value={appForm.fallback_system} onChange={(e) => setAppForm({ ...appForm, fallback_system: e.target.value })} placeholder="e.g. Secondary DR Node" />
              <Input label="Vendor" suggestions={appSuggestions.vendor_name} value={appForm.vendor_name} onChange={(e) => setAppForm({ ...appForm, vendor_name: e.target.value })} placeholder="e.g. NRB Internal / Vendor Name" />
              <Input label="Support Contract Expiry" type="date" value={appForm.support_contract_expiry} onChange={(e) => setAppForm({ ...appForm, support_contract_expiry: e.target.value })} />
              <Input label="Production Go-Live Date" type="date" value={appForm.production_go_live_date} onChange={(e) => setAppForm({ ...appForm, production_go_live_date: e.target.value })} />
              <Input label="Last Review Date" type="date" value={appForm.last_review_date} onChange={(e) => setAppForm({ ...appForm, last_review_date: e.target.value })} />
              <Select
                label="System Status"
                value={appForm.system_status}
                onChange={(e) => setAppForm({ ...appForm, system_status: e.target.value })}
                options={withCurrent([
                  { value: 'HEALTHY', label: 'HEALTHY' },
                  { value: 'WARNING', label: 'WARNING' },
                  { value: 'CRITICAL', label: 'CRITICAL' },
                  { value: 'MAINTENANCE', label: 'MAINTENANCE' },
                  { value: 'INACTIVE', label: 'INACTIVE' },
                ], appForm.system_status)}
              />
              <Input label="RPO Requirement (min)" type="number" min={0} value={appForm.rpo_requirement_min} onChange={(e) => setAppForm({ ...appForm, rpo_requirement_min: e.target.value })} />
              <Input label="RTO Requirement (min)" type="number" min={0} value={appForm.rto_requirement_min} onChange={(e) => setAppForm({ ...appForm, rto_requirement_min: e.target.value })} />
              <Input label="Remarks" value={appForm.remarks} onChange={(e) => setAppForm({ ...appForm, remarks: e.target.value })} placeholder="Notes or operational remarks" />
            </div>
          </section>

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={closeAppModal}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>{editingAppId !== null ? 'Save Changes' : 'Save Application'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
