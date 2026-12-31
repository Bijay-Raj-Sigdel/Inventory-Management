export type LogType = 'UPDATE' | 'ERROR' | 'MAINTENANCE' | 'ASSIGNMENT' | 'SECURITY' | 'OTHER'

export type LogStatus = 'RESOLVED' | 'UNRESOLVED' | 'IN_PROGRESS' | 'REFERRED_TO_DISPOSAL'

export interface ComputerLog {
  id: number
  log_id?: string | null
  computer?: {
    id: number
    ims_code?: string | null
    host_name?: string | null
    serial_no?: string | null
    processor?: string
    ram?: string
    storage_capacity?: string
    operating_system?: string
    ip_address?: string | null
    status?: string
    department?: {
      id: number
      name: string
    } | null
    model?: {
      id: number
      name: string
      brand?: {
        id: number
        name: string
      } | null
    } | null
  } | null
  computer_id?: number | null
  computer_ims?: string | null
  display_ims?: string
  log_type: LogType
  description: string
  authorized_by?: string | null
  authorized_by_initials?: string
  performer_role?: string | null
  assigned_user?: string | null
  staff_code?: string | null
  department?: {
    id: number
    name: string
  } | null
  department_id?: number | null
  ip_address?: string | null
  action_source?: string | null
  start_time?: string | null
  end_time?: string | null
  log_date: string
  log_date_formatted?: string
  resolution_status: LogStatus
  action_taken?: string | null
  created_at?: string
  updated_at?: string
}

export interface LogPayload {
  log_id?: string | null
  computer_id?: number | null
  computer_ims?: string | null
  log_type: LogType
  description: string
  authorized_by?: string | null
  performer_role?: string | null
  assigned_user?: string | null
  staff_code?: string | null
  department_id?: number | null
  ip_address?: string | null
  action_source?: string | null
  start_time?: string | null
  end_time?: string | null
  log_date?: string | null
  resolution_status?: LogStatus
  action_taken?: string | null
}

export interface LogStats {
  total_logs: number
  critical_errors: number
  unresolved_issues: number
  maintenance_count: number
  update_count: number
  assignment_count: number
  uptime_goal: string
  uptime_percentage: number
}
