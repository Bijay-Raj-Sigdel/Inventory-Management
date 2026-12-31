/* eslint-disable @typescript-eslint/no-explicit-any */
import { Select } from '../components/Select'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { departmentSchema, type DepartmentFormValues } from '../schemas/departmentSchema'
import { Input } from '../components/Input'
import { Button } from '../components/Button'
import { type DepartmentPayload } from '../api/department'
import { Landmark } from 'lucide-react'

export interface DepartmentFormProps {
  onCancel: () => void
  onSave: (values: DepartmentPayload) => Promise<void>
  isSaving?: boolean
  initialValues?: { name: string; ipAddress?: string; status?: 'ACTIVE' | 'INACTIVE' }
}

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

export const DepartmentForm = ({
  onCancel,
  onSave,
  isSaving = false,
  initialValues,
}: DepartmentFormProps) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    values: {
      name: initialValues?.name ?? '',
      ipAddress: initialValues?.ipAddress ?? '',
      status: initialValues?.status ?? 'ACTIVE',
    },
  })

  return (
    <form onSubmit={handleSubmit(onSave as any)} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
      {/* Department Context Container */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Landmark className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Department Details
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Department name, network subnet, and operational status</p>
          </div>
        </div>

        <div className="space-y-5">
          <Input
            id="dept-name"
            label="Department Name *"
            placeholder="e.g. IT, Foreign Exchange, Banking"
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              id="dept-ip-address"
              label="Network IP Subnet / Range"
              placeholder="Ex: 192.168.10.0/24"
              error={errors.ipAddress?.message}
              {...register('ipAddress')}
            />

            <Select
              id="dept-status"
              label="Status *"
              options={STATUS_OPTIONS}
              error={errors.status?.message}
              {...register('status')}
            />
          </div>
        </div>
      </div>

      {/* Modal Footer */}
      <div className="flex items-center justify-end gap-3.5 border-t border-gray-100 dark:border-[#27272a] pt-6">
        <Button variant="outline" size="md" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          id="modal-dept-save"
          variant="primary"
          size="md"
          type="submit"
          isLoading={isSaving}
          className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 cursor-pointer font-bold"
        >
          {isSaving ? 'Saving…' : initialValues ? 'Update Department' : 'Save Department'}
        </Button>
      </div>
    </form>
  )
}