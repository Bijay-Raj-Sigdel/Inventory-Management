/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Printer,
  Pencil,
  Trash2,
  Info,
  Monitor,
  FileText,
  Shield,
  Clock3,
  ExternalLink,
  ChevronRight,
  User,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Wrench,
  HardDrive,
  Cpu,
  Layers,
  Network,
  Clock,
  Check,
  Archive,
} from 'lucide-react'
import { logApi } from '../api/logApi'
import { computerApi } from '../api/computerApi'
import { listDepartments, type DepartmentOption } from '../api/dropdownApi'
import type { ComputerLog, LogPayload, LogType, LogStatus } from '../types/log'
import { extractCleanLogDescription, extractContactInfoFromDescription, resolveLogDeviceInfo } from '../utils/logUtils'
import { PATHS } from '../routes/paths'
import { Modal } from '../components/Modal'
import { LogForm } from './LogForm'
import { showSuccessAlert, showErrorAlert, showConfirmDialog } from '../utils/sweetalert'
import { Button } from '../components/Button'
import { useAuth } from '../context/AuthContext'

function renderResolutionNotes(notes: string) {
  const lines = notes.split('\n')
  return (
    <div className="space-y-2 py-0.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim()
        if (!trimmed) {
          return <div key={idx} className="h-1.5" />
        }

        const timeMatch = trimmed.match(/^\[(\d{1,2}:\d{2}\s*(?:AM|PM)?)\](?:\s*-\s*|\s*)(.*)$/i)

        if (timeMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0">
                <Clock className="h-3 w-3" />
                {timeMatch[1]}
              </span>
              <span className="text-gray-800 dark:text-zinc-200 leading-relaxed font-medium">
                {timeMatch[2]}
              </span>
            </div>
          )
        }

        const prefixTagMatch = trimmed.match(/^(•|\d+\.|✓)\s*\[(.*?)\]:\s*(.*)$/)
        const simpleTagMatch = !prefixTagMatch ? trimmed.match(/^\[(.*?)\]:\s*(.*)$/) : null

        if (prefixTagMatch || simpleTagMatch) {
          const prefix = prefixTagMatch ? prefixTagMatch[1] : ''
          const tagName = prefixTagMatch ? prefixTagMatch[2] : simpleTagMatch![1]
          const rest = prefixTagMatch ? prefixTagMatch[3] : simpleTagMatch![2]
          return (
            <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm">
              {prefix && (
                <span className="font-bold text-gray-400 dark:text-zinc-500 shrink-0">{prefix}</span>
              )}
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
                {tagName}
              </span>
              <span className="text-gray-800 dark:text-zinc-200 leading-relaxed">
                {rest}
              </span>
            </div>
          )
        }

        if (trimmed.startsWith('✓')) {
          return (
            <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                <Check className="h-3 w-3" />
              </span>
              <span className="text-gray-800 dark:text-zinc-200 font-medium leading-relaxed">
                {trimmed.replace(/^✓\s*/, '')}
              </span>
            </div>
          )
        }

        if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7C3AED] dark:bg-purple-400 shrink-0 mt-2" />
              <span className="text-gray-800 dark:text-zinc-200 leading-relaxed">
                {trimmed.replace(/^[•\-]\s*/, '')}
              </span>
            </div>
          )
        }

        return (
          <p key={idx} className="text-xs sm:text-sm text-gray-800 dark:text-zinc-200 leading-relaxed font-normal">
            {trimmed}
          </p>
        )
      })}
    </div>
  )
}

function getLogTypeBadge(type: LogType) {
  switch (type) {
    case 'UPDATE':
      return {
        bg: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Update / Patch',
      }
    case 'ERROR':
      return {
        bg: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'System Error / Fault',
      }
    case 'MAINTENANCE':
      return {
        bg: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Maintenance / Servicing',
      }
    case 'ASSIGNMENT':
      return {
        bg: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Assignment / Transfer',
      }
    case 'SECURITY':
      return {
        bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        label: 'Security / Antivirus',
      }
    default:
      return {
        bg: 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-zinc-800/90 dark:text-zinc-300 dark:border-zinc-700/80',
        label: type,
      }
  }
}

