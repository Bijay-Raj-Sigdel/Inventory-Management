import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PATHS } from '../routes/paths'
import { computerApi, computerModelApi, dropdownApi } from '../api'
import { useAuth } from '../context/AuthContext'
import { StatusBadge } from '../components/StatusBadge'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { ComputerForm } from './ComputerForm'
import { VENDORS } from '../constants/vendors'
import { type ComputerFormValues } from '../schemas/computerSchema'
import { type ComputerPayload } from '../api/computerApi'
import { showSuccessAlert, showErrorAlert, showConfirmDialog } from '../utils/sweetalert'
import type { DepartmentOption, BrandOption } from '../api/dropdownApi'
import {
  ArrowLeft,
  Clock,
  Pencil,
  Trash2,
  Info,
  ShieldCheck,
  Cpu,
  Network,
  Building2,
  HardDrive,
  MemoryStick,
  Monitor,
  Printer as PrinterIcon,
  Loader2,
  QrCode,
  Share2,
} from 'lucide-react'

/* ── Types matching the backend response ── */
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
  ram: '4GB' | '8GB' | '16GB' | '32GB'
  storage_type: 'HDD' | 'SSD'
  storage_capacity: '128 GB' | '256 GB' | '512 GB' | '1 TB' | '2 TB'
  ip_address: string | null
  operating_system: 'WINDOWS_10' | 'WINDOWS_11' | 'WINDOWS_7' | 'MACOS' | 'OTHER'
  host_name: string | null
  hotfix_id: string | null
  hotfix_date: string | null
  purchase_date: string | null
  warranty_end_date: string | null
  status: 'ACTIVE' | 'INACTIVE' | 'REPAIR'
  created_at: string
  updated_at: string
  device_type?: string | null
  fiscal_year?: string | null
  physical_asset_tag?: string | null
  domain?: string | null
  mac_address?: string | null
  subnet_mask?: string | null
  gateway?: string | null
  vendor_name?: string | null
  vendor_subtitle?: string | null
  contact_person?: string | null
  office_address?: string | null
  phone?: string | null
  mobile?: string | null
  vendor_email?: string | null
  internal_note?: string | null
  installed_applications?: string | null
  antivirus?: string | null
  security_hardening?: string | null
}

/* ── Helpers ── */
const OS_LABELS: Record<string, string> = {
  WINDOWS_10: 'Windows 10',
  WINDOWS_11: 'Windows 11',
  WINDOWS_7: 'Windows 7',
  MACOS: 'macOS',
  OTHER: 'Other',
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return ''
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return dateStr
  }
}

function formatDateTime(dateStr: string | undefined): string {
  if (!dateStr) return ''
  try {
    return new Date(dateStr).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return dateStr
  }
}

