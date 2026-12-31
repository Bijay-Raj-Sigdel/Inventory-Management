/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useMemo } from 'react'
import {
  SlidersHorizontal,
  PlusCircle,
  Download,
  Pencil,
  Trash2,
  ArrowLeft,
  SearchX,
  Users as UsersIcon,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PATHS } from '../routes/paths'
import { userService } from '../api/userApi'
import { listDepartments, type DepartmentOption } from '../api/dropdownApi'
import type { ManagedUser, UserPayload } from '../types/user'
import { SearchInput } from '../components/SearchInput'
import { Button } from '../components/Button'
import { Pagination } from '../components/Pagination'
import { FilterPanel, type FilterTag } from '../components/FilterPanel'
import { Select } from '../components/Select'
import { Modal } from '../components/Modal'
import { UserForm } from './UserForm'
import { Header } from '../components/Header'
import { matchesDateFilter } from '../utils/dateFilter'
import { showErrorAlert, showSuccessAlert, showConfirmDialog } from '../utils/sweetalert'
import { useAuth } from '../context/AuthContext'

const ROWS_PER_PAGE = 8

function formatDisplayLastLogin(val?: string | null): string {
  if (!val || val.trim() === '' || val === 'null' || val === 'undefined') {
    return 'Never'
  }

  // Exact mockup static values
  if (
    val === 'Today, 10:45 AM' ||
    val === 'Yesterday, 4:20 PM' ||
    val === '2 days ago' ||
    val === '01 Oct 2023' ||
    val === '12 Sep 2023' ||
    val === '05 Sep 2023' ||
    val === '28 Aug 2023' ||
    val === '20 Aug 2023'
  ) {
    return val
  }

  // Try parsing date string
  try {
    const d = new Date(val)
    if (!isNaN(d.getTime())) {
      const now = new Date()
      const isSameDay =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()

      const yesterday = new Date(now)
      yesterday.setDate(now.getDate() - 1)
      const isYesterday =
        d.getFullYear() === yesterday.getFullYear() &&
        d.getMonth() === yesterday.getMonth() &&
        d.getDate() === yesterday.getDate()

      const timeStr = d.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })

      if (isSameDay) {
        return `Today, ${timeStr}`
      }
      if (isYesterday) {
        return `Yesterday, ${timeStr}`
      }

      const diffMs = now.getTime() - d.getTime()
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

      if (diffDays >= 2 && diffDays < 7) {
        return `${diffDays} days ago`
      }

      const day = String(d.getDate()).padStart(2, '0')
      const month = d.toLocaleString('en-US', { month: 'short' })
      const year = d.getFullYear()
      return `${day} ${month} ${year}`
    }
  } catch {
    // ignore parse error
  }
  return val
}

