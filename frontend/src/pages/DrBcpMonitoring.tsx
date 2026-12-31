import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, Plus, ShieldAlert } from 'lucide-react'
import { applicationApi, type ApplicationRecord } from '../api/applicationApi'
import { dataCenterApi, type DataCenterRecord } from '../api/dataCenterApi'
import { drApi, type DrSetup } from '../api/drApi'
import { serverApi, type ServerRecord } from '../api/serverApi'
import { staffApi, type StaffRecord } from '../api/staffApi'
import type { ApiRecord } from '../api/systemsApiUtils'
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
import {
  CRITICAL_LOGS_LINK, CRITICAL_RESOURCES_LINK, equalsIgnoreCase, isoDate, isOpenCriticalIssue, isOpenIssue, isUnresolvedIssue, parseFilter,
} from '../utils/dashboardFilters'
import { showErrorAlert, showTopRightToast } from '../utils/sweetalert'
import { presenceChoices, requirementChoices, type TableFilter } from '../utils/tableFilters'

type DrRow = DrSetup & Record<string, unknown>
const text = (value: unknown) => value === null || value === undefined || value === '' ? '—' : String(value)
const minutes = (value: unknown) => value === null || value === undefined ? '—' : `${value} min`

const filterLabels = {
  synced: 'setups currently synchronized',
  critical: 'setups with an open critical issue or critical DR status',
  overdue: 'setups with an overdue open issue',
  'open-issues': 'setups with an unresolved issue',
  'past-target': 'setups with an unresolved issue past its target date',
  'drill-passed': 'setups with a passed drill in the last 90 days',
}
type DrFilter = keyof typeof filterLabels

const criticalRelated = [
  { label: 'systems at 95% capacity', to: CRITICAL_RESOURCES_LINK },
  { label: 'critical computer logs', to: CRITICAL_LOGS_LINK },
]

const setupIds = (records: Record<string, unknown>[]) => new Set(records.map((record) => String(record.dr_setup)))

const tableFilters: TableFilter<DrRow>[] = [
  { key: 'business_criticality', label: 'Criticality', value: (row) => row.business_criticality },
  { key: 'sync_status', label: 'Synchronization', value: (row) => row.sync_status },
  { key: 'primary_site_status', label: 'Primary status', value: (row) => row.primary_site_status },
  { key: 'dr_site_status', label: 'DR status', value: (row) => row.dr_site_status },
  { key: 'failover_readiness', label: 'Failover readiness', value: (row) => row.failover_readiness },
  { key: 'drill_result', label: 'Latest drill', value: (row) => row.drill_result, blankLabel: 'No drill logged' },
  { key: 'rpo', label: 'RPO', choices: requirementChoices((row) => row.rpo_actual_min, (row) => row.rpo_requirement_min) },
  { key: 'rto', label: 'RTO', choices: requirementChoices((row) => row.rto_actual_min, (row) => row.rto_requirement_min) },
  { key: 'open_issues', label: 'Open issues', choices: presenceChoices((row) => Number(row.open_issues) > 0, 'Has open issues', 'No open issues') },
  { key: 'primary_dc', label: 'Primary data center', value: (row) => row.primary_dc_name },
  { key: 'dr_dc', label: 'DR data center', value: (row) => row.dr_dc_name },
  { key: 'replication_method', label: 'Replication method', value: (row) => row.replication_method },
]

