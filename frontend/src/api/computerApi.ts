import { axiosClient } from "./axiosClient"

export interface ComputerPayload {
  department_id?: number | null
  ims_code?: string | null
  model_id?: number | null
  serial_no?: string | null
  processor: string
  ram: string
  storage_type: string
  storage_capacity: string
  ip_address?: string | null
  operating_system: string
  host_name?: string | null
  hotfix_id?: string | null
  hotfix_date?: string | null
  purchase_date?: string | null
  warranty_end_date?: string | null
  status?: string
  fiscal_year?: string | null
  vendor_name?: string | null
  contact_person?: string | null
  office_address?: string | null
  phone?: string | null
  vendor_email?: string | null
  installed_applications?: string | null
  antivirus?: string | null
  domain?: string | null
  security_hardening?: string | null
}

export interface ComputerFilterParams {
  search?: string
  department?: string | number
  brand?: string | number
  model?: string | number
  status?: string
  ram?: string
  storage_type?: string
  operating_system?: string
  processor?: string
}

export async function list(params?: ComputerFilterParams) {
  return axiosClient.get('/computers/', { params }).then((res) => {
    return (Array.isArray(res.data) ? res.data : []).filter(
      (item: any) => !item.is_deleted && !item.isDeleted
    )
  })
}

export async function retrieve(id: number | string) {
  return axiosClient.get(`/computers/${id}/`).then((res) => res.data)
}

export async function create(payload: ComputerPayload) {
  return axiosClient.post('/computers/', payload).then((res) => res.data)
}

export async function update(id: number | string, payload: Partial<ComputerPayload>) {
  return axiosClient.patch(`/computers/${id}/`, payload).then((res) => res.data)
}

export async function remove(id: number | string) {
  return axiosClient.delete(`/computers/${id}/`).then((res) => res.data)
}

export const computerApi = {
  list,
  retrieve,
  create,
  update,
  remove,
}
