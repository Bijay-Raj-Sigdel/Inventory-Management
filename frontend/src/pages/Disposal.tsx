/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Trash2,
  AlertTriangle,
  Clock,
  SlidersHorizontal,
  Download,
  Pencil,
  Monitor,
  Printer as PrinterIcon,
  RefreshCw,
  SearchX,
  ChevronRight,
  Layers,
  Plus,
  Gavel,
} from 'lucide-react'
import { computerApi, printerApi, disposalApi, dropdownApi } from '../api'
import type { DepartmentOption } from '../api/dropdownApi'
import { Header } from '../components/Header'
import { matchesDateFilter } from '../utils/dateFilter'
import { SearchInput } from '../components/SearchInput'
import { Button } from '../components/Button'
import { Pagination } from '../components/Pagination'
import { FilterPanel, type FilterTag } from '../components/FilterPanel'
import { Select } from '../components/Select'
import { Modal } from '../components/Modal'
import { Input } from '../components/Input'
import { DatePicker } from '../components/DatePicker'
import { SearchableSelect } from '../components/SearchableSelect'
import { showConfirmDialog, showErrorAlert, showSuccessAlert, showTopRightToast } from '../utils/sweetalert'
import { useAuth } from '../context/AuthContext'

/* ── Constants ── */

const COMPUTER_DISPOSAL_REASONS = [
  { value: 'OBSOLETE', label: 'End of Lifecycle / Obsolete' },
  { value: 'BEYOND_ECONOMIC_REPAIR', label: 'Beyond Economic Repair' },
  { value: 'PHYSICAL_DAMAGE', label: 'Irreparable Physical Damage' },
  { value: 'UPGRADED', label: 'Replaced by New Hardware' },
  { value: 'LOST_STOLEN', label: 'Lost or Stolen' },
]

const PRINTER_DISPOSAL_REASONS = [
  { value: 'BEYOND_ECONOMIC_REPAIR', label: 'Beyond Economic Repair (Drum/Fuser/Head Defect)' },
  { value: 'OBSOLETE', label: 'End of Lifecycle / Obsolete' },
  { value: 'PHYSICAL_DAMAGE', label: 'Mechanical / Roller Breakdown' },
  { value: 'UPGRADED', label: 'Replaced with Multi-Function Printer' },
  { value: 'LOST_STOLEN', label: 'Lost or Stolen' },
]

const ALL_DISPOSAL_REASONS = [
  ...COMPUTER_DISPOSAL_REASONS,
  ...PRINTER_DISPOSAL_REASONS.filter((p) => !COMPUTER_DISPOSAL_REASONS.some((c) => c.value === p.value)),
]

const APPROVED_BY_OPTIONS = [
  { value: 'IT Support', label: 'IT Support' },
  { value: 'ASMD', label: 'ASMD (Asset & Service Management Division)' },
]

const ROWS_PER_PAGE = 25

/* ── Types ── */

type TabFilter = 'ALL' | 'COMPUTERS' | 'PRINTERS'

interface DisposalRecord {
  id: number
  disposal_id: string | null
  asset_type: string
  computer: any | null
  printer: any | null
  department: any | null
  asset_ims_code: string | null
  asset_serial_no: string | null
  asset_name: string | null
  disposal_method: string
  disposal_reason: string
  disposal_date: string
  approved_by: string | null
  notes: string | null
  created_at: string
}

/* ── Helper: Format Date ── */
function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/* ── Helper: Reason Label lookup ── */
function getReasonLabel(value: string): string {
  return ALL_DISPOSAL_REASONS.find((o) => o.value === value)?.label || value
}

/* ── Main Disposal Component ── */

