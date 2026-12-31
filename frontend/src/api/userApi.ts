import { axiosClient } from './axiosClient'
import type { ManagedUser, UserPayload } from '../types/user'

const STORAGE_KEY = 'nrb_managed_users_v11'

const AVATAR_COLOR_PALETTES = [
  'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300',
  'bg-orange-100 dark:bg-orange-950/80 text-orange-700 dark:text-orange-300',
  'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300',
  'bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300',
  'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300',
  'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300',
  'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300',
  'bg-violet-100 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300',
  'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300',
  'bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300',
]

export function computeInitials(firstName: string, lastName: string, username: string): string {
  if (firstName && lastName) {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }
  if (firstName) {
    return firstName.slice(0, 2).toUpperCase()
  }
  if (username) {
    return username.slice(0, 2).toUpperCase()
  }
  return 'US'
}

export function pickAvatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const index = Math.abs(hash) % AVATAR_COLOR_PALETTES.length
  return AVATAR_COLOR_PALETTES[index]
}

function getStoredUsers(): ManagedUser[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed
      }
    }
  } catch (e) {
    console.error('Error reading managed users from localStorage', e)
  }
  return []
}

function saveStoredUsers(users: ManagedUser[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(users))
  } catch (e) {
    console.error('Error saving managed users to localStorage', e)
  }
}

export const userService = {
  list: async (): Promise<ManagedUser[]> => {
    try {
      const { data } = await axiosClient.get<any[]>('/users/')
      if (Array.isArray(data)) {
        const mapped: ManagedUser[] = data.map((u: any, idx: number) => {
          const first_name = u.first_name || (u.username ? u.username.charAt(0).toUpperCase() + u.username.slice(1) : 'User')
          const last_name = u.last_name || ''
          const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ') || first_name
          const initials = computeInitials(first_name, last_name, u.username)
          const avatar_color = u.avatar_color || pickAvatarColor(fullName || String(idx))
          
          return {
            id: u.id,
            username: u.username,
            first_name: u.first_name || first_name,
            last_name: u.last_name || '',
            full_name: fullName,
            email: u.email || `${u.username}@nrb.gov.np`,
            department_name: u.department_name || (u.department?.name ?? 'IT'),
            department_id: u.department_id || u.department?.id || null,
            role: u.role === 'Super Admin' || u.is_superuser ? 'Super Admin' : 'IT Support',
            last_login: u.last_login_formatted || (u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'),
            status: u.is_active === false || u.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
            phone: u.phone || null,
            initials,
            avatar_color,
          }
        })
        saveStoredUsers(mapped)
        return mapped
      }
    } catch {
      // Backend not running or error - fallback to local storage
    }
    return getStoredUsers()
  },

  create: async (payload: UserPayload): Promise<ManagedUser> => {
    const now = new Date()
    const currentTimeFormatted = `Today, ${now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })}`

    try {
      const { data } = await axiosClient.post<any>('/users/', {
        username: payload.username,
        first_name: payload.first_name,
        last_name: payload.last_name,
        email: payload.email,
        department_name: payload.department_name || 'IT',
        department_id: payload.department_id,
        role: payload.role,
        status: payload.status,
        password: payload.password,
        phone: payload.phone,
      })

      const first_name = data.first_name || payload.first_name
      const last_name = data.last_name || payload.last_name
      const createdFullName = [first_name, last_name].filter(Boolean).join(' ') || first_name
      const username = data.username || payload.username

      const createdUser: ManagedUser = {
        id: data.id,
        username,
        first_name,
        last_name,
        full_name: createdFullName,
        email: data.email || payload.email,
        department_name: data.department_name || payload.department_name || 'IT',
        department_id: payload.department_id,
        role: data.role || payload.role,
        last_login: data.last_login_formatted || currentTimeFormatted,
        status: data.is_active === false || data.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        phone: payload.phone,
        initials: computeInitials(first_name, last_name, username),
        avatar_color: pickAvatarColor(createdFullName || username),
      }

      const current = getStoredUsers()
      saveStoredUsers([createdUser, ...current])
      return createdUser
    } catch (e: any) {
      console.error('Failed to create user in backend', e)
      throw e
    }
  },

  update: async (id: number | string, payload: Partial<UserPayload>): Promise<ManagedUser> => {
    try {
      const updateData: any = {
        ...payload,
      }
      if (!updateData.password) {
        delete updateData.password
      }

      const { data } = await axiosClient.patch<any>(`/users/${id}/`, updateData)

      const first_name = data?.first_name ?? payload.first_name ?? ''
      const last_name = data?.last_name ?? payload.last_name ?? ''
      const fullName = [first_name, last_name].filter(Boolean).join(' ') || first_name
      const username = data?.username ?? payload.username ?? ''
      const initials = computeInitials(first_name, last_name, username)
      const avatar_color = pickAvatarColor(fullName || username)

      const updatedUser: ManagedUser = {
        id: data?.id ?? id,
        username,
        first_name,
        last_name,
        full_name: fullName,
        email: data?.email ?? payload.email ?? '',
        department_name: data?.department_name ?? payload.department_name ?? 'IT',
        department_id: payload.department_id ?? null,
        role: data?.role === 'Super Admin' || payload.role === 'Super Admin' ? 'Super Admin' : 'IT Support',
        last_login: data?.last_login_formatted ?? 'Today',
        status: data?.is_active === false || data?.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        phone: payload.phone,
        initials,
        avatar_color,
      }

      const current = getStoredUsers()
      const updated = current.map((user) => (String(user.id) === String(id) ? updatedUser : user))
      saveStoredUsers(updated)
      return updatedUser
    } catch (e: any) {
      console.error('Failed to update user in backend', e)
      throw e
    }
  },

  remove: async (id: number | string): Promise<void> => {
    try {
      await axiosClient.delete(`/users/${id}/`)
    } catch (e: any) {
      console.error('Failed to delete user in backend', e)
      throw e
    }

    const current = getStoredUsers()
    const filtered = current.filter((u) => String(u.id) !== String(id))
    saveStoredUsers(filtered)
  },

  bulkDelete: async (ids: (number | string)[]): Promise<void> => {
    try {
      await axiosClient.post('/users/bulk_delete/', { ids })
    } catch (e: any) {
      console.error('Failed to bulk delete users in backend', e)
      throw e
    }

    const set = new Set(ids.map((id) => String(id)))
    const current = getStoredUsers()
    const filtered = current.filter((u) => !set.has(String(u.id)))
    saveStoredUsers(filtered)
  },
}
