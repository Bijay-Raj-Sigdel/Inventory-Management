import { createRecord, listRecords, updateRecord, type ApiRecord } from './systemsApiUtils'

export type ServerRecord = ApiRecord & {
  edited_at?: string | null
  edited_by?: string | null
  ims_code?: string
  name?: string
  department?: number | string
  vendor?: number | string | null
  hosting_type?: string
  server_type?: string
  provider?: string | null
  region?: string | null
  operating_system?: string
  environment?: string
  ownership_type?: string
  status?: string
}

export type ServerPayload = {
  ims_code: string
  name: string
  department: number
  vendor?: number | null
  hosting_type: string
  server_type: string
  provider?: string | null
  region?: string | null
  operating_system: string
  environment: string
  ownership_type: string
  status: string
}

export const serverApi = {
  list: () => listRecords<ServerRecord>('/servers/'),
  create: (payload: ServerPayload) => createRecord<ServerRecord>('/servers/', payload),
  update: (id: number | string, payload: ServerPayload) => updateRecord<ServerRecord>('/servers/', id, payload),
}
