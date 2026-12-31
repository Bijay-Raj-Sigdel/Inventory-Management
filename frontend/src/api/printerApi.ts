import { axiosClient } from './axiosClient'

export interface PrinterPayload {
  department_id?: number | null
  ims_code?: string | null
  printer_name: string
  model_id?: number | null
  serial_no?: string | null
  ip_address?: string | null
  printer_function?: string | null
  purchase_date?: string | null
  warranty_end_date?: string | null
  status?: string
  fiscal_year?: string | null
  vendor_name?: string | null
  contact_person?: string | null
  office_address?: string | null
  phone?: string | null
  vendor_email?: string | null
  host_name?: string | null
  domain?: string | null
}

export interface PrinterFilterParams {
  search?: string
  department?: string | number
  brand?: string | number
  model?: string | number
  status?: string
  printer_function?: string
}

export async function list(params?: PrinterFilterParams) {
  return axiosClient.get('/printers/', { params }).then((res) => {
    return (Array.isArray(res.data) ? res.data : []).filter(
      (item: any) => !item.is_deleted && !item.isDeleted
    )
  })
}

export async function retrieve(id: number | string) {
  return axiosClient.get(`/printers/${id}/`).then((res) => res.data)
}

export async function create(payload: PrinterPayload) {
  return axiosClient.post('/printers/', payload).then((res) => res.data)
}

export async function update(id: number | string, payload: Partial<PrinterPayload>) {
  return axiosClient.patch(`/printers/${id}/`, payload).then((res) => res.data)
}

export async function remove(id: number | string) {
  return axiosClient.delete(`/printers/${id}/`).then((res) => res.data)
}

export const printerApi = {
  list,
  retrieve,
  create,
  update,
  remove,
}
