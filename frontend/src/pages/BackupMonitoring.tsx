import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HardDrive, Plus, UserPlus } from 'lucide-react'
import { applicationApi, type ApplicationRecord } from '../api/applicationApi'
import { backupApi, type BackupRecord } from '../api/backupApi'
import { departmentService } from '../api/department'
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
import { equalsIgnoreCase, parseFilter } from '../utils/dashboardFilters'
import { showErrorAlert, showTopRightToast } from '../utils/sweetalert'
import { dueDateChoices, type TableFilter } from '../utils/tableFilters'

type BackupRow = BackupRecord & {
  application_name?: string
  server_name?: string
  latest_run_status?: string
  latest_run_at?: string
  latest_run_size?: string | number
  latest_restore_result?: string
  latest_restore_at?: string
}

const text = (value: unknown) => value === null || value === undefined || value === '' ? '—' : String(value)

const filterLabels = {
  successful: 'policies with a successful backup run this month',
  'latest-successful': 'policies whose latest run succeeded',
  'latest-failed': 'policies whose latest run failed',
}

const tableFilters: TableFilter<BackupRow>[] = [
  { key: 'latest_run_status', label: 'Latest backup', value: (row) => row.latest_run_status, blankLabel: 'No runs logged' },
  { key: 'latest_restore_result', label: 'Restore test', value: (row) => row.latest_restore_result, blankLabel: 'Not tested' },
  { key: 'backup_category', label: 'Category', value: (row) => row.backup_category },
  { key: 'backup_type', label: 'Backup type', value: (row) => row.backup_type },
  { key: 'backup_frequency', label: 'Frequency', value: (row) => row.backup_frequency },
  { key: 'application', label: 'Application', value: (row) => row.application_name },
  { key: 'server', label: 'Server', value: (row) => row.server_name },
  { key: 'next_review_date', label: 'Next review', choices: dueDateChoices((row) => row.next_review_date, 'Overdue') },
  { key: 'offsite_status', label: 'Offsite', value: (row) => row.offsite_status },
  { key: 'immutable_status', label: 'Immutable', value: (row) => row.immutable_status },
  { key: 'encryption_status', label: 'Encryption', value: (row) => row.encryption_status },
]

