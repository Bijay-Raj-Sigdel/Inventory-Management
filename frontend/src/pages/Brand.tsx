import { useEffect, useState, useMemo } from 'react'
import {
  SlidersHorizontal,
  PlusCircle,
  Download,
  Tag,
  Pencil,
  Trash2,
} from 'lucide-react'
import { dropdownApi, brandApi } from '../api'
import { Header } from '../components/Header'
import { matchesDateFilter } from '../utils/dateFilter'
import { Table, type Column } from '../components/Table'
import { Button } from '../components/Button'
import { SearchInput } from '../components/SearchInput'
import { Pagination } from '../components/Pagination'
import { StatusBadge } from '../components/StatusBadge'
import { Modal } from '../components/Modal'
import { Select } from '../components/Select'
import { FilterPanel, type FilterTag } from '../components/FilterPanel'
import { BrandForm } from './BrandForm'
import { showErrorAlert, showSuccessAlert, showConfirmDialog } from '../utils/sweetalert'
import { useAuth } from '../context/AuthContext'

/* ── types ── */

interface Brand {
  id: number
  name: string
  status: 'ACTIVE' | 'INACTIVE'
  created_at?: string | null
}

const columns = (
  onEdit: (row: Brand) => void,
  onDelete?: (row: Brand) => void
): Column<Brand>[] => [
  { key: 'name', header: 'Name', render: (row) => <span className="font-medium text-gray-900 dark:text-white">{row.name}</span> },
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
  {
    key: 'actions', header: 'Actions',
    render: (row) => (
      <div className="flex items-center gap-1">
        <button onClick={() => onEdit(row)} className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer" title="Edit"><Pencil className="h-4 w-4 shrink-0" /></button>
        {onDelete && (
          <button onClick={() => onDelete(row)} className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-900/30 dark:hover:text-red-500 transition-colors cursor-pointer" title="Delete"><Trash2 className="h-4 w-4 shrink-0" /></button>
        )}
      </div>
    ),
  },
]

const ROWS_PER_PAGE = 50

/* ── component ── */

export default function BrandPage() {
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')

  /* list state */
  const [brands, setBrands] = useState<Brand[]>([])
  const [isLoading, setIsLoading] = useState(true)

  /* search & pagination */
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /* modal state */
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null)

  /* ── filter state ── */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterStatus, setFilterStatus] = useState('')

  /* ── fetch brands from backend ── */
  useEffect(() => {
    async function fetchBrands() {
      setIsLoading(true)
      try {
        const data = await dropdownApi.listBrands()
        const mapped: Brand[] = data.map((b: any) => ({
          id: b.id,
          name: b.name,
          status: (b.status as 'ACTIVE' | 'INACTIVE') || 'ACTIVE',
          created_at: b.created_at ?? b.createdAt ?? null,
        }))
        setBrands(mapped)
      } catch (err) {
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }
    fetchBrands()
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
  const filtered = brands.filter((b) => {
    if (!matchesDateFilter([b.created_at], timeRange, startDate, endDate)) {
      return false
    }

    if (searchQuery.trim()) {
      const matchesSearch = b.name.toLowerCase().includes(searchQuery.toLowerCase())
      if (!matchesSearch) return false
    }

    if (filterStatus && b.status !== filterStatus) {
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

  function closeAddModal() {
    setIsAddModalOpen(false)
  }

  async function handleSave(name: string, status: 'ACTIVE' | 'INACTIVE') {
    setIsSaving(true)
    try {
      const created = await dropdownApi.createBrand({ name })
      const newBrand: Brand = { id: created.id, name: created.name, status }
      setBrands((prev) => [...prev, newBrand])
      closeAddModal()
      showSuccessAlert('Success!', 'Brand added successfully.')
    } catch (err: any) {
      const errorMsg = err?.response?.data ? JSON.stringify(err.response.data) : 'Failed to save brand. Please try again.'
      showErrorAlert('Save Failed', errorMsg)
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete(row: Brand) {
    const confirmed = await showConfirmDialog({
      title: 'Delete Brand?',
      text: `"${row.name}" will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return
    try {
      await brandApi.remove(row.id)
      setBrands((prev) => prev.filter((b) => b.id !== row.id))
      showSuccessAlert('Deleted!', 'Brand deleted successfully.')
    } catch {
      showErrorAlert('Delete Failed', 'Failed to delete brand.')
    }
  }

  async function handleEditSave(name: string, status: 'ACTIVE' | 'INACTIVE') {
    if (!editingBrand) return
    setIsSaving(true)
    try {
      await brandApi.update(editingBrand.id, { name, status })
      setBrands((prev) => prev.map((b) => b.id === editingBrand.id ? { ...b, name, status } : b))
      showSuccessAlert('Updated!', 'Brand updated successfully.')
      setEditingBrand(null)
    } catch (err: any) {
      const errorMsg = err?.response?.data ? JSON.stringify(err.response.data) : 'Failed to update brand.'
      showErrorAlert('Update Failed', errorMsg)
    } finally {
      setIsSaving(false)
    }
  }

  /* ── export as CSV ── */
  function handleExport() {
    const header = 'S.N.,Brand,Status'
    const rows = brands.map((b, i) => `${i + 1},"${b.name}","${b.status}"`)
    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'brands.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <Header
        title="Brand"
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
            id="brand-search"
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
          <Button id="brand-add-new" variant="outline" size="sm" onClick={openAddModal}>
            <PlusCircle className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
            <span>Add New</span>
          </Button>

          {/* export */}
          <Button id="brand-export" variant="primary" size="sm" onClick={handleExport}>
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
          columns={columns((row) => setEditingBrand(row), isSuperAdmin ? handleDelete : undefined)}
          data={paginatedRows}
          isLoading={isLoading}
          currentPage={safePage}
          pageSize={ROWS_PER_PAGE}
          emptyTitle="No brands found"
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

      {/* ── Add Brand Modal ── */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={closeAddModal}
        title="Add Brand"
        icon={Tag}
        maxWidth="max-w-2xl"
      >
        <BrandForm
          onCancel={closeAddModal}
          onSave={handleSave}
          isSaving={isSaving}
        />
      </Modal>

      {/* ── Edit Brand Modal ── */}
      {editingBrand && (
        <Modal
          isOpen={!!editingBrand}
          onClose={() => setEditingBrand(null)}
          title="Edit Brand"
          icon={Tag}
          maxWidth="max-w-2xl"
        >
          <BrandForm
            onCancel={() => setEditingBrand(null)}
            onSave={handleEditSave}
            isSaving={isSaving}
            initialValues={{ name: editingBrand.name, status: editingBrand.status as any }}
          />
        </Modal>
      )}
    </div>
  )
}