export default function UsersPage() {
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const isSuperAdmin = Boolean(currentUser?.is_superuser || currentUser?.role === 'Super Admin')

  /* Data & loading states */
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [departments, setDepartments] = useState<DepartmentOption[]>([])

  /* Header & time range state */
  const [timeRange, setTimeRange] = useState('All')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  /* Search & pagination */
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  /* Filter panel state */
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterRole, setFilterRole] = useState('')
  const [filterDepartment, setFilterDepartment] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  /* Modals */
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  /* Fetch users & departments */
  const fetchUsers = async () => {
    setIsLoading(true)
    try {
      const data = await userService.list()
      setUsers(data)
    } catch (err) {
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
    async function loadDepts() {
      try {
        const list = await listDepartments()
        if (list && list.length > 0) {
          setDepartments(list)
        }
      } catch {
        // ignore
      }
    }
    loadDepts()
  }, [])

  /* Filter counting and tags */
  const activeFilterCount =
    (filterRole ? 1 : 0) +
    (filterDepartment ? 1 : 0) +
    (filterStatus ? 1 : 0) +
    (timeRange !== 'All' ? 1 : 0) +
    (startDate || endDate ? 1 : 0)

  const handleClearAllFilters = () => {
    setFilterRole('')
    setFilterDepartment('')
    setFilterStatus('')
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
    if (filterRole) {
      tags.push({ key: 'role', label: `Role: ${filterRole}`, onRemove: () => setFilterRole('') })
    }
    if (filterDepartment) {
      tags.push({ key: 'dept', label: `Dept: ${filterDepartment}`, onRemove: () => setFilterDepartment('') })
    }
    if (filterStatus) {
      tags.push({ key: 'status', label: `Status: ${filterStatus}`, onRemove: () => setFilterStatus('') })
    }
    return tags
  }, [filterRole, filterDepartment, filterStatus, timeRange, startDate, endDate])

  /* Filtered users */
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // Date filter
      if (!matchesDateFilter([u.last_login, u.created_at, (u as any).date_joined], timeRange, startDate, endDate)) {
        return false
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const fullName = (u.full_name || `${u.first_name} ${u.last_name}`).toLowerCase()
        const matchName = fullName.includes(q)
        const matchEmail = (u.email || '').toLowerCase().includes(q)
        const matchUsername = (u.username || '').toLowerCase().includes(q)
        const matchDept = (u.department_name || '').toLowerCase().includes(q)
        const matchRole = (u.role || '').toLowerCase().includes(q)
        if (!matchName && !matchEmail && !matchUsername && !matchDept && !matchRole) {
          return false
        }
      }

      if (filterRole && u.role !== filterRole) {
        return false
      }

      if (filterDepartment && u.department_name !== filterDepartment) {
        return false
      }

      if (filterStatus && u.status !== filterStatus) {
        return false
      }

      return true
    })
  }, [users, searchQuery, filterRole, filterDepartment, filterStatus, timeRange, startDate, endDate])

  /* Pagination calculations */
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ROWS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * ROWS_PER_PAGE,
    safePage * ROWS_PER_PAGE
  )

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

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, filterRole, filterDepartment, filterStatus])

  /* Helper to format API error messages */
  const formatApiError = (err: any, fallback: string): string => {
    if (err?.response?.data) {
      const data = err.response.data
      if (typeof data === 'string') return data
      if (data.detail) return String(data.detail)
      if (data.error) return String(data.error)
      const errorKeys = Object.keys(data)
      if (errorKeys.length > 0) {
        const firstKey = errorKeys[0]
        const val = data[firstKey]
        const message = Array.isArray(val) ? val[0] : val
        return `${firstKey.charAt(0).toUpperCase() + firstKey.slice(1)}: ${message}`
      }
    }
    return err?.message || fallback
  }

  /* CRUD Handlers */
  const handleCreateUser = async (values: UserPayload) => {
    setIsSaving(true)
    try {
      const created = await userService.create(values)
      await fetchUsers()
      showSuccessAlert('Success!', `User "${created.full_name || created.first_name}" created successfully.`)
      setIsAddModalOpen(false)
    } catch (err: any) {
      showErrorAlert('Error', formatApiError(err, 'Failed to create user.'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateUser = async (values: UserPayload) => {
    if (!editingUser) return
    setIsSaving(true)
    try {
      const updated = await userService.update(editingUser.id, values)
      await fetchUsers()
      showSuccessAlert('Updated!', `User "${updated.full_name || updated.first_name}" updated successfully.`)
      setEditingUser(null)
    } catch (err: any) {
      showErrorAlert('Update Failed', formatApiError(err, 'Failed to update user.'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteUser = async (user: ManagedUser) => {
    const fullName = user.full_name || `${user.first_name} ${user.last_name}`
    const confirmed = await showConfirmDialog({
      title: 'Delete User?',
      text: `"${fullName}" (${user.email}) will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return

    try {
      await userService.remove(user.id)
      await fetchUsers()
      showSuccessAlert('Deleted!', `User "${fullName}" has been permanently deleted from database.`)
    } catch {
      showErrorAlert('Delete Failed', 'Failed to delete user from database.')
    }
  }

  /* Export CSV */
  const handleExportCSV = () => {
    const headers = ['S.N.', 'User Name', 'Username', 'Department', 'Role', 'Email', 'Last Login', 'Status', 'Phone']
    const csvRows = filteredUsers.map((u, i) => [
      i + 1,
      `"${u.full_name || `${u.first_name} ${u.last_name}`}"`,
      `"${u.username}"`,
      `"${u.department_name || 'IT Department'}"`,
      `"${u.role}"`,
      `"${u.email}"`,
      `"${formatDisplayLastLogin(u.last_login)}"`,
      `"${u.status}"`,
      `"${u.phone || ''}"`,
    ])

    const csvContent = [headers.join(','), ...csvRows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `user_management_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }


  return (
    <div className="space-y-6">
      {/* ── Top Header ── */}
      <div>
        <button
          type="button"
          onClick={() => navigate(PATHS.DASHBOARD)}
          className="group mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED] dark:text-zinc-400 transition-colors hover:text-[#6D28D9] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
          <span>Back to Dashboard</span>
        </button>
        <Header
          title="User Management"
          subtitle="Manage system operators, assign department privileges, and monitor account logins."
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
          startDate={startDate}
          endDate={endDate}
          onDateRangeChange={(s, e) => {
            setStartDate(s)
            setEndDate(e)
          }}
        />
      </div>

      {/* ── Toolbar: Search, Filters, Add New, Export ── */}
      <div className="flex flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* Search input */}
          <SearchInput
            id="user-search"
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {/* Filters Toggle */}
          <Button
            variant={activeFilterCount > 0 ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className="cursor-pointer"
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
          {/* Add New Button (Super Admin only) */}
          {isSuperAdmin && (
            <Button
              id="user-add-new"
              variant="outline"
              size="sm"
              onClick={() => setIsAddModalOpen(true)}
              className="cursor-pointer border-purple-200 dark:border-zinc-700 text-[#7C3AED] dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40"
            >
              <PlusCircle className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
              <span>Add New</span>
            </Button>
          )}

          {/* Export Button (solid purple) */}
          <Button
            id="user-export"
            variant="primary"
            size="sm"
            onClick={handleExportCSV}
            className="cursor-pointer bg-[#5850EC] hover:bg-[#4F46E5] text-white"
          >
            <Download className="h-4 w-4" />
            <span>Export</span>
          </Button>
        </div>
      </div>

      {/* ── Collapsible Filter Panel ── */}
      <FilterPanel
        isOpen={isFilterOpen}
        activeCount={activeFilterCount}
        onClearAll={handleClearAllFilters}
        filterTags={filterTags}
      >
        <Select
          label="Role"
          placeholder="All Roles"
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          options={[
            { value: 'Super Admin', label: 'Super Admin' },
            { value: 'IT Support', label: 'IT Support' },
          ]}
        />
        <Select
          label="Department"
          placeholder="All Departments"
          value={filterDepartment}
          onChange={(e) => setFilterDepartment(e.target.value)}
          options={[
            { value: 'IT', label: 'IT' },
            ...departments.filter((d) => d.name !== 'IT').map((d) => ({ value: d.name, label: d.name })),
          ]}
        />
        <Select
          label="Status"
          placeholder="All Statuses"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'INACTIVE', label: 'Inactive' },
          ]}
        />
      </FilterPanel>

      {/* ── User Management Table ── */}
      <div className="overflow-x-auto rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] shadow-2xs">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-100 dark:border-[#27272a] bg-transparent">
              {/* S.N. Column matching other pages */}
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 w-16">
                S.N.
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                USER NAME
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                DEPARTMENT
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                ROLE
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                EMAIL
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                LAST LOGIN
              </th>
              <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                STATUS
              </th>
              <th className="px-4 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                ACTIONS
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-50 dark:divide-[#1f1f23]">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-14 text-center text-sm text-gray-400 dark:text-zinc-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#7C3AED] border-t-transparent dark:border-white dark:border-t-transparent" />
                    <span>Loading users…</span>
                  </div>
                </td>
              </tr>
            ) : paginatedUsers.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 text-center text-sm text-gray-500 dark:text-zinc-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <SearchX className="h-8 w-8 text-gray-300 dark:text-zinc-600" />
                    <p className="font-semibold text-gray-700 dark:text-zinc-300">No users found</p>
                    <p className="text-xs text-gray-400 dark:text-zinc-500">
                      Try adjusting your search terms or filters
                    </p>
                    {(searchQuery || activeFilterCount > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('')
                          handleClearAllFilters()
                        }}
                        className="mt-1 text-xs font-medium text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 underline cursor-pointer"
                      >
                        Clear search and filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              paginatedUsers.map((user, index) => {
                const serialNumber = (safePage - 1) * ROWS_PER_PAGE + index + 1
                const fullName = user.full_name || `${user.first_name} ${user.last_name}`
                const initials = user.initials || `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.toUpperCase()
                const avatarColor =
                  user.avatar_color ||
                  'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300'
                const displayLastLogin = formatDisplayLastLogin(user.last_login)

                return (
                  <tr
                    key={user.id}
                    className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors duration-150"
                  >
                    {/* S.N. */}
                    <td className="px-4 py-4 text-xs font-medium text-gray-500 dark:text-zinc-400">
                      {serialNumber}
                    </td>

                    {/* USER NAME with Avatar Badge */}
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-2xs ${avatarColor}`}
                        >
                          {initials}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-gray-900 dark:text-white">
                            {fullName}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-zinc-400 font-mono">
                            @{user.username}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* DEPARTMENT (IT clean single text) */}
                    <td className="px-4 py-4">
                      <span className="text-sm font-medium text-gray-700 dark:text-zinc-300">
                        {user.department_name || 'IT'}
                      </span>
                    </td>

                    {/* ROLE */}
                    <td className="px-4 py-4">
                      <span className="text-sm font-bold text-gray-900 dark:text-white">
                        {user.role}
                      </span>
                    </td>

                    {/* EMAIL */}
                    <td className="px-4 py-4">
                      <span className="text-sm text-gray-600 dark:text-zinc-400 font-normal">
                        {user.email}
                      </span>
                    </td>

                    {/* LAST LOGIN */}
                    <td className="px-4 py-4">
                      <span className="text-sm text-gray-600 dark:text-zinc-400">
                        {displayLastLogin}
                      </span>
                    </td>

                    {/* STATUS */}
                    <td className="px-4 py-4">
                      {user.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/40 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-red-50 dark:bg-rose-950/60 dark:border dark:border-rose-800/40 px-3 py-1 text-xs font-medium text-rose-500 dark:text-rose-400">
                          Inactive
                        </span>
                      )}
                    </td>

                    {/* ACTIONS */}
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Edit User: Super Admin can edit any user, IT Support can edit only their own profile */}
                        {(isSuperAdmin || (currentUser && String(currentUser.id) === String(user.id))) && (
                          <button
                            type="button"
                            onClick={() => setEditingUser(user)}
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
                            title="Edit User"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {/* Delete User: Super Admin only */}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
                            title="Delete User"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>

        {/* ── Pagination ── */}
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          pageNumbers={pageNumbers}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* ── Add User Modal ── */}
      {isAddModalOpen && (
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Add New User"
          icon={UsersIcon}
          maxWidth="max-w-4xl"
        >
          <UserForm
            onCancel={() => setIsAddModalOpen(false)}
            onSave={handleCreateUser}
            isSaving={isSaving}
          />
        </Modal>
      )}

      {/* ── Edit User Modal ── */}
      {!!editingUser && (
        <Modal
          isOpen={!!editingUser}
          onClose={() => setEditingUser(null)}
          title="Edit User"
          icon={UsersIcon}
          maxWidth="max-w-4xl"
        >
          <UserForm
            onCancel={() => setEditingUser(null)}
            onSave={handleUpdateUser}
            isSaving={isSaving}
            initialValues={editingUser}
          />
        </Modal>
      )}
    </div>
  )
}
