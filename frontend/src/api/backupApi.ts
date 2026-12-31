import { createRecord, listRecords, type ApiRecord } from './systemsApiUtils'

export type BackupRecord = ApiRecord & Record<string, unknown>
export type BackupRun = ApiRecord & Record<string, unknown>
export type RestoreTest = ApiRecord & Record<string, unknown>

export type BackupRecordPayload = {
  server: number
  application: number
  responsible_officer: number
  backup_type: string
  backup_category: 'application' | 'database' | 'file'
  backup_frequency: string
  scheduled_time: string
  destination: string
  location: string
  offsite_status: string
  immutable_status: string
  retention_days: number
  encryption_status: string
  next_review_date: string
  remarks?: string | null
}

export type BackupRunPayload = {
  backup_record: number
  started_at: string
  status: string
  size_gb: string | number
  failure_details?: string | null
}

export type RestoreTestPayload = {
  backup_record: number
  tested_at: string
  result: string
  remarks?: string | null
}

export const backupApi = {
  records: () => listRecords<BackupRecord>('/backup-records/'),
  runs: () => listRecords<BackupRun>('/backup-runs/'),
  restoreTests: () => listRecords<RestoreTest>('/restore-tests/'),
  createRecord: (payload: BackupRecordPayload) =>
    createRecord<BackupRecord>('/backup-records/', payload),
  createRun: (payload: BackupRunPayload) =>
    createRecord<BackupRun>('/backup-runs/', payload),
  createRestoreTest: (payload: RestoreTestPayload) =>
    createRecord<RestoreTest>('/restore-tests/', payload),
}
