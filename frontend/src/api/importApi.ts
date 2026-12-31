import { axiosClient } from './axiosClient'

export interface ImportResult {
  success: boolean
  message: string
  created_count: number
  updated_count: number
  total_processed: number
  errors?: string[]
}

export const importApi = {
  importComputers: async (file: File): Promise<ImportResult> => {
    const formData = new FormData()
    formData.append('file', file)
    const res = await axiosClient.post<ImportResult>('/computers/import-excel/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 180000, // 3 minutes for large spreadsheet bulk processing
    })
    return res.data
  },

  importPrinters: async (file: File): Promise<ImportResult> => {
    const formData = new FormData()
    formData.append('file', file)
    const res = await axiosClient.post<ImportResult>('/printers/import-excel/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 180000, // 3 minutes for large spreadsheet bulk processing
    })
    return res.data
  },
}
