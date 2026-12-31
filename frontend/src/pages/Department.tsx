/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useMemo } from 'react'
import {
  SlidersHorizontal,
  PlusCircle,
  Download,
  Pencil,
  Trash2,
  Landmark,
} from 'lucide-react'
import { Header } from '../components/Header'
import { matchesDateFilter } from '../utils/dateFilter'
import { DepartmentForm } from './DepartmentForm'
import { Table } from '../components/Table'
import { Button } from '../components/Button'
import { SearchInput } from '../components/SearchInput'
import { Pagination } from '../components/Pagination'
import { StatusBadge } from '../components/StatusBadge'
import { Select } from '../components/Select'
import { FilterPanel, type FilterTag } from '../components/FilterPanel'
import type { Column } from '../components/Table'
import { departmentService, type DepartmentPayload } from "../api/department";
import { showErrorAlert, showSuccessAlert, showConfirmDialog } from '../utils/sweetalert'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'

/* ── types ── */
interface Department {
  id: number
  name: string
  ip_address: string | null
  status: 'ACTIVE' | 'INACTIVE'
  created_at?: string | null
}

const columns = (
  onEdit: (row: Department) => void,
  onDelete?: (row: Department) => void
): Column<Department>[] => [
  { key: "name", header: "Name", render: (row) => <span className="font-medium text-gray-900 dark:text-white">{row.name}</span> },
  { key: "ipAddress", header: "IP Address", render: (row) => <span className="text-gray-600 dark:text-zinc-300">{row.ip_address ?? '-'}</span> },
  { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
  {
    key: "actions", header: "Actions",
    render: (row) => (
      <div className="flex items-center gap-1">
        <button onClick={() => onEdit(row)} className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer" title="Edit"><Pencil className="h-4 w-4 shrink-0" /></button>
        {onDelete && (
          <button onClick={() => onDelete(row)} className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-900/30 dark:hover:text-red-500 transition-colors cursor-pointer" title="Delete"><Trash2 className="h-4 w-4 shrink-0" /></button>
        )}
      </div>
    ),
  },
];

const ROWS_PER_PAGE = 50

/* ── component ── */

export default function DepartmentPage() {
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')

  /* list state */
  const [departments, setDepartments] = useState<Department[]>([])
  const [isLoading, setIsLoading] = useState(true)

  /* search & pagination */
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /* modal state */
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  /* ── filter state ── */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterStatus, setFilterStatus] = useState('')

  /* ── fetch departments from backend ── */
  useEffect(() => {
    async function fetchDepartments() {
      setIsLoading(true)
      try {
        const data = await departmentService.list()
        const mapped: Department[] = data.map((d: any) => ({
          id: d.id,
          name: d.name,
          ip_address: d.ip_address ?? d.ipAddress ?? null,
          status: (d.status as 'ACTIVE' | 'INACTIVE') || 'ACTIVE',
          created_at: d.created_at ?? d.createdAt ?? null,
        }))
        setDepartments(mapped)
      } catch (err) {
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }
    fetchDepartments()
  }, [])

  /* Active filter counting & clearing */
  const activeFilterCount =
    (filterStatus ? 1 : 0) +
    (timeRange !== 'All' ? 1 : 0) +
    (startDate || endDate ? 1 : 0)

  const handleClearAllFilters = () => {
    setFilterStatus('')
    setTimeRange('All')
    setStartDate('')
    setEndDate('')
  }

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
    if (filterStatus) {
      tags.push({ key: 'status', label: `Status: ${filterStatus}`, onRemove: () => setFilterStatus('') })
    }
    return tags
  }, [filterStatus, timeRange, startDate, endDate])

  /* ── filtered & paginated ── */
  const filtered = departments.filter((d) => {
    if (!matchesDateFilter([d.created_at], timeRange, startDate, endDate)) {
      return false
    }

    if (searchQuery.trim()) {
      const matchesSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase())
      if (!matchesSearch) return false
    }

    if (filterStatus && d.status !== filterStatus) {
      return false
    }

    return true
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRows = filtered.slice(
    (safePage - 1) * ROWS_PER_PAGE,
    safePage * ROWS_PER_PAGE
  )

  /* ── page numbers ── */
  const pageNumbers = (() => {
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
  })()

  /* ── reset page on search ── */
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  /* ── modal handlers ── */
  function openAddModal() {
    setIsAddModalOpen(true)
  }

  const handleCreate = async (values: DepartmentPayload) => {
    setIsSaving(true)
    try {
      const created = await departmentService.create(values)
      setDepartments((prev) => [{
        id: created.id, name: created.name,
        ip_address: created.ipAddress ?? values.ipAddress ?? null,
        status: (created.status as any) ?? values.status ?? 'ACTIVE',
      }, ...prev])
      showSuccessAlert('Success!', 'Department created successfully.')
      setIsAddModalOpen(false)
    } catch (err) {
      showErrorAlert('Error', 'Failed to create department.')
      console.log(err)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (row: Department) => {
    const confirmed = await showConfirmDialog({
      title: 'Delete Department?',
      text: `"${row.name}" will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return
    try {
      await departmentService.remove(row.id)
      setDepartments((prev) => prev.filter((d) => d.id !== row.id))
      showSuccessAlert('Deleted!', 'Department deleted successfully.')
    } catch {
      showErrorAlert('Delete Failed', 'Failed to delete department.')
    }
  }

  const handleEditSubmit = async (values: DepartmentPayload) => {
    if (!editingDept) return
    setIsSaving(true)
    try {
      await departmentService.update(editingDept.id, values)
      setDepartments((prev) => prev.map((d) =>
        d.id === editingDept.id ? { ...d, name: values.name, ip_address: values.ipAddress ?? d.ip_address, status: values.status ?? d.status } : d
      ))
      showSuccessAlert('Updated!', 'Department updated successfully.')
      setEditingDept(null)
    } catch {
      showErrorAlert('Update Failed', 'Failed to update department.')
    } finally {
      setIsSaving(false)
    }
  }

  /* ── export as CSV ── */
  function handleExport() {
    const header = 'S.N.,Department,IP Address,Status'
    const rows = departments.map(
      (d, i) => `${i + 1},"${d.name}","${d.ip_address ?? '—'}","${d.status}"`
    )
    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'departments.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <Header
        title="Departments"
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(s, e) => {
          setStartDate(s)
          setEndDate(e)
        }}
      />

      {/* ── toolbar ── */}
      <div className="mb-4 flex flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* search */}
          <SearchInput
            id="dept-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {/* filters */}
          <Button
            variant={activeFilterCount > 0 ? "primary" : "outline"}
            size="sm"
            onClick={() => setIsFilterOpen((prev) => !prev)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#7C3AED] dark:bg-purple-400 text-[10px] font-bold text-white dark:text-zinc-950">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        <div className="flex items-center gap-3">
          {/* add new */}
          <Button id="dept-add-new" variant="outline" size="sm" onClick={openAddModal}>
            <PlusCircle className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
            <span>Add New</span>
          </Button>

          {/* export */}
          <Button id="dept-export" variant="primary" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            <span>Export</span>
          </Button>
        </div>
      </div>

      {/* ── filter panel ── */}
      <FilterPanel
        isOpen={isFilterOpen}
        activeCount={activeFilterCount}
        onClearAll={handleClearAllFilters}
        filterTags={filterTags}
      >
        <Select
          label="Status"
          placeholder="All Statuses"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          options={[
            { value: 'ACTIVE', label: 'ACTIVE' },
            { value: 'INACTIVE', label: 'INACTIVE' },
          ]}
        />
      </FilterPanel>

      {/* ── data table ── */}
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] shadow-2xs">
        <Table
          columns={columns((row) => setEditingDept(row), isSuperAdmin ? handleDelete : undefined)}
          data={paginatedRows}
          isLoading={isLoading}
          currentPage={safePage}
          pageSize={ROWS_PER_PAGE}
          emptyTitle="No departments found"
          emptySubtitle="Try adjusting your search terms or filters"
        />

        {/* ── pagination ── */}
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          pageNumbers={pageNumbers}
          onPageChange={setCurrentPage}
        />
      </div>

      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Add Department"
          icon={Landmark}
          maxWidth="max-w-2xl"
        >
          <DepartmentForm onCancel={() => setIsAddModalOpen(false)} onSave={handleCreate} isSaving={isSaving} />
        </Modal>
      )}

      {!!editingDept && (
        <Modal
          isOpen={!!editingDept}
          onClose={() => setEditingDept(null)}
          title="Edit Department"
          icon={Landmark}
          maxWidth="max-w-2xl"
        >
          <DepartmentForm
            onCancel={() => setEditingDept(null)}
            onSave={handleEditSubmit}
            isSaving={isSaving}
            initialValues={{
              name: editingDept.name,
              ipAddress: editingDept.ip_address ?? '',
              status: editingDept.status ?? 'ACTIVE',
            }}
          />
        </Modal>
      )}
    </div>
  )
}
