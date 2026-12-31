import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { modelSchema, type ModelFormValues } from '../schemas/modelSchema'
import { Input } from '../components/Input'
import { Select } from '../components/Select'
import { Button } from '../components/Button'
import type { BrandOption } from '../api/dropdownApi'
import { Cpu } from 'lucide-react'

export interface ModelFormProps {
  onCancel: () => void
  onSave: (name: string, brand: string, status: 'ACTIVE' | 'INACTIVE') => Promise<void>
  brands: BrandOption[]
  isSaving: boolean
  error?: string
  initialValues?: { name: string; brand: string; status?: 'ACTIVE' | 'INACTIVE' }
}

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

export function ModelForm({ onCancel, onSave, brands, isSaving, error, initialValues }: ModelFormProps) {
  const defaultBrand = brands[0]?.name || 'Dell'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ModelFormValues>({
    resolver: zodResolver(modelSchema),
    values: {
      name: initialValues?.name ?? '',
      brand: initialValues?.brand ?? defaultBrand,
      status: initialValues?.status ?? 'ACTIVE',
    },
  })

  const onSubmit = async (data: ModelFormValues) => {
    await onSave(data.name, data.brand, data.status)
  }

  const brandOptions =
    brands.length > 0
      ? brands.map((b) => ({ value: b.name, label: b.name }))
      : [
          { value: 'Dell', label: 'Dell' },
          { value: 'HP', label: 'HP' },
          { value: 'Lenovo', label: 'Lenovo' },
          { value: 'Apple', label: 'Apple' },
        ]

  return (
    <form onSubmit={handleSubmit(onSubmit as any)} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
      {/* Model Context Container */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <Cpu className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Model Specifications
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Device model name, associated brand, and active status</p>
          </div>
        </div>

        <div className="space-y-5">
          <Input
            id="modal-model-name"
            label="Model Name *"
            placeholder="Ex: Latitude 3420, ProBook 450 G9"
            error={errors.name?.message || error}
            {...register('name')}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select
              id="modal-model-brand"
              label="Brand *"
              options={brandOptions}
              error={errors.brand?.message}
              {...register('brand')}
            />

            <Select
              id="modal-model-status"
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
          id="modal-model-save"
          variant="primary"
          size="md"
          type="submit"
          isLoading={isSaving}
          className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 cursor-pointer font-bold"
        >
          {isSaving ? 'Saving…' : initialValues ? 'Update Model' : 'Save Model'}
        </Button>
      </div>
    </form>
  )
}
