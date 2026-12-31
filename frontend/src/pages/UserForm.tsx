/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { userSchema, type UserFormSchemaValues } from '../schemas/userSchema'
import { Input } from '../components/Input'
import { Select } from '../components/Select'
import { Button } from '../components/Button'
import { listDepartments, type DepartmentOption } from '../api/dropdownApi'
import type { ManagedUser, UserPayload, UserRole, UserStatus } from '../types/user'
import { User, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export interface UserFormProps {
  onCancel: () => void
  onSave: (values: UserPayload) => Promise<void>
  isSaving?: boolean
  initialValues?: ManagedUser | null
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'Super Admin', label: 'Super Admin' },
  { value: 'IT Support', label: 'IT Support' },
]

const STATUS_OPTIONS: { value: UserStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

export const UserForm = ({
  onCancel,
  onSave,
  isSaving = false,
  initialValues,
}: UserFormProps) => {
  const { user: currentUser } = useAuth()
  const isSuperAdmin = Boolean(currentUser?.is_superuser || currentUser?.role === 'Super Admin')
  const [departments, setDepartments] = useState<DepartmentOption[]>([])

  useEffect(() => {
    async function loadDepts() {
      try {
        const list = await listDepartments()
        if (list && list.length > 0) {
          setDepartments(list)
        } else {
          setDepartments([{ id: 1, name: 'IT' }])
        }
      } catch {
        setDepartments([{ id: 1, name: 'IT' }])
      }
    }
    loadDepts()
  }, [])

  const deptOptions = useMemo(() => {
    if (departments.length === 0) {
      return [{ value: 'IT', label: 'IT' }]
    }
    const opts = departments.map((d) => ({
      value: d.name,
      label: d.name,
    }))
    if (!opts.some((o) => o.value === 'IT')) {
      opts.unshift({ value: 'IT', label: 'IT' })
    }
    return opts
  }, [departments])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<UserFormSchemaValues>({
    resolver: zodResolver(userSchema),
    values: {
      first_name: initialValues?.full_name || initialValues?.first_name || '',
      last_name: initialValues?.last_name ?? '',
      username: initialValues?.username ?? '',
      email: initialValues?.email ?? '',
      department_name: initialValues?.department_name ?? 'IT',
      role: (initialValues?.role as UserRole) ?? 'IT Support',
      status: (initialValues?.status as UserStatus) ?? 'ACTIVE',
      password: '',
      phone: '',
    },
  })

  const watchFullName = watch('first_name')
  const watchUsername = watch('username')

  // Auto suggest username & email on blur if creating a new user
  const handleNameBlur = () => {
    if (!initialValues && watchFullName && !watchUsername) {
      const parts = watchFullName.trim().split(/\s+/)
      let suggested = ''
      if (parts.length >= 2) {
        suggested = `${parts[0].toLowerCase()}.${parts[parts.length - 1].toLowerCase()}`
      } else {
        suggested = parts[0].toLowerCase()
      }
      setValue('username', suggested, { shouldValidate: true })
      if (!watch('email')) {
        setValue('email', `${suggested}@nrb.gov.np`, { shouldValidate: true })
      }
    }
  }

  const onSubmit = (values: UserFormSchemaValues) => {
    if (!initialValues && (!values.password || values.password.trim() === '')) {
      setError('password', {
        type: 'manual',
        message: 'Password is required when creating a new user (at least 8 characters).',
      })
      return
    }

    const selectedDept = departments.find((d) => d.name === values.department_name)
    const nameParts = values.first_name.trim().split(/\s+/)
    const firstName = nameParts[0] || values.first_name
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : ''

    const payload: UserPayload = {
      first_name: firstName,
      last_name: lastName,
      username: isSuperAdmin || !initialValues ? values.username : (initialValues.username || values.username),
      email: values.email,
      department_name: values.department_name || 'IT',
      department_id: selectedDept?.id ?? null,
      role: isSuperAdmin || !initialValues ? values.role : ((initialValues.role as UserRole) || 'IT Support'),
      status: isSuperAdmin || !initialValues ? values.status : ((initialValues.status as UserStatus) || 'ACTIVE'),
      password: values.password || undefined,
      phone: undefined,
    }
    return onSave(payload)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as any)} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
      {/* ── Section 1: User Identity & Profile ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <User className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              User Identity & Profile
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Account holder name, username, and department assignment</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            id="user-full-name"
            label="Full Name *"
            placeholder="Enter full name (e.g. Binayak Prajapati)"
            error={errors.first_name?.message}
            {...register('first_name')}
            onBlur={handleNameBlur}
          />
          <Input
            id="user-username"
            label="Username *"
            placeholder="Enter username (e.g. binayak.p)"
            error={errors.username?.message}
            disabled={!isSuperAdmin && Boolean(initialValues)}
            helperText={!isSuperAdmin && Boolean(initialValues) ? 'Username can only be modified by Super Admin' : undefined}
            {...register('username')}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            id="user-email"
            label="Email Address *"
            placeholder="e.g. admin@nrb.gov.np"
            type="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Select
            id="user-department"
            label="Department"
            options={deptOptions}
            placeholder="Select department"
            defaultValue="IT"
            error={errors.department_name?.message}
            {...register('department_name')}
          />
        </div>
      </div>

      {/* ── Section 2: Security & Permissions ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5850EC] dark:text-indigo-400 shadow-2xs">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Role & Credentials
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Access level, active state, and password security</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Select
            id="user-role"
            label="Role *"
            options={ROLE_OPTIONS}
            placeholder="Select role"
            error={errors.role?.message}
            disabled={!isSuperAdmin}
            helperText={!isSuperAdmin ? 'Role can only be modified by Super Admin' : undefined}
            {...register('role')}
          />
          <Select
            id="user-status"
            label="Account Status *"
            options={STATUS_OPTIONS}
            placeholder="Select status"
            error={errors.status?.message}
            disabled={!isSuperAdmin}
            helperText={!isSuperAdmin ? 'Account status can only be modified by Super Admin' : undefined}
            {...register('status')}
          />
        </div>

        <div>
          <Input
            id="user-password"
            label={initialValues ? 'New Password (Optional)' : 'Password *'}
            placeholder={initialValues ? 'Leave blank to keep unchanged' : 'Enter account password'}
            type="password"
            helperText={
              initialValues
                ? 'Leave blank to keep current password. Must be at least 8 characters if changing.'
                : 'Must be at least 8 characters, non-numeric, and not common (same as createsuperuser).'
            }
            error={errors.password?.message}
            {...register('password')}
          />
        </div>
      </div>

      {/* ── Modal Footer ── */}
      <div className="flex items-center justify-end gap-3.5 border-t border-gray-100 dark:border-[#27272a] pt-6">
        <Button variant="outline" size="md" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          id="modal-user-save"
          variant="primary"
          size="md"
          type="submit"
          isLoading={isSaving}
          className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 cursor-pointer font-bold"
        >
          {isSaving ? 'Saving…' : initialValues ? 'Update User' : 'Save User'}
        </Button>
      </div>
    </form>
  )
}
