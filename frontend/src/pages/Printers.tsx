import { useEffect, useState, useMemo } from 'react'
import {
  SlidersHorizontal,
  PlusCircle,
  Download,
  Upload,
  Printer as PrinterIcon,
  Pencil,
  Trash2,
  Clock,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PATHS } from '../routes/paths'

import { printerApi, dropdownApi, printerModelApi } from '../api'
import type { DepartmentOption, BrandOption } from '../api/dropdownApi'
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
import { ImportModal } from '../components/ImportModal'
import { PrinterForm } from './PrinterForm'
import { VENDORS } from '../constants/vendors'
import { type PrinterFormValues } from '../schemas/printerSchema'
import { type PrinterPayload } from '../api/printerApi'
import { showSuccessAlert, showErrorAlert, showConfirmDialog } from '../utils/sweetalert'
import { useAuth } from '../context/AuthContext'

interface Department {
  id: number
  name: string
}

interface Brand {
  id: number
  name: string
}

interface PrinterModel {
  id: number
  name: string
  brand: Brand
  printer_type: string
}

interface PrinterItem {
  id: number
  department: Department | null
  ims_code: string | null
  printer_name: string
  model: PrinterModel | null
  serial_no: string | null
  ip_address: string | null
  printer_function: string | null
  purchase_date: string | null
  warranty_end_date: string | null
  status: string
  fiscal_year?: string | null
  vendor_name?: string | null
  contact_person?: string | null
  office_address?: string | null
  phone?: string | null
  vendor_email?: string | null
  vendorEmail?: string | null
  domain?: string | null
  host_name?: string | null
}

