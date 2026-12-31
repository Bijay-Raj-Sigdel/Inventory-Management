import axios from 'axios'
import { API_BASE_URL } from './axiosClient'
import type { DepartmentOption } from './dropdownApi'

export interface PublicDevice {
  id: number
  device_type: string
  host_name: string
  ims_code: string
  model_name: string
  brand_name: string
  computer_type?: string
  department_id?: number | null
  department_name?: string
  ip_address?: string
  operating_system?: string
  processor?: string
  ram?: string
  storage_capacity?: string
  serial_no?: string
}

export interface IssueReportPayload {
  computer_id?: number | null
  host_name?: string
  ims_code?: string
  reporter_name: string
  staff_code?: string
  reporter_phone?: string
  reporter_email?: string
  department_id?: number | null
  issue_category: string
  urgency: string
  description: string
}

export interface IssueReportResponse {
  message: string
  log_id: string
  id: number
  log_date: string
  resolution_status: string
}

export interface TrackIssuePayload {
  staff_code?: string
  name?: string
  phone?: string
}

export interface TrackedLog {
  id: number
  log_id?: string | null
  staff_code?: string | null
  staff_name?: string | null
  reporter_name?: string | null
  department_name?: string | null
  log_date: string
  host_name: string | null
  ip_address: string | null
  log_type: string
  description: string
  resolution_status: 'RESOLVED' | 'UNRESOLVED' | 'IN_PROGRESS' | 'REFERRED_TO_DISPOSAL' | string
  /** Admin or IT staff name — populated for In Progress / Resolved */
  resolver_name?: string | null
}

export interface StaffLookupResponse {
  found: boolean
  staff_code?: string | null
  reporter_name?: string | null
  department_id?: number | null
  department_name?: string | null
  phone?: string | null
  email?: string | null
}

// Unauthenticated instance (does not attach tokens or trigger auth redirect on 401)
const publicAxios = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

export const publicApi = {
  /**
   * Search or list devices by hostname, IMS code, serial, or IP
   */
  async getDevices(query?: string): Promise<PublicDevice[]> {
    const params: Record<string, string> = {}
    if (query) {
      params.q = query
    }
    const response = await publicAxios.get<PublicDevice[]>('/public/devices/', { params })
    return response.data
  },

  /**
   * List departments for the report form
   */
  async getDepartments(): Promise<DepartmentOption[]> {
    const response = await publicAxios.get<DepartmentOption[]>('/public/departments/')
    return response.data
  },

  /**
   * Submit an issue report without logging in
   */
  async reportIssue(payload: IssueReportPayload): Promise<IssueReportResponse> {
    const response = await publicAxios.post<IssueReportResponse>('/public/report-issue/', payload)
    return response.data
  },

  /**
   * Track issue logs by reporter name and phone (unauthenticated)
   */
  async trackIssue(payload: TrackIssuePayload): Promise<TrackedLog[]> {
    const response = await publicAxios.post<TrackedLog[]>('/public/track-issue/', payload)
    return Array.isArray(response.data) ? response.data : []
  },

  /**
   * Lookup previous reporter details by staff_code
   */
  async lookupStaff(staffCode: string): Promise<StaffLookupResponse> {
    const response = await publicAxios.get<StaffLookupResponse>('/public/staff-lookup/', {
      params: { staff_code: staffCode },
    })
    return response.data
  },
}
