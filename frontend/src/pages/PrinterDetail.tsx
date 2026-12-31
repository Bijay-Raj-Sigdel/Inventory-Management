import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PATHS } from '../routes/paths'
import { printerApi, dropdownApi, printerModelApi } from '../api'
import { useAuth } from '../context/AuthContext'
import { StatusBadge } from '../components/StatusBadge'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { PrinterForm } from './PrinterForm'
import { VENDORS } from '../constants/vendors'
import { type PrinterFormValues } from '../schemas/printerSchema'
import { type PrinterPayload } from '../api/printerApi'
import { showSuccessAlert, showErrorAlert, showConfirmDialog } from '../utils/sweetalert'
import type { DepartmentOption, BrandOption } from '../api/dropdownApi'
import {
  ArrowLeft,
  Clock,
  Pencil,
  Trash2,
  Info,
  Building2,
  Printer as PrinterIcon,
  Loader2,
  Network,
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

interface PrinterModel {
  id: number
  name: string
  brand: Brand
  printer_type?: string
}

interface Printer {
  id: number
  department: Department
  ims_code: string | null
  model: PrinterModel
  serial_no: string | null
  ip_address: string | null
  printer_name: string
  printer_function: string | null
  purchase_date: string | null
  warranty_end_date: string | null
  status: 'ACTIVE' | 'INACTIVE' | 'REPAIR' | 'DISPOSED'
  created_at: string
  updated_at: string
  fiscal_year?: string | null
  vendor_name?: string | null
  contact_person?: string | null
  office_address?: string | null
  phone?: string | null
  vendor_email?: string | null
  host_name?: string | null
  domain?: string | null
}

/* ── Helpers ── */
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

export default function PrinterDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')
  const [printer, setPrinter] = useState<Printer | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  /* ── Edit modal state ── */
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])
  const [allPrinterModels, setAllPrinterModels] = useState<PrinterModel[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const rawName = user?.first_name || user?.username || ''
  const currentUserName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase()
    : 'Admin'

  /* ── Fetch printer details ── */
  useEffect(() => {
    if (!id) return
    const fetchDetails = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const data = await printerApi.retrieve(id)
        setPrinter(data)
      } catch (err) {
        console.error(err)
        setError('Failed to load printer details.')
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
    printerModelApi.listPrinterModels().then(setAllPrinterModels).catch(console.error)
  }, [isEditModalOpen])

  /* ── Available models: unique model names from backend ── */
  const availableModels = useMemo(() => {
    const names = Array.from(new Set(allPrinterModels.map((m) => m.name)))
    // Always include the current printer's model even if list is empty
    if (printer?.model?.name && !names.includes(printer.model.name)) {
      names.unshift(printer.model.name)
    }
    return names
  }, [allPrinterModels, printer])

  /* ── Build initial form values from the current printer ── */
  const editInitialValues = useMemo((): Partial<PrinterFormValues> | undefined => {
    if (!printer) return undefined
    return {
      departmentId: printer.department?.id ? String(printer.department.id) : '',
      imsCode: printer.ims_code ?? '',
      device: printer.printer_name ?? '',
      brandId: printer.model?.brand?.id ? String(printer.model.brand.id) : '',
      model: printer.model?.name ?? '',
      type: printer.model?.printer_type ?? '',
      serialNumber: printer.serial_no ?? '',
      fiscalYear: printer.fiscal_year ?? '',
      purchaseDate: printer.purchase_date ?? '',
      warrantyEndDate: printer.warranty_end_date ?? '',
      status: printer.status ?? '',
      vendorName: printer.vendor_name ?? '',
      ipAddress: printer.ip_address ?? '',
      hostName: printer.host_name ?? '',
      domain: printer.domain ?? '',
      printerFunction: printer.printer_function ?? '',
      vendorEmail: printer.vendor_email ?? '',
    }
  }, [printer])

  /* ── Handle update ── */
  const handleUpdatePrinter = async (formData?: PrinterFormValues) => {
    if (!formData || !id || !printer) return
    setIsSaving(true)
    try {
      let modelId: number | null = printer.model?.id ?? null

      // If brand/model/type changed, find or create a new model
      if (
        formData.model !== printer.model?.name ||
        String(formData.brandId) !== String(printer.model?.brand?.id) ||
        formData.type !== printer.model?.printer_type
      ) {
        if (formData.model && formData.brandId && formData.type) {
          const allModels = await printerModelApi.listPrinterModels()
          const existing = allModels.find(
            (m: PrinterModel) =>
              m.name === formData.model &&
              m.brand.id === Number(formData.brandId) &&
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
      }

      const selectedVendor = formData.vendorName
        ? VENDORS.find((v) => v.name === formData.vendorName)
        : null

      const payload: Partial<PrinterPayload> = {
        department_id: formData.departmentId ? Number(formData.departmentId) : null,
        ims_code: formData.imsCode || null,
        printer_name: formData.device || formData.model || printer.printer_name,
        model_id: modelId,
        // Only include serial_no if it actually changed — it's a unique field
        ...(formData.serialNumber !== printer.serial_no ? { serial_no: formData.serialNumber } : {}),
        purchase_date: formData.purchaseDate || null,
        warranty_end_date: formData.warrantyEndDate || null,
        status: formData.status,
        fiscal_year: formData.fiscalYear || null,
        ip_address: formData.ipAddress || null,
        host_name: formData.hostName || null,
        domain: formData.domain || null,
        printer_function: formData.printerFunction || null,
        vendor_name: formData.vendorName || null,
        contact_person: selectedVendor?.contactPerson ?? (formData.vendorName ? printer.contact_person : null),
        office_address: selectedVendor?.address ?? (formData.vendorName ? printer.office_address : null),
        phone: selectedVendor?.phone ?? (formData.vendorName ? printer.phone : null),
        vendor_email: selectedVendor?.email || formData.vendorEmail || null,
      }

      await printerApi.update(id, payload)
      const updated = await printerApi.retrieve(id)
      setPrinter(updated)
      showSuccessAlert('Updated!', 'Printer details updated successfully.')
      setIsEditModalOpen(false)
    } catch (err: unknown) {
      console.error('Failed to update printer:', err)
      const axiosErr = err as { response?: { data?: unknown }; message?: string }
      const errorMsg = axiosErr?.response?.data
        ? JSON.stringify(axiosErr.response.data)
        : axiosErr?.message || 'Failed to update printer. Please try again.'
      showErrorAlert('Update Failed', errorMsg)
    } finally {
      setIsSaving(false)
    }
  }

  /* ── Handle delete ── */
  const handleDeletePrinter = async () => {
    if (!id) return
    const confirmed = await showConfirmDialog({
      title: 'Delete Printer?',
      text: `"${printer?.printer_name}" will be permanently removed. This action cannot be undone.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return
    setIsDeleting(true)
    try {
      await printerApi.remove(id)
      showSuccessAlert('Deleted!', 'Printer has been deleted successfully.')
      navigate(PATHS.PRINTERS)
    } catch (err: unknown) {
      console.error('Failed to delete printer:', err)
      showErrorAlert('Delete Failed', 'Failed to delete printer. Please try again.')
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
  if (error || !printer) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <p className="text-lg font-medium text-gray-500 dark:text-zinc-400">
          {error ?? 'Printer not found.'}
        </p>
        <button
          type="button"
          onClick={() => navigate(PATHS.PRINTERS)}
          className="flex items-center gap-1 text-sm font-medium text-[#7C3AED] dark:text-zinc-400 transition-colors hover:text-[#6D28D9] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Printers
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
            onClick={() => navigate(PATHS.PRINTERS)}
            className="mb-1 flex items-center gap-1 text-sm font-medium text-[#7C3AED] dark:text-zinc-400 transition-colors hover:text-[#6D28D9] dark:hover:text-white cursor-pointer print:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-3xl print:text-xl">
              Printer Details:{' '}
              {printer.printer_name &&
              !['printer', 'printers', 'default', 'device', 'laser printer'].includes(
                printer.printer_name.trim().toLowerCase()
              )
                ? printer.printer_name
                : printer.model?.name || printer.printer_name || printer.ims_code || 'Printer'}
            </h1>
            {printer.status && (
              <StatusBadge status={printer.status} showDot />
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 print:hidden">
          <Button variant="outline" size="sm">
            <Clock className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
            <span>Device Log</span>
          </Button>
          {isSuperAdmin && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDeletePrinter}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin text-red-500" />
              ) : (
                <Trash2 className="h-4 w-4 text-red-500" />
              )}
              <span className="text-red-500">{isDeleting ? 'Deleting…' : 'Delete'}</span>
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsEditModalOpen(true)}
          >
            <Pencil className="h-4 w-4" />
            <span>Edit Details</span>
          </Button>
        </div>
      </div>

      {/* ── Grid Row 1: Printer Info (Wide) + Network & Function (Sidebar) ── */}
      <div className="grid grid-cols-3 gap-6 print:grid-cols-3 print:gap-3">
        {/* Printer Information (2 Columns wide) */}
        <div className="rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs col-span-2 print:col-span-2">
          <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
            <Info className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
            <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
              Printer Information
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-x-6 print:gap-x-3 gap-y-6 print:gap-y-2 pt-1">
            {/* Row 1 */}
            <InfoField label="DEPT/OFFICE/DIV/UNIT" value={printer.department?.name} />
            <InfoField label="IMS CODE" value={printer.ims_code} />
            <InfoField label="PRINTER TYPE" value={printer.model?.printer_type} />

            {/* Row 2 */}
            <InfoField label="BRAND" value={printer.model?.brand?.name} />
            <InfoField label="MODEL" value={printer.model?.name} />
            <InfoField label="SERIAL NO." value={printer.serial_no} />

            {/* Row 3 */}
            <InfoField label="FISCAL YEAR" value={printer.fiscal_year} />
            <InfoField label="PURCHASE DATE" value={formatDate(printer.purchase_date)} />
            <div>
              <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                WARRANTY END DATE
              </p>
              <p className="text-sm print:text-xs font-semibold text-red-500 dark:text-red-400">
                {formatDate(printer.warranty_end_date)}
              </p>
            </div>
          </div>
        </div>

        {/* Network & Function (1 Column wide) */}
        <div className="flex flex-col justify-between rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs lg:col-span-1 print:col-span-1">
          <div>
            <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
              <Network className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
              <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
                Network &amp; Function
              </h2>
            </div>

            <div className="space-y-4 print:space-y-2 pt-1">
              <InfoField label="IP ADDRESS" value={printer.ip_address} mono />
              <InfoField label="HOST NAME" value={printer.host_name} mono />
              <InfoField label="DOMAIN" value={printer.domain} mono />
              <InfoField label="PRINTER FUNCTION" value={printer.printer_function} />
            </div>
          </div>

          <div className="mt-5 print:mt-2 flex items-center gap-3.5 print:gap-2 rounded-xl bg-[#F5F0FF] dark:bg-[#18181b] dark:border dark:border-[#27272a] p-4 print:p-2">
            <div className="flex h-11 w-11 print:h-8 print:w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] dark:bg-zinc-800 text-[#7C3AED] dark:text-white">
              <QrCode className="h-5 w-5 print:h-4 print:w-4" />
            </div>
            <div>
              <p className="text-[10px] print:text-[9px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                SERIAL NUMBER
              </p>
              <p className="text-lg print:text-sm font-bold text-[#7C3AED] dark:text-white">
                {printer.serial_no ?? ''}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Grid Row 2: Vendor Details (Full Width 3 columns) ── */}
      <div className="rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 print:p-3.5 shadow-2xs">
        <div className="mb-5 print:mb-2 flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3 print:pb-1.5">
          <Building2 className="h-5 w-5 text-[#7C3AED] dark:text-zinc-400 print:h-4 print:w-4" />
          <h2 className="text-base print:text-sm font-bold text-gray-900 dark:text-white">
            Vendor Details
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-6 print:grid-cols-3 print:gap-3 pt-1">
          {/* Vendor Card (Col 1) */}
          <div className="flex flex-col items-center justify-center rounded-xl bg-[#F5F0FF] dark:bg-[#18181b] dark:border dark:border-[#27272a] p-5 print:p-2 text-center">
            <div className="mb-2.5 print:mb-1 flex h-12 w-12 print:h-8 print:w-8 items-center justify-center rounded-xl bg-white dark:bg-zinc-800 shadow-2xs text-[#7C3AED] dark:text-white">
              <Building2 className="h-6 w-6 print:h-4 print:w-4" />
            </div>
            <p className="text-sm print:text-xs font-bold text-gray-900 dark:text-white">
              {printer.vendor_name ?? ''}
            </p>
          </div>

          {/* Contact Info (Col 2) */}
          <div className="space-y-4 print:space-y-1.5">
            <InfoField label="CONTACT PERSON" value={printer.contact_person} />
            <InfoField label="OFFICE ADDRESS" value={printer.office_address} />
          </div>

          {/* Phone & Email (Col 3) */}
          <div className="space-y-4 print:space-y-1.5">
            <div>
              <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                PHONE / MOBILE
              </p>
              <p className="text-sm print:text-xs font-medium text-gray-900 dark:text-[#f4f4f5]">
                {printer.phone ?? ''}
              </p>
            </div>
            <div>
              <p className="mb-1 print:mb-0.5 text-[11px] print:text-[9.5px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                EMAIL ADDRESS
              </p>
              {printer.vendor_email ? (
                <a
                  href={`mailto:${printer.vendor_email}`}
                  className="text-sm print:text-xs font-medium text-[#7C3AED] dark:text-zinc-300 underline underline-offset-2 hover:text-[#6D28D9] dark:hover:text-white"
                >
                  {printer.vendor_email}
                </a>
              ) : (
                <p className="text-sm print:text-xs font-medium text-gray-900 dark:text-[#f4f4f5]"></p>
              )}
            </div>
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
          on {formatDateTime(printer.updated_at)}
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
        title="Edit Printer Details"
        icon={PrinterIcon}
        maxWidth="max-w-4xl"
      >
        <PrinterForm
          onCancel={() => setIsEditModalOpen(false)}
          onSave={handleUpdatePrinter}
          departments={departments}
          brands={brands}
          availableModels={availableModels}
          initialValues={editInitialValues}
          key={printer.id}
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

