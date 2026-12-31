import { axiosClient } from './axiosClient'

export interface PrinterModelPayload {
  brand_id: number
  name: string
  printer_type: string
}

export async function listPrinterModels() {
  return axiosClient.get('/printer-models/').then((res) => {
    return res.data.filter((item: any) => !item.is_deleted && !item.isDeleted)
  })
}

export async function createPrinterModel(payload: PrinterModelPayload) {
  return axiosClient.post('/printer-models/', payload).then((res) => res.data)
}

export const printerModelApi = {
  listPrinterModels,
  createPrinterModel,
}
