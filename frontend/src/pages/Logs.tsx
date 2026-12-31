/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  SlidersHorizontal,
  PlusCircle,
  Download,
  Pencil,
  Trash2,
  Monitor,
  SearchX,
  History,
  AlertTriangle,
  ShieldCheck,
  TrendingUp,
  FileText,
  Wrench,
  CheckCircle2,
  Clock3,
  AlertCircle,
  Inbox,
  Eye,
  Archive,
} from 'lucide-react'
import { logApi } from '../api/logApi'
import { computerApi } from '../api/computerApi'
import { listDepartments, type DepartmentOption } from '../api/dropdownApi'
import type { ComputerLog, LogPayload, LogType, LogStats, LogStatus } from '../types/log'
import { extractCleanLogDescription, resolveLogDeviceInfo } from '../utils/logUtils'
import { Header } from '../components/Header'
import { matchesDateFilter } from '../utils/dateFilter'
import { SearchInput } from '../components/SearchInput'
import { Button } from '../components/Button'
import { Pagination } from '../components/Pagination'
import { FilterPanel, type FilterTag } from '../components/FilterPanel'
import { Select } from '../components/Select'
import { Modal } from '../components/Modal'
import { LogForm } from './LogForm'
import { LogDetailModal } from './LogDetailModal'
import { showErrorAlert, showSuccessAlert, showConfirmDialog } from '../utils/sweetalert'
import { useAuth } from '../context/AuthContext'

interface ComputerItem {
  id: number
  ims_code?: string | null
  host_name?: string | null
  model?: { name: string } | null
  department?: { id: number; name: string } | null
  processor?: string
  ram?: string
  storage_capacity?: string
  serial_no?: string | null
}

type TabFilter = 'ALL' | 'USER_REPORTS' | 'UNRESOLVED' | 'IN_PROGRESS' | 'RESOLVED'

const ROWS_PER_PAGE = 10

// Covers unresolved and in-progress logs; the API has no such status, so it is applied here.
const OPEN_STATUS = 'OPEN'
const isOpenLog = (log: ComputerLog) =>
  log.resolution_status === 'UNRESOLVED' || log.resolution_status === 'IN_PROGRESS'

function getLogTypeBadge(type: LogType) {
  switch (type) {
    case 'UPDATE':
      return {
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Update',
      }
    case 'ERROR':
      return {
        bg: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Error',
      }
    case 'MAINTENANCE':
      return {
        bg: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Maintenance',
      }
    case 'ASSIGNMENT':
      return {
        bg: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Assignment',
      }
    case 'SECURITY':
      return {
        bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Security',
      }
    default:
      return {
        bg: 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-zinc-800/90 dark:text-zinc-300 dark:border-zinc-700/80',
        label: type,
      }
  }
}

function getStatusBadge(status: LogStatus) {
  switch (status) {
    case 'RESOLVED':
      return {
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        icon: CheckCircle2,
        label: 'Resolved',
      }
    case 'IN_PROGRESS':
      return {
        bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        icon: Clock3,
        label: 'In Progress',
      }
    case 'REFERRED_TO_DISPOSAL':
      return {
        bg: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-zinc-800/90 dark:text-purple-300 dark:border-zinc-700/80',
        icon: Archive,
        label: 'Referred to Disposal',
      }
    case 'UNRESOLVED':
    default:
      return {
        bg: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        icon: AlertCircle,
        label: 'Unassigned',
      }
  }
}

