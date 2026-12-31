import { createRecord, listRecords, updateRecord, type ApiRecord } from './systemsApiUtils'

export type ApplicationRecord = ApiRecord & {
  edited_at?: string | null
  edited_by?: string | null
  name?: string
  business_criticality?: string
  rpo_requirement_min?: number
  rto_requirement_min?: number
  application_code?: string | null
  business_function?: string | null
  application_owner?: string | null
  technical_focal_person?: string | null
  environment?: string | null
  server_name?: string | null
  hostname?: string | null
  vm_name?: string | null
  vm_host?: string | null
  operating_system?: string | null
  os_version?: string | null
  primary_dc?: string | null
  dr_site?: string | null
  internal_ip?: string | null
  public_ip?: string | null
  cpu_vcpu?: string | null
  total_ram_gb?: number | null
  total_storage_gb?: number | null
  used_storage_gb?: number | null
  free_storage_gb?: number | null
  storage_utilization_pct?: number | null
  database_type?: string | null
  application_version?: string | null
  dependencies?: string | null
  fallback_system?: string | null
  vendor_name?: string | null
  support_contract_expiry?: string | null
  production_go_live_date?: string | null
  last_review_date?: string | null
  system_status?: string | null
  remarks?: string | null
}

export type ApplicationPayload = {
  name: string
  business_criticality: string
  rpo_requirement_min?: number
  rto_requirement_min?: number
  application_code?: string | null
  business_function?: string | null
  application_owner?: string | null
  technical_focal_person?: string | null
  environment?: string | null
  server_name?: string | null
  hostname?: string | null
  vm_name?: string | null
  vm_host?: string | null
  operating_system?: string | null
  os_version?: string | null
  primary_dc?: string | null
  dr_site?: string | null
  internal_ip?: string | null
  public_ip?: string | null
  cpu_vcpu?: string | null
  total_ram_gb?: number | null
  total_storage_gb?: number | null
  used_storage_gb?: number | null
  database_type?: string | null
  application_version?: string | null
  dependencies?: string | null
  fallback_system?: string | null
  vendor_name?: string | null
  support_contract_expiry?: string | null
  production_go_live_date?: string | null
  last_review_date?: string | null
  system_status?: string | null
  remarks?: string | null
}

export const applicationApi = {
  list: () => listRecords<ApplicationRecord>('/applications/'),
  create: (payload: ApplicationPayload) => createRecord<ApplicationRecord>('/applications/', payload),
  update: (id: number | string, payload: ApplicationPayload) => updateRecord<ApplicationRecord>('/applications/', id, payload),
}
