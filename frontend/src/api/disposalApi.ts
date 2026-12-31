import { axiosClient } from './axiosClient'

export interface DisposalPayload {
  asset_type: string
  computer_id?: number | null
  printer_id?: number | null
  department_id?: number | null
  asset_ims_code?: string | null
  asset_serial_no?: string | null
  asset_name?: string | null
  disposal_method: string
  disposal_reason: string
  disposal_date: string
  approved_by?: string | null
  approval_reference_no?: string | null
  salvage_value?: number | string
  data_sanitized?: boolean
  sanitization_method?: string
  sanitized_by?: string | null
  certificate_no?: string | null
  notes?: string | null
}

export async function list() {
  return axiosClient.get('/disposals/').then((res) => res.data)
}

export async function retrieve(id: number | string) {
  return axiosClient.get(`/disposals/${id}/`).then((res) => res.data)
}

export async function create(payload: DisposalPayload) {
  return axiosClient.post('/disposals/', payload).then((res) => res.data)
}

export async function update(id: number | string, payload: Partial<DisposalPayload>) {
  return axiosClient.patch(`/disposals/${id}/`, payload).then((res) => res.data)
}

export async function remove(id: number | string) {
  return axiosClient.delete(`/disposals/${id}/`).then((res) => res.data)
}

export const disposalApi = {
  list,
  retrieve,
  create,
  update,
  remove,
}