function getStatusBadge(status: LogStatus) {
  switch (status) {
    case 'RESOLVED':
      return {
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        icon: CheckCircle2,
        label: 'Resolved',
      }
    case 'IN_PROGRESS':
      return {
        bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        icon: Clock3,
        label: 'In Progress',
      }
    case 'REFERRED_TO_DISPOSAL':
      return {
        bg: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-zinc-800/90 dark:text-purple-300 dark:border-zinc-700/80',
        icon: Archive,
        label: 'Referred to Disposal',
      }
    case 'UNRESOLVED':
    default:
      return {
        bg: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80',
        icon: AlertTriangle,
        label: 'Unresolved',
      }
  }
}

function InfoField({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 block mb-1">
        {label}
      </span>
      <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white block break-words">
        {value || '—'}
      </span>
    </div>
  )
}

export default function LogDetail() {
  const { user } = useAuth()
  const isSuperAdmin = Boolean(user?.is_superuser || user?.role === 'Super Admin')
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [log, setLog] = useState<ComputerLog | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [computers, setComputers] = useState<any[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])

  const fetchLog = async () => {
    if (!id) return
    setIsLoading(true)
    try {
      const data = await logApi.get(id)
      setLog(data)
    } catch (err) {
      console.error('Failed to load log detail', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchLog()
    computerApi.list().then(setComputers).catch(console.error)
    listDepartments().then(setDepartments).catch(console.error)
  }, [id])

  const handleUpdate = async (values: LogPayload) => {
    if (!log) return
    setIsSaving(true)
    try {
      const updated = await logApi.update(log.id, values)
      setLog(updated)
      showSuccessAlert('Updated!', 'Log entry updated successfully.')
      setIsEditing(false)
    } catch {
      showErrorAlert('Update Failed', 'Failed to update log entry.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteLog = async () => {
    if (!log) return
    const confirmed = await showConfirmDialog({
      title: 'Delete Log Entry?',
      text: `Log "${log.log_id || log.id}" will be permanently removed.`,
      icon: 'warning',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    })
    if (!confirmed) return

    setIsDeleting(true)
    try {
      await logApi.remove(log.id)
      showSuccessAlert('Deleted!', 'Log entry has been deleted.')
      navigate(PATHS.LOGS)
    } catch {
      showErrorAlert('Delete Failed', 'Failed to delete log entry.')
    } finally {
      setIsDeleting(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#7C3AED] border-t-transparent dark:border-white dark:border-t-transparent" />
          <span className="text-xs font-semibold text-gray-500 dark:text-zinc-400">
            Loading log details…
          </span>
        </div>
      </div>
    )
  }

  if (!log) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4 text-center">
        <AlertCircle className="h-10 w-10 text-rose-500" />
        <p className="text-base font-bold text-gray-800 dark:text-zinc-200">Log entry not found</p>
        <button
          onClick={() => navigate(PATHS.LOGS)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#6D28D9] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Computer Logs</span>
        </button>
      </div>
    )
  }

  const typeBadge = getLogTypeBadge(log.log_type)
  const statusBadge = getStatusBadge(log.resolution_status)
  const StatusIcon = statusBadge.icon
  const computer = log.computer
  const logCode = log.log_id || `LOG-${new Date(log.log_date).getFullYear()}-${8800 + log.id}`
  const { hostName: computerName, imsCode, ipAddress: resolvedIp } = resolveLogDeviceInfo(log)
  const departmentName = log.department?.name || computer?.department?.name || 'IT'
  const assignedUser = log.assigned_user || '—'
  const performer = log.authorized_by || 'Admin'
  const performerRole = log.performer_role || 'Systems Administrator'
  const ipAddress = resolvedIp || log.ip_address || computer?.ip_address || '—'
  const isUserReport = log.action_source === 'Help Portal' || log.performer_role === 'Help Desk User Submission'

  const dateObj = new Date(log.log_date)
  const formattedDate = dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
  const formattedTime = dateObj.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

  const cleanDescription = extractCleanLogDescription(log.description) || log.description

  return (
    <div className="printable-card-wrapper space-y-6 pb-6 print:pb-0">
      {/* ── Breadcrumb & Navigation ── */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-zinc-400">
          <Link to={PATHS.DASHBOARD} className="hover:text-gray-900 dark:hover:text-white transition-colors">
            Overview
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to={PATHS.LOGS} className="hover:text-gray-900 dark:hover:text-white transition-colors">
            Computer Logs
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-gray-900 dark:text-white font-semibold">{logCode}</span>
        </div>
      </div>

      {/* ── Main Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-gray-100 dark:border-[#27272a] pb-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(PATHS.LOGS)}
            className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#7C3AED] dark:text-zinc-400 transition-colors hover:text-[#6D28D9] dark:hover:text-white cursor-pointer print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Computer Logs</span>
          </button>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
              <span>Log Entry:</span>
              <span className="text-[#5850EC] dark:text-white">{logCode}</span>
            </h1>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold border ${statusBadge.bg}`}
            >
              <StatusIcon className="mr-1.5 h-3.5 w-3.5" />
              {statusBadge.label}
            </span>
            {isUserReport && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700 dark:bg-zinc-800 dark:text-zinc-300 dark:border dark:border-zinc-700">
                User Issue Report
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1">
            Logged on {formattedDate} at {formattedTime} • Source: {log.action_source || 'System Log'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 print:hidden">
          <Button variant="outline" size="sm" onClick={handlePrint} className="cursor-pointer">
            <Printer className="h-4 w-4" />
            <span>Print Log</span>
          </Button>

          {isSuperAdmin && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDeleteLog}
              disabled={isDeleting}
              className="cursor-pointer text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <Trash2 className="h-4 w-4 text-rose-500" />
              <span>{isDeleting ? 'Deleting…' : 'Delete'}</span>
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsEditing(true)}
            className="bg-[#5850EC] hover:bg-[#4F46E5] text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 cursor-pointer font-bold"
          >
            <Pencil className="h-4 w-4" />
            <span>Edit Log Entry</span>
          </Button>
        </div>
      </div>

      {/* ── Row 1 Grid: Log Overview & Device Specifications ── */}
      <div className="grid grid-cols-12 gap-6">
        {/* Card 1: Log Information (4 cols) */}
        <div className="col-span-4 rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 dark:bg-zinc-800 text-[#5850EC] dark:text-zinc-300 border border-indigo-100 dark:border-zinc-700">
              <Info className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Log Information</h3>
          </div>

          <div className="space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-gray-50 dark:border-[#1f1f23] pb-2.5">
              <span className="text-gray-500 dark:text-zinc-400">Log ID</span>
              <span className="font-extrabold text-gray-900 dark:text-white">{logCode}</span>
            </div>

            <div className="flex items-center justify-between border-b border-gray-50 dark:border-[#1f1f23] pb-2.5">
              <span className="text-gray-500 dark:text-zinc-400">Date & Time</span>
              <span className="font-bold text-gray-900 dark:text-white">
                {formattedDate} • {formattedTime}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-gray-50 dark:border-[#1f1f23] pb-2.5">
              <span className="text-gray-500 dark:text-zinc-400">Activity Type</span>
              <span
                className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-[11px] font-bold border ${typeBadge.bg}`}
              >
                {typeBadge.label}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-gray-50 dark:border-[#1f1f23] pb-2.5">
              <span className="text-gray-500 dark:text-zinc-400">Resolution Status</span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${statusBadge.bg}`}
              >
                <StatusIcon className="mr-1 h-3 w-3" />
                {statusBadge.label}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-gray-50 dark:border-[#1f1f23] pb-2.5">
              <span className="text-gray-500 dark:text-zinc-400">Support Channel</span>
              <span className="font-semibold text-gray-800 dark:text-zinc-200">
                {log.action_source || 'Physical Visit'}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-zinc-400">Reporter</span>
              <div className="text-right">
                <span className="font-semibold text-gray-800 dark:text-zinc-200 block">
                  {assignedUser}
                </span>
                {(() => {
                  const contact = extractContactInfoFromDescription(log.description)
                  if (!contact.phone && !contact.email) return null
                  return (
                    <div className="flex items-center justify-end gap-1.5 mt-0.5 text-[11px] text-[#5850EC] dark:text-zinc-400">
                      {contact.phone && <span className="font-mono">📞 {contact.phone}</span>}
                      {contact.email && <span>✉️ {contact.email}</span>}
                    </div>
                  )
                })()}
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Device Context & Specifications (8 cols) */}
        <div className="col-span-8 rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 shadow-2xs flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27272a] pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 dark:bg-zinc-800 text-[#5850EC] dark:text-zinc-300 border border-indigo-100 dark:border-zinc-700">
                  <Monitor className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Device Context & Specifications
                </h3>
              </div>

              {computer?.id ? (
                <Link
                  to={`/computers/${computer.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#5850EC] dark:text-zinc-200 dark:hover:text-white hover:underline cursor-pointer"
                >
                  <span>View Asset in Inventory</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <span className="text-xs font-semibold text-gray-400 dark:text-zinc-500">
                  General System Record
                </span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-4">
              <InfoField label="Computer Name / Host" value={computerName} />
              <InfoField label="IMS Code" value={imsCode} />
              <InfoField label="Department" value={departmentName} />
              <InfoField
                label="Model / Brand"
                value={[computer?.model?.brand?.name, computer?.model?.name].filter(Boolean).join(' ') || 'Standard PC'}
              />

              <InfoField label="IP Address" value={ipAddress} />
              <InfoField label="Device Serial No." value={computer?.serial_no || '—'} />
              <InfoField label="Processor" value={computer?.processor || '—'} />
              <InfoField label="RAM Memory" value={computer?.ram || '—'} />
            </div>
          </div>

          {/* Quick Hardware Spec Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-50 dark:border-[#1f1f23]">
            {computer?.storage_capacity && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 text-xs text-gray-600 dark:text-zinc-300 font-medium">
                <HardDrive className="h-3.5 w-3.5 text-gray-400 dark:text-zinc-400" />
                <span>Storage: {computer.storage_capacity}</span>
              </span>
            )}
            {computer?.operating_system && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 text-xs text-gray-600 dark:text-zinc-300 font-medium">
                <Layers className="h-3.5 w-3.5 text-gray-400 dark:text-zinc-400" />
                <span>OS: {computer.operating_system}</span>
              </span>
            )}
            {computer?.processor && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 text-xs text-gray-600 dark:text-zinc-300 font-medium">
                <Cpu className="h-3.5 w-3.5 text-gray-400 dark:text-zinc-400" />
                <span>CPU: {computer.processor}</span>
              </span>
            )}
            {ipAddress && ipAddress !== '—' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 text-xs text-gray-600 dark:text-zinc-300 font-mono font-medium">
                <Network className="h-3.5 w-3.5 text-gray-400 dark:text-zinc-400" />
                <span>{ipAddress}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Row 2 Grid: Problem Description & Resolution Action Taken ── */}
      <div className="grid grid-cols-12 gap-6">
        {/* Card 3: Reported Issue / Problem Description (6 cols) */}
        <div className="col-span-6 rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27272a] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 dark:bg-zinc-800 text-[#5850EC] dark:text-zinc-300 border border-indigo-100 dark:border-zinc-700">
                <FileText className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                Reported Problem / Issue Description
              </h3>
            </div>
            <span className="text-[11px] text-gray-400 dark:text-zinc-500">
              Reported by {log.authorized_by || 'Staff'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F9FD] dark:bg-[#18181b] border border-gray-100 dark:border-[#27272a] text-xs sm:text-sm leading-relaxed text-gray-800 dark:text-zinc-200 whitespace-pre-wrap min-h-[120px]">
            {cleanDescription}
          </div>
        </div>

        {/* Card 4: Action Taken & Resolution Summary (6 cols) */}
        <div className="col-span-6 rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27272a] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 dark:bg-zinc-800 text-emerald-600 dark:text-zinc-300 border border-emerald-100 dark:border-zinc-700">
                <Wrench className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                Administrative Action & Resolution Summary
              </h3>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${statusBadge.bg}`}
            >
              {statusBadge.label}
            </span>
          </div>

          {log.action_taken ? (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-emerald-50/40 dark:bg-zinc-900/50 border border-emerald-100 dark:border-[#27272a] text-xs sm:text-sm leading-relaxed text-gray-800 dark:text-zinc-200 min-h-[120px]">
                {renderResolutionNotes(log.action_taken)}
              </div>
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-zinc-400 pt-1">
                <span>
                  Resolved by: <strong className="text-gray-900 dark:text-white">{performer}</strong> ({performerRole})
                </span>
                <span>
                  Period: <strong className="text-gray-900 dark:text-white">{log.start_time || '—'} – {log.end_time || '—'}</strong>
                </span>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-dashed border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/30 text-center space-y-3 min-h-[120px] flex flex-col items-center justify-center">
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                No administrative action or resolution notes have been recorded yet for this log entry.
              </p>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5850EC] hover:bg-[#4F46E5] text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 px-4 py-2 text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>Record Action & Update Status</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Row 3 Grid: Administrative Audit & Session Tracking ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2.5 border-b border-gray-100 dark:border-[#27272a] pb-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 dark:bg-zinc-800 text-[#5850EC] dark:text-zinc-300 border border-indigo-100 dark:border-zinc-700">
            <Shield className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            Administrative Audit & Session Tracking
          </h3>
        </div>

        <div className="grid grid-cols-4 gap-6 text-xs pt-1">
          {/* Performed / Logged By */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300">
              <User className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-500 block">
                Performed / Logged By
              </span>
              <span className="font-bold text-gray-900 dark:text-white block text-sm">
                {performer}
              </span>
              <span className="text-[11px] text-gray-500 dark:text-zinc-400 block">
                {performerRole}
              </span>
            </div>
          </div>

          {/* IP Address */}
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-500 block">
              Network IP Address
            </span>
            <span className="mt-1 font-mono font-bold text-gray-900 dark:text-white block text-sm">
              {ipAddress}
            </span>
            <span className="text-[11px] text-gray-400 dark:text-zinc-500">
              Captured workstation address
            </span>
          </div>

          {/* Action Source */}
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-500 block">
              Support Channel
            </span>
            <span className="mt-1 font-bold text-gray-900 dark:text-white block text-sm">
              {log.action_source || 'Physical Visit'}
            </span>
            <span className="text-[11px] text-gray-400 dark:text-zinc-500">
              Channel of resolution
            </span>
          </div>

          {/* Time Duration */}
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-500 block">
              Service Period Duration
            </span>
            <span className="mt-1 font-bold text-gray-900 dark:text-white block text-sm">
              {log.start_time || '10:00 AM'} – {log.end_time || '11:00 AM'}
            </span>
            <span className="text-[11px] text-gray-400 dark:text-zinc-500">
              Recorded maintenance window
            </span>
          </div>
        </div>
      </div>

      {/* ── Edit Log Modal ── */}
      {isEditing && (
        <Modal
          isOpen={isEditing}
          onClose={() => setIsEditing(false)}
          title="Edit Computer Log"
          icon={FileText}
          maxWidth="max-w-4xl"
        >
          <LogForm
            onCancel={() => setIsEditing(false)}
            onSave={handleUpdate}
            isSaving={isSaving}
            initialValues={log}
            computers={computers}
            departments={departments}
            currentUserName={performer}
          />
        </Modal>
      )}
    </div>
  )
}
