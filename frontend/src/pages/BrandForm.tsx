import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { brandSchema, type BrandFormValues } from '../schemas/brandSchema'
import { Input } from '../components/Input'
import { Select } from '../components/Select'
import { Button } from '../components/Button'
import { Tag } from 'lucide-react'

export interface BrandFormProps {
  onCancel: () => void
  onSave: (name: string, status: 'ACTIVE' | 'INACTIVE') => Promise<void>
  isSaving: boolean
  error?: string
  initialValues?: { name: string; status?: 'ACTIVE' | 'INACTIVE' }
}

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

export function BrandForm({ onCancel, onSave, isSaving, error, initialValues }: BrandFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BrandFormValues>({
    resolver: zodResolver(brandSchema),
    values: {
      name: initialValues?.name ?? '',
      status: initialValues?.status ?? 'ACTIVE',
    },
  })

  const onSubmit = async (data: BrandFormValues) => {
    await onSave(data.name, data.status)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
      {/* Brand Context Container */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Tag className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Brand Information
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Manufacturer or OEM brand identifier and active status</p>
          </div>
        </div>

        <div className="space-y-5">
          <Input
            id="modal-brand-name"
            label="Brand Name *"
            placeholder="Ex: Dell, HP, Apple, Lenovo"
            error={errors.name?.message || error}
            {...register('name')}
          />
          <Select
            id="modal-brand-status"
            label="Status *"
            options={STATUS_OPTIONS}
            error={errors.status?.message}
            {...register('status')}
          />
        </div>
      </div>

      {/* Modal Footer */}
      <div className="flex items-center justify-end gap-3.5 border-t border-gray-100 dark:border-[#27272a] pt-6">
        <Button variant="outline" size="md" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          id="modal-brand-save"
          variant="primary"
          size="md"
          type="submit"
          isLoading={isSaving}
          className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 cursor-pointer font-bold"
        >
          {isSaving ? 'Saving…' : initialValues ? 'Update Brand' : 'Save Brand'}
        </Button>
      </div>
    </form>
  )
}