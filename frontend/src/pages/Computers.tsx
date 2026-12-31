import { useEffect, useState, useMemo } from 'react'
import {
  SlidersHorizontal,
  PlusCircle,
  Download,
  Upload,
  LayoutGrid,
  Monitor,
  Pencil,
  Trash2,
  Clock,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PATHS } from '../routes/paths'
import { computerApi, computerModelApi, dropdownApi } from '../api'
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
import { ComputerForm } from './ComputerForm'
import { VENDORS } from '../constants/vendors'
import { type ComputerFormValues } from '../schemas/computerSchema'
import { type ComputerPayload } from '../api/computerApi'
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

interface Model {
  id: number
  name: string
  brand: Brand
  computer_type?: string
}

interface Computer {
  id: number
  department: Department
  ims_code: string | null
  model: Model
  serial_no: string | null
  processor: string
  ram: string
  storage_type: string
  storage_capacity: string
  ip_address: string | null
  operating_system: string
  host_name: string | null
  hotfix_id?: string | null
  hotfix_date?: string | null
  purchase_date: string | null
  warranty_end_date: string | null
  status: string
  created_at?: string
  updated_at?: string
  fiscal_year?: string | null
  vendor_name?: string | null
  contact_person?: string | null
  office_address?: string | null
  phone?: string | null
  vendor_email?: string | null
  domain?: string | null
  installed_applications?: string | null
  antivirus?: string | null
  security_hardening?: string | null
}

