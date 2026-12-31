import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { computerSchema, type ComputerFormValues } from '../schemas/computerSchema'
import { Input } from '../components/Input'
import { DatePicker } from '../components/DatePicker'
import { SearchableSelect } from '../components/SearchableSelect'
import { Button } from '../components/Button'
import type { DepartmentOption, BrandOption } from '../api/dropdownApi'
import { VENDORS } from '../constants/vendors'
import {
  Monitor,
  Cpu,
  Network,
  Building2,
} from 'lucide-react'

const DEVICE_OPTIONS = [
  { value: 'DESKTOP', label: 'Desktop' },
  { value: 'LAPTOP', label: 'Laptop' },
  { value: 'ALL_IN_ONE', label: 'All In One' },
  { value: 'MINI_PC', label: 'Mini PC' },
  { value: 'SERVER', label: 'Server' },
]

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

const RAM_OPTIONS = [
  { value: '4GB', label: '4 GB' },
  { value: '8GB', label: '8 GB' },
  { value: '16GB', label: '16 GB' },
  { value: '32GB', label: '32 GB' },
]

const STORAGE_TYPE_OPTIONS = [
  { value: 'HDD', label: 'HDD' },
  { value: 'SSD', label: 'SSD' },
]

const STORAGE_CAPACITY_OPTIONS = [
  { value: '128 GB', label: '128 GB' },
  { value: '256 GB', label: '256 GB' },
  { value: '512 GB', label: '512 GB' },
  { value: '1 TB', label: '1 TB' },
  { value: '2 TB', label: '2 TB' },
]

const OS_OPTIONS = [
  { value: 'WINDOWS_10', label: 'Windows 10' },
  { value: 'WINDOWS_11', label: 'Windows 11' },
  { value: 'WINDOWS_7', label: 'Windows 7' },
  { value: 'MACOS', label: 'macOS' },
  { value: 'OTHER', label: 'Other' },
]

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'REPAIR', label: 'Under Repair' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'DISPOSED', label: 'Disposed' },
]

const ANTIVIRUS_OPTIONS = [
  { value: 'Windows Defender', label: 'Windows Defender' },
  { value: 'Kaspersky Endpoint Security', label: 'Kaspersky Endpoint Security' },
  { value: 'McAfee', label: 'McAfee' },
  { value: 'None', label: 'None' },
]

const SECURITY_HARDENING_OPTIONS = [
  { value: 'Level 1 (Basic)', label: 'Level 1 (Basic)' },
  { value: 'Level 2 (Advanced)', label: 'Level 2 (Advanced)' },
  { value: 'Level 3 (Enterprise)', label: 'Level 3 (Enterprise)' },
  { value: 'None', label: 'None' },
]

const INSTALLED_APPS_OPTIONS = [
  { value: 'Standard (Office, Chrome, PDF)', label: 'Standard (Office, Chrome, PDF)' },
  { value: 'Standard + Dev Tools', label: 'Standard + Dev Tools' },
  { value: 'Standard + Accounting', label: 'Standard + Accounting' },
  { value: 'Minimal', label: 'Minimal' },
]

const DEFAULT_PROCESSORS = [
  'Intel Core i3',
  'Intel Core i5',
  'Intel Core i7',
  'Intel Core i9',
  'Intel Xeon',
  'AMD Ryzen 3',
  'AMD Ryzen 5',
  'AMD Ryzen 7',
  'AMD Ryzen 9',
  'Apple M1',
  'Apple M2',
  'Apple M3',
  'Apple M4',
]

export interface ComputerFormProps {
  onCancel: () => void
  onSave: (data?: ComputerFormValues) => void
  departments: DepartmentOption[]
  brands: BrandOption[]
  availableModels: string[]
  dynamicProcessors: string[]
  isSaving?: boolean
  initialValues?: Partial<ComputerFormValues>
}

