export type UserRole = 'Super Admin' | 'IT Support'

export type UserStatus = 'ACTIVE' | 'INACTIVE'

export interface ManagedUser {
  id: number | string
  username: string
  first_name: string
  last_name: string
  full_name?: string
  email: string
  department_id?: number | string | null
  department_name: string
  role: UserRole
  last_login?: string | null
  status: UserStatus
  phone?: string | null
  created_at?: string
  initials?: string
  avatar_color?: string
}

export interface UserFormValues {
  first_name: string
  last_name: string
  username: string
  email: string
  department_id?: number | string | null
  department_name?: string
  role: UserRole
  status: UserStatus
  password?: string
  phone?: string
}

export interface UserPayload {
  first_name: string
  last_name: string
  username: string
  email: string
  department_id?: number | string | null
  department_name?: string
  role: UserRole
  status: UserStatus
  password?: string
  phone?: string
}
