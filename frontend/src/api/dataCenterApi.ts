import { createRecord, listRecords, type ApiRecord } from './systemsApiUtils'

export type DataCenterRecord = ApiRecord & {
  name: string
  location: string
}

export const dataCenterApi = {
  list: () => listRecords<DataCenterRecord>('/data-centers/'),
  create: (payload: { name: string; location: string }) =>
    createRecord<DataCenterRecord>('/data-centers/', payload),
}
