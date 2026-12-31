import { useEffect, useState, useMemo } from 'react'
import {
  SlidersHorizontal,
  PlusCircle,
  Download,
  Cpu,
  Trash2,
  Pencil,
} from 'lucide-react'
import { dropdownApi, computerModelApi } from '../api'
import type { BrandOption } from '../api/dropdownApi'
import { Header } from '../components/Header'
import { matchesDateFilter } from '../utils/dateFilter'
import { Table, type Column } from '../components/Table'
import { Button } from '../components/Button'
import { SearchInput } from '../components/SearchInput'
import { Pagination } from '../components/Pagination'
import { Modal } from '../components/Modal'
import { Select } from '../components/Select'
import { FilterPanel, type FilterTag } from '../components/FilterPanel'
import { ModelForm } from './ModelForm'
import clsx from 'clsx'
import { showErrorAlert, showSuccessAlert, showConfirmDialog } from '../utils/sweetalert'
import { useAuth } from '../context/AuthContext'

/* ── types ── */

interface ModelItem {
  id: number
  name: string
  brand: string
  status: 'ACTIVE' | 'INACTIVE'
  created_at?: string | null
}

const statusStyles: Record<ModelItem['status'], { text: string; bg: string }> = {
  ACTIVE: {
    text: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50',
  },
  INACTIVE: {
    text: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-950/60 dark:border dark:border-red-800/50',
  },
}

