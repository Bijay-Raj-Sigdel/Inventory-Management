import { createRecord, listRecords, type ApiRecord } from './systemsApiUtils'

export type DrSetup = ApiRecord & Record<string, unknown>
export type DrIssue = ApiRecord & Record<string, unknown>
export type DrDrill = ApiRecord & Record<string, unknown>
export type DrStatusLog = ApiRecord & Record<string, unknown>

export type DrSetupPayload = {
  application: number
  primary_dc: number
  dr_dc: number
  primary_server: number
  dr_server: number
  replication_method: string
}

export type DrStatusLogPayload = {
  dr_setup: number
  checked_at: string
  primary_site_status: string
  dr_site_status: string
  sync_status: string
  last_successful_sync_at: string
  replication_lag_sec: number
  rpo_actual_min: number
  failover_readiness: string
  remarks?: string | null
}

export type DrDrillPayload = {
  dr_setup: number
  drill_date: string
  result: string
  rto_actual_min?: number | null
  restored_at?: string | null
  remarks?: string | null
}

export type DrIssuePayload = {
  dr_setup: number
  description: string
  status: string
  responsible_officer: number
  target_resolution_date: string
  resolved_date?: string | null
  remarks?: string | null
}

export const drApi = {
  setups: () => listRecords<DrSetup>('/dr-setups/'),
  issues: () => listRecords<DrIssue>('/dr-issues/'),
  drills: () => listRecords<DrDrill>('/dr-drills/'),
  statusLogs: () => listRecords<DrStatusLog>('/dr-status-logs/'),
  createSetup: (payload: DrSetupPayload) => createRecord<DrSetup>('/dr-setups/', payload),
  createStatusLog: (payload: DrStatusLogPayload) =>
    createRecord<DrStatusLog>('/dr-status-logs/', payload),
  createDrill: (payload: DrDrillPayload) => createRecord<DrDrill>('/dr-drills/', payload),
  createIssue: (payload: DrIssuePayload) => createRecord<DrIssue>('/dr-issues/', payload),
}
