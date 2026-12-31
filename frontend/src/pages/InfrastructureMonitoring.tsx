import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Activity, Cpu, HardDrive, MemoryStick, Plus } from 'lucide-react'
import { computerApi } from '../api/computerApi'
import { monitoringApi, type ResourceSnapshot } from '../api/monitoringApi'
import { serverApi, type ServerRecord } from '../api/serverApi'
import type { ApiRecord } from '../api/systemsApiUtils'
import { Button } from '../components/Button'
import { DashboardFilterBanner } from '../components/DashboardFilterBanner'
import { Input } from '../components/Input'
import { Modal } from '../components/Modal'
import { OperationalTable } from '../components/OperationalTable'
import { Select } from '../components/Select'
import type { Column } from '../components/Table'
import { useAuth } from '../context/AuthContext'
import { extractApiError, isItDepartmentStaff } from '../utils/accessControl'
import { parseFilter, resourceFilters } from '../utils/dashboardFilters'
import { showErrorAlert, showTopRightToast } from '../utils/sweetalert'
import { ageChoices, usageChoices, type TableFilter } from '../utils/tableFilters'

type MonitoringRow = ResourceSnapshot & { system_name?: string; system_type?: string; environment?: string; cpu_utilization_pct?: number | null }

function Utilization({ value, threshold }: { value?: number | null; threshold: number }) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return <span className="text-gray-400">Not reported</span>
  const percentage = Math.max(0, Math.min(100, Number(value)))
  const alert = percentage > threshold
  return (
    <div className="min-w-32">
      <div className="mb-1 flex justify-between text-xs tabular-nums"><span className={alert ? 'font-bold text-rose-700 dark:text-rose-300' : 'text-gray-700 dark:text-zinc-200'}>{percentage.toFixed(1)}%</span><span className="text-gray-400">{threshold}%</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800"><div className={`h-full rounded-full ${alert ? 'bg-rose-600' : percentage >= threshold - 10 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${percentage}%` }} /></div>
    </div>
  )
}

const GB_TO_BYTES = 1024 ** 3

const filterLabels: Record<keyof typeof resourceFilters, string> = {
  storage: 'systems with storage above 80%',
  ram: 'systems with RAM above 85%',
  'over-limit': 'systems with storage above 80% or RAM above 85%',
  warning: 'systems with storage from 80% or RAM from 85%',
  critical: 'systems with storage or RAM from 95%',
}

const tableFilters: TableFilter<MonitoringRow>[] = [
  { key: 'system_type', label: 'System type', value: (row) => row.system_type },
  { key: 'environment', label: 'Server environment', value: (row) => row.environment, blankLabel: 'Not recorded (includes computers)' },
  { key: 'ram', label: 'RAM used', choices: usageChoices((row) => row.ram_utilization_pct, 85) },
  { key: 'storage', label: 'Storage used', choices: usageChoices((row) => row.storage_utilization_pct, 80) },
  { key: 'collected_at', label: 'Last collected', choices: ageChoices((row) => row.collected_at) },
]

