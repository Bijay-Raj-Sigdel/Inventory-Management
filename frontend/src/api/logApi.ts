import { axiosClient } from './axiosClient'
import type { ComputerLog, LogPayload, LogStats } from '../types/log'

export interface LogFilterParams {
  search?: string
  department?: string | number
  log_type?: string
  resolution_status?: string
  computer?: string | number
  tab?: string
  [key: string]: any
}

export const logApi = {
  list: async (params?: LogFilterParams): Promise<ComputerLog[]> => {
    const { data } = await axiosClient.get<ComputerLog[]>('/logs/', { params })
    return Array.isArray(data) ? data : []
  },

  get: async (id: number | string): Promise<ComputerLog> => {
    const { data } = await axiosClient.get<ComputerLog>(`/logs/${id}/`)
    return data
  },

  create: async (payload: LogPayload): Promise<ComputerLog> => {
    const { data } = await axiosClient.post<ComputerLog>('/logs/', payload)
    return data
  },

  update: async (id: number | string, payload: Partial<LogPayload>): Promise<ComputerLog> => {
    const { data } = await axiosClient.patch<ComputerLog>(`/logs/${id}/`, payload)
    return data
  },

  remove: async (id: number | string): Promise<void> => {
    await axiosClient.delete(`/logs/${id}/`)
  },

  bulkDelete: async (ids: (number | string)[]): Promise<void> => {
    await axiosClient.post('/logs/bulk_delete/', { ids })
  },

  getStats: async (): Promise<LogStats> => {
    const { data } = await axiosClient.get<LogStats>('/logs/stats/')
    return data
  },
}