export default function BackupMonitoring() {
  const { user } = useAuth()
  const canPost = isItDepartmentStaff(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = parseFilter(searchParams.get('filter'), filterLabels)

  const [rows, setRows] = useState<BackupRow[]>([])
  const [successfulIds, setSuccessfulIds] = useState<Set<string>>(new Set())
  const [applications, setApplications] = useState<ApplicationRecord[]>([])
  const [servers, setServers] = useState<ServerRecord[]>([])
  const [staffList, setStaffList] = useState<StaffRecord[]>([])
  const [departments, setDepartments] = useState<{ id: number | string; name: string }[]>([])
  const [loading, setLoading] = useState(true)

  const [policyModalOpen, setPolicyModalOpen] = useState(false)
  const [runModalOpen, setRunModalOpen] = useState(false)
  const [restoreModalOpen, setRestoreModalOpen] = useState(false)
  const [staffModalOpen, setStaffModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [staffForm, setStaffForm] = useState({ department: '', staff_code: '', name: '', role: 'IT Support' })

  const [policyForm, setPolicyForm] = useState({
    server: '',
    application: '',
    responsible_officer: '',
    backup_type: 'Full',
    backup_category: 'database' as 'application' | 'database' | 'file',
    backup_frequency: 'Daily',
    scheduled_time: '02:00',
    destination: 'NAS / Offsite Vault',
    location: 'Baluwatar DC',
    offsite_status: 'YES',
    immutable_status: 'YES',
    retention_days: '30',
    encryption_status: 'ENCRYPTED',
    next_review_date: new Date().toISOString().slice(0, 10),
    remarks: '',
  })

  const [runForm, setRunForm] = useState({
    backup_record: '',
    started_at: new Date().toISOString().slice(0, 16),
    status: 'SUCCESS',
    size_gb: '',
    failure_details: '',
  })

  const [restoreForm, setRestoreForm] = useState({
    backup_record: '',
    tested_at: new Date().toISOString().slice(0, 16),
    result: 'PASS',
    remarks: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    const [records, runs, tests, apps, serverList, staffs, depts] = await Promise.all([
      backupApi.records().catch(() => []), backupApi.runs().catch(() => []), backupApi.restoreTests().catch(() => []),
      applicationApi.list().catch(() => []), serverApi.list().catch(() => []), staffApi.list().catch(() => []),
      departmentService.list().catch(() => []),
    ])
    setApplications(apps)
    setServers(serverList)
    setStaffList(staffs)
    setDepartments(Array.isArray(depts) ? depts : [])

    // The backend counts the month from its first day in UTC.
    const today = new Date()
    const monthStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)
    setSuccessfulIds(new Set(runs
      .filter((run) => equalsIgnoreCase(run.status, 'SUCCESS') && Date.parse(String(run.started_at)) >= monthStart)
      .map((run) => String(run.backup_record))))

    const applicationsById = new Map(apps.map((application) => [String(application.id), application.name]))
    const serversById = new Map(serverList.map((server) => [String(server.id), server.name || server.ims_code]))
    setRows(records.map((record) => {
      const latestRun = runs.filter((run) => String(run.backup_record) === String(record.id)).sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0]
      const latestTest = tests.filter((test) => String(test.backup_record) === String(record.id)).sort((a, b) => String(b.tested_at).localeCompare(String(a.tested_at)))[0]
      return {
        ...record,
        application_name: applicationsById.get(String(record.application)),
        server_name: serversById.get(String(record.server)),
        latest_run_status: text(latestRun?.status),
        latest_run_at: text(latestRun?.started_at),
        latest_run_size: latestRun?.size_gb === undefined ? undefined : String(latestRun.size_gb),
        latest_restore_result: text(latestTest?.result),
        latest_restore_at: text(latestTest?.tested_at),
      }
    }))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleCreatePolicy = async (e: FormEvent) => {
    e.preventDefault()
    if (!policyForm.server || !policyForm.application || !policyForm.responsible_officer) {
      await showErrorAlert('Validation Error', 'Server, application, and responsible officer are required.')
      return
    }
    setSubmitting(true)
    try {
      await backupApi.createRecord({
        server: Number(policyForm.server),
        application: Number(policyForm.application),
        responsible_officer: Number(policyForm.responsible_officer),
        backup_type: policyForm.backup_type.trim(),
        backup_category: policyForm.backup_category,
        backup_frequency: policyForm.backup_frequency.trim(),
        scheduled_time: policyForm.scheduled_time.length === 5 ? `${policyForm.scheduled_time}:00` : policyForm.scheduled_time,
        destination: policyForm.destination.trim(),
        location: policyForm.location.trim(),
        offsite_status: policyForm.offsite_status,
        immutable_status: policyForm.immutable_status,
        retention_days: Number(policyForm.retention_days),
        encryption_status: policyForm.encryption_status,
        next_review_date: policyForm.next_review_date,
        remarks: policyForm.remarks.trim() || null,
      })
      showTopRightToast('Backup policy added')
      setPolicyModalOpen(false)
      setPolicyForm((p) => ({ ...p, remarks: '' }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Add Backup Policy', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateRun = async (e: FormEvent) => {
    e.preventDefault()
    if (!runForm.backup_record) {
      await showErrorAlert('Validation Error', 'Please select a backup policy.')
      return
    }
    setSubmitting(true)
    try {
      await backupApi.createRun({
        backup_record: Number(runForm.backup_record),
        started_at: new Date(runForm.started_at).toISOString(),
        status: runForm.status,
        size_gb: Number(runForm.size_gb),
        failure_details: runForm.failure_details.trim() || null,
      })
      showTopRightToast('Backup run logged')
      setRunModalOpen(false)
      setRunForm((p) => ({ ...p, size_gb: '', failure_details: '' }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Log Backup Run', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault()
    if (!staffForm.department) {
      await showErrorAlert('Validation Error', 'Please select a department.')
      return
    }
    setSubmitting(true)
    try {
      const created = await staffApi.create({
        department: Number(staffForm.department),
        staff_code: staffForm.staff_code.trim(),
        name: staffForm.name.trim(),
        role: staffForm.role.trim(),
      })
      showTopRightToast('Staff member added')
      setStaffModalOpen(false)
      setStaffForm({ department: '', staff_code: '', name: '', role: 'IT Support' })
      setPolicyForm((p) => ({ ...p, responsible_officer: String(created.id) }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Add Staff', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateRestoreTest = async (e: FormEvent) => {
    e.preventDefault()
    if (!restoreForm.backup_record) {
      await showErrorAlert('Validation Error', 'Please select a backup policy.')
      return
    }
    setSubmitting(true)
    try {
      await backupApi.createRestoreTest({
        backup_record: Number(restoreForm.backup_record),
        tested_at: new Date(restoreForm.tested_at).toISOString(),
        result: restoreForm.result,
        remarks: restoreForm.remarks.trim() || null,
      })
      showTopRightToast('Restore test logged')
      setRestoreModalOpen(false)
      setRestoreForm((p) => ({ ...p, remarks: '' }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Log Restore Test', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const columns: Column<BackupRow>[] = [
    { key: 'application_name', header: 'Application', render: (row) => <span className="font-semibold text-gray-900 dark:text-white">{text(row.application_name)}</span> },
    { key: 'server_name', header: 'Server', render: (row) => text(row.server_name) },
    { key: 'backup_type', header: 'Type', render: (row) => text(row.backup_type) },
    { key: 'backup_category', header: 'Category', render: (row) => text(row.backup_category) },
    { key: 'backup_frequency', header: 'Frequency', render: (row) => text(row.backup_frequency) },
    { key: 'scheduled_time', header: 'Scheduled', render: (row) => text(row.scheduled_time) },
    { key: 'destination', header: 'Destination', render: (row) => text(row.destination) },
    { key: 'offsite_status', header: 'Offsite', render: (row) => <StatusBadge status={text(row.offsite_status)} /> },
    { key: 'immutable_status', header: 'Immutable', render: (row) => <StatusBadge status={text(row.immutable_status)} /> },
    { key: 'encryption_status', header: 'Encryption', render: (row) => <StatusBadge status={text(row.encryption_status)} /> },
    { key: 'latest_run_status', header: 'Latest backup', render: (row) => <StatusBadge status={text(row.latest_run_status)} /> },
    { key: 'latest_run_at', header: 'Last run', render: (row) => text(row.latest_run_at) },
    { key: 'latest_run_size', header: 'Size (GB)', render: (row) => text(row.latest_run_size) },
    { key: 'latest_restore_result', header: 'Restore test', render: (row) => <StatusBadge status={text(row.latest_restore_result)} /> },
    { key: 'latest_restore_at', header: 'Restore tested', render: (row) => text(row.latest_restore_at) },
    { key: 'next_review_date', header: 'Next review', render: (row) => text(row.next_review_date) },
    { key: 'retention_days', header: 'Retention (days)', render: (row) => text(row.retention_days) },
    { key: 'remarks', header: 'Remarks', render: (row) => text(row.remarks) },
  ]

  const successful = rows.filter((row) => String(row.latest_run_status).toUpperCase() === 'SUCCESS').length
  const protectedCopies = rows.filter((row) => /yes|enabled|active|true/i.test(`${row.offsite_status} ${row.immutable_status}`)).length
  const tested = rows.filter((row) => row.latest_restore_result !== '—').length

  const visibleRows = rows.filter((row) => {
    if (filter === 'successful') return successfulIds.has(String(row.id))
    if (filter === 'latest-successful') return equalsIgnoreCase(row.latest_run_status, 'SUCCESS')
    if (filter === 'latest-failed') return /^fail(ed)?$/i.test(String(row.latest_run_status))
    return true
  })

  const policyOptions = rows.map((r) => ({
    value: String(r.id),
    label: `${r.application_name || `App #${r.application}`} on ${r.server_name || `Server #${r.server}`} (${r.backup_category})`,
  }))

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 pb-4 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-md bg-amber-100 p-2 text-amber-800 dark:bg-amber-950 dark:text-amber-300"><HardDrive className="h-5 w-5" /></span>
          <div><h1 className="text-xl font-bold text-gray-900 dark:text-white">Backup Monitoring</h1><p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">Backup policies, latest execution outcomes, offsite controls, and restore verification.</p></div>
        </div>
        {canPost && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setStaffModalOpen(true)}>
              <UserPlus className="h-4 w-4" /> Add Staff
            </Button>
            <Button variant="outline" size="sm" onClick={() => setRunModalOpen(true)}>
              <Plus className="h-4 w-4" /> Log Backup Run
            </Button>
            <Button variant="outline" size="sm" onClick={() => setRestoreModalOpen(true)}>
              <Plus className="h-4 w-4" /> Log Restore Test
            </Button>
            <Button variant="primary" size="sm" onClick={() => setPolicyModalOpen(true)}>
              <Plus className="h-4 w-4" /> Add Backup Policy
            </Button>
          </div>
        )}
      </header>
      <div className="grid grid-cols-3 gap-3">
        <Metric label="Backup policies" value={rows.length} />
        <Metric label="Latest runs successful" value={`${successful} / ${rows.length}`} />
        <Metric label="Policies with restore test" value={`${tested} / ${rows.length}`} note={`${protectedCopies} show offsite or immutable protection`} />
      </div>
      {filter && <DashboardFilterBanner label={filterLabels[filter]} onClear={() => setSearchParams({})} />}
      <OperationalTable columns={columns} data={visibleRows as (BackupRow & ApiRecord)[]} isLoading={loading} searchPlaceholder="Search backup policies and outcomes" filters={tableFilters} emptyTitle={filter ? 'No matching backup policies' : 'No backup policies'} />

      <Modal isOpen={policyModalOpen} onClose={() => setPolicyModalOpen(false)} title="Add Backup Policy" subtitle="Backup Monitoring" icon={HardDrive}>
        <form onSubmit={handleCreatePolicy} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Application *" required placeholder="Select application" value={policyForm.application} onChange={(e) => setPolicyForm({ ...policyForm, application: e.target.value })} options={applications.map((a) => ({ value: String(a.id), label: a.name || `App ${a.id}` }))} />
            <Select label="Server *" required placeholder="Select server" value={policyForm.server} onChange={(e) => setPolicyForm({ ...policyForm, server: e.target.value })} options={servers.map((s) => ({ value: String(s.id), label: s.name || s.ims_code || `Server ${s.id}` }))} />
            <Select label="Responsible Officer *" required placeholder="Select IT staff" value={policyForm.responsible_officer} onChange={(e) => setPolicyForm({ ...policyForm, responsible_officer: e.target.value })} options={staffList.map((st) => ({ value: String(st.id), label: `${st.staff_code} - ${st.name}` }))} />
            <Select label="Backup Category *" value={policyForm.backup_category} onChange={(e) => setPolicyForm({ ...policyForm, backup_category: e.target.value as 'application' | 'database' | 'file' })} options={[{ value: 'database', label: 'Database' }, { value: 'application', label: 'Application' }, { value: 'file', label: 'File' }]} />
            <Input label="Backup Type *" required value={policyForm.backup_type} onChange={(e) => setPolicyForm({ ...policyForm, backup_type: e.target.value })} placeholder="Full / Incremental" />
            <Input label="Frequency *" required value={policyForm.backup_frequency} onChange={(e) => setPolicyForm({ ...policyForm, backup_frequency: e.target.value })} placeholder="Daily / Weekly" />
            <Input label="Scheduled Time *" type="time" required value={policyForm.scheduled_time} onChange={(e) => setPolicyForm({ ...policyForm, scheduled_time: e.target.value })} />
            <Input label="Retention (Days) *" type="number" min={1} required value={policyForm.retention_days} onChange={(e) => setPolicyForm({ ...policyForm, retention_days: e.target.value })} />
            <Input label="Destination *" required value={policyForm.destination} onChange={(e) => setPolicyForm({ ...policyForm, destination: e.target.value })} />
            <Input label="Location *" required value={policyForm.location} onChange={(e) => setPolicyForm({ ...policyForm, location: e.target.value })} />
            <Select label="Offsite Status *" value={policyForm.offsite_status} onChange={(e) => setPolicyForm({ ...policyForm, offsite_status: e.target.value })} options={[{ value: 'YES', label: 'YES' }, { value: 'NO', label: 'NO' }]} />
            <Select label="Immutable Status *" value={policyForm.immutable_status} onChange={(e) => setPolicyForm({ ...policyForm, immutable_status: e.target.value })} options={[{ value: 'YES', label: 'YES' }, { value: 'NO', label: 'NO' }]} />
            <Select label="Encryption Status *" value={policyForm.encryption_status} onChange={(e) => setPolicyForm({ ...policyForm, encryption_status: e.target.value })} options={[{ value: 'ENCRYPTED', label: 'Encrypted' }, { value: 'UNENCRYPTED', label: 'Unencrypted' }]} />
            <Input label="Next Review Date *" type="date" required value={policyForm.next_review_date} onChange={(e) => setPolicyForm({ ...policyForm, next_review_date: e.target.value })} />
          </div>
          <Input label="Remarks" value={policyForm.remarks} onChange={(e) => setPolicyForm({ ...policyForm, remarks: e.target.value })} />
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setPolicyModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Policy</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={runModalOpen} onClose={() => setRunModalOpen(false)} title="Log Backup Run" subtitle="Backup Monitoring" icon={HardDrive}>
        <form onSubmit={handleCreateRun} className="space-y-4 p-6">
          <Select label="Backup Policy *" required placeholder="Select backup policy" value={runForm.backup_record} onChange={(e) => setRunForm({ ...runForm, backup_record: e.target.value })} options={policyOptions} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Started At *" type="datetime-local" required value={runForm.started_at} onChange={(e) => setRunForm({ ...runForm, started_at: e.target.value })} />
            <Select label="Status *" value={runForm.status} onChange={(e) => setRunForm({ ...runForm, status: e.target.value })} options={[{ value: 'SUCCESS', label: 'Success' }, { value: 'FAILED', label: 'Failed' }, { value: 'WARNING', label: 'Warning' }]} />
            <Input label="Size (GB) *" type="number" step="0.01" min={0} required value={runForm.size_gb} onChange={(e) => setRunForm({ ...runForm, size_gb: e.target.value })} />
          </div>
          <Input label="Failure Details" value={runForm.failure_details} onChange={(e) => setRunForm({ ...runForm, failure_details: e.target.value })} placeholder="Optional error details if failed" />
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setRunModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Run</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={restoreModalOpen} onClose={() => setRestoreModalOpen(false)} title="Log Restore Test" subtitle="Backup Monitoring" icon={HardDrive}>
        <form onSubmit={handleCreateRestoreTest} className="space-y-4 p-6">
          <Select label="Backup Policy *" required placeholder="Select backup policy" value={restoreForm.backup_record} onChange={(e) => setRestoreForm({ ...restoreForm, backup_record: e.target.value })} options={policyOptions} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Tested At *" type="datetime-local" required value={restoreForm.tested_at} onChange={(e) => setRestoreForm({ ...restoreForm, tested_at: e.target.value })} />
            <Select label="Result *" value={restoreForm.result} onChange={(e) => setRestoreForm({ ...restoreForm, result: e.target.value })} options={[{ value: 'PASS', label: 'Pass' }, { value: 'FAIL', label: 'Fail' }]} />
          </div>
          <Input label="Remarks" value={restoreForm.remarks} onChange={(e) => setRestoreForm({ ...restoreForm, remarks: e.target.value })} />
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setRestoreModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Restore Test</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={staffModalOpen} onClose={() => setStaffModalOpen(false)} title="Add Staff Member" subtitle="IT Staff Directory" icon={UserPlus}>
        <form onSubmit={handleCreateStaff} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Staff Code *" required value={staffForm.staff_code} onChange={(e) => setStaffForm({ ...staffForm, staff_code: e.target.value })} placeholder="e.g. IT-101" />
            <Input label="Full Name *" required value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} placeholder="e.g. Ram Sharma" />
            <Select label="Department *" required placeholder="Select department" value={staffForm.department} onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })} options={departments.map((d) => ({ value: String(d.id), label: d.name }))} />
            <Input label="Role *" required value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })} placeholder="IT Support / Systems Admin" />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setStaffModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Staff</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function Metric({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return <div className="border-y border-gray-200 py-3 dark:border-zinc-800"><p className="text-[10px] font-semibold uppercase text-gray-500">{label}</p><p className="mt-1 text-xl font-bold tabular-nums text-gray-900 dark:text-white">{value}</p>{note && <p className="mt-1 text-[10px] text-gray-500 dark:text-zinc-500">{note}</p>}</div>
}