const columns = (
  onEdit: (row: ModelItem) => void,
  onDelete?: (row: ModelItem) => void
): Column<ModelItem>[] => [
  {
    key: 'name',
    header: 'Model Name',
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 dark:bg-zinc-800 text-[#7C3AED] dark:text-zinc-200">
          <Cpu className="h-4 w-4" />
        </div>
        <span className="font-medium text-gray-900 dark:text-white">{row.name}</span>
      </div>
    ),
  },
  { key: 'brand', header: 'Brand', className: 'font-medium text-gray-700 dark:text-zinc-300', render: (row) => row.brand },
  {
    key: 'status',
    header: 'Device Status',
    render: (row) => (
      <span
        className={clsx(
          'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold',
          statusStyles[row.status].bg,
          statusStyles[row.status].text
        )}
      >
        {row.status}
      </span>
    ),
  },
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

export default function ModelPage() {
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')

  /* list state */
  const [models, setModels] = useState<ModelItem[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])
  const [isLoading, setIsLoading] = useState(true)

  /* search & pagination */
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /* ── filter state ── */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterBrand, setFilterBrand] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  /* modal state */
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingModel, setEditingModel] = useState<ModelItem | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  /* ── fetch models dynamically from backend ── */
  useEffect(() => {
    async function fetchData() {
      setIsLoading(true)
      try {
        const [modelList, brandList] = await Promise.all([
          computerModelApi.listComputerModels().catch(() => []),
          dropdownApi.listBrands().catch(() => []),
        ])

        if (brandList && brandList.length > 0) {
          setBrands(brandList)
        }

        const sortedModels = modelList
          .sort((a: any, b: any) => b.id - a.id)
          .map((m: any) => ({
            id: m.id,
            name: m.name,
            brand: m.brand?.name || 'Generic',
            status: m.status || 'ACTIVE',
            created_at: m.created_at ?? m.createdAt ?? null,
          }))
        
        setModels(sortedModels)
      } catch (err) {
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }
    fetchData()
  }, [])

  /* Active filter count & clear */
  const activeFilterCount =
    [filterBrand, filterStatus].filter(Boolean).length +
    (timeRange !== 'All' ? 1 : 0) +
    (startDate || endDate ? 1 : 0)

  const handleClearAllFilters = () => {
    setFilterBrand('')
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
    if (filterBrand) {
      tags.push({ key: 'brand', label: `Brand: ${filterBrand}`, onRemove: () => setFilterBrand('') })
    }
    if (filterStatus) {
      tags.push({ key: 'status', label: `Status: ${filterStatus}`, onRemove: () => setFilterStatus('') })
    }
    return tags
  }, [filterBrand, filterStatus, timeRange, startDate, endDate])

  /* ── filtered & paginated ── */
  const filtered = models.filter((m) => {
    if (!matchesDateFilter([m.created_at], timeRange, startDate, endDate)) {
      return false
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matchesSearch = m.name.toLowerCase().includes(q) || m.brand.toLowerCase().includes(q)
      if (!matchesSearch) return false
    }

    if (filterBrand && m.brand !== filterBrand) {
      return false
    }

    if (filterStatus && m.status !== filterStatus) {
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
    // We defer the state update using setTimeout to avoid synchronous setState during render
    const timer = setTimeout(() => setCurrentPage(1), 0)
    return () => clearTimeout(timer)
  }, [searchQuery])

  /* ── modal handlers ── */
  function openAddModal() {
    setIsAddModalOpen(true)
  }

  function closeAddModal() {
    setIsAddModalOpen(false)
  }

  async function handleSave(name: string, brand: string, status: 'ACTIVE' | 'INACTIVE') {
    setIsSaving(true)
    try {
      const selectedBrand = brands.find((b) => b.name === brand)
      const brandId = selectedBrand ? selectedBrand.id : (brands[0]?.id || 1)
      const created = await computerModelApi.createComputerModel({
        name,
        brand_id: brandId,
        computer_type: 'LAPTOP', // default type since we don't have it in the modal
        status,
      })
      const newModel: ModelItem = { id: created.id, name: created.name, brand: brand || 'Generic', status }
      setModels((prev) => [newModel, ...prev])
      closeAddModal()
      showSuccessAlert('Success!', 'Model added successfully.')
    } catch (err: any) {
      const errorMsg = err?.response?.data ? JSON.stringify(err.response.data) : err?.message || 'Failed to save model.'
      showErrorAlert('Save Failed', errorMsg)
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleEditSave(name: string, brand: string, status: 'ACTIVE' | 'INACTIVE') {
    if (!editingModel) return
    setIsSaving(true)
    try {
      // Find the brand object from the dropdown list to pass the correct ID
      const selectedBrand = brands.find((b) => b.name === brand)
      if (selectedBrand) {
        await computerModelApi.updateComputerModel(editingModel.id, {
          name,
          brand_id: selectedBrand.id,
          status,
        })
      }
      setModels((prev) =>
        prev.map((m) => (m.id === editingModel.id ? { ...m, name, brand, status } : m))
      )
      setEditingModel(null)
      showSuccessAlert('Updated!', 'Model updated successfully.')
    } catch (err: any) {
      const errorMsg = err?.response?.data ? JSON.stringify(err.response.data) : err?.message || 'Failed to update model.'
      showErrorAlert('Update Failed', errorMsg)
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete(row: ModelItem) {
    const confirmed = await showConfirmDialog({
      title: 'Delete Model?',
      text: `"${row.name}" will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return
    try {
      await computerModelApi.deleteComputerModel(row.id)
      setModels((prev) => prev.filter((m) => m.id !== row.id))
      showSuccessAlert('Deleted!', 'Model removed from list.')
    } catch (err) {
      showErrorAlert('Delete Failed', 'Failed to delete model.')
      console.error(err)
    }
  }

  /* ── export as CSV ── */
  function handleExport() {
    const header = 'S.N.,Model Name,Brand,Status'
    const rows = models.map(
      (m, i) => `${i + 1},"${m.name}","${m.brand}","${m.status}"`
    )
    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'models.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <Header
        title="Model"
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
            id="model-search"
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
          <Button id="model-add-new" variant="outline" size="sm" onClick={openAddModal}>
            <PlusCircle className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
            <span>Add New</span>
          </Button>

          {/* export */}
          <Button id="model-export" variant="primary" size="sm" onClick={handleExport}>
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
          label="Brand"
          placeholder="All Brands"
          value={filterBrand}
          onChange={(e) => setFilterBrand(e.target.value)}
          options={brands.map((b) => ({ value: b.name, label: b.name }))}
        />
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
          columns={columns((row) => setEditingModel(row), isSuperAdmin ? handleDelete : undefined)}
          data={paginatedRows}
          isLoading={isLoading}
          currentPage={safePage}
          pageSize={ROWS_PER_PAGE}
          emptyTitle="No models found"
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

      {/* ── Add Model Modal ── */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={closeAddModal}
        title="Add Model"
        icon={Cpu}
        maxWidth="max-w-2xl"
      >
        <ModelForm
          onCancel={closeAddModal}
          onSave={handleSave}
          brands={brands}
          isSaving={isSaving}
        />
      </Modal>

      {/* ── Edit Model Modal ── */}
      {!!editingModel && (
        <Modal
          isOpen={!!editingModel}
          onClose={() => setEditingModel(null)}
          title="Edit Model"
          icon={Cpu}
          maxWidth="max-w-2xl"
        >
          <ModelForm
            onCancel={() => setEditingModel(null)}
            onSave={handleEditSave}
            brands={brands}
            isSaving={isSaving}
            initialValues={{ name: editingModel.name, brand: editingModel.brand, status: editingModel.status }}
          />
        </Modal>
      )}
    </div>
  )
}