export default function ComputerDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')
  const [computer, setComputer] = useState<Computer | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  /* ── Edit modal state ── */
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])
  const [allComputerModels, setAllComputerModels] = useState<Model[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const rawName = user?.first_name || user?.username || ''
  const currentUserName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase()
    : 'Admin'

  useEffect(() => {
    if (!id) return
    const fetchDetails = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const data = await computerApi.retrieve(id)
        setComputer(data)
      } catch (err) {
        console.error(err)
        setError('Failed to load computer details.')
      } finally {
        setIsLoading(false)
      }
    }
    const timer = setTimeout(fetchDetails, 0)
    return () => clearTimeout(timer)
  }, [id])

  /* ── Fetch dropdowns when edit modal opens ── */
  useEffect(() => {
    if (!isEditModalOpen) return
    dropdownApi.listDepartments().then(setDepartments).catch(console.error)
    dropdownApi.listBrands().then(setBrands).catch(console.error)
    computerModelApi.listComputerModels().then(setAllComputerModels).catch(console.error)
  }, [isEditModalOpen])

  /* ── Available model names ── */
  const availableModels = useMemo(() => {
    const names = Array.from(new Set(allComputerModels.map((m) => m.name)))
    if (computer?.model?.name && !names.includes(computer.model.name)) {
      names.unshift(computer.model.name)
    }
    return names
  }, [allComputerModels, computer])

  /* ── Available processors ── */
  const dynamicProcessors = useMemo(() => {
    const procs = Array.from(new Set(allComputerModels.map((m: any) => m.processor).filter(Boolean)))
    if (computer?.processor && !procs.includes(computer.processor)) {
      procs.unshift(computer.processor)
    }
    return procs
  }, [allComputerModels, computer])

  /* ── Build initial form values ── */
  const editInitialValues = useMemo((): Partial<ComputerFormValues> | undefined => {
    if (!computer) return undefined
    return {
      departmentId: computer.department?.id ? String(computer.department.id) : '',
      imsCode: computer.ims_code ?? '',
      device: computer.model?.computer_type ?? computer.device_type ?? '',
      brandId: computer.model?.brand?.id ? String(computer.model.brand.id) : '',
      model: computer.model?.name ?? '',
      serialNumber: computer.serial_no ?? '',
      fiscalYear: computer.fiscal_year ?? '',
      purchaseDate: computer.purchase_date ?? '',
      warrantyEndDate: computer.warranty_end_date ?? '',
      status: computer.status ?? '',
      vendorName: computer.vendor_name ?? '',
      processor: computer.processor ?? '',
      ram: computer.ram ?? '',
      storageType: computer.storage_type ?? '',
      storageCapacity: computer.storage_capacity ?? '',
      os: computer.operating_system ?? '',
      ipAddress: computer.ip_address ?? '',
      hostName: computer.host_name ?? '',
      domain: computer.domain ?? '',
      antivirus: computer.antivirus ?? '',
      installedApplications: computer.installed_applications ?? '',
      securityHardening: computer.security_hardening ?? '',
      lastHardeningDate: computer.hotfix_date ?? '',
      vendorEmail: computer.vendor_email ?? '',
    }
  }, [computer])

  /* ── Handle update ── */
  const handleUpdateComputer = async (formData?: ComputerFormValues) => {
    if (!formData || !id || !computer) return
    setIsSaving(true)
    try {
      let modelId: number | null = computer.model?.id ?? null
      if (
        formData.model !== computer.model?.name ||
        String(formData.brandId) !== String(computer.model?.brand?.id) ||
        formData.device !== (computer.model?.computer_type ?? computer.device_type)
      ) {
        if (formData.model && formData.brandId && formData.device) {
          const allModels = await computerModelApi.listComputerModels()
          const existing = allModels.find(
            (m: Model) =>
              m.name === formData.model &&
              m.brand.id === Number(formData.brandId) &&
              m.computer_type === formData.device
          )
          modelId = existing ? existing.id : (await computerModelApi.createComputerModel({
            brand_id: Number(formData.brandId),
            name: formData.model,
            computer_type: formData.device,
          })).id
        }
      }

      const selectedVendor = formData.vendorName
        ? VENDORS.find((v) => v.name === formData.vendorName)
        : null

      const payload: Partial<ComputerPayload> = {
        department_id: formData.departmentId ? Number(formData.departmentId) : null,
        ims_code: formData.imsCode || null,
        model_id: modelId,
        ...(formData.serialNumber !== computer.serial_no ? { serial_no: formData.serialNumber } : {}),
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
        domain: formData.domain || null,
        antivirus: formData.antivirus || null,
        installed_applications: formData.installedApplications || null,
        security_hardening: formData.securityHardening || null,
        hotfix_date: formData.lastHardeningDate || null,
        vendor_name: formData.vendorName || null,
        contact_person: selectedVendor?.contactPerson ?? (formData.vendorName ? computer.contact_person : null),
        office_address: selectedVendor?.address ?? (formData.vendorName ? computer.office_address : null),
        phone: selectedVendor?.phone ?? (formData.vendorName ? computer.phone : null),
        vendor_email: selectedVendor?.email || formData.vendorEmail || null,
      }

      await computerApi.update(id, payload)
      const updated = await computerApi.retrieve(id)
      setComputer(updated)
      showSuccessAlert('Updated!', 'Computer details updated successfully.')
      setIsEditModalOpen(false)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: unknown }; message?: string }
      const errorMsg = axiosErr?.response?.data
        ? JSON.stringify(axiosErr.response.data)
        : axiosErr?.message || 'Failed to update computer. Please try again.'
      showErrorAlert('Update Failed', errorMsg)
    } finally {
      setIsSaving(false)
    }
  }

  /* ── Handle delete ── */
  const handleDeleteComputer = async () => {
    if (!id) return
    const confirmed = await showConfirmDialog({
      title: 'Delete Computer?',
      text: `"${computer?.host_name ?? computer?.ims_code}" will be permanently removed. This action cannot be undone.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return
    setIsDeleting(true)
    try {
      await computerApi.remove(id)
      showSuccessAlert('Deleted!', 'Computer has been deleted successfully.')
      navigate(PATHS.COMPUTERS)
    } catch (err: unknown) {
      showErrorAlert('Delete Failed', 'Failed to delete computer. Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  /* ── Loading state ── */
  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#7C3AED] dark:text-white" />
      </div>
    )
  }

  /* ── Error state ── */
  if (error || !computer) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <p className="text-lg font-medium text-gray-500 dark:text-zinc-400">
          {error ?? 'Computer not found.'}
        </p>
        <button
          type="button"
          onClick={() => navigate(PATHS.COMPUTERS)}
          className="flex items-center gap-1 text-sm font-medium text-[#7C3AED] dark:text-zinc-400 transition-colors hover:text-[#6D28D9] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Computers
        </button>
      </div>
    )
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="printable-card-wrapper space-y-6 print:space-y-3 pb-6 print:pb-0">
      {/* ── Top Bar ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between print:mb-1">
        <div>
          <button
            type="button"
            onClick={() => navigate(PATHS.COMPUTERS)}
            className="mb-1 flex items-center gap-1 text-sm font-medium text-[#7C3AED] dark:text-zinc-400 transition-colors hover:text-[#6D28D9] dark:hover:text-white cursor-pointer print:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-3xl print:text-xl">
              Device Details: {computer.host_name ?? ''}
            </h1>
            {computer.status && (
              <StatusBadge status={computer.status} showDot />
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 print:hidden">
          <Button variant="outline" size="sm">
            <Clock className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
            <span>Device Log</span>
          </Button>
          {isSuperAdmin && (
            <Button variant="outline" size="sm" onClick={handleDeleteComputer} disabled={isDeleting}>
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin text-red-500" />
              ) : (
                <Trash2 className="h-4 w-4 text-red-500" />
              )}
              <span className="text-red-500">{isDeleting ? 'Deleting…' : 'Delete'}</span>
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => setIsEditModalOpen(true)}>
            <Pencil className="h-4 w-4" />
            <span>Edit Details</span>
          </Button>
        </div>
      </div>

      {/* ── Grid Row 1: Computer Info (Wide) + Compliance & Health (Sidebar) ── */}
      <div className="grid grid-cols-3 gap-6 print:grid-cols-3 print:gap-3">
        {/* Computer Information (2 Columns wide) */}
        <div className="rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs col-span-2 print:col-span-2">
          <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
            <Info className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
            <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
              Computer Information
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-x-6 print:gap-x-3 gap-y-6 print:gap-y-2 pt-1">
            {/* Row 1 */}
            <InfoField label="DEPT/OFFICE/DIV/UNIT" value={computer.department?.name} />
            <InfoField label="IMS CODE" value={computer.ims_code} />
            <InfoField label="DEVICE TYPE" value={computer.device_type || computer.model?.computer_type} />

            {/* Row 2 */}
            <InfoField label="BRAND" value={computer.model?.brand?.name} />
            <InfoField label="MODEL" value={computer.model?.name} />
            <InfoField label="DEVICE SERIAL NO." value={computer.serial_no} />

            {/* Row 3 */}
            <InfoField label="FISCAL YEAR" value={computer.fiscal_year} />
            <InfoField label="PURCHASE DATE" value={formatDate(computer.purchase_date)} />
            <div>
              <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                WARRANTY END DATE
              </p>
              <p className="text-sm print:text-xs font-semibold text-red-500 dark:text-red-400">
                {formatDate(computer.warranty_end_date)}
              </p>
            </div>
          </div>
        </div>

        {/* Security compliance (1 Column wide) */}
        <div className="flex flex-col justify-between rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs lg:col-span-1 print:col-span-1">
          <div>
            <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
              <ShieldCheck className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
              <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
                Security compliance
              </h2>
            </div>

            <div className="space-y-3 print:space-y-1.5 pt-1">
              <ComplianceBox
                label="Security Hardening"
                value={
                  computer.security_hardening && computer.security_hardening !== 'None'
                    ? `PASSED (${computer.security_hardening})`
                    : 'PENDING'
                }
              />
              <ComplianceBox
                label="Last Hardening Date"
                value={
                  computer.hotfix_date
                    ? computer.hotfix_date
                    : computer.updated_at
                    ? new Date(computer.updated_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
                    : 'NOT SET'
                }
              />
              <ComplianceBox
                label="Antivirus Status"
                value={
                  computer.antivirus && computer.antivirus !== 'None'
                    ? `PROTECTED (${computer.antivirus})`
                    : 'UNKNOWN'
                }
              />
              <ComplianceBox
                label="Domain Health"
                value={
                  computer.domain && computer.domain !== 'None'
                    ? `SYNCED (${computer.domain})`
                    : 'NOT CONNECTED'
                }
              />
            </div>
          </div>

          {/* Physical Asset Tag */}
          <div className="mt-5 print:mt-2.5 flex items-center gap-3.5 print:gap-2 rounded-xl bg-[#F5F0FF] dark:bg-[#18181b] dark:border dark:border-[#27272a] p-4 print:p-2">
            <div className="flex h-11 w-11 print:h-8 print:w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] dark:bg-zinc-800 text-[#7C3AED] dark:text-white">
              <QrCode className="h-5 w-5 print:h-4 print:w-4" />
            </div>
            <div>
              <p className="text-[10px] print:text-[9px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                PHYSICAL ASSET TAG
              </p>
              <p className="text-lg print:text-sm font-bold text-[#7C3AED] dark:text-white">
                {computer.physical_asset_tag ?? ''}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Grid Row 2: Hardware & Configuration + Network & Connectivity (50% / 50%) ── */}
      <div className="grid grid-cols-2 gap-6 print:grid-cols-2 print:gap-3">
        {/* Hardware & Configuration */}
        <div className="flex flex-col justify-between rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs">
          <div>
            <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
              <Cpu className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
              <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
                Hardware & Configuration
              </h2>
            </div>

            <div className="space-y-4 print:space-y-1.5 pt-1">
              <HardwareRow
                icon={<Cpu className="h-4 w-4 text-[#7C3AED] dark:text-zinc-200" />}
                label="CPU / PROCESSOR"
                value={computer.processor}
              />
              <HardwareRow
                icon={<MemoryStick className="h-4 w-4 text-[#7C3AED] dark:text-zinc-200" />}
                label="RAM (MEMORY)"
                value={computer.ram}
              />
              <HardwareRow
                icon={<HardDrive className="h-4 w-4 text-[#7C3AED] dark:text-zinc-200" />}
                label="STORAGE (SSD/HDD)"
                value={
                  computer.storage_capacity || computer.storage_type
                    ? `${computer.storage_capacity ?? ''} ${computer.storage_type ?? ''}`.trim()
                    : ''
                }
              />
              <HardwareRow
                icon={<Monitor className="h-4 w-4 text-[#7C3AED] dark:text-zinc-200" />}
                label="OPERATING SYSTEM"
                value={OS_LABELS[computer.operating_system] ?? computer.operating_system}
              />
            </div>
          </div>

          {/* Installed Applications & Antivirus */}
          <div className="mt-6 print:mt-2 border-t border-gray-100 dark:border-[#27272a] pt-4 print:pt-1.5">
            <p className="mb-2.5 print:mb-1 text-[10px] print:text-[9px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
              INSTALLED APPLICATIONS & ANTIVIRUS
            </p>
            <div className="flex flex-wrap items-center gap-2 print:gap-1">
              {computer.installed_applications ? (
                computer.installed_applications.split(',').map((app) => (
                  <span
                    key={app.trim()}
                    className="rounded-md bg-gray-100 dark:bg-zinc-800 dark:border dark:border-zinc-700 px-3 print:px-1.5 py-1.5 print:py-0.5 text-xs print:text-[9.5px] font-semibold text-gray-700 dark:text-zinc-200 uppercase"
                  >
                    {app.trim()}
                  </span>
                ))
              ) : null}
              {computer.antivirus ? (
                <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50 px-3 print:px-1.5 py-1.5 print:py-0.5 text-xs print:text-[9.5px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">
                  {computer.antivirus}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Network & Connectivity */}
        <div className="flex flex-col justify-between rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs">
          <div>
            <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
              <Network className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
              <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
                Network & Connectivity
              </h2>
            </div>

            <div className="space-y-5 print:space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-6 print:gap-3">
                <InfoField label="IP ADDRESS" value={computer.ip_address} mono />
                <InfoField label="HOST NAME" value={computer.host_name} mono />
              </div>

              <div className="grid grid-cols-2 gap-6 print:gap-3">
                <InfoField label="DOMAIN" value={computer.domain} mono />
                <InfoField label="MAC ADDRESS" value={computer.mac_address} mono />
              </div>

              <div>
                <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                  SUBNET MASK / GATEWAY
                </p>
                <p className="font-mono text-sm print:text-xs font-medium text-gray-900 dark:text-[#f4f4f5]">
                  {computer.subnet_mask || computer.gateway
                    ? `${computer.subnet_mask ?? ''} / ${computer.gateway ?? ''}`
                    : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Security Hardening Level */}
          <div className="mt-5 print:mt-2 flex items-center justify-between rounded-xl border border-dashed border-purple-200 dark:border-zinc-700 bg-purple-50/30 dark:bg-[#18181b] p-4 print:p-2">
            <div className="flex items-center gap-3 print:gap-2">
              <div className="flex h-10 w-10 print:h-8 print:w-8 items-center justify-center rounded-full bg-purple-100 dark:bg-zinc-800 text-[#7C3AED] dark:text-white">
                <ShieldCheck className="h-5 w-5 print:h-4 print:w-4" />
              </div>
              <div>
                <p className="text-sm print:text-xs font-bold text-gray-900 dark:text-white">
                  Security Hardening
                </p>
                <p className="text-xs print:text-[10px] text-gray-500 dark:text-zinc-500">Level</p>
              </div>
            </div>
            <div className="text-right">
              {(() => {
                const hardeningVal = computer.security_hardening || 'None'
                let levelPart = hardeningVal
                let subPart = ''
                if (hardeningVal.includes('(')) {
                  const idx = hardeningVal.indexOf('(')
                  levelPart = hardeningVal.substring(0, idx).trim()
                  subPart = hardeningVal.substring(idx).trim()
                }
                return (
                  <>
                    <p className="text-base print:text-sm font-bold text-[#7C3AED] dark:text-white">{levelPart}</p>
                    {subPart && (
                      <p className="text-xs print:text-[10px] font-semibold text-[#7C3AED] dark:text-zinc-400">
                        {subPart}
                      </p>
                    )}
                  </>
                )
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* ── Grid Row 3: Vendor & Procurement Details (Full Width 4 columns) ── */}
      <div className="rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs">
        <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
          <Building2 className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
          <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
            Vendor & Procurement Details
          </h2>
        </div>

        <div className="grid grid-cols-4 gap-6 print:grid-cols-4 print:gap-3 pt-1">
          {/* Vendor Card (Col 1) */}
          <div className="flex flex-col items-center justify-center rounded-xl bg-[#F5F0FF] dark:bg-[#18181b] dark:border dark:border-[#27272a] p-5 print:p-2 text-center">
            <div className="mb-2.5 print:mb-1 flex h-12 w-12 print:h-8 print:w-8 items-center justify-center rounded-xl bg-white dark:bg-zinc-800 shadow-2xs text-[#7C3AED] dark:text-white">
              <Building2 className="h-6 w-6 print:h-4 print:w-4" />
            </div>
            <p className="text-sm print:text-xs font-bold text-gray-900 dark:text-white">
              {computer.vendor_name ?? ''}
            </p>
            <p className="mt-0.5 text-xs print:text-[10px] text-gray-500 dark:text-zinc-400">
              {computer.vendor_subtitle ?? ''}
            </p>
          </div>

          {/* Contact Info (Col 2) */}
          <div className="space-y-4 print:space-y-1.5">
            <InfoField label="CONTACT PERSON" value={computer.contact_person} />
            <InfoField label="OFFICE ADDRESS" value={computer.office_address} />
          </div>

          {/* Phone & Email (Col 3) */}
          <div className="space-y-4 print:space-y-1.5">
            <div>
              <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                PHONE / MOBILE
              </p>
              <p className="text-sm print:text-xs font-medium text-gray-900 dark:text-[#f4f4f5]">
                {computer.phone ?? ''}
              </p>
              <p className="text-sm print:text-xs font-medium text-gray-900 dark:text-[#f4f4f5]">
                {computer.mobile ?? ''}
              </p>
            </div>
            <div>
              <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                EMAIL ADDRESS
              </p>
              {computer.vendor_email ? (
                <a
                  href={`mailto:${computer.vendor_email}`}
                  className="text-sm print:text-xs font-medium text-[#7C3AED] dark:text-zinc-300 underline underline-offset-2 hover:text-[#6D28D9] dark:hover:text-white"
                >
                  {computer.vendor_email}
                </a>
              ) : (
                <p className="text-sm print:text-xs font-medium text-gray-900 dark:text-[#f4f4f5]"></p>
              )}
            </div>
          </div>

          {/* Internal Note (Col 4) */}
          <div className="flex flex-col justify-center rounded-xl border border-gray-100 dark:border-[#27272a] bg-gray-50/80 dark:bg-[#0f0f11] p-4 print:p-2">
            <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
              INTERNAL NOTE
            </p>
            <p className="text-xs print:text-[10px] italic text-gray-600 dark:text-zinc-400">
              {computer.internal_note ? `“${computer.internal_note}”` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-200 dark:border-[#27272a] pt-4 sm:flex-row print:hidden">
        <p className="text-xs text-gray-400 dark:text-zinc-500">
          Last updated by{' '}
          <span className="font-semibold text-gray-600 dark:text-zinc-300">
            {currentUserName}
          </span>{' '}
          on {formatDateTime(computer.updated_at)}
        </p>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <PrinterIcon className="h-4 w-4" />
            <span>Print Inventory Card</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Share2 className="h-4 w-4" />
            <span>Export as PDF</span>
          </Button>
        </div>
      </div>

      {/* ── Edit Modal ── */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Computer Details"
        icon={Monitor}
        maxWidth="max-w-5xl"
      >
        <ComputerForm
          onCancel={() => setIsEditModalOpen(false)}
          onSave={handleUpdateComputer}
          departments={departments}
          brands={brands}
          availableModels={availableModels}
          dynamicProcessors={dynamicProcessors}
          initialValues={editInitialValues}
          key={computer.id}
        />
        {isSaving && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/60 dark:bg-black/40 backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-[#7C3AED]" />
          </div>
        )}
      </Modal>
    </div>
  )
}

/* ── Helper components ── */

function InfoField({
  label,
  value,
  mono = false,
}: {
  label: string
  value?: string | null
  mono?: boolean
}) {
  return (
    <div>
      <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
        {label}
      </p>
      <p className={`text-sm print:text-xs font-semibold text-gray-900 dark:text-[#f4f4f5] ${mono ? 'font-mono' : ''}`}>
        {value ?? ''}
      </p>
    </div>
  )
}

function ComplianceBox({ label, value }: { label: string; value: string }) {
  const badges: Record<string, { text: string; bg: string }> = {
    PASSED: {
      text: 'text-emerald-700 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50',
    },
    PROTECTED: {
      text: 'text-emerald-700 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50',
    },
    SYNCED: {
      text: 'text-blue-600 dark:text-zinc-200',
      bg: 'bg-blue-50 dark:bg-zinc-800 dark:border dark:border-zinc-700',
    },
    PENDING: {
      text: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-50 dark:bg-amber-950/60 dark:border dark:border-amber-800/50',
    },
    UNKNOWN: { text: 'text-gray-500 dark:text-zinc-400', bg: 'bg-gray-100 dark:bg-zinc-800' },
    'NOT CONNECTED': { text: 'text-red-500 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-950/60' },
  }
  const style = badges[value] ?? {
    text: 'text-gray-600 dark:text-zinc-400',
    bg: 'bg-gray-100 dark:bg-zinc-800',
  }
  return (
    <div className="flex items-center justify-between rounded-xl border border-gray-100/80 dark:border-[#27272a] bg-[#F8F9FA] dark:bg-[#18181b] px-4 print:px-2.5 py-3 print:py-1.5">
      <span className="text-sm print:text-xs font-medium text-gray-700 dark:text-zinc-300">{label}</span>
      <span className={`rounded-md px-2.5 print:px-1.5 py-1 print:py-0.5 text-xs print:text-[9.5px] font-bold tracking-wide ${style.bg} ${style.text}`}>
        {value}
      </span>
    </div>
  )
}

function HardwareRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value?: string | null
}) {
  return (
    <div className="flex items-start gap-3 print:gap-2">
      <div className="mt-0.5 flex h-9 w-9 print:h-7 print:w-7 shrink-0 items-center justify-center rounded-lg bg-purple-50 dark:bg-zinc-800 text-[#7C3AED] dark:text-zinc-200">
        {icon}
      </div>
      <div>
        <p className="text-[10px] print:text-[9px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
          {label}
        </p>
        <p className="text-sm print:text-xs font-semibold text-gray-900 dark:text-[#f4f4f5]">{value ?? ''}</p>
      </div>
    </div>
  )
}