export default function DisposalPage() {
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')

  const [disposals, setDisposals] = useState<DisposalRecord[]>([])
  const [computers, setComputers] = useState<any[]>([])
  const [printers, setPrinters] = useState<any[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  /* ── Tab & Filter State ── */
  const [activeTab, setActiveTab] = useState<TabFilter>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /* ── Advanced Filters ── */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterAssetType, setFilterAssetType] = useState('')
  const [filterReason, setFilterReason] = useState('')
  const [filterDepartment, setFilterDepartment] = useState('')

  /* ── Create/Edit Modal ── */
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<DisposalRecord | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  /* ── Form Fields (Approved By supports IT Support and ASMD) ── */
  const [formAssetType, setFormAssetType] = useState<'COMPUTER' | 'PRINTER'>('COMPUTER')
  const [formComputerId, setFormComputerId] = useState<string | number>('')
  const [formPrinterId, setFormPrinterId] = useState<string | number>('')
  const [formAssetName, setFormAssetName] = useState('')
  const [formAssetImsCode, setFormAssetImsCode] = useState('')
  const [formAssetSerialNo, setFormAssetSerialNo] = useState('')
  const [formDepartmentId, setFormDepartmentId] = useState<string | number>('')
  const [formReason, setFormReason] = useState('OBSOLETE')
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0])
  const [formApprovedBy, setFormApprovedBy] = useState('IT Support')
  const [formNotes, setFormNotes] = useState('')

  /* ── Fetch Data ── */
  const fetchData = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) setIsRefreshing(true)
    else setIsLoading(true)

    try {
      const [dispRes, compRes, printRes, deptRes] = await Promise.all([
        disposalApi.list().catch(() => []),
        computerApi.list().catch(() => []),
        printerApi.list().catch(() => []),
        dropdownApi.listDepartments().catch(() => []),
      ])

      setDisposals(Array.isArray(dispRes) ? dispRes : [])
      setComputers(Array.isArray(compRes) ? compRes : [])
      setPrinters(Array.isArray(printRes) ? printRes : [])
      if (deptRes && Array.isArray(deptRes)) setDepartments(deptRes)
    } catch (err) {
      console.error('Failed to load disposal data', err)
      showErrorAlert('Error loading disposal records')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  /* ── Statistics ── */
  const stats = useMemo(() => {
    const total = disposals.length
    const totalComputers = disposals.filter((d) => d.asset_type === 'COMPUTER').length
    const totalPrinters = disposals.filter((d) => d.asset_type === 'PRINTER').length

    const now = new Date()
    now.setHours(0, 0, 0, 0)
    const thirtyDaysAgo = new Date(now)
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const recent = disposals.filter((d) => {
      if (!d.disposal_date) return false
      const dd = new Date(d.disposal_date)
      return dd >= thirtyDaysAgo
    }).length

    return { total, totalComputers, totalPrinters, recent }
  }, [disposals])

  /* ── Filter Logic ── */
  const filteredRecords = useMemo(() => {
    return disposals.filter((record) => {
      // Tab filter
      if (activeTab === 'COMPUTERS' && record.asset_type !== 'COMPUTER') return false
      if (activeTab === 'PRINTERS' && record.asset_type !== 'PRINTER') return false

      // Date filter
      if (!matchesDateFilter([record.disposal_date, (record as any).created_at], timeRange, startDate, endDate)) {
        return false
      }

      // Advanced filters
      if (filterAssetType && record.asset_type !== filterAssetType) return false
      if (filterReason && record.disposal_reason !== filterReason) return false
      if (filterDepartment) {
        const deptName = record.department?.name || ''
        if (deptName.toLowerCase() !== filterDepartment.toLowerCase()) return false
      }

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const match =
          (record.asset_name || '').toLowerCase().includes(q) ||
          (record.asset_ims_code || '').toLowerCase().includes(q) ||
          (record.asset_serial_no || '').toLowerCase().includes(q) ||
          (record.disposal_id || '').toLowerCase().includes(q) ||
          (record.approved_by || '').toLowerCase().includes(q) ||
          (record.department?.name || '').toLowerCase().includes(q) ||
          (record.notes || '').toLowerCase().includes(q) ||
          getReasonLabel(record.disposal_reason).toLowerCase().includes(q)
        if (!match) return false
      }

      return true
    })
  }, [disposals, activeTab, filterAssetType, filterReason, filterDepartment, searchQuery, timeRange, startDate, endDate])

  /* ── Filter Tags ── */
  const activeFilterCount = useMemo(() => {
    let count = 0
    if (filterAssetType) count++
    if (filterReason) count++
    if (filterDepartment) count++
    if (timeRange !== 'All') count++
    if (startDate || endDate) count++
    return count
  }, [filterAssetType, filterReason, filterDepartment, timeRange, startDate, endDate])

  const filterTags: FilterTag[] = useMemo(() => {
    const tags: FilterTag[] = []
    if (timeRange !== 'All') {
      tags.push({
        key: 'timeRange',
        label: `Period: ${timeRange}`,
        onRemove: () => setTimeRange('All'),
      })
    }
    if (startDate || endDate) {
      tags.push({
        key: 'dateRange',
        label: `Date: ${startDate || '…'} to ${endDate || '…'}`,
        onRemove: () => {
          setStartDate('')
          setEndDate('')
        },
      })
    }
    if (filterAssetType) tags.push({ key: 'type', label: `Type: ${filterAssetType}`, onRemove: () => setFilterAssetType('') })
    if (filterReason) tags.push({ key: 'reason', label: `Reason: ${getReasonLabel(filterReason)}`, onRemove: () => setFilterReason('') })
    if (filterDepartment) tags.push({ key: 'dept', label: `Dept: ${filterDepartment}`, onRemove: () => setFilterDepartment('') })
    return tags
  }, [filterAssetType, filterReason, filterDepartment, timeRange, startDate, endDate])

  const handleClearAllFilters = () => {
    setFilterAssetType('')
    setFilterReason('')
    setFilterDepartment('')
    setTimeRange('All')
    setStartDate('')
    setEndDate('')
    setCurrentPage(1)
  }

  /* ── Pagination ── */
  const totalPages = Math.ceil(filteredRecords.length / ROWS_PER_PAGE) || 1
  const safePage = Math.min(Math.max(currentPage, 1), totalPages)
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * ROWS_PER_PAGE
    return filteredRecords.slice(start, start + ROWS_PER_PAGE)
  }, [filteredRecords, safePage])

  const pageNumbers = useMemo(() => {
    const pages: (number | '...')[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else if (safePage <= 3) {
      pages.push(1, 2, 3, '...', totalPages - 2, totalPages - 1, totalPages)
    } else if (safePage >= totalPages - 2) {
      pages.push(1, '...', totalPages - 2, totalPages - 1, totalPages)
    } else {
      pages.push(1, '...', safePage - 1, safePage, safePage + 1, '...', totalPages)
    }
    return pages
  }, [totalPages, safePage])

  /* ── Computer/Printer select options ── */
  const computerOptions = useMemo(() => {
    return computers.map((c) => ({
      value: String(c.id),
      label: `${c.host_name || c.ims_code || `Computer #${c.id}`} — ${c.ims_code || 'No IMS'}`,
    }))
  }, [computers])

  const printerOptions = useMemo(() => {
    return printers.map((p) => ({
      value: String(p.id),
      label: `${p.printer_name || p.ims_code || `Printer #${p.id}`} — ${p.ims_code || 'No IMS'}`,
    }))
  }, [printers])

  /* ── Auto-fill asset info when asset selected ── */
  const handleAssetSelect = (val: string | number, type: 'COMPUTER' | 'PRINTER') => {
    const id = Number(val)
    if (type === 'COMPUTER') {
      setFormComputerId(val)
      setFormPrinterId('')
      const comp = computers.find((c) => c.id === id)
      if (comp) {
        setFormAssetName(comp.host_name || comp.ims_code || '')
        setFormAssetImsCode(comp.ims_code || '')
        setFormAssetSerialNo(comp.serial_no || '')
        if (comp.department?.id) setFormDepartmentId(comp.department.id)
      }
    } else {
      setFormPrinterId(val)
      setFormComputerId('')
      const pr = printers.find((p) => p.id === id)
      if (pr) {
        setFormAssetName(pr.printer_name || pr.ims_code || '')
        setFormAssetImsCode(pr.ims_code || '')
        setFormAssetSerialNo(pr.serial_no || '')
        if (pr.department?.id) setFormDepartmentId(pr.department.id)
      }
    }
  }

  /* ── Open Create Modal ── */
  const handleOpenCreateModal = () => {
    setEditingRecord(null)
    setFormAssetType('COMPUTER')
    setFormComputerId('')
    setFormPrinterId('')
    setFormAssetName('')
    setFormAssetImsCode('')
    setFormAssetSerialNo('')
    setFormDepartmentId('')
    setFormReason('OBSOLETE')
    setFormDate(new Date().toISOString().split('T')[0])
    setFormApprovedBy('IT Support')
    setFormNotes('')
    setIsModalOpen(true)
  }

  /* ── Open Edit Modal ── */
  const handleOpenEditModal = (record: DisposalRecord) => {
    setEditingRecord(record)
    setFormAssetType((record.asset_type as 'COMPUTER' | 'PRINTER') || 'COMPUTER')
    setFormComputerId(record.computer?.id || '')
    setFormPrinterId(record.printer?.id || '')
    setFormAssetName(record.asset_name || '')
    setFormAssetImsCode(record.asset_ims_code || '')
    setFormAssetSerialNo(record.asset_serial_no || '')
    setFormDepartmentId(record.department?.id || '')
    setFormReason(record.disposal_reason || 'OBSOLETE')
    setFormDate(record.disposal_date || '')
    setFormApprovedBy(record.approved_by || 'IT Support')
    setFormNotes(record.notes || '')
    setIsModalOpen(true)
  }

  /* ── Save (Approved by: IT Support / ASMD) ── */
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)

    try {
      const payload: any = {
        asset_type: formAssetType,
        computer_id: formAssetType === 'COMPUTER' && formComputerId ? Number(formComputerId) : null,
        printer_id: formAssetType === 'PRINTER' && formPrinterId ? Number(formPrinterId) : null,
        department_id: formDepartmentId ? Number(formDepartmentId) : null,
        asset_name: formAssetName || null,
        asset_ims_code: formAssetImsCode || null,
        asset_serial_no: formAssetSerialNo || null,
        disposal_method: 'E_WASTE',
        disposal_reason: formReason,
        disposal_date: formDate,
        approved_by: formApprovedBy || 'IT Support',
        notes: formNotes || null,
      }

      if (editingRecord) {
        await disposalApi.update(editingRecord.id, payload)
        showTopRightToast('Disposal record updated successfully', 'success')
      } else {
        await disposalApi.create(payload)
        // Also update the hardware item status to DISPOSED
        if (formAssetType === 'COMPUTER' && formComputerId) {
          await computerApi.update(formComputerId, { status: 'DISPOSED' } as any).catch(() => { })
        } else if (formAssetType === 'PRINTER' && formPrinterId) {
          await printerApi.update(formPrinterId, { status: 'DISPOSED' } as any).catch(() => { })
        }
        showTopRightToast('Disposal record created successfully', 'success')
      }

      setIsModalOpen(false)
      setEditingRecord(null)
      await fetchData(true)
    } catch (err) {
      console.error('Failed to save disposal record', err)
      showErrorAlert('Failed to save disposal record. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  /* ── Delete Disposal Record ── */
  const handleDelete = async (record: DisposalRecord) => {
    const assetTitle = record.asset_name || record.asset_ims_code || record.disposal_id || 'Disposal Record'
    const confirmed = await showConfirmDialog({
      title: 'Delete Disposal Record?',
      text: `Are you sure you want to permanently delete the disposal record for "${assetTitle}"? This action cannot be undone.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return

    try {
      await disposalApi.remove(record.id)
      showSuccessAlert('Deleted!', `Disposal record for "${assetTitle}" has been permanently deleted.`)
      if (isModalOpen && editingRecord?.id === record.id) {
        setIsModalOpen(false)
        setEditingRecord(null)
      }
      await fetchData(true)
    } catch (err) {
      console.error('Failed to delete disposal record', err)
      showErrorAlert('Delete Failed', 'Failed to delete disposal record. Please try again.')
    }
  }

  /* ── CSV Export ── */
  const handleExportCSV = () => {
    if (filteredRecords.length === 0) {
      showErrorAlert('No records to export with current filters.')
      return
    }

    const headers = [
      'S.N.',
      'Disposal ID',
      'Asset Type',
      'Asset Name',
      'IMS Code',
      'Serial Number',
      'Department',
      'Disposal Date',
      'Disposal Reason',
      'Approved By',
    ]

    const rows = filteredRecords.map((r, i) => [
      i + 1,
      `"${r.disposal_id || ''}"`,
      `"${r.asset_type}"`,
      `"${(r.asset_name || '').replace(/"/g, '""')}"`,
      `"${r.asset_ims_code || ''}"`,
      `"${r.asset_serial_no || ''}"`,
      `"${(r.department?.name || '').replace(/"/g, '""')}"`,
      `"${r.disposal_date || ''}"`,
      `"${(r.notes || getReasonLabel(r.disposal_reason) || '').replace(/"/g, '""')}"`,
      `"${r.approved_by || 'IT Support'}"`,
    ])

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    const dateStamp = new Date().toISOString().split('T')[0]
    link.setAttribute('download', `nrb_disposal_records_${dateStamp}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    showTopRightToast(`Exported ${filteredRecords.length} disposal records`, 'success')
  }

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <Header
        title="Hardware Disposal Management"
        subtitle="Record and track hardware asset disposals, decommissioning reasons, and IT Support / ASMD approvals."
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(s, e) => {
          setStartDate(s)
          setEndDate(e)
        }}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className="cursor-pointer"
              title="Refresh Disposal Records"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[#7C3AED]' : ''}`} />
              <span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Export Report</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenCreateModal}
              className="cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Record Disposal</span>
            </Button>
          </>
        }
      />

      {/* ── Top Metric Cards Grid ── */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Total Disposed */}
        <div className="group relative overflow-hidden rounded-2xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 hover:shadow-xs hover:border-purple-200 dark:hover:border-zinc-700">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Total Disposed
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-950/50 text-[#7C3AED] dark:text-purple-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
              {isLoading ? '…' : stats.total.toLocaleString()}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            <span>{stats.totalComputers} Computers</span>
            <span>•</span>
            <span>{stats.totalPrinters} Printers</span>
          </div>
        </div>

        {/* Computers Disposed */}
        <div
          onClick={() => setActiveTab('COMPUTERS')}
          className={`group relative overflow-hidden rounded-2xl border bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 cursor-pointer hover:shadow-xs ${activeTab === 'COMPUTERS'
              ? 'border-purple-500 ring-2 ring-purple-500/20'
              : 'border-gray-200/80 dark:border-[#27272a] hover:border-purple-200 dark:hover:border-zinc-700'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Computers Disposed
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
              <Monitor className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
              {isLoading ? '…' : stats.totalComputers.toLocaleString()}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            Decommissioned PC & laptops
          </div>
        </div>

        {/* Printers Disposed */}
        <div
          onClick={() => setActiveTab('PRINTERS')}
          className={`group relative overflow-hidden rounded-2xl border bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 cursor-pointer hover:shadow-xs ${activeTab === 'PRINTERS'
              ? 'border-purple-500 ring-2 ring-purple-500/20'
              : 'border-gray-200/80 dark:border-[#27272a] hover:border-purple-200 dark:hover:border-zinc-700'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Printers Disposed
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400">
              <PrinterIcon className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
              {isLoading ? '…' : stats.totalPrinters.toLocaleString()}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            Decommissioned printers & scanners
          </div>
        </div>

        {/* Recent (Last 30 Days) */}
        <div
          className="group relative overflow-hidden rounded-2xl border bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 hover:shadow-xs border-gray-200/80 dark:border-[#27272a] hover:border-amber-200 dark:hover:border-zinc-700"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Recent (30 Days)
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-amber-600 dark:text-amber-400">
              {isLoading ? '…' : stats.recent.toLocaleString()}
            </span>
            <span className="text-xs text-gray-400 dark:text-zinc-500">
              assets
            </span>
          </div>
          <div className="mt-2 text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            Disposals recorded in last 30 days
          </div>
        </div>
      </div>

      {/* ── Filter Tabs ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-[#27272a] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setActiveTab('ALL'); setCurrentPage(1) }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'ALL'
                ? 'bg-[#7C3AED] text-white shadow-2xs'
                : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
              }`}
          >
            <span>All Records</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'ALL' ? 'bg-purple-900/40 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('COMPUTERS'); setCurrentPage(1) }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'COMPUTERS'
                ? 'bg-purple-700 text-white shadow-2xs'
                : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
              }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Computers</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'COMPUTERS' ? 'bg-purple-950/40 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.totalComputers}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('PRINTERS'); setCurrentPage(1) }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'PRINTERS'
                ? 'bg-purple-700 text-white shadow-2xs'
                : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
              }`}
          >
            <PrinterIcon className="h-3.5 w-3.5" />
            <span>Printers</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'PRINTERS' ? 'bg-purple-950/40 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.totalPrinters}
            </span>
          </button>
        </div>
      </div>

      {/* ── Toolbar: Search & Advanced Filters ── */}
      <div className="flex flex-row items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3">
          <SearchInput
            id="disposal-search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
            placeholder="Search by asset name, IMS code, serial, disposal ID, reason…"
            className="w-64 sm:w-80"
          />

          <Button
            variant={activeFilterCount > 0 ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className="cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Advanced Filters</span>
            {activeFilterCount > 0 && (
              <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#7C3AED] dark:bg-purple-400 text-[10px] font-bold text-white dark:text-zinc-950">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        <div className="text-xs text-gray-500 dark:text-zinc-400">
          Showing <span className="font-semibold text-gray-900 dark:text-white">{filteredRecords.length}</span> of {stats.total} records
        </div>
      </div>

      {/* ── Filter Panel ── */}
      <FilterPanel
        isOpen={isFilterOpen}
        activeCount={activeFilterCount}
        onClearAll={handleClearAllFilters}
        filterTags={filterTags}
      >
        <Select
          label="Hardware Type"
          placeholder="All Hardware"
          value={filterAssetType}
          onChange={(e) => {
            setFilterAssetType(e.target.value)
            setCurrentPage(1)
          }}
          options={[
            { value: 'COMPUTER', label: 'Computers Only' },
            { value: 'PRINTER', label: 'Printers Only' },
          ]}
        />

        <Select
          label="Disposal Reason"
          placeholder="All Reasons"
          value={filterReason}
          onChange={(e) => {
            setFilterReason(e.target.value)
            setCurrentPage(1)
          }}
          options={
            filterAssetType === 'PRINTER'
              ? PRINTER_DISPOSAL_REASONS
              : filterAssetType === 'COMPUTER'
                ? COMPUTER_DISPOSAL_REASONS
                : ALL_DISPOSAL_REASONS
          }
        />

        <Select
          label="Department"
          placeholder="All Departments"
          value={filterDepartment}
          onChange={(e) => {
            setFilterDepartment(e.target.value)
            setCurrentPage(1)
          }}
          options={departments.map((d) => ({ value: d.name, label: d.name }))}
        />
      </FilterPanel>

      {/* ── Data Table ── */}
      <div className="overflow-x-auto rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] shadow-2xs">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-100 dark:border-[#27272a] bg-transparent">
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 w-12">
                S.N.
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[170px]">
                ASSET & TYPE
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[125px]">
                IMS / SERIAL NO.
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[120px]">
                DEPARTMENT
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[105px]">
                DISPOSAL DATE
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[170px]">
                DISPOSAL REASON / NOTES
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[110px]">
                APPROVED BY
              </th>
              <th className="px-4 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[80px]">
                ACTIONS
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#27272a]/60">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-16 text-center text-sm text-gray-500 dark:text-zinc-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#7C3AED] border-t-transparent dark:border-white dark:border-t-transparent" />
                    <span className="font-medium">Loading disposal records…</span>
                  </div>
                </td>
              </tr>
            ) : paginatedRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-16 text-center text-sm text-gray-500 dark:text-zinc-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <SearchX className="h-9 w-9 text-gray-300 dark:text-zinc-600" />
                    <p className="font-semibold text-gray-700 dark:text-zinc-300">No disposal records found</p>
                    <p className="text-xs text-gray-400 dark:text-zinc-500 max-w-sm">
                      No records match the current tab or filter configuration. Try resetting filters or create a new disposal record.
                    </p>
                    {(searchQuery || activeFilterCount > 0 || activeTab !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('')
                          setActiveTab('ALL')
                          handleClearAllFilters()
                        }}
                        className="mt-2 text-xs font-medium text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 underline cursor-pointer"
                      >
                        Reset all filters and view all
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRecords.map((record, index) => {
                const globalIndex = (safePage - 1) * ROWS_PER_PAGE + index + 1
                const assetType = record.asset_type === 'COMPUTER' ? 'Computer' : 'Printer'
                const detailPath = record.asset_type === 'COMPUTER' && record.computer?.id
                  ? `/computers/${record.computer.id}`
                  : record.asset_type === 'PRINTER' && record.printer?.id
                    ? `/printers/${record.printer.id}`
                    : null

                const displayReason = record.notes || getReasonLabel(record.disposal_reason) || '—'

                return (
                  <tr
                    key={record.id}
                    className="group hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    {/* S.N. */}
                    <td className="px-4 py-3.5 text-xs text-gray-400 dark:text-zinc-500 font-mono">
                      {globalIndex}
                    </td>

                    {/* Asset Name & Type */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${record.asset_type === 'COMPUTER'
                            ? 'bg-purple-50 dark:bg-purple-950/60 text-[#7C3AED] dark:text-purple-400'
                            : 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                          } transition-colors`}>
                          {record.asset_type === 'COMPUTER' ? (
                            <Monitor className="h-4 w-4" />
                          ) : (
                            <PrinterIcon className="h-4 w-4" />
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-xs text-gray-900 dark:text-[#f4f4f5] truncate">
                            {record.asset_name || record.asset_ims_code || 'Unknown Asset'}
                          </span>
                          <span className="text-[11px] text-gray-400 dark:text-zinc-500">
                            {assetType} • {record.disposal_id || '—'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* IMS & Serial */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col">
                        <span className="text-xs font-mono font-medium text-gray-800 dark:text-zinc-200">
                          {record.asset_ims_code || '—'}
                        </span>
                        <span className="text-[10px] font-mono text-gray-400 dark:text-zinc-500">
                          SN: {record.asset_serial_no || '—'}
                        </span>
                      </div>
                    </td>

                    {/* Department */}
                    <td className="px-4 py-3.5">
                      <span className="text-xs font-medium text-gray-800 dark:text-zinc-200">
                        {record.department?.name || 'Unassigned'}
                      </span>
                    </td>

                    {/* Disposal Date */}
                    <td className="px-4 py-3.5 text-xs text-gray-600 dark:text-zinc-300">
                      {formatDate(record.disposal_date)}
                    </td>

                    {/* Reason / Notes */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-start gap-1.5 max-w-[240px]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400 mt-0.5" />
                        <span className="text-xs text-gray-700 dark:text-zinc-300 line-clamp-2" title={displayReason}>
                          {displayReason}
                        </span>
                      </div>
                    </td>

                    {/* Approved By */}
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center rounded-md bg-purple-50 px-2.5 py-0.5 text-xs font-bold text-[#7C3AED] dark:bg-purple-950/60 dark:text-purple-300">
                        {record.approved_by || 'IT Support'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(record)}
                          className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-purple-50 hover:text-[#7C3AED] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
                          title="Edit Disposal Record"
                        >
                          <Pencil className="h-4 w-4 shrink-0" />
                        </button>

                        {detailPath && (
                          <Link
                            to={detailPath}
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
                            title="View Asset Details"
                          >
                            <ChevronRight className="h-4 w-4 shrink-0" />
                          </Link>
                        )}

                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(record)}
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
                            title="Delete Disposal Record"
                          >
                            <Trash2 className="h-4 w-4 shrink-0" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ── */}
      {filteredRecords.length > ROWS_PER_PAGE && (
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          pageNumbers={pageNumbers}
          onPageChange={(page) => setCurrentPage(page)}
        />
      )}

      {/* ── Create/Edit Disposal Modal ── */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingRecord(null)
        }}
        title={editingRecord ? 'Update Disposal Record' : 'Record New Hardware Disposal'}
        subtitle={editingRecord ? `Disposal ID: ${editingRecord.disposal_id || 'Pending'}` : 'Nepal Rastra Bank'}
        icon={Trash2}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="p-6 sm:p-8 space-y-6">
          {/* ── Section 1: Asset Selection ── */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 space-y-5 shadow-2xs">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
                <Monitor className="h-4.5 w-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
                  Asset Identification
                </h4>
                <p className="text-xs text-gray-500 dark:text-zinc-400">
                  Select hardware asset to decommission
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Select
                label="Asset Type"
                value={formAssetType}
                onChange={(e) => {
                  setFormAssetType(e.target.value as 'COMPUTER' | 'PRINTER')
                  setFormComputerId('')
                  setFormPrinterId('')
                }}
                options={[
                  { value: 'COMPUTER', label: 'Computer' },
                  { value: 'PRINTER', label: 'Printer' },
                ]}
              />

              {formAssetType === 'COMPUTER' ? (
                <SearchableSelect
                  label="Select Computer"
                  options={computerOptions}
                  value={formComputerId}
                  onChange={(val) => handleAssetSelect(val, 'COMPUTER')}
                  placeholder="Search computers…"
                />
              ) : (
                <SearchableSelect
                  label="Select Printer"
                  options={printerOptions}
                  value={formPrinterId}
                  onChange={(val) => handleAssetSelect(val, 'PRINTER')}
                  placeholder="Search printers…"
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <Input
                label="Asset Name"
                type="text"
                placeholder="e.g. NRB-PC-001"
                value={formAssetName}
                onChange={(e) => setFormAssetName(e.target.value)}
              />
              <Input
                label="IMS Code"
                type="text"
                placeholder="e.g. IMS-2080-001"
                value={formAssetImsCode}
                onChange={(e) => setFormAssetImsCode(e.target.value)}
              />
              <Input
                label="Serial Number"
                type="text"
                placeholder="e.g. ABC123456"
                value={formAssetSerialNo}
                onChange={(e) => setFormAssetSerialNo(e.target.value)}
              />
            </div>

            <SearchableSelect
              label="Department"
              options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
              value={formDepartmentId}
              onChange={(val) => setFormDepartmentId(val)}
              placeholder="Select department"
            />
          </div>

          {/* ── Section 2: Disposal Details ── */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 space-y-5 shadow-2xs">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
                <Gavel className="h-4.5 w-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
                  Disposal Details & Authorization
                </h4>
                <p className="text-xs text-gray-500 dark:text-zinc-400">
                  Disposal date, approving division, and reason
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <DatePicker
                label="Disposal Date"
                value={formDate}
                onChange={setFormDate}
                showQuickPresets
                showBsBadge
              />

              <Select
                id="disposal-approved-by"
                label="Approved By *"
                value={formApprovedBy}
                onChange={(e) => setFormApprovedBy(e.target.value)}
                options={APPROVED_BY_OPTIONS}
                helperText="Authorized authority for disposal (IT Support / ASMD)"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                Disposal Reason
              </label>
              <textarea
                rows={3}
                placeholder="Enter disposal reason…"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#121215] px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-zinc-500 focus:border-[#7C3AED] dark:focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition-all resize-none"
              />
            </div>
          </div>

          {/* ── Modal Footer ── */}
          <div className="flex items-center justify-between border-t border-gray-100 dark:border-[#27272a] pt-5">
            <div>
              {editingRecord && isSuperAdmin && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => handleDelete(editingRecord)}
                  disabled={isSaving}
                  className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer gap-2"
                >
                  <Trash2 className="h-4 w-4 shrink-0" />
                  <span>Delete Record</span>
                </Button>
              )}
            </div>

            <div className="flex items-center gap-3.5">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  setIsModalOpen(false)
                  setEditingRecord(null)
                }}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSaving}
                className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 cursor-pointer font-bold gap-2"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>{isSaving ? 'Saving…' : editingRecord ? 'Update Disposal Record' : 'Record Disposal'}</span>
              </Button>
            </div>
          </div>
        </form>
      </Modal>

    </div>
  )
}