export default function InfrastructureMonitoring() {
  const { user } = useAuth()
  const canPost = isItDepartmentStaff(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const filter = parseFilter(searchParams.get('filter'), filterLabels)

  const [rows, setRows] = useState<MonitoringRow[]>([])
  const [servers, setServers] = useState<ServerRecord[]>([])
  const [computers, setComputers] = useState<{ id: number; host_name?: string; ims_code?: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState({
    targetType: 'server' as 'server' | 'computer',
    targetId: '',
    collected_at: new Date().toISOString().slice(0, 16),
    physical_disk_gb: '',
    mounted_total_gb: '',
    mounted_used_gb: '',
    ram_total_mb: '',
    ram_used_mb: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    const [snapshots, serverList, computerList] = await Promise.all([
      monitoringApi.list().catch(() => []),
      serverApi.list().catch(() => []),
      computerApi.list().catch(() => []),
    ])
    setServers(serverList)
    setComputers(Array.isArray(computerList) ? computerList : [])

    const serverNames = new Map(serverList.map((server) => [String(server.id), server.name || server.ims_code || `Server ${server.id}`]))
    const serverEnvironments = new Map(serverList.map((server) => [String(server.id), server.environment]))
    const computerNames = new Map((Array.isArray(computerList) ? computerList : []).map((comp: { id: number; host_name?: string; ims_code?: string }) => [String(comp.id), comp.host_name || comp.ims_code || `Computer ${comp.id}`]))
    const newest = new Map<string, MonitoringRow>()
    snapshots.forEach((snapshot) => {
      const key = snapshot.server ? `server:${snapshot.server}` : `computer:${snapshot.computer}`
      const existing = newest.get(key)
      if (!existing || String(snapshot.collected_at) > String(existing.collected_at)) {
        newest.set(key, {
          ...snapshot,
          system_name: snapshot.server ? serverNames.get(String(snapshot.server)) : computerNames.get(String(snapshot.computer)),
          system_type: snapshot.server ? 'Server' : 'Computer',
          environment: snapshot.server ? serverEnvironments.get(String(snapshot.server)) : undefined,
        })
      }
    })
    setRows([...newest.values()].sort((a, b) => String(a.system_name).localeCompare(String(b.system_name))))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleCreateSnapshot = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.targetId) {
      await showErrorAlert('Validation Error', 'Please select a target server or computer.')
      return
    }
    if (Number(form.mounted_used_gb) > Number(form.mounted_total_gb)) {
      await showErrorAlert('Validation Error', 'Mounted used storage cannot exceed mounted total storage.')
      return
    }
    if (Number(form.ram_used_mb) > Number(form.ram_total_mb)) {
      await showErrorAlert('Validation Error', 'Used RAM cannot exceed total RAM.')
      return
    }
    setSubmitting(true)
    try {
      await monitoringApi.create({
        server: form.targetType === 'server' ? Number(form.targetId) : null,
        computer: form.targetType === 'computer' ? Number(form.targetId) : null,
        collected_at: new Date(form.collected_at).toISOString(),
        physical_disk_bytes: Math.round(Number(form.physical_disk_gb) * GB_TO_BYTES),
        mounted_total_bytes: Math.round(Number(form.mounted_total_gb) * GB_TO_BYTES),
        mounted_used_bytes: Math.round(Number(form.mounted_used_gb) * GB_TO_BYTES),
        ram_total_mb: Number(form.ram_total_mb),
        ram_used_mb: Number(form.ram_used_mb),
      })
      showTopRightToast('Resource snapshot recorded')
      setModalOpen(false)
      setForm((prev) => ({
        ...prev,
        targetId: '',
        physical_disk_gb: '',
        mounted_total_gb: '',
        mounted_used_gb: '',
        ram_total_mb: '',
        ram_used_mb: '',
      }))
      await load()
    } catch (err) {
      await showErrorAlert('Failed to Record Snapshot', extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const columns: Column<MonitoringRow>[] = [
    { key: 'system', header: 'System', render: (row) => <span className="font-semibold text-gray-900 dark:text-white">{row.system_name}</span> },
    { key: 'system_type', header: 'Type', render: (row) => row.system_type },
    { key: 'collected_at', header: 'Collected', render: (row) => row.collected_at ? new Date(row.collected_at).toLocaleString() : '—' },
    { key: 'cpu_utilization_pct', header: 'CPU', render: (row) => <Utilization value={row.cpu_utilization_pct} threshold={85} /> },
    { key: 'ram_utilization_pct', header: 'RAM', render: (row) => <Utilization value={row.ram_utilization_pct} threshold={85} /> },
    { key: 'storage_utilization_pct', header: 'Mounted storage', render: (row) => <Utilization value={row.storage_utilization_pct} threshold={80} /> },
    { key: 'ram_capacity', header: 'RAM used / total', render: (row) => row.ram_total_mb ? `${row.ram_used_mb} / ${row.ram_total_mb} MB` : '—' },
    { key: 'disk_capacity', header: 'Disk used / total', render: (row) => row.mounted_total_bytes ? `${(Number(row.mounted_used_bytes) / GB_TO_BYTES).toFixed(1)} / ${(Number(row.mounted_total_bytes) / GB_TO_BYTES).toFixed(1)} GB` : '—' },
  ]

  const overStorage = rows.filter((row) => Number(row.storage_utilization_pct) > 80).length
  const overRam = rows.filter((row) => Number(row.ram_utilization_pct) > 85).length

  const visibleRows = filter ? rows.filter(resourceFilters[filter]) : rows

  const targetOptions = form.targetType === 'server'
    ? servers.map((s) => ({ value: String(s.id), label: `${s.name || s.ims_code} (${s.ims_code || s.id})` }))
    : computers.map((c) => ({ value: String(c.id), label: `${c.host_name || c.ims_code || `Computer ${c.id}`}` }))

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 pb-4 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-md bg-sky-100 p-2 text-sky-800 dark:bg-sky-950 dark:text-sky-300"><Activity className="h-5 w-5" /></span>
          <div><h1 className="text-xl font-bold text-gray-900 dark:text-white">Infrastructure Monitoring</h1><p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">Latest RAM and mounted storage snapshots for servers and computers.</p></div>
        </div>
        {canPost && (
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Record Snapshot
          </Button>
        )}
      </header>
      <div className="grid grid-cols-3 gap-3">
        <div className="flex items-center gap-3 border-y border-gray-200 py-3 dark:border-zinc-800"><Cpu className="h-4 w-4 text-sky-700 dark:text-sky-300" /><div><p className="text-[10px] uppercase text-gray-500">CPU data</p><p className="text-sm font-semibold text-gray-800 dark:text-zinc-200">Not provided by snapshot API</p></div></div>
        <div className="flex items-center gap-3 border-y border-gray-200 py-3 dark:border-zinc-800"><MemoryStick className="h-4 w-4 text-amber-700 dark:text-amber-300" /><div><p className="text-[10px] uppercase text-gray-500">RAM above 85%</p><p className="text-sm font-semibold text-gray-800 dark:text-zinc-200">{overRam} systems</p></div></div>
        <div className="flex items-center gap-3 border-y border-gray-200 py-3 dark:border-zinc-800"><HardDrive className="h-4 w-4 text-rose-700 dark:text-rose-300" /><div><p className="text-[10px] uppercase text-gray-500">Storage above 80%</p><p className="text-sm font-semibold text-gray-800 dark:text-zinc-200">{overStorage} systems</p></div></div>
      </div>
      {filter && <DashboardFilterBanner label={filterLabels[filter]} onClear={() => setSearchParams({})} />}
      <OperationalTable columns={columns} data={visibleRows as (MonitoringRow & ApiRecord)[]} isLoading={loading} searchPlaceholder="Search monitored systems" filters={tableFilters} emptyTitle="No resource snapshots" />
      <p className="text-xs text-gray-500 dark:text-zinc-500">CPU utilization is not available in the backend resource snapshot model. RAM values above 85% and storage values above 80% are highlighted.</p>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Record Resource Snapshot" subtitle="Infrastructure Monitoring" icon={Activity}>
        <form onSubmit={handleCreateSnapshot} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Target Type *"
              value={form.targetType}
              onChange={(e) => setForm({ ...form, targetType: e.target.value as 'server' | 'computer', targetId: '' })}
              options={[{ value: 'server', label: 'Server' }, { value: 'computer', label: 'Computer' }]}
            />
            <Select
              label={form.targetType === 'server' ? 'Server *' : 'Computer *'}
              required
              placeholder={`Select ${form.targetType}`}
              value={form.targetId}
              onChange={(e) => setForm({ ...form, targetId: e.target.value })}
              options={targetOptions}
            />
            <Input label="Collected At *" type="datetime-local" required value={form.collected_at} onChange={(e) => setForm({ ...form, collected_at: e.target.value })} />
            <Input label="Physical Disk (GB) *" type="number" step="0.01" min={0} required value={form.physical_disk_gb} onChange={(e) => setForm({ ...form, physical_disk_gb: e.target.value })} />
            <Input label="Mounted Total (GB) *" type="number" step="0.01" min={0.01} required value={form.mounted_total_gb} onChange={(e) => setForm({ ...form, mounted_total_gb: e.target.value })} />
            <Input label="Mounted Used (GB) *" type="number" step="0.01" min={0} required value={form.mounted_used_gb} onChange={(e) => setForm({ ...form, mounted_used_gb: e.target.value })} />
            <Input label="RAM Total (MB) *" type="number" min={1} required value={form.ram_total_mb} onChange={(e) => setForm({ ...form, ram_total_mb: e.target.value })} />
            <Input label="RAM Used (MB) *" type="number" min={0} required value={form.ram_used_mb} onChange={(e) => setForm({ ...form, ram_used_mb: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Save Snapshot</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
