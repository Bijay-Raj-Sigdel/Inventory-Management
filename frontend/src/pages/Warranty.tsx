/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Clock,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
  Download,
  Pencil,
  Monitor,
  Printer as PrinterIcon,
  RefreshCw,
  SearchX,
  Phone,
  Building2,
  ChevronRight,
  Layers,
  Trash2,
} from 'lucide-react'
import { computerApi, printerApi, disposalApi, dropdownApi } from '../api'
import type { DepartmentOption, BrandOption } from '../api/dropdownApi'
import { VENDORS } from '../constants/vendors'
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
import { showErrorAlert, showTopRightToast } from '../utils/sweetalert'

const FISCAL_YEAR_OPTIONS = [
  '2075/76',
  '2076/77',
  '2077/78',
  '2078/79',
  '2079/80',
  '2080/81',
  '2081/82',
  '2082/83',
  '2083/84',
  '2084/85',
]


/* ── Types ── */

export type AssetType = 'Computer' | 'Printer'

export type WarrantyStatus =
  | 'ACTIVE'
  | 'EXPIRING_CRITICAL' // <= 30 days
  | 'EXPIRING_WARNING'  // 31 - 90 days
  | 'EXPIRED'
  | 'UNSPECIFIED'

export interface WarrantyAsset {
  id: number
  assetType: AssetType
  name: string
  imsCode: string
  serialNo: string
  departmentId?: number | null
  departmentName: string
  brandId?: number | null
  brandName: string
  modelName: string
  deviceType?: string
  purchaseDate: string | null
  warrantyEndDate: string | null
  status: string // Device operational status ('ACTIVE' | 'INACTIVE' | 'REPAIR' | 'DISPOSED')
  fiscalYear?: string | null
  vendorName?: string | null
  contactPerson?: string | null
  phone?: string | null
  vendorEmail?: string | null
  ipAddress?: string | null
  daysRemaining: number | null
  warrantyStatus: WarrantyStatus
  detailPath: string
}

type TabFilter = 'ALL' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'COMPUTERS' | 'PRINTERS' | 'UNSPECIFIED'

const ROWS_PER_PAGE = 25

const APPROVED_BY_OPTIONS = [
  { value: 'IT Support', label: 'IT Support' },
  { value: 'ASMD', label: 'ASMD (Asset & Service Management Division)' },
]

/* ── Helper: Calculate Warranty Status & Days Remaining ── */
function calculateWarrantyInfo(endDateStr: string | null | undefined): {
  daysRemaining: number | null
  warrantyStatus: WarrantyStatus
} {
  if (!endDateStr) {
    return { daysRemaining: null, warrantyStatus: 'UNSPECIFIED' }
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const end = new Date(endDateStr)
  if (isNaN(end.getTime())) {
    return { daysRemaining: null, warrantyStatus: 'UNSPECIFIED' }
  }
  end.setHours(0, 0, 0, 0)

  const diffTime = end.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    return { daysRemaining: diffDays, warrantyStatus: 'EXPIRED' }
  } else if (diffDays <= 30) {
    return { daysRemaining: diffDays, warrantyStatus: 'EXPIRING_CRITICAL' }
  } else if (diffDays <= 90) {
    return { daysRemaining: diffDays, warrantyStatus: 'EXPIRING_WARNING' }
  } else {
    return { daysRemaining: diffDays, warrantyStatus: 'ACTIVE' }
  }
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

/* ── Helper: Warranty Status Badge ── */
function WarrantyStatusBadge({ status }: { status: WarrantyStatus }) {
  switch (status) {
    case 'ACTIVE':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60 shadow-2xs">
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </span>
          Active / Covered
        </span>
      )
    case 'EXPIRING_CRITICAL':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60 shadow-2xs">
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-rose-600" />
          </span>
          Expiring (≤ 30d)
        </span>
      )
    case 'EXPIRING_WARNING':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60 shadow-2xs">
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500" />
          </span>
          Expiring (≤ 90d)
        </span>
      )
    case 'EXPIRED':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-zinc-800 dark:text-red-400 dark:border-red-900/60 shadow-2xs">
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
          </span>
          Expired
        </span>
      )
    case 'UNSPECIFIED':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700 shadow-2xs">
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-gray-400 dark:bg-zinc-500" />
          </span>
          Not Recorded
        </span>
      )
  }
}

/* ── Helper: Remaining Days Pill ── */
function DaysRemainingPill({ daysRemaining, status }: { daysRemaining: number | null; status: WarrantyStatus }) {
  if (daysRemaining === null || status === 'UNSPECIFIED') {
    return <span className="text-xs text-gray-400 dark:text-zinc-500 font-mono">No Date</span>
  }

  if (status === 'EXPIRED') {
    const daysAgo = Math.abs(daysRemaining)
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-50 dark:bg-red-950/40 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:text-red-400">
        <AlertCircle className="h-3 w-3 shrink-0" />
        {daysAgo === 0 ? 'Expired Today' : `Expired ${daysAgo}d ago`}
      </span>
    )
  }

  if (status === 'EXPIRING_CRITICAL') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 dark:bg-rose-950/60 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300 animate-pulse">
        <AlertTriangle className="h-3 w-3 shrink-0 text-rose-600" />
        {daysRemaining === 0 ? 'Expires Today' : `${daysRemaining}d left (Urgent)`}
      </span>
    )
  }

  if (status === 'EXPIRING_WARNING') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
        <Clock className="h-3 w-3 shrink-0" />
        {daysRemaining}d left
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="h-3 w-3 shrink-0" />
      {daysRemaining}d left
    </span>
  )
}

/* ── Main Warranty Component ── */