export function ComputerForm({
  onCancel,
  onSave,
  departments,
  brands,
  availableModels,
  dynamicProcessors,
  isSaving = false,
  initialValues,
}: ComputerFormProps) {
  const processorOptions = Array.from(
    new Set([...DEFAULT_PROCESSORS, ...dynamicProcessors, ...(initialValues?.processor ? [initialValues.processor] : [])])
  )

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<ComputerFormValues>({
    resolver: zodResolver(computerSchema),
    values: {
      departmentId: initialValues?.departmentId ?? '',
      imsCode: initialValues?.imsCode ?? '',
      device: initialValues?.device ?? '',
      brandId: initialValues?.brandId ?? '',
      model: initialValues?.model ?? '',
      serialNumber: initialValues?.serialNumber ?? '',
      fiscalYear: initialValues?.fiscalYear ?? '',
      purchaseDate: initialValues?.purchaseDate ?? '',
      warrantyEndDate: initialValues?.warrantyEndDate ?? '',
      vendorName: initialValues?.vendorName ?? '',
      processor: initialValues?.processor ?? '',
      ram: initialValues?.ram ?? '',
      storageType: initialValues?.storageType ?? '',
      storageCapacity: initialValues?.storageCapacity ?? '',
      os: initialValues?.os ?? '',
      status: initialValues?.status ?? '',
      vendorEmail: initialValues?.vendorEmail ?? '',
      ipAddress: initialValues?.ipAddress ?? '',
      hostName: initialValues?.hostName ?? '',
      domain: initialValues?.domain ?? '',
      installedApplications: initialValues?.installedApplications ?? '',
      antivirus: initialValues?.antivirus ?? '',
      securityHardening: initialValues?.securityHardening ?? '',
      lastHardeningDate: initialValues?.lastHardeningDate ?? '',
    },
  })

  const selectedVendorName = watch('vendorName')
  const selectedVendor = VENDORS.find((v) => v.name === selectedVendorName) ?? null
  // Keeps a recorded vendor selectable when it is not in the standard list, e.g. one added by an import.
  const vendorOptions = [...new Set([...VENDORS.map((v) => v.name), initialValues?.vendorName ?? ''])]
    .filter(Boolean)
    .map((name) => ({ value: name, label: name }))

  const onSubmit = (data: ComputerFormValues) => {
    onSave(data)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
      {/* ── Section 1: Device Context & Identification ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Monitor className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Device Context & Identification
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Primary organizational context and asset identifiers</p>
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
            placeholder="Ex: IMS-9921"
            error={errors.imsCode?.message}
            {...register('imsCode')}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Controller
            name="device"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Device Type *"
                options={DEVICE_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.device?.message}
                placeholder="Select device"
              />
            )}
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

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            label="Device Serial No. *"
            type="text"
            placeholder="Ex: SN-12345678"
            error={errors.serialNumber?.message}
            {...register('serialNumber')}
          />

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

      {/* ── Section 2: Hardware Specifications ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Cpu className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Hardware Specifications
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Processor, memory, and storage configuration</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Controller
            name="processor"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Processor *"
                options={processorOptions}
                value={field.value}
                onChange={field.onChange}
                error={errors.processor?.message}
                placeholder="Select processor"
              />
            )}
          />

          <Controller
            name="ram"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="RAM Capacity *"
                options={RAM_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.ram?.message}
                placeholder="Select RAM"
              />
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Controller
            name="storageType"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Storage Type *"
                options={STORAGE_TYPE_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.storageType?.message}
                placeholder="HDD / SSD"
              />
            )}
          />

          <Controller
            name="storageCapacity"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Storage Capacity *"
                options={STORAGE_CAPACITY_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.storageCapacity?.message}
                placeholder="Select capacity"
              />
            )}
          />

          <Controller
            name="os"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Operating System *"
                options={OS_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.os?.message}
                placeholder="Select OS"
              />
            )}
          />
        </div>
      </div>

      {/* ── Section 3: Network & Security ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Network className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Network & Security Profile
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Host, IP, domain configuration, and endpoint security</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Input
            label="IP Address"
            type="text"
            placeholder="Ex: 192.168.1.50"
            error={errors.ipAddress?.message}
            {...register('ipAddress')}
          />

          <Input
            label="Host Name"
            type="text"
            placeholder="Ex: DESKTOP-X1"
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

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Controller
            name="antivirus"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Antivirus Solution"
                options={ANTIVIRUS_OPTIONS}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.antivirus?.message}
                placeholder="Select antivirus"
              />
            )}
          />

          <Controller
            name="securityHardening"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Security Hardening Level"
                options={SECURITY_HARDENING_OPTIONS}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.securityHardening?.message}
                placeholder="Select hardening level"
              />
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Controller
            name="installedApplications"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Installed Applications"
                options={INSTALLED_APPS_OPTIONS}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.installedApplications?.message}
                placeholder="Select installed apps"
              />
            )}
          />

          <Controller
            name="lastHardeningDate"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Last Hardening Date"
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.lastHardeningDate?.message}
                presetMode="todayOnly"
              />
            )}
          />
        </div>
      </div>

      {/* ── Section 4: Procurement & Vendor Details ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Building2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Procurement & Vendor Details
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Fiscal year, purchase dates, warranty, and vendor records</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Controller
            name="fiscalYear"
            control={control}
            render={({ field }) => (
              <SearchableSelect
                label="Fiscal Year *"
                options={FISCAL_YEAR_OPTIONS}
                value={field.value}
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
          {isSaving ? 'Saving…' : initialValues ? 'Update Computer' : 'Save Computer'}
        </Button>
      </div>
    </form>
  )
}