const columns = (
  onEdit: (row: PrinterItem) => void,
  onDelete?: (row: PrinterItem) => void
): Column<PrinterItem>[] => [
  {
    key: 'printer_name',
    header: 'Printer Name',
    render: (row) => {
      const displayName =
        row.printer_name && !['printer', 'printers', 'default', 'device', 'laser printer'].includes(row.printer_name.trim().toLowerCase())
          ? row.printer_name
          : row.model?.name || row.printer_name || row.serial_no || 'Printer'
      return (
        <Link to={`/printers/${row.id}`} className="flex items-center gap-3 group transition-colors hover:text-[#7C3AED] dark:hover:text-white">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 dark:bg-zinc-800 text-[#7C3AED] dark:text-zinc-200 group-hover:bg-purple-100 dark:group-hover:bg-zinc-700 transition-colors">
            <PrinterIcon className="h-4 w-4" />
          </div>
          <span className="font-medium text-gray-900 dark:text-white group-hover:text-[#7C3AED] dark:group-hover:text-white group-hover:underline">
            {displayName}
          </span>
        </Link>
      )
    },
  },
  { key: 'department', header: 'Department', render: (row) => <span className="text-gray-700 dark:text-zinc-300">{row.department?.name ?? '—'}</span> },
  { key: 'brand', header: 'Brand', className: 'font-medium text-gray-900 dark:text-[#f4f4f5]', render: (row) => row.model?.brand?.name ?? '—' },
  { key: 'model', header: 'Model', render: (row) => <span className="text-gray-700 dark:text-zinc-300">{row.model?.name ?? '—'}</span> },
  { key: 'serial_no', header: 'Serial No.', render: (row) => <span className="text-gray-600 dark:text-zinc-300">{row.serial_no ?? '—'}</span> },
  { key: 'status', header: 'Device Status', render: (row) => <StatusBadge status={row.status} /> },
  {
    key: 'actions',
    header: 'Actions',
    render: (row) => (
      <div className="flex items-center gap-1">
        <button onClick={(e) => { e.preventDefault(); onEdit(row) }} className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer" title="Edit">
          <Pencil className="h-4 w-4 shrink-0" />
        </button>
        <Link to={`${PATHS.LOGS}?search=${encodeURIComponent(row.printer_name || row.ims_code || '')}`} className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer" title="Logs">
          <Clock className="h-4 w-4 shrink-0" />
        </Link>
        {onDelete && (
          <button onClick={(e) => { e.preventDefault(); onDelete(row) }} className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-900/30 dark:hover:text-red-500 transition-colors cursor-pointer" title="Delete">
            <Trash2 className="h-4 w-4 shrink-0" />
          </button>
        )}
      </div>
    ),
  },
]

const ROWS_PER_PAGE = 50

export default function Printers() {
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')

  const [searchParams] = useSearchParams()
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [editingPrinter, setEditingPrinter] = useState<PrinterItem | null>(null)
  const [printers, setPrinters] = useState<PrinterItem[]>([])
  const [serverFilteredPrinters, setServerFilteredPrinters] = useState<PrinterItem[] | null>(null)
  const [isUsingFallback, setIsUsingFallback] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [backendModels, setBackendModels] = useState<string[]>([])

  /* ── Filter state ── */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterDepartment, setFilterDepartment] = useState(searchParams.get('department') ?? '')
  const [filterBrand, setFilterBrand] = useState(searchParams.get('brand') ?? '')
  const [filterModel, setFilterModel] = useState('')
  const [filterStatus, setFilterStatus] = useState(searchParams.get('status') ?? '')
  const [filterFunction, setFilterFunction] = useState('')

  /* ── dropdown data (fetched live from backend DB) ── */
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])

  /* Dynamically extract printer models from backend database & printer models API */
  const availableModels = useMemo(() => {
    const modelSet = new Set<string>(backendModels)
    printers.forEach((p) => {
      if (p.model?.name) {
        modelSet.add(p.model.name)
      }
    })
    return Array.from(modelSet)
  }, [printers, backendModels])

  /* Dynamically extract printer functions from backend printer records */
  const availableFunctions = useMemo(() => {
    const fnSet = new Set<string>()
    printers.forEach((p) => {
      if (p.printer_function) fnSet.add(p.printer_function)
    })
    return Array.from(fnSet)
  }, [printers])

  useEffect(() => {
    async function fetchPrinters() {
      setIsLoading(true)
      try {
        const response = await printerApi.list()
        setPrinters(response)
      } catch (err) {
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }
    fetchPrinters()
  }, [])

  /* ── Debounced Backend Search & Filter with Client-Side Fallback ── */
  useEffect(() => {
    const hasActiveFilters = Boolean(
      searchQuery.trim() ||
      filterDepartment ||
      filterBrand ||
      filterModel ||
      filterStatus ||
      filterFunction
    )

    if (!hasActiveFilters) {
      setServerFilteredPrinters(null)
      setIsUsingFallback(false)
      return
    }

    setCurrentPage(1)

    const timer = setTimeout(async () => {
      try {
        const results = await printerApi.list({
          search: searchQuery.trim() || undefined,
          department: filterDepartment || undefined,
          brand: filterBrand || undefined,
          model: filterModel || undefined,
          status: filterStatus || undefined,
          printer_function: filterFunction || undefined,
        })
        setServerFilteredPrinters(results)
        setIsUsingFallback(false)
      } catch (err) {
        console.warn('Backend printer search/filter failed, smoothly falling back to frontend filter:', err)
        setServerFilteredPrinters(null)
        setIsUsingFallback(true)
      }
    }, 250)

    return () => clearTimeout(timer)
  }, [searchQuery, filterDepartment, filterBrand, filterModel, filterStatus, filterFunction])

  /* ── fetch dropdown options directly from backend DB ── */
  useEffect(() => {
    dropdownApi
      .listDepartments()
      .then((data) => {
        if (data && data.length > 0) setDepartments(data)
      })
      .catch(console.error)
    dropdownApi
      .listBrands()
      .then((data) => {
        if (data && data.length > 0) setBrands(data)
      })
      .catch(console.error)
    printerModelApi
      .listPrinterModels()
      .then((models) => {
        if (models && models.length > 0) {
          const names = models.map((m: any) => m.name)
          setBackendModels(names)
        }
      })
      .catch(console.error)
  }, [])

  /* Active filter counting & clearing */
  const activeFilterCount = [
    filterDepartment,
    filterBrand,
    filterModel,
    filterStatus,
    filterFunction,
    timeRange !== 'All' ? timeRange : '',
    startDate || endDate ? 'custom_date' : '',
  ].filter(Boolean).length

  const handleClearAllFilters = () => {
    setFilterDepartment('')
    setFilterBrand('')
    setFilterModel('')
    setFilterStatus('')
    setFilterFunction('')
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
    if (filterDepartment) {
      const deptName = departments.find((d) => String(d.id) === filterDepartment || d.name === filterDepartment)?.name || filterDepartment
      tags.push({ key: 'dept', label: `Dept: ${deptName}`, onRemove: () => setFilterDepartment('') })
    }
    if (filterBrand) {
      const brandName = brands.find((b) => String(b.id) === filterBrand || b.name === filterBrand)?.name || filterBrand
      tags.push({ key: 'brand', label: `Brand: ${brandName}`, onRemove: () => setFilterBrand('') })
    }
    if (filterModel) {
      tags.push({ key: 'model', label: `Model: ${filterModel}`, onRemove: () => setFilterModel('') })
    }
    if (filterStatus) {
      tags.push({ key: 'status', label: `Status: ${filterStatus}`, onRemove: () => setFilterStatus('') })
    }
    if (filterFunction) {
      tags.push({ key: 'function', label: `Function: ${filterFunction}`, onRemove: () => setFilterFunction('') })
    }
    return tags
  }, [filterDepartment, filterBrand, filterModel, filterStatus, filterFunction, departments, brands, timeRange, startDate, endDate])

  /* ── Client-side filtering predicate (backup & instant feedback) ── */
  const clientFiltered = useMemo(() => {
    return printers.filter((p) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchesSearch = (
          p.printer_name?.toLowerCase().includes(q) ||
          p.department?.name?.toLowerCase().includes(q) ||
          p.model?.brand?.name?.toLowerCase().includes(q) ||
          p.model?.name?.toLowerCase().includes(q) ||
          p.model?.printer_type?.toLowerCase().includes(q) ||
          p.printer_function?.toLowerCase().includes(q) ||
          p.serial_no?.toLowerCase().includes(q) ||
          p.ip_address?.toLowerCase().includes(q) ||
          p.ims_code?.toLowerCase().includes(q) ||
          p.host_name?.toLowerCase().includes(q) ||
          p.status?.toLowerCase().includes(q) ||
          p.fiscal_year?.toLowerCase().includes(q) ||
          p.vendor_name?.toLowerCase().includes(q) ||
          p.vendor_email?.toLowerCase().includes(q) ||
          p.domain?.toLowerCase().includes(q)
        )
        if (!matchesSearch) return false
      }

      if (filterDepartment && String(p.department?.id) !== filterDepartment && p.department?.name !== filterDepartment) {
        return false
      }

      if (filterBrand && String(p.model?.brand?.id) !== filterBrand && p.model?.brand?.name !== filterBrand) {
        return false
      }

      if (filterModel && p.model?.name !== filterModel) {
        return false
      }

      if (filterStatus && p.status !== filterStatus) {
        return false
      }

      if (filterFunction && p.printer_function !== filterFunction) {
        return false
      }

      return true
    })
  }, [printers, searchQuery, filterDepartment, filterBrand, filterModel, filterStatus, filterFunction])

  /* ── Hybrid result: Use server results when available; otherwise clientFiltered fallback ── */
  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    filterDepartment ||
    filterBrand ||
    filterModel ||
    filterStatus ||
    filterFunction
  )

  const filtered = useMemo(() => {
    if (!hasActiveFilters) {
      return printers
    }
    if (serverFilteredPrinters !== null && !isUsingFallback) {
      return serverFilteredPrinters
    }
    return clientFiltered
  }, [hasActiveFilters, serverFilteredPrinters, isUsingFallback, printers, clientFiltered])

  const finalFiltered = useMemo(() => {
    return filtered.filter((p) =>
      matchesDateFilter([p.purchase_date, p.warranty_end_date, (p as any).created_at], timeRange, startDate, endDate)
    )
  }, [filtered, timeRange, startDate, endDate])

  /* pagination calculations */
  const totalPages = Math.max(1, Math.ceil(finalFiltered.length / ROWS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRows = finalFiltered.slice(
    (safePage - 1) * ROWS_PER_PAGE,
    safePage * ROWS_PER_PAGE
  )

  const handleExportCSV = () => {
    if (finalFiltered.length === 0) {
      showErrorAlert('No Data', 'No printer records available to export.')
      return
    }

    const headers = [
      'IMS Code',
      'Printer Name',
      'Department',
      'Brand',
      'Model',
      'Printer Function',
      'IP Address',
      'Serial Number',
      'Status',
      'Purchase Date',
      'Warranty End Date',
    ]

    const csvRows = [
      headers.join(','),
      ...finalFiltered.map((p) =>
        [
          `"${(p.ims_code || '').replace(/"/g, '""')}"`,
          `"${(p.printer_name || '').replace(/"/g, '""')}"`,
          `"${(p.department?.name || '').replace(/"/g, '""')}"`,
          `"${(p.model?.brand?.name || '').replace(/"/g, '""')}"`,
          `"${(p.model?.name || '').replace(/"/g, '""')}"`,
          `"${(p.printer_function || '').replace(/"/g, '""')}"`,
          `"${(p.ip_address || '').replace(/"/g, '""')}"`,
          `"${(p.serial_no || '').replace(/"/g, '""')}"`,
          `"${(p.status || '').replace(/"/g, '""')}"`,
          `"${(p.purchase_date || '').replace(/"/g, '""')}"`,
          `"${(p.warranty_end_date || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ]

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `printers_export_${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  /* page numbers */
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

  const handleSavePrinter = async (formData?: PrinterFormValues) => {
    if (!formData) return
    setIsSaving(true)
    try {
      let modelId: number | null = null
      if (formData.model && formData.brandId && formData.type) {
        const allModels = await printerModelApi.listPrinterModels()
        const existing = allModels.find(
          (m: PrinterModel) =>
            m.name === formData.model &&
            m.brand?.id === Number(formData.brandId) &&
            m.printer_type === formData.type
        )
        if (existing) {
          modelId = existing.id
        } else {
          const newModel = await printerModelApi.createPrinterModel({
            brand_id: Number(formData.brandId),
            name: formData.model,
            printer_type: formData.type,
          })
          modelId = newModel.id
        }
      }

      const selectedVendor = formData.vendorName
        ? VENDORS.find((v) => v.name === formData.vendorName)
        : null;

      const payload: PrinterPayload = {
        department_id: formData.departmentId ? Number(formData.departmentId) : null,
        ims_code: formData.imsCode || null,
        printer_name: formData.model || (formData.serialNumber ? `Printer (${formData.serialNumber})` : 'New Printer'),
        model_id: modelId,
        serial_no: formData.serialNumber,
        purchase_date: formData.purchaseDate || null,
        warranty_end_date: formData.warrantyEndDate || null,
        status: formData.status,
        fiscal_year: formData.fiscalYear || null,
        ip_address: formData.ipAddress || null,
        host_name: formData.hostName || null,
        domain: formData.domain || null,
        printer_function: formData.printerFunction || null,
        vendor_name: formData.vendorName || null,
        contact_person: selectedVendor?.contactPerson || null,
        office_address: selectedVendor?.address || null,
        phone: selectedVendor?.phone || null,
        vendor_email: selectedVendor?.email || null,
      }
      await printerApi.create(payload)
      const updatedList = await printerApi.list()
      setPrinters(updatedList)
      showSuccessAlert('Success!', 'Printer saved successfully.')
      setIsAddModalOpen(false)
    } catch (err: any) {
      console.error('Failed to create printer:', err)
      const errorMsg = err?.response?.data ? JSON.stringify(err.response.data) : err?.message || 'Failed to save printer to backend. Please try again.'
      showErrorAlert('Save Failed', errorMsg)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancelModal = () => {
    setIsAddModalOpen(false)
  }

  /* ── Inline delete ── */
  const handleInlineDelete = async (row: PrinterItem) => {
    const confirmed = await showConfirmDialog({
      title: 'Delete Printer?',
      text: `"${row.printer_name}" will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return
    try {
      await printerApi.remove(row.id)
      setPrinters((prev) => prev.filter((p) => p.id !== row.id))
      setServerFilteredPrinters((prev) => prev ? prev.filter((p) => p.id !== row.id) : null)
      showSuccessAlert('Deleted!', 'Printer deleted successfully.')
    } catch {
      showErrorAlert('Delete Failed', 'Failed to delete printer.')
    }
  }

  /* ── Inline edit initial values ── */
  const editInitialValues = editingPrinter ? {
    departmentId: editingPrinter.department?.id ? String(editingPrinter.department.id) : '',
    imsCode: editingPrinter.ims_code ?? '',
    device: editingPrinter.printer_name ?? '',
    brandId: editingPrinter.model?.brand?.id ? String(editingPrinter.model.brand.id) : '',
    model: editingPrinter.model?.name ?? '',
    type: editingPrinter.model?.printer_type ?? '',
    serialNumber: editingPrinter.serial_no ?? '',
    status: editingPrinter.status ?? '',
    ipAddress: editingPrinter.ip_address ?? '',
    printerFunction: editingPrinter.printer_function ?? '',
    purchaseDate: editingPrinter.purchase_date ?? '',
    warrantyEndDate: editingPrinter.warranty_end_date ?? '',
    fiscalYear: editingPrinter.fiscal_year ?? '',
    vendorName: editingPrinter.vendor_name ?? '',
    domain: editingPrinter.domain ?? '',
    hostName: editingPrinter.host_name ?? '',
    vendorEmail: editingPrinter.vendor_email ?? '',
  } : undefined

  /* ── Inline edit save ── */
  const handleInlineEdit = async (formData?: PrinterFormValues) => {
    if (!formData || !editingPrinter) return
    setIsSaving(true)
    try {
      let modelId: number | null = editingPrinter.model?.id ?? null
      if (formData.model && formData.brandId && formData.type) {
        const allModels = await printerModelApi.listPrinterModels()
        const existing = allModels.find(
          (m: PrinterModel) => m.name === formData.model && m.brand?.id === Number(formData.brandId) && m.printer_type === formData.type
        )
        modelId = existing ? existing.id : (await printerModelApi.createPrinterModel({
          brand_id: Number(formData.brandId), name: formData.model, printer_type: formData.type,
        })).id
      }
      const selectedVendor = formData.vendorName ? VENDORS.find((v) => v.name === formData.vendorName) : null
      const payload: Partial<PrinterPayload> = {
        department_id: formData.departmentId ? Number(formData.departmentId) : null,
        ims_code: formData.imsCode || null,
        printer_name: formData.device || formData.model || editingPrinter.printer_name,
        model_id: modelId,
        ...((formData.serialNumber || null) !== (editingPrinter.serial_no || null) ? { serial_no: formData.serialNumber || null } : {}),
        purchase_date: formData.purchaseDate || null,
        warranty_end_date: formData.warrantyEndDate || null,
        status: formData.status,
        ip_address: formData.ipAddress || null,
        printer_function: formData.printerFunction || null,
        vendor_name: formData.vendorName || null,
        contact_person: selectedVendor?.contactPerson ?? editingPrinter.contact_person ?? null,
        office_address: selectedVendor?.address ?? editingPrinter.office_address ?? null,
        phone: selectedVendor?.phone ?? editingPrinter.phone ?? null,
        vendor_email: selectedVendor?.email || formData.vendorEmail || null,
      }
      await printerApi.update(editingPrinter.id, payload)
      const updatedList = await printerApi.list()
      setPrinters(updatedList)
      showSuccessAlert('Updated!', 'Printer updated successfully.')
      setEditingPrinter(null)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: unknown }; message?: string }
      showErrorAlert('Update Failed', axiosErr?.response?.data ? JSON.stringify(axiosErr.response.data) : 'Failed to update printer.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div>
      <Header
        title="Printers"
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
            id="printer-search"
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
          <Button variant="outline" size="sm" onClick={() => setIsAddModalOpen(true)}>
            <PlusCircle className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
            <span>Add New</span>
          </Button>
          {/* import */}
          <Button
            variant="blue"
            size="sm"
            onClick={() => setIsImportModalOpen(true)}
          >
            <Upload className="h-4 w-4" />
            <span>Import</span>
          </Button>
          {/* export */}
          <Button variant="primary" size="sm" onClick={handleExportCSV}>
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
          label="Department"
          placeholder="All Departments"
          value={filterDepartment}
          onChange={(e) => setFilterDepartment(e.target.value)}
          options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
        />
        <Select
          label="Brand"
          placeholder="All Brands"
          value={filterBrand}
          onChange={(e) => setFilterBrand(e.target.value)}
          options={brands.map((b) => ({ value: String(b.id), label: b.name }))}
        />
        <Select
          label="Model"
          placeholder="All Models"
          value={filterModel}
          onChange={(e) => setFilterModel(e.target.value)}
          options={availableModels.map((m) => ({ value: m, label: m }))}
        />
        <Select
          label="Status"
          placeholder="All Statuses"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          options={[
            { value: 'ACTIVE', label: 'ACTIVE' },
            { value: 'INACTIVE', label: 'INACTIVE' },
            { value: 'REPAIR', label: 'REPAIR' },
            { value: 'DISPOSED', label: 'DISPOSED' },
          ]}
        />
        {availableFunctions.length > 0 && (
          <Select
            label="Printer Function"
            placeholder="All Functions"
            value={filterFunction}
            onChange={(e) => setFilterFunction(e.target.value)}
            options={availableFunctions.map((fn) => ({ value: fn, label: fn }))}
          />
        )}
      </FilterPanel>

      {/* ── data table ── */}
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] shadow-2xs">
        <Table
          columns={columns((row) => setEditingPrinter(row), isSuperAdmin ? handleInlineDelete : undefined)}
          data={paginatedRows}
          isLoading={isLoading}
          currentPage={safePage}
          pageSize={ROWS_PER_PAGE}
          emptyTitle="No printers found"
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

      {/* ── add printer modal ── */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCancelModal}
        title="Add Printer Details"
        icon={PrinterIcon}
        maxWidth="max-w-4xl"
        headerActions={
          <Button
            variant="blue"
            size="sm"
            type="button"
            onClick={() => {
              setIsAddModalOpen(false)
              setIsImportModalOpen(true)
            }}
          >
            <Upload className="h-4 w-4" />
            <span>Import CSV</span>
          </Button>
        }
      >
        <PrinterForm
          onCancel={handleCancelModal}
          onSave={handleSavePrinter}
          departments={departments}
          brands={brands}
          availableModels={availableModels}
          isSaving={isSaving}
        />
      </Modal>

      {/* ── Edit Printer Modal ── */}
      <Modal
        isOpen={!!editingPrinter}
        onClose={() => setEditingPrinter(null)}
        title="Edit Printer Details"
        icon={PrinterIcon}
        maxWidth="max-w-4xl"
      >
        <PrinterForm
          onCancel={() => setEditingPrinter(null)}
          onSave={handleInlineEdit}
          departments={departments}
          brands={brands}
          availableModels={availableModels}
          initialValues={editInitialValues}
          isSaving={isSaving}
          key={editingPrinter?.id}
        />
      </Modal>

      {/* ── Bulk Import Modal ── */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        type="printer"
        onSuccess={async () => {
          try {
            const list = await printerApi.list()
            setPrinters(list)
          } catch (e) {
            console.error('Failed to reload printers:', e)
          }
        }}
      />
    </div>
  )
}
