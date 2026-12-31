import { axiosClient } from './axiosClient'

export interface SystemIndicator {
  name: string
  current_value: number | string
  previous_month: number | string
  status: string
  remarks: string
}

export interface SystemsSummary {
  indicators: SystemIndicator[]
  updated_at: string
}

export const systemDashboardApi = {
  summary: () => axiosClient.get<SystemsSummary>('/dashboard/systems-summary/').then(({ data }) => data),
}