export default function DrBcpMonitoring() {
  const { user } = useAuth()
  const canPost = isItDepartmentStaff(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = parseFilter(searchParams.get('filter'), filterLabels)

  const [rows, setRows] = useState<DrRow[]>([])
  const [matches, setMatches] = useState<Record<Exclude<DrFilter, 'synced'>, Set<string>> | null>(null)
  const [applications, setApplications] = useState<ApplicationRecord[]>([])
  const [servers, setServers] = useState<ServerRecord[]>([])
  const [dataCenters, setDataCenters] = useState<DataCenterRecord[]>([])
  const [staffList, setStaffList] = useState<StaffRecord[]>([])
  const [loading, setLoading] = useState(true)

  const [setupModalOpen, setSetupModalOpen] = useState(false)
  const [statusModalOpen, setStatusModalOpen] = useState(false)
  const [drillModalOpen, setDrillModalOpen] = useState(false)
  const [issueModalOpen, setIssueModalOpen] = useState(false)
  const [dcModalOpen, setDcModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [dcForm, setDcForm] = useState({ name: '', location: '' })

  const [setupForm, setSetupForm] = useState({
    application: '',
    primary_dc: '',
    dr_dc: '',
    primary_server: '',
    dr_server: '',
    replication_method: 'Asynchronous',
  })

  const [statusForm, setStatusForm] = useState({
    dr_setup: '',
    checked_at: new Date().toISOString().slice(0, 16),
    primary_site_status: 'UP',
    dr_site_status: 'UP',
    sync_status: 'SYNCED',
    last_successful_sync_at: new Date().toISOString().slice(0, 16),
    replication_lag_sec: '0',
    rpo_actual_min: '0',
    failover_readiness: 'READY',
    remarks: '',
  })

  const [drillForm, setDrillForm] = useState({
    dr_setup: '',
    drill_date: new Date().toISOString().slice(0, 10),
    result: 'PASS',
    rto_actual_min: '',
    restored_at: '',
    remarks: '',
  })

  const [issueForm, setIssueForm] = useState({
    dr_setup: '',
    description: '',
    status: 'OPEN',
    responsible_officer: '',
    target_resolution_date: new Date().toISOString().slice(0, 10),
    remarks: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    const [setups, logs, drills, issues, appsList, serverList, dcList, staffs] = await Promise.all([
      drApi.setups().catch(() => []), drApi.statusLogs().catch(() => []), drApi.drills().catch(() => []), drApi.issues().catch(() => []),
      applicationApi.list().catch(() => []), serverApi.list().catch(() => []), dataCenterApi.list().catch(() => []), staffApi.list().catch(() => []),
    ])
    setApplications(appsList)
    setServers(serverList)
    setDataCenters(dcList)
    setStaffList(staffs)

    const today = isoDate()
    const drillReviewStart = isoDate(90)
    setMatches({
      critical: setupIds([...issues.filter(isOpenCriticalIssue), ...logs.filter((log) => equalsIgnoreCase(log.sync_status, 'CRITICAL'))]),
      overdue: setupIds(issues.filter((issue) => isOpenIssue(issue) && String(issue.target_resolution_date) < today)),
      'open-issues': setupIds(issues.filter(isUnresolvedIssue)),
      'past-target': setupIds(issues.filter((issue) => isUnresolvedIssue(issue) && issue.target_resolution_date && String(issue.target_resolution_date) < today)),
      'drill-passed': setupIds(drills.filter((drill) => equalsIgnoreCase(drill.result, 'PASS') && String(drill.drill_date) >= drillReviewStart)),
    })

    const apps = new Map(appsList.map((application) => [String(application.id), application]))
    const serverNames = new Map(serverList.map((server) => [String(server.id), server.name || server.ims_code]))
    const dcNames = new Map(dcList.map((dc) => [String(dc.id), dc.name]))
    setRows(setups.map((setup) => {
      const latestLog = logs.filter((log) => String(log.dr_setup) === String(setup.id)).sort((a, b) => String(b.checked_at).localeCompare(String(a.checked_at)))[0]
      const latestDrill = drills.filter((drill) => String(drill.dr_setup) === String(setup.id)).sort((a, b) => String(b.drill_date).localeCompare(String(a.drill_date)))[0]
      const openIssues = issues.filter((issue) => String(issue.dr_setup) === String(setup.id) && isUnresolvedIssue(issue)).length
      const application = apps.get(String(setup.application))
      return {
        ...setup,
        id: setup.id,
        application_name: application?.name,
        business_criticality: application?.business_criticality,
        rpo_requirement_min: application?.rpo_requirement_min,
        rto_requirement_min: application?.rto_requirement_min,
        primary_dc_name: dcNames.get(String(setup.primary_dc)),
        dr_dc_name: dcNames.get(String(setup.dr_dc)),
        primary_server_name: serverNames.get(String(setup.primary_server)),
        dr_server_name: serverNames.get(String(setup.dr_server)),
        primary_site_status: latestLog?.primary_site_status,
        dr_site_status: latestLog?.dr_site_status,
        sync_status: latestLog?.sync_status,
        replication_lag_sec: latestLog?.replication_lag_sec,
        rpo_actual_min: latestLog?.rpo_actual_min,
        failover_readiness: latestLog?.failover_readiness,
        checked_at: latestLog?.checked_at,
        drill_date: latestDrill?.drill_date,
        drill_result: latestDrill?.result,
        rto_actual_min: latestDrill?.rto_actual_min,
        drill_remarks: latestDrill?.remarks,
        open_issues: openIssues,
      }
    }))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleCreateDataCenter = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await dataCenterApi.create({
        name: dcForm.name.trim(),
        location: dcForm.location.trim(),
      })
      showTopRightToast('Data center added')
      setDcModalOpen(false)
      setDcForm({ name: '', location: '' })
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Add Data Center', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateSetup = async (e: FormEvent) => {
    e.preventDefault()
    if (!setupForm.application || !setupForm.primary_dc || !setupForm.dr_dc || !setupForm.primary_server || !setupForm.dr_server) {
      await showErrorAlert('Validation Error', 'All topology fields are required.')
      return
    }
    if (setupForm.primary_dc === setupForm.dr_dc) {
      await showErrorAlert('Validation Error', 'DR data center must differ from Primary data center.')
      return
    }
    if (setupForm.primary_server === setupForm.dr_server) {
      await showErrorAlert('Validation Error', 'DR server must differ from Primary server.')
      return
    }
    setSubmitting(true)
    try {
      await drApi.createSetup({
        application: Number(setupForm.application),
        primary_dc: Number(setupForm.primary_dc),
        dr_dc: Number(setupForm.dr_dc),
        primary_server: Number(setupForm.primary_server),
        dr_server: Number(setupForm.dr_server),
        replication_method: setupForm.replication_method.trim(),
      })
      showTopRightToast('DR setup created')
      setSetupModalOpen(false)
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Add DR Setup', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateStatusLog = async (e: FormEvent) => {
    e.preventDefault()
    if (!statusForm.dr_setup) {
      await showErrorAlert('Validation Error', 'Please select a DR setup.')
      return
    }
    setSubmitting(true)
    try {
      await drApi.createStatusLog({
        dr_setup: Number(statusForm.dr_setup),
        checked_at: new Date(statusForm.checked_at).toISOString(),
        primary_site_status: statusForm.primary_site_status,
        dr_site_status: statusForm.dr_site_status,
        sync_status: statusForm.sync_status,
        last_successful_sync_at: new Date(statusForm.last_successful_sync_at).toISOString(),
        replication_lag_sec: Number(statusForm.replication_lag_sec),
        rpo_actual_min: Number(statusForm.rpo_actual_min),
        failover_readiness: statusForm.failover_readiness,
        remarks: statusForm.remarks.trim() || null,
      })
      showTopRightToast('DR status logged')
      setStatusModalOpen(false)
      setStatusForm((p) => ({ ...p, remarks: '' }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Log DR Status', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateDrill = async (e: FormEvent) => {
    e.preventDefault()
    if (!drillForm.dr_setup) {
      await showErrorAlert('Validation Error', 'Please select a DR setup.')
      return
    }
    setSubmitting(true)
    try {
      await drApi.createDrill({
        dr_setup: Number(drillForm.dr_setup),
        drill_date: drillForm.drill_date,
        result: drillForm.result,
        rto_actual_min: drillForm.rto_actual_min !== '' ? Number(drillForm.rto_actual_min) : null,
        restored_at: drillForm.restored_at ? new Date(drillForm.restored_at).toISOString() : null,
        remarks: drillForm.remarks.trim() || null,
      })
      showTopRightToast('DR drill logged')
      setDrillModalOpen(false)
      setDrillForm((p) => ({ ...p, rto_actual_min: '', restored_at: '', remarks: '' }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Log DR Drill', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateIssue = async (e: FormEvent) => {
    e.preventDefault()
    if (!issueForm.dr_setup || !issueForm.responsible_officer) {
      await showErrorAlert('Validation Error', 'DR setup and responsible officer are required.')
      return
    }
    setSubmitting(true)
    try {
      await drApi.createIssue({
        dr_setup: Number(issueForm.dr_setup),
        description: issueForm.description.trim(),
        status: issueForm.status,
        responsible_officer: Number(issueForm.responsible_officer),
        target_resolution_date: issueForm.target_resolution_date,
        remarks: issueForm.remarks.trim() || null,
      })
      showTopRightToast('DR issue reported')
      setIssueModalOpen(false)
      setIssueForm((p) => ({ ...p, description: '', remarks: '' }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Report DR Issue', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const columns: Column<DrRow>[] = [
    { key: 'application_name', header: 'Application', render: (row) => <span className="font-semibold text-gray-900 dark:text-white">{text(row.application_name)}</span> },
    { key: 'business_criticality', header: 'Criticality', render: (row) => <StatusBadge status={text(row.business_criticality)} /> },
    { key: 'primary_server_name', header: 'Primary server', render: (row) => <span><span className="block text-[10px] text-gray-400">Primary</span>{text(row.primary_server_name)}</span> },
    { key: 'primary_site_status', header: 'Primary status', render: (row) => <StatusBadge status={text(row.primary_site_status)} /> },
    { key: 'dr_server_name', header: 'DR server', render: (row) => <span><span className="block text-[10px] text-gray-400">DR site</span>{text(row.dr_server_name)}</span> },
    { key: 'dr_site_status', header: 'DR status', render: (row) => <StatusBadge status={text(row.dr_site_status)} /> },
    { key: 'sync_status', header: 'Synchronization', render: (row) => <StatusBadge status={text(row.sync_status)} /> },
    { key: 'replication_lag_sec', header: 'Sync lag', render: (row) => row.replication_lag_sec === undefined ? '—' : `${row.replication_lag_sec} sec` },
    { key: 'rpo_actual_min', header: 'RPO actual / req.', render: (row) => <ActualRequirement actual={row.rpo_actual_min} required={row.rpo_requirement_min} /> },
    { key: 'rto_actual_min', header: 'RTO actual / req.', render: (row) => <ActualRequirement actual={row.rto_actual_min} required={row.rto_requirement_min} /> },
    { key: 'failover_readiness', header: 'Failover readiness', render: (row) => <StatusBadge status={text(row.failover_readiness)} /> },
    { key: 'drill_result', header: 'Latest drill', render: (row) => <span><StatusBadge status={text(row.drill_result)} /><span className="mt-1 block text-[10px] text-gray-400">{text(row.drill_date)}</span></span> },
    { key: 'open_issues', header: 'Open issues', render: (row) => <span className={Number(row.open_issues) ? 'font-bold text-rose-700 dark:text-rose-300' : 'text-gray-500'}>{text(row.open_issues)}</span> },
    { key: 'checked_at', header: 'Last checked', render: (row) => text(row.checked_at) },
    { key: 'drill_remarks', header: 'Drill remarks', render: (row) => text(row.drill_remarks) },
  ]

  const syncHealthy = rows.filter((row) => String(row.sync_status).toUpperCase() === 'SYNCED').length
  const ready = rows.filter((row) => /ready|healthy|pass/i.test(String(row.failover_readiness))).length

  const visibleRows = !filter
    ? rows
    : filter === 'synced'
      ? rows.filter((row) => equalsIgnoreCase(row.sync_status, 'SYNCED'))
      : rows.filter((row) => matches?.[filter].has(String(row.id)))

  const setupOptions = rows.map((r) => ({
    value: String(r.id),
    label: `${r.application_name || `App #${r.application}`} (${r.primary_server_name || r.primary_server} -> ${r.dr_server_name || r.dr_server})`,
  }))

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 pb-4 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-md bg-rose-100 p-2 text-rose-800 dark:bg-rose-950 dark:text-rose-300"><ShieldAlert className="h-5 w-5" /></span>
          <div><h1 className="text-xl font-bold text-gray-900 dark:text-white">DR / BCP Monitoring</h1><p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">Primary and recovery posture, synchronization, recovery objectives, and drill outcomes.</p></div>
        </div>
        {canPost && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDcModalOpen(true)}>
              <Building2 className="h-4 w-4" /> Add Data Center
            </Button>
            <Button variant="outline" size="sm" onClick={() => setStatusModalOpen(true)}>
              <Plus className="h-4 w-4" /> Log DR Status
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDrillModalOpen(true)}>
              <Plus className="h-4 w-4" /> Log DR Drill
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIssueModalOpen(true)}>
              <Plus className="h-4 w-4" /> Report Issue
            </Button>
            <Button variant="primary" size="sm" onClick={() => setSetupModalOpen(true)}>
              <Plus className="h-4 w-4" /> Add DR Setup
            </Button>
          </div>
        )}
      </header>
      <div className="grid grid-cols-3 gap-3">
        <Metric label="DR setups" value={rows.length} />
        <Metric label="Currently synchronized" value={`${syncHealthy} / ${rows.length}`} />
        <Metric label="Failover ready" value={`${ready} / ${rows.length}`} />
      </div>
      {filter && <DashboardFilterBanner label={filterLabels[filter]} onClear={() => setSearchParams({})} related={filter === 'critical' ? criticalRelated : []} />}
      <OperationalTable columns={columns} data={visibleRows as (DrRow & ApiRecord)[]} isLoading={loading} searchPlaceholder="Search applications, sites, and DR status" filters={tableFilters} emptyTitle="No DR setups" />

      <Modal isOpen={setupModalOpen} onClose={() => setSetupModalOpen(false)} title="Add DR Setup" subtitle="DR & BCP Topology" icon={ShieldAlert}>
        <form onSubmit={handleCreateSetup} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Application *" required placeholder="Select application" value={setupForm.application} onChange={(e) => setSetupForm({ ...setupForm, application: e.target.value })} options={applications.map((a) => ({ value: String(a.id), label: a.name || `App ${a.id}` }))} />
            <Input label="Replication Method *" required value={setupForm.replication_method} onChange={(e) => setSetupForm({ ...setupForm, replication_method: e.target.value })} placeholder="Synchronous / Asynchronous" />
            <Select label="Primary Data Center *" required placeholder="Select primary DC" value={setupForm.primary_dc} onChange={(e) => setSetupForm({ ...setupForm, primary_dc: e.target.value })} options={dataCenters.map((d) => ({ value: String(d.id), label: `${d.name} (${d.location})` }))} />
            <Select label="DR Data Center *" required placeholder="Select DR DC" value={setupForm.dr_dc} onChange={(e) => setSetupForm({ ...setupForm, dr_dc: e.target.value })} options={dataCenters.map((d) => ({ value: String(d.id), label: `${d.name} (${d.location})` }))} />
            <Select label="Primary Server *" required placeholder="Select primary server" value={setupForm.primary_server} onChange={(e) => setSetupForm({ ...setupForm, primary_server: e.target.value })} options={servers.map((s) => ({ value: String(s.id), label: s.name || s.ims_code || `Server ${s.id}` }))} />
            <Select label="DR Server *" required placeholder="Select DR server" value={setupForm.dr_server} onChange={(e) => setSetupForm({ ...setupForm, dr_server: e.target.value })} options={servers.map((s) => ({ value: String(s.id), label: s.name || s.ims_code || `Server ${s.id}` }))} />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setSetupModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save DR Setup</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={statusModalOpen} onClose={() => setStatusModalOpen(false)} title="Log DR Status" subtitle="DR & BCP Monitoring" icon={ShieldAlert}>
        <form onSubmit={handleCreateStatusLog} className="space-y-4 p-6">
          <Select label="DR Setup *" required placeholder="Select DR setup" value={statusForm.dr_setup} onChange={(e) => setStatusForm({ ...statusForm, dr_setup: e.target.value })} options={setupOptions} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Checked At *" type="datetime-local" required value={statusForm.checked_at} onChange={(e) => setStatusForm({ ...statusForm, checked_at: e.target.value })} />
            <Input label="Last Successful Sync *" type="datetime-local" required value={statusForm.last_successful_sync_at} onChange={(e) => setStatusForm({ ...statusForm, last_successful_sync_at: e.target.value })} />
            <Select label="Primary Site Status *" value={statusForm.primary_site_status} onChange={(e) => setStatusForm({ ...statusForm, primary_site_status: e.target.value })} options={[{ value: 'UP', label: 'UP' }, { value: 'DEGRADED', label: 'DEGRADED' }, { value: 'DOWN', label: 'DOWN' }]} />
            <Select label="DR Site Status *" value={statusForm.dr_site_status} onChange={(e) => setStatusForm({ ...statusForm, dr_site_status: e.target.value })} options={[{ value: 'UP', label: 'UP' }, { value: 'DEGRADED', label: 'DEGRADED' }, { value: 'DOWN', label: 'DOWN' }]} />
            <Select label="Sync Status *" value={statusForm.sync_status} onChange={(e) => setStatusForm({ ...statusForm, sync_status: e.target.value })} options={[{ value: 'SYNCED', label: 'SYNCED' }, { value: 'WARNING', label: 'WARNING' }, { value: 'CRITICAL', label: 'CRITICAL' }]} />
            <Select label="Failover Readiness *" value={statusForm.failover_readiness} onChange={(e) => setStatusForm({ ...statusForm, failover_readiness: e.target.value })} options={[{ value: 'READY', label: 'READY' }, { value: 'NOT_READY', label: 'NOT READY' }]} />
            <Input label="Replication Lag (sec) *" type="number" min={0} required value={statusForm.replication_lag_sec} onChange={(e) => setStatusForm({ ...statusForm, replication_lag_sec: e.target.value })} />
            <Input label="Actual RPO (min) *" type="number" min={0} required value={statusForm.rpo_actual_min} onChange={(e) => setStatusForm({ ...statusForm, rpo_actual_min: e.target.value })} />
          </div>
          <Input label="Remarks" value={statusForm.remarks} onChange={(e) => setStatusForm({ ...statusForm, remarks: e.target.value })} />
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setStatusModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Status Log</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={drillModalOpen} onClose={() => setDrillModalOpen(false)} title="Log DR Drill" subtitle="DR & BCP Monitoring" icon={ShieldAlert}>
        <form onSubmit={handleCreateDrill} className="space-y-4 p-6">
          <Select label="DR Setup *" required placeholder="Select DR setup" value={drillForm.dr_setup} onChange={(e) => setDrillForm({ ...drillForm, dr_setup: e.target.value })} options={setupOptions} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Drill Date *" type="date" required value={drillForm.drill_date} onChange={(e) => setDrillForm({ ...drillForm, drill_date: e.target.value })} />
            <Select label="Result *" value={drillForm.result} onChange={(e) => setDrillForm({ ...drillForm, result: e.target.value })} options={[{ value: 'PASS', label: 'PASS' }, { value: 'FAIL', label: 'FAIL' }]} />
            <Input label="Actual RTO (min)" type="number" min={0} value={drillForm.rto_actual_min} onChange={(e) => setDrillForm({ ...drillForm, rto_actual_min: e.target.value })} />
            <Input label="Restored At" type="datetime-local" value={drillForm.restored_at} onChange={(e) => setDrillForm({ ...drillForm, restored_at: e.target.value })} />
          </div>
          <Input label="Remarks" value={drillForm.remarks} onChange={(e) => setDrillForm({ ...drillForm, remarks: e.target.value })} />
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setDrillModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Drill</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={issueModalOpen} onClose={() => setIssueModalOpen(false)} title="Report DR Issue" subtitle="DR & BCP Monitoring" icon={ShieldAlert}>
        <form onSubmit={handleCreateIssue} className="space-y-4 p-6">
          <Select label="DR Setup *" required placeholder="Select DR setup" value={issueForm.dr_setup} onChange={(e) => setIssueForm({ ...issueForm, dr_setup: e.target.value })} options={setupOptions} />
          <Input label="Description *" required value={issueForm.description} onChange={(e) => setIssueForm({ ...issueForm, description: e.target.value })} placeholder="Describe the DR/replication issue" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Responsible Officer *" required placeholder="Select IT staff" value={issueForm.responsible_officer} onChange={(e) => setIssueForm({ ...issueForm, responsible_officer: e.target.value })} options={staffList.map((st) => ({ value: String(st.id), label: `${st.staff_code} - ${st.name}` }))} />
            <Select label="Status *" value={issueForm.status} onChange={(e) => setIssueForm({ ...issueForm, status: e.target.value })} options={[{ value: 'OPEN', label: 'OPEN' }, { value: 'IN_PROGRESS', label: 'IN PROGRESS' }, { value: 'RESOLVED', label: 'RESOLVED' }]} />
            <Input label="Target Resolution Date *" type="date" required value={issueForm.target_resolution_date} onChange={(e) => setIssueForm({ ...issueForm, target_resolution_date: e.target.value })} />
            <Input label="Remarks" value={issueForm.remarks} onChange={(e) => setIssueForm({ ...issueForm, remarks: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setIssueModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Issue</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={dcModalOpen} onClose={() => setDcModalOpen(false)} title="Add Data Center" subtitle="DR & BCP Topology" icon={Building2}>
        <form onSubmit={handleCreateDataCenter} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Data Center Name *" required value={dcForm.name} onChange={(e) => setDcForm({ ...dcForm, name: e.target.value })} placeholder="e.g. Baluwatar Primary DC" />
            <Input label="Location *" required value={dcForm.location} onChange={(e) => setDcForm({ ...dcForm, location: e.target.value })} placeholder="e.g. Kathmandu" />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setDcModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Data Center</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function ActualRequirement({ actual, required }: { actual: unknown; required: unknown }) {
  const actualNumber = Number(actual)
  const requiredNumber = Number(required)
  const measured = actual !== null && actual !== undefined && Number.isFinite(actualNumber)
  const limitExists = required !== null && required !== undefined && Number.isFinite(requiredNumber)
  const compliant = measured && limitExists && actualNumber <= requiredNumber
  return <span className="whitespace-nowrap"><span className={measured && limitExists ? compliant ? 'font-semibold text-emerald-700 dark:text-emerald-300' : 'font-semibold text-rose-700 dark:text-rose-300' : 'text-gray-500'}>{minutes(actual)}</span><span className="text-gray-400"> / {minutes(required)}</span></span>
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="border-y border-gray-200 py-3 dark:border-zinc-800"><p className="text-[10px] font-semibold uppercase text-gray-500">{label}</p><p className="mt-1 text-xl font-bold tabular-nums text-gray-900 dark:text-white">{value}</p></div>
}