const columns = (
  onEdit: (row: Computer) => void,
  onDelete?: (row: Computer) => void
): Column<Computer>[] => [
  {
    key: 'host_name',
    header: 'Computer Name',
    render: (row) => (
      <Link
        to={`/computers/${row.id}`}
        className="flex items-center gap-3 group transition-colors hover:text-[#7C3AED] dark:hover:text-white"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 dark:bg-[#27272a] text-[#7C3AED] dark:text-zinc-200 group-hover:bg-purple-100 dark:group-hover:bg-zinc-700 transition-colors">
          <Monitor className="h-4 w-4" />
        </div>
        <span className="font-medium text-gray-900 dark:text-[#f4f4f5] group-hover:text-[#7C3AED] dark:group-hover:text-white group-hover:underline">
          {row.host_name || row.ims_code || row.model?.name || '—'}
        </span>
      </Link>
    ),
  },
  {
    key: 'department',
    header: 'Department',
    render: (row) => <span className="text-gray-700 dark:text-zinc-300">{row.department?.name}</span>,
  },
  {
    key: 'brand',
    header: 'Brand',
    className: 'font-medium text-gray-900 dark:text-[#f4f4f5]',
    render: (row) => row.model?.brand?.name,
  },
  {
    key: 'model',
    header: 'Model',
    render: (row) => <span className="text-gray-700 dark:text-zinc-300">{row.model?.name}</span>,
  },
  {
    key: 'specs',
    header: 'Specs',
    className: 'text-gray-500 dark:text-zinc-400',
    render: (row) => row.processor,
  },
  {
    key: 'ip_address',
    header: 'IP Address',
    render: (row) => <span className="text-gray-600 dark:text-zinc-300">{row.ip_address ?? '—'}</span>,
  },
  {
    key: 'status',
    header: 'Device Status',
    render: (row) => <StatusBadge status={row.status} showDot />,
  },
  {
    key: 'actions',
    header: 'Actions',
    render: (row) => (
      <div className="flex items-center gap-1">
        <button
          onClick={(e) => { e.preventDefault(); onEdit(row) }}
          className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
          title="Edit"
        >
          <Pencil className="h-4 w-4 shrink-0" />
        </button>
        <Link
          to={`${PATHS.LOGS}?search=${encodeURIComponent(row.host_name || row.ims_code || '')}`}
          className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
          title="Logs"
        >
          <Clock className="h-4 w-4 shrink-0" />
        </Link>
        {onDelete && (
          <button
            onClick={(e) => { e.preventDefault(); onDelete(row) }}
            className="inline-flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-900/30 dark:hover:text-red-500 transition-colors cursor-pointer"
            title="Delete"
          >
            <Trash2 className="h-4 w-4 shrink-0" />
          </button>
        )}
      </div>
    ),
  },
]

const ROWS_PER_PAGE = 50

export default function Computers() {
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
  const [editingComputer, setEditingComputer] = useState<Computer | null>(null)
  const [computers, setComputers] = useState<Computer[]>([])
  const [serverFilteredComputers, setServerFilteredComputers] = useState<Computer[] | null>(null)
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
  const [filterRam, setFilterRam] = useState('')
  const [filterStorageType, setFilterStorageType] = useState('')
  const [filterOs, setFilterOs] = useState('')

  /* ── dropdown data (from backend DB) ── */
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])

  /* Dynamically extract models for selected brand from backend computer records & computer models API */
  const dynamicModels = useMemo(() => {
    const modelSet = new Set<string>(backendModels)
    computers.forEach((comp) => {
      if (comp.model?.name) {
        modelSet.add(comp.model.name)
      }
    })
    return Array.from(modelSet)
  }, [computers, backendModels])

  /* Dynamically extract processors from backend computer records */
  const dynamicProcessors = useMemo(() => {
    if (!computers.length) return []
    const procSet = new Set<string>()
    computers.forEach((comp) => {
      if (comp.processor) procSet.add(comp.processor)
    })
    return Array.from(procSet)
  }, [computers])

  useEffect(() => {
    async function fetchComputers() {
      setIsLoading(true)
      try {
        const response = await computerApi.list()
        setComputers(response)
      } catch (err) {
        console.log(err)
      } finally {
        setIsLoading(false)
      }
    }
    fetchComputers()
  }, [])

  /* ── Debounced Backend Search & Filter with Client-Side Fallback ── */
  useEffect(() => {
    const hasActiveFilters = Boolean(
      searchQuery.trim() ||
      filterDepartment ||
      filterBrand ||
      filterModel ||
      filterStatus ||
      filterRam ||
      filterStorageType ||
      filterOs
    )

    if (!hasActiveFilters) {
      setServerFilteredComputers(null)
      setIsUsingFallback(false)
      return
    }

    setCurrentPage(1)

    const timer = setTimeout(async () => {
      try {
        const results = await computerApi.list({
          search: searchQuery.trim() || undefined,
          department: filterDepartment || undefined,
          brand: filterBrand || undefined,
          model: filterModel || undefined,
          status: filterStatus || undefined,
          ram: filterRam || undefined,
          storage_type: filterStorageType || undefined,
          operating_system: filterOs || undefined,
        })
        setServerFilteredComputers(results)
        setIsUsingFallback(false)
      } catch (err) {
        console.warn('Backend search/filter failed, smoothly falling back to frontend filter:', err)
        setServerFilteredComputers(null)
        setIsUsingFallback(true)
      }
    }, 250)

    return () => clearTimeout(timer)
  }, [searchQuery, filterDepartment, filterBrand, filterModel, filterStatus, filterRam, filterStorageType, filterOs])

  /* ── fetch dropdown data directly from backend DB ── */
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
    computerModelApi
      .listComputerModels()
      .then((models) => {
        if (models && models.length > 0) {
          const names = models.map((m) => m.name)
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
    filterRam,
    filterStorageType,
    filterOs,
    timeRange !== 'All' ? timeRange : '',
    startDate || endDate ? 'custom_date' : '',
  ].filter(Boolean).length

  const handleClearAllFilters = () => {
    setFilterDepartment('')
    setFilterBrand('')
    setFilterModel('')
    setFilterStatus('')
    setFilterRam('')
    setFilterStorageType('')
    setFilterOs('')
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
    if (filterRam) {
      tags.push({ key: 'ram', label: `RAM: ${filterRam}`, onRemove: () => setFilterRam('') })
    }
    if (filterStorageType) {
      tags.push({ key: 'storage', label: `Storage: ${filterStorageType}`, onRemove: () => setFilterStorageType('') })
    }
    if (filterOs) {
      tags.push({ key: 'os', label: `OS: ${filterOs}`, onRemove: () => setFilterOs('') })
    }
    return tags
  }, [filterDepartment, filterBrand, filterModel, filterStatus, filterRam, filterStorageType, filterOs, departments, brands, timeRange, startDate, endDate])

  /* ── Client-side filtering predicate (backup & instant feedback) ── */
  const clientFiltered = useMemo(() => {
    return computers.filter((c) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchesSearch = (
          c.host_name?.toLowerCase().includes(q) ||
          c.ip_address?.toLowerCase().includes(q) ||
          c.department?.name?.toLowerCase().includes(q) ||
          c.model?.brand?.name?.toLowerCase().includes(q) ||
          c.model?.name?.toLowerCase().includes(q) ||
          c.model?.computer_type?.toLowerCase().includes(q) ||
          c.processor?.toLowerCase().includes(q) ||
          c.ram?.toLowerCase().includes(q) ||
          c.storage_capacity?.toLowerCase().includes(q) ||
          c.storage_type?.toLowerCase().includes(q) ||
          c.operating_system?.toLowerCase().includes(q) ||
          c.serial_no?.toLowerCase().includes(q) ||
          c.ims_code?.toLowerCase().includes(q) ||
          c.status?.toLowerCase().includes(q) ||
          c.fiscal_year?.toLowerCase().includes(q) ||
          c.vendor_name?.toLowerCase().includes(q) ||
          c.vendor_email?.toLowerCase().includes(q) ||
          c.domain?.toLowerCase().includes(q) ||
          c.antivirus?.toLowerCase().includes(q) ||
          c.installed_applications?.toLowerCase().includes(q) ||
          c.security_hardening?.toLowerCase().includes(q) ||
          c.hotfix_id?.toLowerCase().includes(q)
        )
        if (!matchesSearch) return false
      }

      if (filterDepartment && String(c.department?.id) !== filterDepartment && c.department?.name !== filterDepartment) {
        return false
      }

      if (filterBrand && String(c.model?.brand?.id) !== filterBrand && c.model?.brand?.name !== filterBrand) {
        return false
      }

      if (filterModel && c.model?.name !== filterModel) {
        return false
      }

      if (filterStatus && c.status !== filterStatus) {
        return false
      }

      if (filterRam && c.ram !== filterRam) {
        return false
      }

      if (filterStorageType && c.storage_type !== filterStorageType) {
        return false
      }

      if (filterOs && c.operating_system !== filterOs) {
        return false
      }

      return true
    })
  }, [computers, searchQuery, filterDepartment, filterBrand, filterModel, filterStatus, filterRam, filterStorageType, filterOs])

  /* ── Hybrid result: Use server results when available; otherwise clientFiltered fallback ── */
  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    filterDepartment ||
    filterBrand ||
    filterModel ||
    filterStatus ||
    filterRam ||
    filterStorageType ||
    filterOs
  )

  const filtered = useMemo(() => {
    if (!hasActiveFilters) {
      return computers
    }
    if (serverFilteredComputers !== null && !isUsingFallback) {
      return serverFilteredComputers
    }
    return clientFiltered
  }, [hasActiveFilters, serverFilteredComputers, isUsingFallback, computers, clientFiltered])

  const finalFiltered = useMemo(() => {
    return filtered.filter((c) =>
      matchesDateFilter([c.purchase_date, c.created_at, c.warranty_end_date], timeRange, startDate, endDate)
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
      showErrorAlert('No Data', 'No computer records available to export.')
      return
    }

    const headers = [
      'IMS Code',
      'Host Name',
      'Department',
      'Brand',
      'Model',
      'Processor',
      'RAM',
      'Storage Type',
      'Storage Capacity',
      'Operating System',
      'IP Address',
      'Serial Number',
      'Status',
      'Purchase Date',
      'Warranty End Date',
    ]

    const csvRows = [
      headers.join(','),
      ...finalFiltered.map((c) =>
        [
          `"${(c.ims_code || '').replace(/"/g, '""')}"`,
          `"${(c.host_name || '').replace(/"/g, '""')}"`,
          `"${(c.department?.name || '').replace(/"/g, '""')}"`,
          `"${(c.model?.brand?.name || '').replace(/"/g, '""')}"`,
          `"${(c.model?.name || '').replace(/"/g, '""')}"`,
          `"${(c.processor || '').replace(/"/g, '""')}"`,
          `"${(c.ram || '').replace(/"/g, '""')}"`,
          `"${(c.storage_type || '').replace(/"/g, '""')}"`,
          `"${(c.storage_capacity || '').replace(/"/g, '""')}"`,
          `"${(c.operating_system || '').replace(/"/g, '""')}"`,
          `"${(c.ip_address || '').replace(/"/g, '""')}"`,
          `"${(c.serial_no || '').replace(/"/g, '""')}"`,
          `"${(c.status || '').replace(/"/g, '""')}"`,
          `"${(c.purchase_date || '').replace(/"/g, '""')}"`,
          `"${(c.warranty_end_date || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ]

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `computers_export_${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  /* ── pagination helpers ── */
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

  const handleSaveComputer = async (formData?: ComputerFormValues) => {
    if (!formData) return
    setIsSaving(true)
    try {
      // Resolve or create the ComputerModel record
      let modelId: number | null = null
      if (formData.model && formData.brandId && formData.device) {
        // Try to find existing model from the list
        const allModels = await computerModelApi.listComputerModels()
        const existing = allModels.find(
          (m) =>
            m.name === formData.model &&
            m.brand?.id === Number(formData.brandId) &&
            m.computer_type === formData.device
        )
        if (existing) {
          modelId = existing.id
        } else {
          // Create new ComputerModel
          const newModel = await computerModelApi.createComputerModel({
            brand_id: Number(formData.brandId),
            name: formData.model,
            computer_type: formData.device,
          })
          modelId = newModel.id
        }
      }

      const selectedVendor = formData.vendorName
        ? VENDORS.find((v) => v.name === formData.vendorName)
        : null;

      const payload: ComputerPayload = {
        department_id: formData.departmentId ? Number(formData.departmentId) : null,
        ims_code: formData.imsCode || null,
        model_id: modelId,
        serial_no: formData.serialNumber || null,
        processor: formData.processor,
        ram: formData.ram,
        storage_type: formData.storageType,
        storage_capacity: formData.storageCapacity,
        operating_system: formData.os,
        purchase_date: formData.purchaseDate || null,
        warranty_end_date: formData.warrantyEndDate || null,
        status: formData.status,
        fiscal_year: formData.fiscalYear || null,
        vendor_name: formData.vendorName || null,
        contact_person: selectedVendor?.contactPerson || null,
        office_address: selectedVendor?.address || null,
        phone: selectedVendor?.phone || null,
        vendor_email: selectedVendor?.email || null,
        ip_address: formData.ipAddress || null,
        host_name: formData.hostName || null,
        domain: formData.domain || null,
        antivirus: formData.antivirus || null,
        installed_applications: formData.installedApplications || null,
        security_hardening: formData.securityHardening || null,
        hotfix_date: formData.lastHardeningDate || null,
      }
      await computerApi.create(payload)
      const updatedList = await computerApi.list()
      setComputers(updatedList)
      showSuccessAlert('Success!', 'Computer saved successfully.')
      setIsAddModalOpen(false)
    } catch (err: any) {
      console.error('Failed to create computer:', err)
      const errorMsg = err?.response?.data ? JSON.stringify(err.response.data) : err?.message || 'Failed to save computer to backend. Please try again.'
      showErrorAlert('Save Failed', errorMsg)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancelModal = () => {
    setIsAddModalOpen(false)
  }

  /* ── Inline delete from table ── */
  const handleInlineDelete = async (row: Computer) => {
    const confirmed = await showConfirmDialog({
      title: 'Delete Computer?',
      text: `"${row.host_name ?? row.ims_code}" will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return
    try {
      await computerApi.remove(row.id)
      setComputers((prev) => prev.filter((c) => c.id !== row.id))
      setServerFilteredComputers((prev) => prev ? prev.filter((c) => c.id !== row.id) : null)
      showSuccessAlert('Deleted!', 'Computer deleted successfully.')
    } catch {
      showErrorAlert('Delete Failed', 'Failed to delete computer.')
    }
  }

  /* ── Inline edit initial values ── */
  const editInitialValues = editingComputer ? {
    departmentId: editingComputer.department?.id ? String(editingComputer.department.id) : '',
    imsCode: editingComputer.ims_code ?? '',
    device: editingComputer.model?.computer_type ?? '',
    brandId: editingComputer.model?.brand?.id ? String(editingComputer.model.brand.id) : '',
    model: editingComputer.model?.name ?? '',
    serialNumber: editingComputer.serial_no ?? '',
    fiscalYear: editingComputer.fiscal_year ?? '',
    purchaseDate: editingComputer.purchase_date ?? '',
    warrantyEndDate: editingComputer.warranty_end_date ?? '',
    status: editingComputer.status ?? '',
    vendorName: editingComputer.vendor_name ?? '',
    processor: editingComputer.processor ?? '',
    ram: editingComputer.ram ?? '',
    storageType: editingComputer.storage_type ?? '',
    storageCapacity: editingComputer.storage_capacity ?? '',
    os: editingComputer.operating_system ?? '',
    ipAddress: editingComputer.ip_address ?? '',
    hostName: editingComputer.host_name ?? '',
    domain: editingComputer.domain ?? '',
    antivirus: editingComputer.antivirus ?? '',
    securityHardening: editingComputer.security_hardening ?? '',
    lastHardeningDate: editingComputer.hotfix_date ?? '',
    installedApplications: editingComputer.installed_applications ?? '',
    vendorEmail: editingComputer.vendor_email ?? '',
  } : undefined

  /* ── Inline edit save ── */
  const handleInlineEdit = async (formData?: ComputerFormValues) => {
    if (!formData || !editingComputer) return
    setIsSaving(true)
    try {
      let modelId: number | null = editingComputer.model?.id ?? null
      if (formData.model && formData.brandId && formData.device) {
        const allModels = await computerModelApi.listComputerModels()
        const existing = allModels.find(
          (m) =>
            m.name === formData.model &&
            m.brand?.id === Number(formData.brandId) &&
            m.computer_type === formData.device
        )
        modelId = existing ? existing.id : (await computerModelApi.createComputerModel({
          brand_id: Number(formData.brandId),
          name: formData.model,
          computer_type: formData.device,
        })).id
      }
      const selectedVendor = formData.vendorName ? VENDORS.find((v) => v.name === formData.vendorName) : null
      const payload: Partial<ComputerPayload> = {
        department_id: formData.departmentId ? Number(formData.departmentId) : null,
        ims_code: formData.imsCode || null,
        model_id: modelId,
        ...((formData.serialNumber || null) !== (editingComputer.serial_no || null) ? { serial_no: formData.serialNumber || null } : {}),
        processor: formData.processor,
        ram: formData.ram,
        storage_type: formData.storageType,
        storage_capacity: formData.storageCapacity,
        operating_system: formData.os,
        purchase_date: formData.purchaseDate || null,
        warranty_end_date: formData.warrantyEndDate || null,
        status: formData.status,
        fiscal_year: formData.fiscalYear || null,
        ip_address: formData.ipAddress || null,
        host_name: formData.hostName || null,
        vendor_name: formData.vendorName || null,
        contact_person: selectedVendor?.contactPerson ?? null,
        office_address: selectedVendor?.address ?? null,
        phone: selectedVendor?.phone ?? null,
        vendor_email: selectedVendor?.email ?? null,
        hotfix_date: formData.lastHardeningDate || null,
      }
      await computerApi.update(editingComputer.id, payload)
      const updatedList = await computerApi.list()
      setComputers(updatedList)
      showSuccessAlert('Updated!', 'Computer updated successfully.')
      setEditingComputer(null)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: unknown }; message?: string }
      showErrorAlert('Update Failed', axiosErr?.response?.data ? JSON.stringify(axiosErr.response.data) : 'Failed to update computer.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div>
      <Header
        title="Computers"
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(s, e) => {
          setStartDate(s)
          setEndDate(e)
        }}
      />

      {/* ── toolbar: search, filters, add new, export ── */}
      <div className="mb-4 flex flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* search */}
          <SearchInput
            id="computer-search"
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
          options={dynamicModels.map((m) => ({ value: m, label: m }))}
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
        <Select
          label="RAM"
          placeholder="All RAM Options"
          value={filterRam}
          onChange={(e) => setFilterRam(e.target.value)}
          options={[
            { value: '4GB', label: '4GB' },
            { value: '8GB', label: '8GB' },
            { value: '16GB', label: '16GB' },
            { value: '32GB', label: '32GB' },
          ]}
        />
        <Select
          label="Storage Type"
          placeholder="All Storage Types"
          value={filterStorageType}
          onChange={(e) => setFilterStorageType(e.target.value)}
          options={[
            { value: 'HDD', label: 'HDD' },
            { value: 'SSD', label: 'SSD' },
          ]}
        />
        <Select
          label="Operating System"
          placeholder="All OS Options"
          value={filterOs}
          onChange={(e) => setFilterOs(e.target.value)}
          options={[
            { value: 'WINDOWS_10', label: 'Windows 10' },
            { value: 'WINDOWS_11', label: 'Windows 11' },
            { value: 'WINDOWS_7', label: 'Windows 7' },
            { value: 'MACOS', label: 'macOS' },
            { value: 'OTHER', label: 'Other' },
          ]}
        />
      </FilterPanel>

      {/* ── data table ── */}
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] shadow-2xs">
        <Table
          columns={columns((row) => setEditingComputer(row), isSuperAdmin ? handleInlineDelete : undefined)}
          data={paginatedRows}
          isLoading={isLoading}
          currentPage={safePage}
          pageSize={ROWS_PER_PAGE}
          emptyTitle="No computers found"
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

      {/* ── add modal ── */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCancelModal}
        title="Computer / Laptop / Server Details"
        icon={LayoutGrid}
        maxWidth="max-w-5xl"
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
        <ComputerForm
          onCancel={handleCancelModal}
          onSave={handleSaveComputer}
          departments={departments}
          brands={brands}
          availableModels={dynamicModels}
          dynamicProcessors={dynamicProcessors}
          isSaving={isSaving}
        />
      </Modal>

      {/* ── Edit Computer Modal ── */}
      <Modal
        isOpen={!!editingComputer}
        onClose={() => setEditingComputer(null)}
        title="Edit Computer Details"
        icon={LayoutGrid}
        maxWidth="max-w-5xl"
      >
        <ComputerForm
          onCancel={() => setEditingComputer(null)}
          onSave={handleInlineEdit}
          departments={departments}
          brands={brands}
          availableModels={dynamicModels}
          dynamicProcessors={dynamicProcessors}
          initialValues={editInitialValues}
          isSaving={isSaving}
          key={editingComputer?.id}
        />
      </Modal>

      {/* ── Bulk Import Modal ── */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        type="computer"
        onSuccess={async () => {
          try {
            const list = await computerApi.list()
            setComputers(list)
          } catch (e) {
            console.error('Failed to reload computers:', e)
          }
        }}
      />
    </div>
  )
}
