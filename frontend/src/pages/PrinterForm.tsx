import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { printerSchema, type PrinterFormValues } from '../schemas/printerSchema'
import { Input } from '../components/Input'
import { DatePicker } from '../components/DatePicker'
import { SearchableSelect } from '../components/SearchableSelect'
import { Button } from '../components/Button'
import type { DepartmentOption, BrandOption } from '../api/dropdownApi'
import { VENDORS } from '../constants/vendors'
import {
  Printer as PrinterIcon,
  Network,
  Building2,
} from 'lucide-react'

const PRINTER_TYPES = [
  { value: 'LASER', label: 'Laser' },
  { value: 'INKJET', label: 'Inkjet' },
  { value: 'DOT_MATRIX', label: 'Dot Matrix' },
  { value: 'THERMAL', label: 'Thermal' },
  { value: 'OTHER', label: 'Other' },
]

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'REPAIR', label: 'Under Repair' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'DISPOSED', label: 'Disposed' },
]

const FISCAL_YEAR_OPTIONS = [
  { value: '2078/79', label: '2078/79' },
  { value: '2079/80', label: '2079/80' },
  { value: '2080/81', label: '2080/81' },
  { value: '2081/82', label: '2081/82' },
  { value: '2082/83', label: '2082/83' },
  { value: '2083/84', label: '2083/84' },
]

export interface PrinterFormProps {
  onCancel: () => void
  onSave: (data?: PrinterFormValues) => void
  departments: DepartmentOption[]
  brands: BrandOption[]
  availableModels: string[]
  isSaving?: boolean
  initialValues?: Partial<PrinterFormValues>
}

export function PrinterForm({
  onCancel,
  onSave,
  departments,
  brands,
  availableModels,
  isSaving = false,
  initialValues,
}: PrinterFormProps) {
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<PrinterFormValues>({
    resolver: zodResolver(printerSchema),
    values: {
      departmentId: initialValues?.departmentId ?? '',
      imsCode: initialValues?.imsCode ?? '',
      brandId: initialValues?.brandId ?? '',
      model: initialValues?.model ?? '',
      serialNumber: initialValues?.serialNumber ?? '',
      type: initialValues?.type ?? '',
      purchaseDate: initialValues?.purchaseDate ?? '',
      warrantyEndDate: initialValues?.warrantyEndDate ?? '',
      status: initialValues?.status ?? '',
      vendorName: initialValues?.vendorName ?? '',
      fiscalYear: initialValues?.fiscalYear ?? '',
      ipAddress: initialValues?.ipAddress ?? '',
      hostName: initialValues?.hostName ?? '',
      domain: initialValues?.domain ?? '',
      printerFunction: initialValues?.printerFunction ?? '',
      device: initialValues?.device ?? '',
    },
  })

  const selectedVendorName = watch('vendorName')
  const selectedVendor = VENDORS.find((v) => v.name === selectedVendorName) ?? null
  // Keeps a recorded vendor selectable when it is not in the standard list, e.g. one added by an import.
  const vendorOptions = [...new Set([...VENDORS.map((v) => v.name), initialValues?.vendorName ?? ''])]
    .filter(Boolean)
    .map((name) => ({ value: name, label: name }))

  const onSubmit = (data: PrinterFormValues) => {
    onSave(data)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
      {/* ── Section 1: Printer Context & Identification ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <PrinterIcon className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Printer Context & Identification
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Department allocation, brand, model, and physical specifications</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Controller
            name="departmentId"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Department / Unit *"
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
                value={field.value}
                onChange={field.onChange}
                error={errors.departmentId?.message}
                placeholder="Select department"
              />
            )}
          />

          <Input
            label="IMS Code *"
            type="text"
            placeholder="Ex: IMS-PR-001"
            error={errors.imsCode?.message}
            {...register('imsCode')}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Input
            label="Device Label *"
            type="text"
            placeholder="Ex: Network Printer"
            error={errors.device?.message}
            {...register('device')}
          />

          <Controller
            name="brandId"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Brand *"
                options={brands.map((b) => ({ value: b.id, label: b.name }))}
                value={field.value}
                onChange={field.onChange}
                error={errors.brandId?.message}
                placeholder="Select brand"
              />
            )}
          />

          <Controller
            name="model"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Model *"
                options={availableModels}
                value={field.value}
                onChange={field.onChange}
                error={errors.model?.message}
                placeholder="Select model"
              />
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Printer Type *"
                options={PRINTER_TYPES}
                value={field.value}
                onChange={field.onChange}
                error={errors.type?.message}
                placeholder="Select type"
              />
            )}
          />

          <Input
            label="Printer Functions"
            type="text"
            placeholder="Ex: Printing, Scanning, Duplex"
            error={errors.printerFunction?.message}
            {...register('printerFunction')}
          />

          <Input
            label="Serial Number *"
            type="text"
            placeholder="Ex: VNC3S12345"
            error={errors.serialNumber?.message}
            {...register('serialNumber')}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Device Status *"
                options={STATUS_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.status?.message}
                placeholder="Select status"
              />
            )}
          />
        </div>
      </div>

      {/* ── Section 2: Network Configuration ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Network className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Network Configuration
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">IP assignment, hostname, and active domain</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Input
            label="IP Address"
            type="text"
            placeholder="Ex: 192.168.1.100"
            error={errors.ipAddress?.message}
            {...register('ipAddress')}
          />

          <Input
            label="Host Name"
            type="text"
            placeholder="Ex: PRINTER-01"
            error={errors.hostName?.message}
            {...register('hostName')}
          />

          <Input
            label="Domain"
            type="text"
            placeholder="Ex: nrb.org.np"
            error={errors.domain?.message}
            {...register('domain')}
          />
        </div>
      </div>

      {/* ── Section 3: Procurement & Vendor Details ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Building2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Procurement & Vendor Details
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Warranty lifecycle and vendor contact details</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Controller
            name="fiscalYear"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Fiscal Year"
                options={FISCAL_YEAR_OPTIONS}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.fiscalYear?.message}
                placeholder="Select fiscal year"
              />
            )}
          />

          <Controller
            name="purchaseDate"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Purchase Date *"
                value={field.value}
                onChange={field.onChange}
                error={errors.purchaseDate?.message}
                showQuickPresets
                showBsBadge
              />
            )}
          />

          <Controller
            name="warrantyEndDate"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Warranty End Date"
                value={field.value}
                onChange={field.onChange}
                error={errors.warrantyEndDate?.message}
                showQuickPresets
                showBsBadge
              />
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Controller
            name="vendorName"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Vendor Name"
                options={vendorOptions}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.vendorName?.message}
                placeholder="Select vendor"
              />
            )}
          />

          <Input
            label="Vendor Contact Person"
            type="text"
            readOnly
            value={selectedVendor?.contactPerson ?? ''}
            placeholder="Auto-filled from vendor"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            label="Vendor Phone"
            type="text"
            readOnly
            value={selectedVendor?.phone ?? ''}
            placeholder="Auto-filled from vendor"
          />

          <Input
            label="Vendor Email"
            type="email"
            readOnly
            value={selectedVendor?.email ?? ''}
            placeholder="Auto-filled from vendor"
          />
        </div>
      </div>

      {/* ── Modal Footer ── */}
      <div className="flex items-center justify-end gap-3.5 border-t border-gray-100 dark:border-[#27272a] pt-6">
        <Button variant="outline" size="md" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          type="submit"
          isLoading={isSaving}
          className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 cursor-pointer font-bold"
        >
          {isSaving ? 'Saving…' : initialValues ? 'Update Printer' : 'Save Printer'}
        </Button>
      </div>
    </form>
  )
}
