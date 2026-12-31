import { createRecord, listRecords, type ApiRecord } from './systemsApiUtils'

export type StaffRecord = ApiRecord & {
  department: number
  staff_code: string
  name: string
  role: string
}

export type StaffPayload = {
  department: number
  staff_code: string
  name: string
  role: string
}

export const staffApi = {
  list: () => listRecords<StaffRecord>('/staffs/'),
  create: (payload: StaffPayload) => createRecord<StaffRecord>('/staffs/', payload),
}