function getAvatarColor(name: string): string {
  const colors = [
    'bg-indigo-100 text-indigo-700 dark:bg-zinc-800 dark:text-zinc-200 dark:border dark:border-zinc-700',
    'bg-purple-100 text-purple-700 dark:bg-zinc-800 dark:text-zinc-200 dark:border dark:border-zinc-700',
    'bg-sky-100 text-sky-700 dark:bg-zinc-800 dark:text-zinc-200 dark:border dark:border-zinc-700',
    'bg-emerald-100 text-emerald-700 dark:bg-zinc-800 dark:text-zinc-200 dark:border dark:border-zinc-700',
    'bg-amber-100 text-amber-700 dark:bg-zinc-800 dark:text-zinc-200 dark:border dark:border-zinc-700',
    'bg-rose-100 text-rose-700 dark:bg-zinc-800 dark:text-zinc-200 dark:border dark:border-zinc-700',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}

export default function Logs() {
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')
  const [logs, setLogs] = useState<ComputerLog[]>([])
  const [stats, setStats] = useState<LogStats>({
    total_logs: 0,
    critical_errors: 0,
    unresolved_issues: 0,
    maintenance_count: 0,
    update_count: 0,
    assignment_count: 0,
    uptime_goal: '99.8%',
    uptime_percentage: 99.8,
  })
  const [computers, setComputers] = useState<ComputerItem[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [searchParams] = useSearchParams()
  const urlSearch = searchParams.get('search') || searchParams.get('q') || ''
  const urlTab = searchParams.get('tab') as TabFilter | null
  const initialTab: TabFilter =
    urlTab && ['ALL', 'USER_REPORTS', 'UNRESOLVED', 'IN_PROGRESS', 'RESOLVED'].includes(urlTab)
      ? urlTab
      : urlSearch
      ? 'ALL'
      : 'UNRESOLVED'

  const [searchQuery, setSearchQuery] = useState(urlSearch)
  const [currentPage, setCurrentPage] = useState(1)
  const [activeTab, setActiveTab] = useState<TabFilter>(initialTab)
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /* Modals */
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingLog, setEditingLog] = useState<ComputerLog | null>(null)
  const [reviewingLog, setReviewingLog] = useState<ComputerLog | null>(null)

  /* Filters */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterType, setFilterType] = useState(searchParams.get('type') ?? '')
  const [filterDepartment, setFilterDepartment] = useState('')
  const [filterStatus, setFilterStatus] = useState(searchParams.get('status') ?? '')
  const [serverFilteredLogs, setServerFilteredLogs] = useState<ComputerLog[] | null>(null)
  const [isUsingFallback, setIsUsingFallback] = useState(false)

  const fetchLogs = async () => {
    setIsLoading(true)
    try {
      const [logList, statsData] = await Promise.all([
        logApi.list(),
        logApi.getStats().catch(() => null),
      ])
      setLogs(logList)
      if (statsData) {
        setStats(statsData)
      } else {
        const total = logList.length
        const errors = logList.filter((l) => l.log_type === 'ERROR').length
        const unresolved = logList.filter((l) => l.resolution_status === 'UNRESOLVED').length
        setStats({
          total_logs: total,
          critical_errors: errors,
          unresolved_issues: unresolved,
          maintenance_count: logList.filter((l) => l.log_type === 'MAINTENANCE').length,
          update_count: logList.filter((l) => l.log_type === 'UPDATE').length,
          assignment_count: logList.filter((l) => l.log_type === 'ASSIGNMENT').length,
          uptime_goal: '99.8%',
          uptime_percentage: 99.8,
        })
      }
    } catch (err) {
      console.error('Failed to fetch logs', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()
    computerApi.list().then((list: any) => setComputers(list || [])).catch(console.error)
    listDepartments().then((list) => setDepartments(list || [])).catch(console.error)
  }, [])

  /* ── Debounced Backend Search & Filter with Client-Side Fallback ── */
  useEffect(() => {
    const hasActiveFilters = Boolean(
      searchQuery.trim() ||
      filterType ||
      filterDepartment ||
      filterStatus ||
      activeTab !== 'ALL'
    )

    if (!hasActiveFilters) {
      setServerFilteredLogs(null)
      setIsUsingFallback(false)
      return
    }

    setCurrentPage(1)

    const timer = setTimeout(async () => {
      try {
        const results = await logApi.list({
          search: searchQuery.trim() || undefined,
          log_type: filterType || undefined,
          department: filterDepartment || undefined,
          resolution_status: filterStatus && filterStatus !== OPEN_STATUS ? filterStatus : undefined,
          tab: activeTab !== 'ALL' ? activeTab : undefined,
        })
        setServerFilteredLogs(results)
        setIsUsingFallback(false)
      } catch (err) {
        console.warn('Backend log search/filter failed, smoothly falling back to frontend filter:', err)
        setServerFilteredLogs(null)
        setIsUsingFallback(true)
      }
    }, 250)

    return () => clearTimeout(timer)
  }, [searchQuery, filterType, filterDepartment, filterStatus, activeTab])

  /* ── Tab Counts ── */
  const counts = useMemo(() => {
    const total = logs.length
    const userReports = logs.filter(
      (l) => l.action_source === 'Help Portal' || l.performer_role === 'Help Desk User Submission'
    ).length
    const unresolved = logs.filter((l) => l.resolution_status === 'UNRESOLVED').length
    const inProgress = logs.filter((l) => l.resolution_status === 'IN_PROGRESS').length
    const resolved = logs.filter((l) => l.resolution_status === 'RESOLVED').length
    return { total, userReports, unresolved, inProgress, resolved }
  }, [logs])

  /* ── Filter logic ── */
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
    if (filterType) {
      tags.push({ key: 'type', label: `Type: ${filterType}`, onRemove: () => setFilterType('') })
    }
    if (filterDepartment) {
      tags.push({
        key: 'department',
        label: `Department: ${filterDepartment}`,
        onRemove: () => setFilterDepartment(''),
      })
    }
    if (filterStatus) {
      tags.push({
        key: 'status',
        label: `Status: ${filterStatus}`,
        onRemove: () => setFilterStatus(''),
      })
    }
    return tags
  }, [filterType, filterDepartment, filterStatus, timeRange, startDate, endDate])

  const activeFilterCount = filterTags.length

  const handleClearAllFilters = () => {
    setFilterType('')
    setFilterDepartment('')
    setFilterStatus('')
    setActiveTab('ALL')
    setTimeRange('All')
    setStartDate('')
    setEndDate('')
  }

  const clientFilteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // Date filter
      if (!matchesDateFilter([log.log_date, (log as any).created_at], timeRange, startDate, endDate)) {
        return false
      }

      // Tab filter
      if (activeTab === 'USER_REPORTS') {
        const isUser =
          log.action_source === 'Help Portal' || log.performer_role === 'Help Desk User Submission'
        if (!isUser) return false
      } else if (activeTab === 'UNRESOLVED') {
        if (log.resolution_status !== 'UNRESOLVED') return false
      } else if (activeTab === 'IN_PROGRESS') {
        if (log.resolution_status !== 'IN_PROGRESS') return false
      } else if (activeTab === 'RESOLVED') {
        if (log.resolution_status !== 'RESOLVED') return false
      }

      const q = searchQuery.toLowerCase().trim()
      if (q) {
        const ims = (log.display_ims || log.computer_ims || log.computer?.ims_code || '').toLowerCase()
        const host = (log.computer?.host_name || log.display_ims || log.computer_ims || '').toLowerCase()
        const desc = (log.description || '').toLowerCase()
        const auth = (log.authorized_by || '').toLowerCase()
        const type = (log.log_type || '').toLowerCase()
        const action = (log.action_taken || '').toLowerCase()
        const logId = (log.log_id || '').toLowerCase()
        const ip = (log.ip_address || log.computer?.ip_address || '').toLowerCase()
        if (
          !ims.includes(q) &&
          !host.includes(q) &&
          !desc.includes(q) &&
          !auth.includes(q) &&
          !type.includes(q) &&
          !action.includes(q) &&
          !logId.includes(q) &&
          !ip.includes(q)
        ) {
          return false
        }
      }

      if (filterType && log.log_type !== filterType) {
        return false
      }

      if (filterDepartment) {
        const deptName = log.department?.name || log.computer?.department?.name || 'IT'
        if (deptName !== filterDepartment) return false
      }

      if (filterStatus && filterStatus !== OPEN_STATUS && log.resolution_status !== filterStatus) {
        return false
      }

      return true
    })
  }, [logs, activeTab, searchQuery, filterType, filterDepartment, filterStatus, timeRange, startDate, endDate])

  /* ── Hybrid result: Use server results when available; otherwise clientFiltered fallback ── */
  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    filterType ||
    filterDepartment ||
    filterStatus ||
    activeTab !== 'ALL' ||
    timeRange !== 'All' ||
    startDate ||
    endDate
  )

  const filteredLogs = useMemo(() => {
    if (!hasActiveFilters) {
      return logs
    }
    if (serverFilteredLogs !== null && !isUsingFallback) {
      return serverFilteredLogs
    }
    return clientFilteredLogs
  }, [hasActiveFilters, serverFilteredLogs, isUsingFallback, logs, clientFilteredLogs])

  const finalLogs = useMemo(() => {
    return filteredLogs.filter((log) =>
      (filterStatus !== OPEN_STATUS || isOpenLog(log)) &&
      matchesDateFilter([log.log_date, (log as any).created_at], timeRange, startDate, endDate)
    )
  }, [filteredLogs, filterStatus, timeRange, startDate, endDate])

  /* Pagination */
  const totalPages = Math.max(1, Math.ceil(finalLogs.length / ROWS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * ROWS_PER_PAGE
    return finalLogs.slice(start, start + ROWS_PER_PAGE)
  }, [finalLogs, safePage])

  const pageNumbers = useMemo(() => {
    const pages: (number | '...')[] = []
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (safePage > 3) pages.push('...')
      const start = Math.max(2, safePage - 1)
      const end = Math.min(totalPages - 1, safePage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (safePage < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }, [totalPages, safePage])

  /* CRUD Handlers */
  const handleCreateLog = async (values: LogPayload) => {
    setIsSaving(true)
    try {
      await logApi.create(values)
      await fetchLogs()
      showSuccessAlert('Success!', 'Log entry created successfully.')
      setIsAddModalOpen(false)
    } catch {
      showErrorAlert('Error', 'Failed to create log entry.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateLog = async (values: LogPayload) => {
    if (!editingLog) return
    setIsSaving(true)
    try {
      await logApi.update(editingLog.id, values)
      await fetchLogs()
      showSuccessAlert('Updated!', 'Log entry updated successfully.')
      setEditingLog(null)
    } catch {
      showErrorAlert('Update Failed', 'Failed to update log entry.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleLogUpdated = (updatedLog: ComputerLog) => {
    setLogs((prev) => prev.map((l) => (l.id === updatedLog.id ? updatedLog : l)))
    setReviewingLog(updatedLog)
  }

  const handleDeleteLog = async (log: ComputerLog) => {
    const confirmed = await showConfirmDialog({
      title: 'Delete Log Entry?',
      text: `This log for "${log.display_ims || log.computer_ims || 'Device'}" will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return

    try {
      await logApi.remove(log.id)
      setServerFilteredLogs((prev) => prev ? prev.filter((l) => l.id !== log.id) : null)
      await fetchLogs()
      showSuccessAlert('Deleted!', 'Log entry has been deleted.')
    } catch {
      showErrorAlert('Delete Failed', 'Failed to delete log entry.')
    }
  }

  /* Export CSV */
  const handleExportCSV = () => {
    const headers = [
      'S.N.',
      'Log ID',
      'Date & Time',
      'Computer ID',
      'Log Type',
      'Description',
      'Authorized / Reporter',
      'Department',
      'Status',
      'Action Taken',
    ]
    const rows = finalLogs.map((l, idx) => [
      idx + 1,
      `"${l.log_id || ''}"`,
      `"${l.log_date_formatted || l.log_date}"`,
      `"${l.display_ims || l.computer_ims || l.computer?.ims_code || ''}"`,
      `"${l.log_type}"`,
      `"${(l.description || '').replace(/"/g, '""')}"`,
      `"${l.authorized_by || ''}"`,
      `"${l.department?.name || l.computer?.department?.name || 'IT'}"`,
      `"${l.resolution_status}"`,
      `"${(l.action_taken || '').replace(/"/g, '""')}"`,
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `computer_logs_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const currentUserName = user
    ? [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username
    : 'Binayak Prajapati'

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <Header
        title="Computer Logs & Issue Reports"
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(s, e) => {
          setStartDate(s)
          setEndDate(e)
        }}
      />

      {/* ── Action View Workflow Tabs ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-gray-200/80 dark:border-[#27272a]">
        <button
          type="button"
          onClick={() => {
            setActiveTab('UNRESOLVED')
            setCurrentPage(1)
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'UNRESOLVED'
              ? 'bg-rose-600 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          <span>New Issue </span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === 'UNRESOLVED' ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900' : 'bg-rose-100 dark:bg-zinc-800 text-rose-700 dark:text-zinc-300 font-extrabold'
            }`}
          >
            {counts.unresolved}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('IN_PROGRESS')
            setCurrentPage(1)
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'IN_PROGRESS'
              ? 'bg-amber-600 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Clock3 className="h-4 w-4" />
          <span>In Progress</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === 'IN_PROGRESS' ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900' : 'bg-amber-100 dark:bg-zinc-800 text-amber-700 dark:text-zinc-400'
            }`}
          >
            {counts.inProgress}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('RESOLVED')
            setCurrentPage(1)
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'RESOLVED'
              ? 'bg-emerald-600 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>Resolved</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === 'RESOLVED' ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900' : 'bg-emerald-100 dark:bg-zinc-800 text-emerald-700 dark:text-zinc-400'
            }`}
          >
            {counts.resolved}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('USER_REPORTS')
            setCurrentPage(1)
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'USER_REPORTS'
              ? 'bg-purple-600 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Monitor className="h-4 w-4" />
          <span>User Issue Reports</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === 'USER_REPORTS' ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900' : 'bg-purple-100 dark:bg-zinc-800 text-purple-700 dark:text-zinc-400'
            }`}
          >
            {counts.userReports}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('ALL')
            setCurrentPage(1)
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'ALL'
              ? 'bg-[#5850EC] text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Inbox className="h-4 w-4" />
          <span>All Logs</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === 'ALL' ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900' : 'bg-gray-200 dark:bg-zinc-800 text-gray-700 dark:text-zinc-400'
            }`}
          >
            {counts.total}
          </span>
        </button>
      </div>

      {/* ── Top Toolbar ── */}
      <div className="flex flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SearchInput
            id="log-search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
            placeholder="Search logs, tickets, computer IDs, or users…"
            className="w-80"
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
              <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#7C3AED] dark:bg-zinc-700 text-[10px] font-bold text-white dark:text-zinc-200">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="cursor-pointer"
          >
            <PlusCircle className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
            <span>Add an Issue</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleExportCSV}
            className="cursor-pointer bg-[#5850EC] hover:bg-[#4F46E5] text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* ── Collapsible Filter Panel ── */}
      <FilterPanel
        isOpen={isFilterOpen}
        activeCount={activeFilterCount}
        onClearAll={handleClearAllFilters}
        filterTags={filterTags}
      >
        <Select
          label="Log Type"
          placeholder="All Activities"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          options={[
            { value: 'UPDATE', label: 'Update' },
            { value: 'ERROR', label: 'Error' },
            { value: 'MAINTENANCE', label: 'Maintenance' },
            { value: 'ASSIGNMENT', label: 'Assignment' },
            { value: 'SECURITY', label: 'Security' },
            { value: 'OTHER', label: 'Other' },
          ]}
        />
        <Select
          label="Department"
          placeholder="All Departments"
          value={filterDepartment}
          onChange={(e) => setFilterDepartment(e.target.value)}
          options={[
            { value: 'IT', label: 'IT' },
            ...departments.filter((d) => d.name !== 'IT').map((d) => ({ value: d.name, label: d.name })),
          ]}
        />
        <Select
          label="Resolution Status"
          placeholder="All Statuses"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          options={[
            { value: OPEN_STATUS, label: 'Open (Unresolved or In Progress)' },
            { value: 'RESOLVED', label: 'Resolved' },
            { value: 'IN_PROGRESS', label: 'In Progress' },
            { value: 'UNRESOLVED', label: 'Unresolved / Critical' },
            { value: 'REFERRED_TO_DISPOSAL', label: 'Referred to Disposal' },
          ]}
        />
      </FilterPanel>

      {/* ── Logs Data Table with View & Take Action Flow ── */}
      <div className="overflow-hidden rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] shadow-2xs">
        <table className="w-full table-fixed text-left text-sm border-collapse">
          <colgroup>
            <col className="w-[4%]" />
            <col className="w-[10%]" />
            <col className="w-[16%]" />
            <col className="w-[12%]" />
            <col className="w-[18%]" />
            <col className="w-[12%]" />
            <col className="w-[12%]" />
            <col className="w-[16%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-gray-100 dark:border-[#27272a] bg-transparent">
              <th className="px-2 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                S.N.
              </th>
              <th className="px-2 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                DATE & TIME
              </th>
              <th className="px-2 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                HOSTNAME / IP ADDRESS
              </th>
              <th className="px-2 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                LOG TYPE
              </th>
              <th className="px-2 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                REPORT SUMMARY
              </th>
              <th className="px-2 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                STATUS
              </th>
              <th className="px-2 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
  {activeTab === 'USER_REPORTS' || activeTab === 'ALL' 
    ? 'REPORTER/RESOLVER' 
    : activeTab === 'UNRESOLVED' 
      ? 'REPORTER' 
      : 'RESOLVER'}
              </th>
              <th className="px-2 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                ADMIN ACTION
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#27272a]/60">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-14 text-center text-sm text-gray-500 dark:text-zinc-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#7C3AED] border-t-transparent dark:border-white dark:border-t-transparent" />
                    <span>Loading computer logs…</span>
                  </div>
                </td>
              </tr>
            ) : paginatedLogs.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 text-center text-sm text-gray-500 dark:text-zinc-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <SearchX className="h-8 w-8 text-gray-300 dark:text-zinc-600" />
                    <p className="font-semibold text-gray-700 dark:text-zinc-300">No matching logs or reports</p>
                    <p className="text-xs text-gray-400 dark:text-zinc-500">
                      Try adjusting your tab selection, search terms, or filters
                    </p>
                    {(searchQuery || activeFilterCount > 0 || activeTab !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('')
                          handleClearAllFilters()
                        }}
                        className="mt-1 text-xs font-medium text-purple-600 hover:text-purple-700 dark:text-zinc-300 dark:hover:text-white underline cursor-pointer"
                      >
                        Reset search & tab filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              paginatedLogs.map((log, index) => {
                const serialNumber = (safePage - 1) * ROWS_PER_PAGE + index + 1
                const typeBadge = getLogTypeBadge(log.log_type)
                const statusBadge = getStatusBadge(log.resolution_status)
                const StatusIcon = statusBadge.icon
                const { hostName, ipAddress } = resolveLogDeviceInfo(log)
                const authName = log.authorized_by || 'Admin'
                const initials = log.authorized_by_initials || authName.slice(0, 2).toUpperCase()
                const avatarColor = getAvatarColor(authName)
                const isUserReport = log.action_source === 'Help Portal' || log.performer_role === 'Help Desk User Submission'

                const dateDisplay = log.log_date_formatted || new Date(log.log_date).toLocaleString()
                const dateParts = dateDisplay.split(',')

                return (
                  <tr
                    key={log.id}
                    className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors duration-150 group"
                  >
                    {/* S.N. */}
                    <td className="px-2 py-4 text-xs font-medium text-gray-500 dark:text-zinc-400">
                      {serialNumber}
                    </td>

                    {/* DATE & TIME */}
                    <td className="px-2 py-4 overflow-hidden">
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-gray-900 dark:text-white">
                          {dateParts[0] || dateDisplay}
                        </span>
                        {dateParts[1] && (
                          <span className="text-[11px] text-gray-500 dark:text-zinc-400">
                            {dateParts[1].trim()}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* HOSTNAME / IP ADDRESS */}
                    <td className="px-2 py-4 overflow-hidden">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 dark:bg-zinc-800/80 text-indigo-600 dark:text-zinc-300 border border-indigo-100 dark:border-zinc-700/60">
                          <Monitor className="h-4 w-4" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <Link
                            to={`/logs/${log.id}`}
                            className="text-left text-xs font-bold text-gray-900 dark:text-white hover:text-[#5850EC] dark:hover:text-zinc-300 hover:underline cursor-pointer truncate"
                            title={`Open details for ${hostName}`}
                          >
                            {hostName}
                          </Link>
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            {ipAddress ? (
                              <span className="text-[10px] font-mono font-medium text-gray-600 dark:text-zinc-400 bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.2 rounded border border-gray-200/60 dark:border-zinc-700/60 truncate">
                                {ipAddress}
                              </span>
                            ) : (
                              <span className="text-[10px] text-gray-400 dark:text-zinc-500">
                                No IP Recorded
                              </span>
                            )}
                            {isUserReport && (
                              <span className="inline-flex items-center rounded px-1.5 py-0.2 text-[9px] font-bold bg-purple-100 text-purple-700 dark:bg-zinc-800 dark:text-zinc-300 dark:border dark:border-zinc-700/60">
                              User Report
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* LOG TYPE */}
                    <td className="px-2 py-4 overflow-hidden">
                      <span
                        className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold border ${typeBadge.bg}`}
                      >
                        {typeBadge.label}
                      </span>
                    </td>

                    {/* REPORT SUMMARY / DESCRIPTION */}
                    <td className="px-2 py-4 overflow-hidden">
                      {(() => {
                        const cleanSummary = extractCleanLogDescription(log.description)
                        return (
                          <p className="text-xs text-gray-700 dark:text-zinc-300 line-clamp-2" title={cleanSummary || log.description}>
                            {cleanSummary || log.description}
                          </p>
                        )
                      })()}
                      {log.action_taken && (
                        <p className="text-[11px] text-emerald-600 dark:text-zinc-400 mt-1 truncate">
                          ✓ Action: {log.action_taken}
                        </p>
                      )}
                    </td>

                    {/* STATUS */}
                    <td className="px-2 py-4 overflow-hidden">
                      <span
                        className={`inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border leading-tight ${statusBadge.bg}`}
                      >
                        <StatusIcon className="mr-1.5 h-3 w-3 shrink-0" />
                        <span className="min-w-0 break-words">{statusBadge.label}</span>
                      </span>
                    </td>

                    {/* AUTHORIZED / REPORTER */}
                    <td className="px-2 py-4 overflow-hidden">
                      <div className="flex min-w-0 items-center gap-2">
                        <div
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${avatarColor}`}
                        >
                          {initials}
                        </div>
                        <span className="text-xs font-medium text-gray-800 dark:text-zinc-200 truncate">
                          {authName}
                        </span>
                      </div>
                    </td>

                    {/* ACTIONS: PROMINENT VIEW & TAKE ACTION BUTTON */}
                    <td className="px-2 py-4 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReviewingLog(log)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all shadow-2xs cursor-pointer ${
                            log.resolution_status === 'UNRESOLVED'
                              ? 'bg-[#5850EC] hover:bg-[#4F46E5] text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 animate-pulse-subtle'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-[#4338CA] dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 dark:border dark:border-zinc-700'
                          }`}
                          title="Quick Review & Action"
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          <span>Review & Act</span>
                        </button>

                        <Link
                          to={`/logs/${log.id}`}
                          className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
                          title="View Full Log Detail Page"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>

                        <button
                          type="button"
                          onClick={() => setEditingLog(log)}
                          className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
                          title="Edit Log Fields"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLog(log)}
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
                            title="Delete Log"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

        {/* ── Pagination ── */}
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          pageNumbers={pageNumbers}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* ── Bottom Summary Metric Cards ── */}
      <div className="grid grid-cols-3 gap-5">
        {/* Total Logs */}
        <div className="flex items-center justify-between rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-5 shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
              TOTAL LOGS ({new Date().toLocaleString('en-US', { month: 'short' }).toUpperCase()})
            </span>
            <div className="mt-1.5 text-3xl font-extrabold text-gray-900 dark:text-white">
              {stats.total_logs}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-zinc-400">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500 dark:text-zinc-400" />
              <span>+12.5% from last month</span>
            </div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-zinc-800/80 text-[#4F46E5] dark:text-zinc-300 border border-indigo-100 dark:border-zinc-700/60">
            <History className="h-6 w-6" />
          </div>
        </div>

        {/* Critical Errors & Action Needed */}
        <div className="flex items-center justify-between rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-5 shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
              UNRESOLVED ISSUES
            </span>
            <div className="mt-1.5 text-3xl font-extrabold text-gray-900 dark:text-white">
              {stats.unresolved_issues}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-500 dark:text-zinc-400">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-500 dark:text-zinc-400" />
              <span>{stats.critical_errors} critical error logs</span>
            </div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 dark:bg-zinc-800/80 text-rose-500 dark:text-zinc-300 border border-rose-100 dark:border-zinc-700/60">
            <AlertTriangle className="h-6 w-6" />
          </div>
        </div>

        {/* Uptime Goal */}
        <div className="flex flex-col justify-between rounded-2xl bg-[#4338CA] dark:bg-[#121215] dark:border dark:border-[#27272a] p-5 text-white shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-200 dark:text-zinc-400">
              UPTIME GOAL
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 dark:bg-zinc-800 text-white dark:text-zinc-300 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="my-2">
            <div className="text-3xl font-extrabold">{stats.uptime_goal}</div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/20 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-white dark:bg-zinc-300 transition-all duration-500"
                style={{ width: `${Math.min(100, stats.uptime_percentage)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Add Log Modal ── */}
      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Add New Computer Log"
          icon={FileText}
          maxWidth="max-w-4xl"
        >
          <LogForm
            onCancel={() => setIsAddModalOpen(false)}
            onSave={handleCreateLog}
            isSaving={isSaving}
            computers={computers}
            departments={departments}
            currentUserName={currentUserName}
          />
        </Modal>
      )}

      {/* ── Edit Log Modal ── */}
      {!!editingLog && (
        <Modal
          isOpen={!!editingLog}
          onClose={() => setEditingLog(null)}
          title="Edit Computer Log"
          icon={FileText}
          maxWidth="max-w-4xl"
        >
          <LogForm
            onCancel={() => setEditingLog(null)}
            onSave={handleUpdateLog}
            isSaving={isSaving}
            initialValues={editingLog}
            computers={computers}
            departments={departments}
            currentUserName={currentUserName}
          />
        </Modal>
      )}

      {/* ── Interactive 'View Report First & Take Action' Modal ── */}
      {!!reviewingLog && (
        <Modal
          isOpen={!!reviewingLog}
          onClose={() => setReviewingLog(null)}
          title="Review Report & Take Action"
          icon={Wrench}
          maxWidth="max-w-4xl"
        >
          <LogDetailModal
            log={reviewingLog}
            onClose={() => setReviewingLog(null)}
            onLogUpdated={handleLogUpdated}
          />
        </Modal>
      )}
    </div>
  )
}
