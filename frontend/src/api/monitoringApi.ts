import { createRecord, listRecords, type ApiRecord } from './systemsApiUtils'

export type ResourceSnapshot = ApiRecord & {
  server?: number | string | null
  computer?: number | string | null
  collected_at?: string
  physical_disk_bytes?: number
  mounted_total_bytes?: number
  mounted_used_bytes?: number
  ram_total_mb?: number
  ram_used_mb?: number
  storage_utilization_pct?: number | null
  ram_utilization_pct?: number | null
  free_storage_gb?: number | null
}

export type ResourceSnapshotPayload = {
  server?: number | null
  computer?: number | null
  collected_at: string
  physical_disk_bytes: number
  mounted_total_bytes: number
  mounted_used_bytes: number
  ram_total_mb: number
  ram_used_mb: number
}

export const monitoringApi = {
  list: () => listRecords<ResourceSnapshot>('/resource-snapshots/'),
  create: (payload: ResourceSnapshotPayload) =>
    createRecord<ResourceSnapshot>('/resource-snapshots/', payload),
}