export default function WarrantyPage() {
  const [computers, setComputers] = useState<any[]>([])
  const [printers, setPrinters] = useState<any[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  /* ── Tab & Filter State ── */
  const [searchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState<TabFilter>(searchParams.get('tab') === 'EXPIRING' ? 'EXPIRING' : 'ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /* ── Advanced Filters ── */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterAssetType, setFilterAssetType] = useState('')
  const [filterWarrantyStatus, setFilterWarrantyStatus] = useState('')
  const [filterDepartment, setFilterDepartment] = useState('')
  const [filterBrand, setFilterBrand] = useState('')
  const [filterVendor, setFilterVendor] = useState('')
  const [filterDeviceStatus, setFilterDeviceStatus] = useState('')

  /* ── Quick Warranty Edit Modal ── */
  const [editingAsset, setEditingAsset] = useState<WarrantyAsset | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editPurchaseDate, setEditPurchaseDate] = useState('')
  const [editWarrantyEndDate, setEditWarrantyEndDate] = useState('')
  const [editFiscalYear, setEditFiscalYear] = useState('')
  const [editVendorName, setEditVendorName] = useState('')
  const [editContactPerson, setEditContactPerson] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editVendorEmail, setEditVendorEmail] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  /* ── Normal Asset Disposal Modal State ── */
  const [isDisposeModalOpen, setIsDisposeModalOpen] = useState(false)
  const [disposingAsset, setDisposingAsset] = useState<WarrantyAsset | null>(null)
  const [disposeDate, setDisposeDate] = useState(new Date().toISOString().split('T')[0])
  const [disposeApprovedBy, setDisposeApprovedBy] = useState('IT Support')
  const [disposeMethod, setDisposeMethod] = useState('E_WASTE')
  const [disposeReason, setDisposeReason] = useState('OBSOLETE')
  const [disposeRemarks, setDisposeRemarks] = useState('')
  const [isDisposing, setIsDisposing] = useState(false)

  /* ── Fetch Data ── */
  const fetchData = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) setIsRefreshing(true)
    else setIsLoading(true)

    try {
      const [compRes, printRes, deptRes, brandRes] = await Promise.all([
        computerApi.list().catch(() => []),
        printerApi.list().catch(() => []),
        dropdownApi.listDepartments().catch(() => []),
        dropdownApi.listBrands().catch(() => []),
      ])

      setComputers(Array.isArray(compRes) ? compRes : [])
      setPrinters(Array.isArray(printRes) ? printRes : [])
      if (deptRes && Array.isArray(deptRes)) setDepartments(deptRes)
      if (brandRes && Array.isArray(brandRes)) setBrands(brandRes)
    } catch (err) {
      console.error('Failed to load warranty data', err)
      showErrorAlert('Error loading warranty information')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  /* ── Transform Raw Data to Unified Warranty Assets ── */
  const unifiedAssets: WarrantyAsset[] = useMemo(() => {
    const list: WarrantyAsset[] = []

    // 1. Map Computers
    computers.forEach((c) => {
      const { daysRemaining, warrantyStatus } = calculateWarrantyInfo(c.warranty_end_date)
      list.push({
        id: c.id,
        assetType: 'Computer',
        name: c.host_name || c.ims_code || `Computer #${c.id}`,
        imsCode: c.ims_code || '—',
        serialNo: c.serial_no || '—',
        departmentId: c.department?.id,
        departmentName: c.department?.name || 'Unassigned',
        brandId: c.model?.brand?.id,
        brandName: c.model?.brand?.name || 'Generic',
        modelName: c.model?.name || '—',
        deviceType: c.model?.computer_type || 'Desktop',
        purchaseDate: c.purchase_date,
        warrantyEndDate: c.warranty_end_date,
        status: c.status || 'ACTIVE',
        fiscalYear: c.fiscal_year,
        vendorName: c.vendor_name,
        contactPerson: c.contact_person,
        phone: c.phone,
        vendorEmail: c.vendor_email,
        ipAddress: c.ip_address,
        daysRemaining,
        warrantyStatus,
        detailPath: `/computers/${c.id}`,
      })
    })

    // 2. Map Printers
    printers.forEach((p) => {
      const { daysRemaining, warrantyStatus } = calculateWarrantyInfo(p.warranty_end_date)
      list.push({
        id: p.id,
        assetType: 'Printer',
        name: p.printer_name || p.ims_code || `Printer #${p.id}`,
        imsCode: p.ims_code || '—',
        serialNo: p.serial_no || '—',
        departmentId: p.department?.id,
        departmentName: p.department?.name || 'Unassigned',
        brandId: p.model?.brand?.id,
        brandName: p.model?.brand?.name || 'Generic',
        modelName: p.model?.name || '—',
        deviceType: p.printer_function || 'Printer',
        purchaseDate: p.purchase_date,
        warrantyEndDate: p.warranty_end_date,
        status: p.status || 'ACTIVE',
        fiscalYear: p.fiscal_year,
        vendorName: p.vendor_name,
        contactPerson: p.contact_person,
        phone: p.phone,
        vendorEmail: p.vendor_email,
        ipAddress: p.ip_address,
        daysRemaining,
        warrantyStatus,
        detailPath: `/printers/${p.id}`,
      })
    })

    // Sort by urgent expiration first, then active, then expired, then unspecified
    return list.sort((a, b) => {
      // If one has warrantyEndDate and other doesn't
      if (a.warrantyEndDate && !b.warrantyEndDate) return -1
      if (!a.warrantyEndDate && b.warrantyEndDate) return 1

      // If both have remaining days, sort ascending so expiring soonest comes first
      if (a.daysRemaining !== null && b.daysRemaining !== null) {
        // Put active/expiring soon ahead of already expired
        if (a.daysRemaining >= 0 && b.daysRemaining < 0) return -1
        if (a.daysRemaining < 0 && b.daysRemaining >= 0) return 1
        return a.daysRemaining - b.daysRemaining
      }

      return a.name.localeCompare(b.name)
    })
  }, [computers, printers])

  /* ── Statistics / KPI Calculation ── */
  const stats = useMemo(() => {
    const total = unifiedAssets.length
    const active = unifiedAssets.filter((a) => a.warrantyStatus === 'ACTIVE').length
    const expiringCritical = unifiedAssets.filter((a) => a.warrantyStatus === 'EXPIRING_CRITICAL').length
    const expiringWarning = unifiedAssets.filter((a) => a.warrantyStatus === 'EXPIRING_WARNING').length
    const expiringSoon = expiringCritical + expiringWarning
    const expired = unifiedAssets.filter((a) => a.warrantyStatus === 'EXPIRED').length
    const unspecified = unifiedAssets.filter((a) => a.warrantyStatus === 'UNSPECIFIED').length

    const totalComputers = unifiedAssets.filter((a) => a.assetType === 'Computer').length
    const totalPrinters = unifiedAssets.filter((a) => a.assetType === 'Printer').length

    const activeCoveragePercent = total > 0 ? Math.round(((active + expiringSoon) / total) * 100) : 0

    return {
      total,
      active,
      expiringCritical,
      expiringWarning,
      expiringSoon,
      expired,
      unspecified,
      totalComputers,
      totalPrinters,
      activeCoveragePercent,
    }
  }, [unifiedAssets])

  /* ── Extract Dynamic Vendors ── */
  const dynamicVendors = useMemo(() => {
    const set = new Set<string>()
    VENDORS.forEach((v) => set.add(v.name))
    unifiedAssets.forEach((a) => {
      if (a.vendorName) set.add(a.vendorName)
    })
    return Array.from(set).filter(Boolean)
  }, [unifiedAssets])

  /* ── Filter Logic ── */
  const filteredAssets = useMemo(() => {
    return unifiedAssets.filter((asset) => {
      // Tab filter
      if (activeTab === 'ACTIVE' && asset.warrantyStatus !== 'ACTIVE') return false
      if (activeTab === 'EXPIRING' && asset.warrantyStatus !== 'EXPIRING_CRITICAL' && asset.warrantyStatus !== 'EXPIRING_WARNING') return false
      if (activeTab === 'EXPIRED' && asset.warrantyStatus !== 'EXPIRED') return false
      if (activeTab === 'COMPUTERS' && asset.assetType !== 'Computer') return false
      if (activeTab === 'PRINTERS' && asset.assetType !== 'Printer') return false
      if (activeTab === 'UNSPECIFIED' && asset.warrantyStatus !== 'UNSPECIFIED') return false

      // Advanced Filter: Asset Type
      if (filterAssetType && asset.assetType.toUpperCase() !== filterAssetType.toUpperCase()) return false

      // Advanced Filter: Warranty Status
      if (filterWarrantyStatus && asset.warrantyStatus !== filterWarrantyStatus) return false

      // Advanced Filter: Department
      if (filterDepartment && asset.departmentName.toLowerCase() !== filterDepartment.toLowerCase()) return false

      // Advanced Filter: Brand
      if (filterBrand && asset.brandName.toLowerCase() !== filterBrand.toLowerCase()) return false

      // Advanced Filter: Vendor
      if (filterVendor && (!asset.vendorName || asset.vendorName.toLowerCase() !== filterVendor.toLowerCase())) return false

      // Advanced Filter: Device Operational Status
      if (filterDeviceStatus && asset.status.toUpperCase() !== filterDeviceStatus.toUpperCase()) return false

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const match =
          asset.name.toLowerCase().includes(q) ||
          asset.imsCode.toLowerCase().includes(q) ||
          asset.serialNo.toLowerCase().includes(q) ||
          asset.departmentName.toLowerCase().includes(q) ||
          asset.brandName.toLowerCase().includes(q) ||
          asset.modelName.toLowerCase().includes(q) ||
          (asset.vendorName && asset.vendorName.toLowerCase().includes(q)) ||
          (asset.contactPerson && asset.contactPerson.toLowerCase().includes(q)) ||
          (asset.fiscalYear && asset.fiscalYear.toLowerCase().includes(q))
        if (!match) return false
      }

      // Date range & relative time filter
      if (!matchesDateFilter([asset.purchaseDate, asset.warrantyEndDate], timeRange, startDate, endDate)) {
        return false
      }

      return true
    })
  }, [
    unifiedAssets,
    activeTab,
    filterAssetType,
    filterWarrantyStatus,
    filterDepartment,
    filterBrand,
    filterVendor,
    filterDeviceStatus,
    searchQuery,
    timeRange,
    startDate,
    endDate,
  ])

  /* ── Filter tags & active counts ── */
  const activeFilterCount = useMemo(() => {
    let count = 0
    if (filterAssetType) count++
    if (filterWarrantyStatus) count++
    if (filterDepartment) count++
    if (filterBrand) count++
    if (filterVendor) count++
    if (filterDeviceStatus) count++
    return count
  }, [filterAssetType, filterWarrantyStatus, filterDepartment, filterBrand, filterVendor, filterDeviceStatus])

  const filterTags: FilterTag[] = useMemo(() => {
    const tags: FilterTag[] = []
    if (filterAssetType) {
      tags.push({ key: 'type', label: `Type: ${filterAssetType}`, onRemove: () => setFilterAssetType('') })
    }
    if (filterWarrantyStatus) {
      tags.push({ key: 'wstatus', label: `Warranty: ${filterWarrantyStatus}`, onRemove: () => setFilterWarrantyStatus('') })
    }
    if (filterDepartment) {
      tags.push({ key: 'dept', label: `Dept: ${filterDepartment}`, onRemove: () => setFilterDepartment('') })
    }
    if (filterBrand) {
      tags.push({ key: 'brand', label: `Brand: ${filterBrand}`, onRemove: () => setFilterBrand('') })
    }
    if (filterVendor) {
      tags.push({ key: 'vendor', label: `Vendor: ${filterVendor}`, onRemove: () => setFilterVendor('') })
    }
    if (filterDeviceStatus) {
      tags.push({ key: 'dstatus', label: `Device Status: ${filterDeviceStatus}`, onRemove: () => setFilterDeviceStatus('') })
    }
    if (timeRange && timeRange !== 'All') {
      tags.push({ key: 'timeRange', label: `Period: ${timeRange}`, onRemove: () => setTimeRange('All') })
    }
    if (startDate || endDate) {
      tags.push({
        key: 'dateRange',
        label: `Date: ${startDate || '…'} → ${endDate || '…'}`,
        onRemove: () => {
          setStartDate('')
          setEndDate('')
        },
      })
    }
    return tags
  }, [filterAssetType, filterWarrantyStatus, filterDepartment, filterBrand, filterVendor, filterDeviceStatus, timeRange, startDate, endDate])

  const handleClearAllFilters = () => {
    setFilterAssetType('')
    setFilterWarrantyStatus('')
    setFilterDepartment('')
    setFilterBrand('')
    setFilterVendor('')
    setFilterDeviceStatus('')
    setTimeRange('All')
    setStartDate('')
    setEndDate('')
    setCurrentPage(1)
  }

  /* ── Pagination ── */
  const totalPages = Math.ceil(filteredAssets.length / ROWS_PER_PAGE) || 1
  const safePage = Math.min(Math.max(currentPage, 1), totalPages)
  const paginatedAssets = useMemo(() => {
    const start = (safePage - 1) * ROWS_PER_PAGE
    return filteredAssets.slice(start, start + ROWS_PER_PAGE)
  }, [filteredAssets, safePage])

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

  /* ── Open Quick Warranty Edit Modal ── */
  const handleOpenEditModal = (asset: WarrantyAsset) => {
    setEditingAsset(asset)
    setEditPurchaseDate(asset.purchaseDate ?? '')
    setEditWarrantyEndDate(asset.warrantyEndDate ?? '')
    setEditFiscalYear(asset.fiscalYear ?? '')
    setEditVendorName(asset.vendorName ?? '')
    setEditContactPerson(asset.contactPerson ?? '')
    setEditPhone(asset.phone ?? '')
    setEditVendorEmail(asset.vendorEmail ?? '')
    setIsEditModalOpen(true)
  }

  /* ── Vendor Select Options ── */
  const vendorSelectOptions = useMemo(() => {
    const opts = dynamicVendors.map((v) => ({ value: v, label: v }))
    if (editVendorName && !opts.some((o) => o.value.toLowerCase() === editVendorName.toLowerCase())) {
      opts.unshift({ value: editVendorName, label: editVendorName })
    }
    return opts
  }, [dynamicVendors, editVendorName])

  /* ── Open Normal Disposal Modal ── */
  const handleOpenDisposeModal = (asset: WarrantyAsset) => {
    setDisposingAsset(asset)
    setDisposeDate(new Date().toISOString().split('T')[0])
    setDisposeApprovedBy('IT Support')
    setDisposeMethod('E_WASTE')
    setDisposeReason(asset.warrantyStatus === 'EXPIRED' ? 'OBSOLETE' : 'BEYOND_ECONOMIC_REPAIR')
    setDisposeRemarks('')
    setIsDisposeModalOpen(true)
  }

  /* ── Handle Confirm Normal Disposal ── */
  const handleConfirmDisposal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!disposingAsset) return

    setIsDisposing(true)
    try {
      // 1. Update hardware device status to DISPOSED
      if (disposingAsset.assetType === 'Computer') {
        await computerApi.update(disposingAsset.id, { status: 'DISPOSED' } as any)
      } else {
        await printerApi.update(disposingAsset.id, { status: 'DISPOSED' } as any)
      }

      // 2. Record disposal history
      try {
        await disposalApi.create({
          asset_type: disposingAsset.assetType === 'Computer' ? 'COMPUTER' : 'PRINTER',
          computer_id: disposingAsset.assetType === 'Computer' ? disposingAsset.id : null,
          printer_id: disposingAsset.assetType === 'Printer' ? disposingAsset.id : null,
          department_id: disposingAsset.departmentId || null,
          asset_name: disposingAsset.name,
          asset_ims_code: disposingAsset.imsCode,
          asset_serial_no: disposingAsset.serialNo,
          disposal_method: disposeMethod,
          disposal_reason: disposeReason,
          disposal_date: disposeDate,
          approved_by: disposeApprovedBy || 'IT Support',
          notes: disposeRemarks || null,
        })
      } catch (dispErr) {
        console.warn('Disposal record history log warning:', dispErr)
      }

      showTopRightToast(`${disposingAsset.name} marked as disposed`, 'success')
      setIsDisposeModalOpen(false)
      setDisposingAsset(null)
      await fetchData(true)
    } catch (err) {
      console.error('Failed to dispose asset', err)
      showErrorAlert('Failed to update asset status to Disposed. Please try again.')
    } finally {
      setIsDisposing(false)
    }
  }


  /* ── Live Preview Warranty Status for Edit Modal ── */
  const liveStatusBadge = useMemo(() => {
    if (!editWarrantyEndDate) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-semibold text-gray-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 shadow-2xs">
          <AlertCircle className="h-3.5 w-3.5 text-gray-400" />
          Unspecified Status
        </span>
      )
    }

    const end = new Date(editWarrantyEndDate)
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    end.setHours(0, 0, 0, 0)
    const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays < 0) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/60 dark:text-rose-300 shadow-2xs">
          <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
          Expired ({Math.abs(diffDays)}d ago)
        </span>
      )
    }

    if (diffDays <= 30) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/60 dark:text-rose-300 animate-pulse shadow-2xs">
          <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
          Critical ({diffDays}d left)
        </span>
      )
    }

    if (diffDays <= 90) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/60 dark:text-amber-300 shadow-2xs">
          <Clock className="h-3.5 w-3.5 text-amber-500" />
          Expiring Soon ({diffDays}d left)
        </span>
      )
    }

    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/60 dark:text-emerald-300 shadow-2xs">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        Active ({diffDays}d remaining)
      </span>
    )
  }, [editWarrantyEndDate])

  /* ── Show the chosen vendor's details: as recorded on any asset, else from the standard list ── */
  const handleVendorNameChange = (name: string | number) => {
    const val = String(name)
    setEditVendorName(val)
    const recorded = unifiedAssets.find((a) => a.vendorName?.toLowerCase() === val.toLowerCase())
    const listed = VENDORS.find((v) => v.name.toLowerCase() === val.toLowerCase())
    setEditContactPerson((recorded ? recorded.contactPerson : listed?.contactPerson) ?? '')
    setEditPhone((recorded ? recorded.phone : listed?.phone) ?? '')
    setEditVendorEmail((recorded ? recorded.vendorEmail : listed?.email) ?? '')
  }

  /* ── Save Warranty Changes to Backend ── */
  const handleSaveWarranty = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAsset) return

    // Validation: warranty date should not be before purchase date
    if (editPurchaseDate && editWarrantyEndDate) {
      if (new Date(editWarrantyEndDate) < new Date(editPurchaseDate)) {
        showErrorAlert('Warranty end date cannot be earlier than purchase date')
        return
      }
    }

    setIsSaving(true)
    try {
      const payload = {
        purchase_date: editPurchaseDate || null,
        warranty_end_date: editWarrantyEndDate || null,
        fiscal_year: editFiscalYear || null,
        vendor_name: editVendorName || null,
        contact_person: editContactPerson || null,
        phone: editPhone || null,
        vendor_email: editVendorEmail || null,
      }

      if (editingAsset.assetType === 'Computer') {
        await computerApi.update(editingAsset.id, payload as any)
      } else {
        await printerApi.update(editingAsset.id, payload as any)
      }

      showTopRightToast('Warranty and vendor details updated successfully', 'success')
      setIsEditModalOpen(false)
      setEditingAsset(null)

      // Refresh data
      await fetchData(true)
    } catch (err) {
      console.error('Failed to update warranty', err)
      showErrorAlert('Failed to update warranty details. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  /* ── CSV Export Functionality ── */
  const handleExportCSV = () => {
    if (filteredAssets.length === 0) {
      showErrorAlert('No assets to export with current filters.')
      return
    }

    const headers = [
      'S.N.',
      'Asset Type',
      'Asset Name',
      'IMS Code',
      'Serial Number',
      'Department',
      'Brand',
      'Model',
      'Purchase Date',
      'Warranty End Date',
      'Days Remaining',
      'Warranty Status',
      'Operational Status',
      'Fiscal Year',
      'Vendor Name',
      'Contact Person',
      'Vendor Phone',
      'Vendor Email',
    ]

    const rows = filteredAssets.map((asset, index) => [
      index + 1,
      `"${asset.assetType}"`,
      `"${asset.name.replace(/"/g, '""')}"`,
      `"${asset.imsCode}"`,
      `"${asset.serialNo}"`,
      `"${asset.departmentName.replace(/"/g, '""')}"`,
      `"${asset.brandName.replace(/"/g, '""')}"`,
      `"${asset.modelName.replace(/"/g, '""')}"`,
      `"${asset.purchaseDate || 'N/A'}"`,
      `"${asset.warrantyEndDate || 'N/A'}"`,
      asset.daysRemaining !== null ? asset.daysRemaining : 'N/A',
      `"${asset.warrantyStatus}"`,
      `"${asset.status}"`,
      `"${asset.fiscalYear || 'N/A'}"`,
      `"${(asset.vendorName || '').replace(/"/g, '""')}"`,
      `"${(asset.contactPerson || '').replace(/"/g, '""')}"`,
      `"${asset.phone || ''}"`,
      `"${asset.vendorEmail || ''}"`,
    ])

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    const dateStamp = new Date().toISOString().split('T')[0]
    link.setAttribute('download', `nrb_warranty_inventory_report_${dateStamp}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    showTopRightToast(`Exported ${filteredAssets.length} warranty records`, 'success')
  }

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <Header
        title="Warranty & AMC Management"
        subtitle="Track hardware warranties, monitor expiration windows, and manage vendor support service contracts."
        timeRange={timeRange}
        onTimeRangeChange={(r) => {
          setTimeRange(r)
          setCurrentPage(1)
        }}
        startDate={startDate}
        endDate={endDate}
        onDateRangeChange={(s, e) => {
          setStartDate(s)
          setEndDate(e)
          setCurrentPage(1)
        }}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className="cursor-pointer"
              title="Refresh Warranty Records"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[#7C3AED]' : ''}`} />
              <span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleExportCSV}
              className="cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Export Report</span>
            </Button>
          </>
        }
      />

      {/* ── Top Metric Cards Grid ── */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Total Assets Monitored */}
        <div className="group relative overflow-hidden rounded-2xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 hover:shadow-xs hover:border-purple-200 dark:hover:border-zinc-700">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Total Monitored
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-950/50 text-[#7C3AED] dark:text-purple-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
              {isLoading ? '…' : stats.total.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-purple-600 dark:text-purple-400">
              {stats.activeCoveragePercent}% active
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            <span>{stats.totalComputers} Computers</span>
            <span>•</span>
            <span>{stats.totalPrinters} Printers</span>
          </div>
        </div>

        {/* Active Covered */}
        <div
          onClick={() => setActiveTab('ACTIVE')}
          className={`group relative overflow-hidden rounded-2xl border bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 cursor-pointer hover:shadow-xs ${
            activeTab === 'ACTIVE'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-gray-200/80 dark:border-[#27272a] hover:border-emerald-200 dark:hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Under Warranty
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
              {isLoading ? '…' : stats.active.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              &gt; 90 days left
            </span>
          </div>
          <div className="mt-2 text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            Fully covered hardware assets
          </div>
        </div>

        {/* Expiring Soon (Critical Window <= 90 Days) */}
        <div
          onClick={() => setActiveTab('EXPIRING')}
          className={`group relative overflow-hidden rounded-2xl border bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 cursor-pointer hover:shadow-xs ${
            activeTab === 'EXPIRING'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'border-gray-200/80 dark:border-[#27272a] hover:border-amber-200 dark:hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Expiring Soon
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-amber-600 dark:text-amber-400">
              {isLoading ? '…' : stats.expiringSoon.toLocaleString()}
            </span>
            {stats.expiringCritical > 0 && (
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                ({stats.expiringCritical} urgent ≤30d)
              </span>
            )}
          </div>
          <div className="mt-2 text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            Requires vendor renewal review
          </div>
        </div>

        {/* Expired / No Coverage */}
        <div
          onClick={() => setActiveTab('EXPIRED')}
          className={`group relative overflow-hidden rounded-2xl border bg-white dark:bg-[#121215] p-4 sm:p-5 shadow-2xs transition-all duration-200 cursor-pointer hover:shadow-xs ${
            activeTab === 'EXPIRED'
              ? 'border-red-500 ring-2 ring-red-500/20'
              : 'border-gray-200/80 dark:border-[#27272a] hover:border-red-200 dark:hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Expired Warranty
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
              <AlertCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-red-600 dark:text-red-400">
              {isLoading ? '…' : stats.expired.toLocaleString()}
            </span>
            <span className="text-xs text-gray-400 dark:text-zinc-500">
              {stats.unspecified} unrecorded
            </span>
          </div>
          <div className="mt-2 text-[11px] text-gray-500 dark:text-zinc-400 border-t border-gray-100 dark:border-[#27272a] pt-2">
            Eligible for AMC contract renewal
          </div>
        </div>
      </div>

      {/* ── Urgent Expiry Alert Banner (if any <= 30 days) ── */}
      {stats.expiringCritical > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/90 dark:border-rose-900/60 dark:bg-rose-950/30 p-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400">
              <ShieldAlert className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <p className="text-xs font-bold text-rose-900 dark:text-rose-200">
                Action Required: {stats.expiringCritical} hardware asset{stats.expiringCritical > 1 ? 's' : ''} have warranties expiring within 30 days.
              </p>
              <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                Contact designated vendor support personnel or initiate Nepal Rastra Bank AMC service extension agreements.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('EXPIRING')
              setFilterWarrantyStatus('EXPIRING_CRITICAL')
            }}
            className="shrink-0 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
          >
            Review Urgent
          </button>
        </div>
      )}

      {/* ── Filter Tabs & Quick Action Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-[#27272a] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('ALL')
              setCurrentPage(1)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'ALL'
                ? 'bg-[#7C3AED] text-white shadow-2xs'
                : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>All Assets</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'ALL' ? 'bg-purple-900/40 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('ACTIVE')
              setCurrentPage(1)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'ACTIVE'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>Covered / Active</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'ACTIVE' ? 'bg-emerald-900/40 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.active}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('EXPIRING')
              setCurrentPage(1)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'EXPIRING'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>Expiring (≤ 90d)</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'EXPIRING' ? 'bg-amber-900/40 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.expiringSoon}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('EXPIRED')
              setCurrentPage(1)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'EXPIRED'
                ? 'bg-red-600 text-white shadow-2xs'
                : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>Expired</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'EXPIRED' ? 'bg-red-900/40 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.expired}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('COMPUTERS')
              setCurrentPage(1)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'COMPUTERS'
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
            onClick={() => {
              setActiveTab('PRINTERS')
              setCurrentPage(1)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'PRINTERS'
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

          <button
            type="button"
            onClick={() => {
              setActiveTab('UNSPECIFIED')
              setCurrentPage(1)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'UNSPECIFIED'
                ? 'bg-gray-700 text-white shadow-2xs'
                : 'text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>Missing Dates</span>
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'UNSPECIFIED' ? 'bg-gray-900 text-white' : 'bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-zinc-300'}`}>
              {stats.unspecified}
            </span>
          </button>
        </div>
      </div>

      {/* ── Toolbar: Search & Advanced Filters Trigger ── */}
      <div className="flex flex-row items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3">
          <SearchInput
            id="warranty-search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
            placeholder="Search by device, IMS code, serial, brand, model, or vendor…"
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
          Showing <span className="font-semibold text-gray-900 dark:text-white">{filteredAssets.length}</span> of {stats.total} assets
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
            { value: 'Computer', label: 'Computers Only' },
            { value: 'Printer', label: 'Printers Only' },
          ]}
        />

        <Select
          label="Warranty Status"
          placeholder="All Warranty States"
          value={filterWarrantyStatus}
          onChange={(e) => {
            setFilterWarrantyStatus(e.target.value)
            setCurrentPage(1)
          }}
          options={[
            { value: 'ACTIVE', label: 'Active / Fully Covered' },
            { value: 'EXPIRING_CRITICAL', label: 'Expiring Urgent (≤ 30 Days)' },
            { value: 'EXPIRING_WARNING', label: 'Expiring Soon (≤ 90 Days)' },
            { value: 'EXPIRED', label: 'Expired Warranty' },
            { value: 'UNSPECIFIED', label: 'No Date Recorded' },
          ]}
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

        <Select
          label="Brand"
          placeholder="All Brands"
          value={filterBrand}
          onChange={(e) => {
            setFilterBrand(e.target.value)
            setCurrentPage(1)
          }}
          options={brands.map((b) => ({ value: b.name, label: b.name }))}
        />

        <Select
          label="Vendor / Contractor"
          placeholder="All Vendors"
          value={filterVendor}
          onChange={(e) => {
            setFilterVendor(e.target.value)
            setCurrentPage(1)
          }}
          options={dynamicVendors.map((v) => ({ value: v, label: v }))}
        />

        <Select
          label="Operational Status"
          placeholder="All Device States"
          value={filterDeviceStatus}
          onChange={(e) => {
            setFilterDeviceStatus(e.target.value)
            setCurrentPage(1)
          }}
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'INACTIVE', label: 'Inactive' },
            { value: 'REPAIR', label: 'Under Repair' },
            { value: 'DISPOSED', label: 'Disposed' },
          ]}
        />
      </FilterPanel>

      {/* ── Interactive Warranty Data Table ── */}
      <div className="overflow-x-auto rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] shadow-2xs">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-100 dark:border-[#27272a] bg-transparent">
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 w-12">
                S.N.
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[170px]">
                ASSET & DEVICE TYPE
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[125px]">
                IMS / SERIAL NO.
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[130px]">
                DEPARTMENT & BRAND
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[105px]">
                PURCHASE DATE
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[140px]">
                WARRANTY EXPIRY
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[130px]">
                WARRANTY STATUS
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[135px]">
                VENDOR / CONTACT
              </th>
              <th className="px-4 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 min-w-[80px]">
                ACTIONS
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#27272a]/60">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-16 text-center text-sm text-gray-500 dark:text-zinc-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#7C3AED] border-t-transparent dark:border-white dark:border-t-transparent" />
                    <span className="font-medium">Loading warranty records & computing timelines…</span>
                  </div>
                </td>
              </tr>
            ) : paginatedAssets.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-16 text-center text-sm text-gray-500 dark:text-zinc-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <SearchX className="h-9 w-9 text-gray-300 dark:text-zinc-600" />
                    <p className="font-semibold text-gray-700 dark:text-zinc-300">No hardware assets found</p>
                    <p className="text-xs text-gray-400 dark:text-zinc-500 max-w-sm">
                      No devices match the current tab or filter configuration. Try resetting filters or adjusting search keywords.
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
              paginatedAssets.map((asset, index) => {
                const globalIndex = (safePage - 1) * ROWS_PER_PAGE + index + 1

                return (
                  <tr
                    key={`${asset.assetType}-${asset.id}`}
                    className="group hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    {/* S.N. */}
                    <td className="px-4 py-3.5 text-xs text-gray-400 dark:text-zinc-500 font-mono">
                      {globalIndex}
                    </td>

                    {/* Asset Name & Type */}
                    <td className="px-4 py-3.5">
                      <Link
                        to={asset.detailPath}
                        className="flex items-center gap-3 group/link"
                      >
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          asset.assetType === 'Computer'
                            ? 'bg-purple-50 dark:bg-purple-950/60 text-[#7C3AED] dark:text-purple-400 group-hover/link:bg-purple-100'
                            : 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 group-hover/link:bg-sky-100'
                        } transition-colors`}>
                          {asset.assetType === 'Computer' ? (
                            <Monitor className="h-4 w-4" />
                          ) : (
                            <PrinterIcon className="h-4 w-4" />
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-xs text-gray-900 dark:text-[#f4f4f5] group-hover/link:text-[#7C3AED] dark:group-hover/link:text-white group-hover/link:underline truncate">
                            {asset.name}
                          </span>
                          <span className="text-[11px] text-gray-400 dark:text-zinc-500">
                            {asset.assetType} • {asset.deviceType}
                          </span>
                        </div>
                      </Link>
                    </td>

                    {/* IMS & Serial */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col">
                        <span className="text-xs font-mono font-medium text-gray-800 dark:text-zinc-200">
                          {asset.imsCode}
                        </span>
                        <span className="text-[10px] font-mono text-gray-400 dark:text-zinc-500">
                          SN: {asset.serialNo}
                        </span>
                      </div>
                    </td>

                    {/* Department & Brand */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col">
                        <span className="text-xs font-medium text-gray-800 dark:text-zinc-200">
                          {asset.departmentName}
                        </span>
                        <span className="text-[11px] text-gray-500 dark:text-zinc-400">
                          {asset.brandName} {asset.modelName !== '—' ? `· ${asset.modelName}` : ''}
                        </span>
                      </div>
                    </td>

                    {/* Purchase Date */}
                    <td className="px-4 py-3.5 text-xs text-gray-600 dark:text-zinc-300">
                      {formatDate(asset.purchaseDate)}
                      {asset.fiscalYear && (
                        <div className="text-[10px] text-gray-400 dark:text-zinc-500">
                          FY: {asset.fiscalYear}
                        </div>
                      )}
                    </td>

                    {/* Warranty End Date & Days Pill */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-gray-900 dark:text-white">
                          {formatDate(asset.warrantyEndDate)}
                        </span>
                        <DaysRemainingPill
                          daysRemaining={asset.daysRemaining}
                          status={asset.warrantyStatus}
                        />
                      </div>
                    </td>

                    {/* Warranty Status */}
                    <td className="px-4 py-3.5">
                      <WarrantyStatusBadge status={asset.warrantyStatus} />
                    </td>

                    {/* Vendor / Contact */}
                    <td className="px-4 py-3.5">
                      {asset.vendorName ? (
                        <div className="flex flex-col">
                          <span className="text-xs font-medium text-gray-800 dark:text-zinc-200 truncate">
                            {asset.vendorName}
                          </span>
                          {asset.phone && (
                            <span className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-zinc-400">
                              <Phone className="h-3 w-3 shrink-0" />
                              {asset.phone}
                            </span>
                          )}
                          {asset.contactPerson && (
                            <span className="text-[10px] text-gray-400 dark:text-zinc-500 truncate">
                              Attn: {asset.contactPerson}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 dark:text-zinc-500 italic">Not set</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(asset)}
                          className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-purple-50 hover:text-[#7C3AED] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
                          title="Quick Edit Warranty & Vendor"
                        >
                          <Pencil className="h-4 w-4 shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenDisposeModal(asset)}
                          className={`inline-flex items-center justify-center rounded-lg p-1.5 transition-colors cursor-pointer ${
                            asset.status === 'DISPOSED'
                              ? 'text-rose-400 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400 opacity-60 cursor-not-allowed'
                              : 'text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-rose-400'
                          }`}
                          title={asset.status === 'DISPOSED' ? 'Already Disposed' : 'Dispose Asset'}
                          disabled={asset.status === 'DISPOSED'}
                        >
                          <Trash2 className="h-4 w-4 shrink-0" />
                        </button>

                        <Link
                          to={asset.detailPath}
                          className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
                          title="View Hardware Details"
                        >
                          <ChevronRight className="h-4 w-4 shrink-0" />
                        </Link>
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
      {filteredAssets.length > ROWS_PER_PAGE && (
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          pageNumbers={pageNumbers}
          onPageChange={(page) => setCurrentPage(page)}
        />
      )}

      {/* ── Quick Warranty & Vendor Edit Modal ── */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false)
          setEditingAsset(null)
        }}
        title="Update Asset Warranty & Support"
        subtitle={editingAsset ? `${editingAsset.assetType} • IMS: ${editingAsset.imsCode}` : 'Nepal Rastra Bank'}
        icon={ShieldCheck}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveWarranty} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
          {/* ── Hero Asset Context Banner ── */}
          <div className="relative overflow-hidden rounded-2xl border border-purple-100/80 bg-gradient-to-br from-purple-50/80 via-white to-indigo-50/40 p-5 sm:p-6 dark:border-[#27272a] dark:bg-gradient-to-br dark:from-[#18181b] dark:via-[#141416] dark:to-[#18181b] shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#7C3AED] dark:bg-zinc-800 dark:border dark:border-zinc-700 text-white shadow-xs">
                  {editingAsset?.assetType === 'Computer' ? (
                    <Monitor className="h-6 w-6" />
                  ) : (
                    <PrinterIcon className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {editingAsset?.name}
                    </h3>
                    <span className="inline-flex items-center rounded-md bg-purple-100/80 px-2 py-0.5 text-xs font-semibold text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
                      {editingAsset?.assetType}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-mono font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      IMS: {editingAsset?.imsCode}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-600 dark:text-zinc-400">
                    <span className="font-semibold text-gray-800 dark:text-zinc-200">{editingAsset?.departmentName}</span>
                    <span className="mx-1.5">•</span>
                    <span>{editingAsset?.brandName} {editingAsset?.modelName}</span>
                    {editingAsset?.serialNo && (
                      <>
                        <span className="mx-1.5">•</span>
                        <span className="font-mono text-gray-500 dark:text-zinc-500">S/N: {editingAsset.serialNo}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Dynamic Status Pill */}
              <div className="sm:self-center">
                {liveStatusBadge}
              </div>
            </div>
          </div>

          {/* ── Section 1: Warranty Timeline & Procurement Profile ── */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
                <Clock className="h-4.5 w-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
                  Warranty Timeline & Procurement
                </h4>
                <p className="text-xs text-gray-500 dark:text-zinc-400">
                  Purchase records, warranty duration, and Nepali Bikram Sambat conversion
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <SearchableSelect
                label="Fiscal Year"
                options={FISCAL_YEAR_OPTIONS}
                value={editFiscalYear}
                onChange={(val) => setEditFiscalYear(String(val))}
                placeholder="Select fiscal year"
              />

              <DatePicker
                label="Purchase Date"
                value={editPurchaseDate}
                onChange={setEditPurchaseDate}
                showQuickPresets
                showBsBadge
              />

              <DatePicker
                label="Warranty Expiry Date"
                value={editWarrantyEndDate}
                onChange={setEditWarrantyEndDate}
                showQuickPresets
                showBsBadge
              />
            </div>
          </div>

          {/* ── Section 2: Support & Vendor Contact ── */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
            <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
                <Building2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
                  Support & Vendor Information
                </h4>
                <p className="text-xs text-gray-500 dark:text-zinc-400">
                  Primary vendor, contact representative, and direct service line
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <SearchableSelect
                label="Vendor Name"
                options={vendorSelectOptions}
                value={editVendorName}
                onChange={handleVendorNameChange}
                placeholder="Select vendor"
              />

              <Input
                label="Contact Representative"
                type="text"
                readOnly
                placeholder="Auto-filled from vendor"
                value={editContactPerson}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Input
                label="Support Phone Number"
                type="text"
                readOnly
                placeholder="Auto-filled from vendor"
                value={editPhone}
              />

              <Input
                label="Support Email"
                type="email"
                readOnly
                placeholder="Auto-filled from vendor"
                value={editVendorEmail}
              />
            </div>
          </div>

          {/* ── Modal Footer ── */}
          <div className="flex items-center justify-end gap-3.5 border-t border-gray-100 dark:border-[#27272a] pt-6">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setIsEditModalOpen(false)
                setEditingAsset(null)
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
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 cursor-pointer font-bold"
            >
              {isSaving ? 'Saving Changes…' : 'Save Warranty Details'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Normal Asset Disposal Modal ── */}
      <Modal
        isOpen={isDisposeModalOpen}
        onClose={() => {
          setIsDisposeModalOpen(false)
          setDisposingAsset(null)
        }}
        title="Asset Decommission & Disposal"
        subtitle={disposingAsset ? `${disposingAsset.assetType} • IMS: ${disposingAsset.imsCode}` : 'Nepal Rastra Bank'}
        icon={Trash2}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleConfirmDisposal} className="p-6 sm:p-8 space-y-6">
          {/* ── Asset Summary Banner ── */}
          <div className="relative overflow-hidden rounded-2xl border border-rose-100/80 bg-gradient-to-br from-rose-50/80 via-white to-red-50/40 p-5 dark:border-[#27272a] dark:bg-gradient-to-br dark:from-[#18181b] dark:via-[#141416] dark:to-[#18181b] shadow-2xs">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-600 dark:bg-rose-950/80 dark:border dark:border-rose-900/60 text-white shadow-xs">
                {disposingAsset?.assetType === 'Computer' ? (
                  <Monitor className="h-6 w-6" />
                ) : (
                  <PrinterIcon className="h-6 w-6" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">
                    {disposingAsset?.name}
                  </h3>
                  <span className="inline-flex items-center rounded-md bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                    {disposingAsset?.assetType}
                  </span>
                  <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-mono font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    IMS: {disposingAsset?.imsCode}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-600 dark:text-zinc-400">
                  <span className="font-semibold text-gray-800 dark:text-zinc-200">{disposingAsset?.departmentName}</span>
                  <span className="mx-1.5">•</span>
                  <span>{disposingAsset?.brandName} {disposingAsset?.modelName}</span>
                  {disposingAsset?.serialNo && (
                    <>
                      <span className="mx-1.5">•</span>
                      <span className="font-mono text-gray-500 dark:text-zinc-500">S/N: {disposingAsset.serialNo}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* ── Disposal Form Fields ── */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 space-y-5 shadow-2xs">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <DatePicker
                label="Disposal Date"
                value={disposeDate}
                onChange={setDisposeDate}
                showQuickPresets
                showBsBadge
              />

              <Select
                id="warranty-dispose-approved-by"
                label="Approved By *"
                value={disposeApprovedBy}
                onChange={(e) => setDisposeApprovedBy(e.target.value)}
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
                value={disposeRemarks}
                onChange={(e) => setDisposeRemarks(e.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#121215] px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-zinc-500 focus:border-[#7C3AED] dark:focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition-all resize-none"
              />
            </div>
          </div>

          {/* ── Modal Footer ── */}
          <div className="flex items-center justify-end gap-3.5 border-t border-gray-100 dark:border-[#27272a] pt-5">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setIsDisposeModalOpen(false)
                setDisposingAsset(null)
              }}
              disabled={isDisposing}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="md"
              isLoading={isDisposing}
              className="bg-rose-600 hover:bg-rose-700 text-white px-6 cursor-pointer font-bold gap-2"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>{isDisposing ? 'Disposing…' : 'Confirm Disposal'}</span>
            </Button>
          </div>
        </form>
      </Modal>

    </div>
  )
}
