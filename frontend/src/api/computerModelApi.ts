import { axiosClient } from './axiosClient'

export interface ComputerModelOption {
  id: number
  name: string
  brand: { id: number; name: string }
  computer_type: string
}

export async function listComputerModels(params?: Record<string, any>): Promise<ComputerModelOption[]> {
  return axiosClient.get('/computer-models/', { params }).then((res) => {
    return (Array.isArray(res.data) ? res.data : []).filter((item: any) => !item.is_deleted && !item.isDeleted)
  })
}

export async function createComputerModel(data: {
  brand_id: number
  name: string
  computer_type: string
  status?: string
}): Promise<ComputerModelOption> {
  return axiosClient.post('/computer-models/', data).then((res) => res.data)
}

export async function updateComputerModel(id: number | string, data: {
  brand_id?: number
  name?: string
  computer_type?: string
  status?: string
}): Promise<ComputerModelOption> {
  return axiosClient.patch(`/computer-models/${id}/`, data).then((res) => res.data)
}

export async function deleteComputerModel(id: number | string): Promise<void> {
  return axiosClient.delete(`/computer-models/${id}/`).then((res) => res.data)
}

export const computerModelApi = {
  listComputerModels,
  createComputerModel,
  updateComputerModel,
  deleteComputerModel,
}
