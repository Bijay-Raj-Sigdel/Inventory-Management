/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Monitor,
  Calendar,
  FileText,
  ExternalLink,
  Wrench,
  Save,
  Check,
  AlertTriangle,
  Printer,
  Clock3,
  Archive,
  Trash2,
} from 'lucide-react'
import type { ComputerLog, LogType, LogStatus, LogPayload } from '../types/log'
import { logApi } from '../api/logApi'
import { computerApi } from '../api/computerApi'
import { disposalApi } from '../api/disposalApi'
import { showSuccessAlert, showErrorAlert } from '../utils/sweetalert'
import { useAuth } from '../context/AuthContext'
import { getStoredUser } from '../utils/tokenStorage'
import { extractCleanLogDescription, extractContactInfoFromDescription, resolveLogDeviceInfo } from '../utils/logUtils'
import { SearchableSelect } from '../components/SearchableSelect'
import { ResolutionNotesEditor } from '../components/ResolutionNotesEditor'
import { Modal } from '../components/Modal'
import { Select } from '../components/Select'
import { userService } from '../api/userApi'

interface LogDetailModalProps {
  log: ComputerLog
  onClose: () => void
  onLogUpdated?: (updatedLog: ComputerLog) => void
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
        label: 'Assignment',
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

const ACTION_SOURCE_OPTIONS = [
  { value: 'Physical On-Site Visit', label: 'Physical On-Site Visit' },
  { value: 'Team Viewer', label: 'Team Viewer' },
  { value: 'AnyDesk', label: 'AnyDesk' },
  { value: 'Remote Desktop (RDP)', label: 'Remote Desktop (RDP)' },
  { value: 'SSH / Terminal', label: 'SSH / Terminal' },
  { value: 'Phone Support', label: 'Phone Support' },
  { value: 'Hardware Lab', label: 'Hardware Lab' },
  { value: 'Help Portal', label: 'Help Portal' },
]

const TIME_OPTIONS = [
  '08:00 AM', '08:15 AM', '08:30 AM', '08:45 AM',
  '09:00 AM', '09:15 AM', '09:30 AM', '09:45 AM',
  '10:00 AM', '10:15 AM', '10:30 AM', '10:45 AM',
  '11:00 AM', '11:15 AM', '11:30 AM', '11:45 AM',
  '12:00 PM', '12:15 PM', '12:30 PM', '12:45 PM',
  '01:00 PM', '01:15 PM', '01:30 PM', '01:45 PM',
  '02:00 PM', '02:15 PM', '02:30 PM', '02:45 PM',
  '03:00 PM', '03:15 PM', '03:30 PM', '03:45 PM',
  '04:00 PM', '04:15 PM', '04:30 PM', '04:45 PM',
  '05:00 PM', '05:15 PM', '05:30 PM', '05:45 PM',
  '06:00 PM', '06:15 PM', '06:30 PM', '06:45 PM',
  '07:00 PM', '07:30 PM', '08:00 PM',
].map((t) => ({ value: t, label: t }))

export const LogDetailModal: React.FC<LogDetailModalProps> = ({
  log: initialLog,
  onClose,
  onLogUpdated,
}) => {
  const { user } = useAuth()
  const currentAdminName = useMemo(() => {
    const u = user || getStoredUser()
    if (!u) return 'Admin'
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim()
    return fullName || u.username || 'Admin'
  }, [user])

  const [currentLog, setCurrentLog] = useState<ComputerLog>(initialLog)
  const [activeTab, setActiveTab] = useState<'report' | 'action'>('report')

  // User list for searchable performer select
  const [adminUsers, setAdminUsers] = useState<{ value: string; label: string }[]>([
    { value: currentAdminName, label: `${currentAdminName} (Current User)` },
  ])

  // Action form state - strictly pre-select current logged-in user
  const [status, setStatus] = useState<LogStatus>(currentLog.resolution_status || 'RESOLVED')
  const [performer, setPerformer] = useState<string>(currentAdminName)
  const [actionSource, setActionSource] = useState<string>(currentLog.action_source || 'Physical On-Site Visit')
  const [actionTaken, setActionTaken] = useState<string>(currentLog.action_taken || '')
  const [startTime, setStartTime] = useState<string>(currentLog.start_time || '10:00 AM')
  const [endTime, setEndTime] = useState<string>(currentLog.end_time || '11:00 AM')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    userService
      .list()
      .then((users) => {
        const mapped = users.map((u) => {
          const name = u.full_name || [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || u.username
          return {
            value: name,
            label: `${name} (${u.role || 'Staff'})`,
          }
        })

        // Find match for currently logged in user
        const matchingUser = users.find(
          (u) =>
            (user?.id && u.id === user.id) ||
            (user?.username && u.username?.toLowerCase() === user.username?.toLowerCase()) ||
            (currentAdminName &&
              (u.full_name?.toLowerCase() === currentAdminName.toLowerCase() ||
                u.username?.toLowerCase() === currentAdminName.toLowerCase()))
        )

        const resolvedCurrentName = matchingUser
          ? matchingUser.full_name ||
            [matchingUser.first_name, matchingUser.last_name].filter(Boolean).join(' ').trim() ||
            matchingUser.username
          : currentAdminName

        if (!mapped.some((o) => o.value.toLowerCase() === resolvedCurrentName.toLowerCase())) {
          mapped.unshift({ value: resolvedCurrentName, label: `${resolvedCurrentName} (Current User)` })
        }

        setAdminUsers(mapped)
        setPerformer(resolvedCurrentName)
      })
      .catch(() => {
        setAdminUsers([{ value: currentAdminName, label: `${currentAdminName} (Current User)` }])
        setPerformer(currentAdminName)
      })
  }, [user, currentAdminName])

  useEffect(() => {
    setCurrentLog(initialLog)
    setStatus(initialLog.resolution_status || 'RESOLVED')
    // Pre-select currently logged-in user when reviewing/taking action
    setPerformer(currentAdminName)
    setActionSource(initialLog.action_source || 'Physical On-Site Visit')
    setActionTaken(initialLog.action_taken || '')
    setStartTime(initialLog.start_time || '10:00 AM')
    setEndTime(initialLog.end_time || '11:00 AM')
  }, [initialLog, currentAdminName])

  // Dynamic time options ensuring currently selected custom time is in list
  const startTimeOptions = useMemo(() => {
    const opts = [...TIME_OPTIONS]
    if (startTime && !opts.some((o) => o.value === startTime)) {
      opts.unshift({ value: startTime, label: startTime })
    }
    return opts
  }, [startTime])

  const endTimeOptions = useMemo(() => {
    const opts = [...TIME_OPTIONS]
    if (endTime && !opts.some((o) => o.value === endTime)) {
      opts.unshift({ value: endTime, label: endTime })
    }
    return opts
  }, [endTime])

  const [isDisposeModalOpen, setIsDisposeModalOpen] = useState(false)
  const [disposeReason, setDisposeReason] = useState('BEYOND_ECONOMIC_REPAIR')
  const [disposeRemarks, setDisposeRemarks] = useState('')
  const [disposeApprovedBy, setDisposeApprovedBy] = useState('IT Support')
  const [isDisposing, setIsDisposing] = useState(false)

  const handleConfirmDisposeFromLog = async () => {
    if (!computer?.id) return
    setIsDisposing(true)
    try {
      await computerApi.update(computer.id, { status: 'DISPOSED' } as any)
      await disposalApi.create({
        asset_type: 'COMPUTER',
        computer_id: computer.id,
        department_id: currentLog.department?.id || computer.department?.id || null,
        asset_name: computerName || computer.host_name || 'Computer',
        asset_ims_code: imsCode || computer.ims_code || null,
        asset_serial_no: computer.serial_no || null,
        disposal_method: 'E_WASTE',
        disposal_reason: disposeReason,
        disposal_date: new Date().toISOString().split('T')[0],
        approved_by: disposeApprovedBy || 'IT Support',
        notes: disposeRemarks || `Disposed following issue log ${logCode}.`,
      })
      const updated = await logApi.update(currentLog.id, {
        resolution_status: 'REFERRED_TO_DISPOSAL',
        action_taken: actionTaken.trim() || `Asset evaluated and disposed (${disposeReason}) by ${disposeApprovedBy}.`,
        authorized_by: performer.trim() || currentAdminName,
      })
      setCurrentLog(updated)
      setStatus('REFERRED_TO_DISPOSAL')
      if (onLogUpdated) onLogUpdated(updated)
      setIsDisposeModalOpen(false)
      showSuccessAlert('Asset Disposed!', `${computerName || 'Hardware asset'} has been marked as DISPOSED by ${disposeApprovedBy}.`)
    } catch (err) {
      console.error('Failed to dispose asset from log', err)
      showErrorAlert('Disposal Failed', 'Could not dispose hardware asset. Please try again.')
    } finally {
      setIsDisposing(false)
    }
  }

  const handleSaveAction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!actionTaken.trim()) {
      showErrorAlert('Missing Details', 'Please provide a summary of the action taken by the administrator.')
      return
    }

    setIsSaving(true)
    try {
      const payload: Partial<LogPayload> = {
        resolution_status: status,
        authorized_by: performer.trim() || currentAdminName,
        action_source: actionSource,
        action_taken: actionTaken.trim(),
        start_time: startTime.trim(),
        end_time: endTime.trim(),
      }

      const updated = await logApi.update(currentLog.id, payload)
      setCurrentLog(updated)
      if (onLogUpdated) {
        onLogUpdated(updated)
      }
      showSuccessAlert('Action Recorded!', 'Log resolution and action notes have been updated.')
    } catch {
      showErrorAlert('Failed', 'Could not save the action details. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const typeBadge = getLogTypeBadge(currentLog.log_type)
  const computer = currentLog.computer
  const logCode = currentLog.log_id || `LOG-${new Date(currentLog.log_date).getFullYear()}-${8800 + currentLog.id}`
  const { hostName: computerName, imsCode, ipAddress: resolvedIp } = resolveLogDeviceInfo(currentLog)
  const departmentName = currentLog.department?.name || computer?.department?.name || 'IT'
  const isUserReport = currentLog.action_source === 'Help Portal' || currentLog.performer_role === 'Help Desk User Submission'

  return (
    <div className="p-5 sm:p-7 space-y-6">
      {/* ── Top Header Banner ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gray-50/80 dark:bg-[#18181b]/80 border border-gray-100 dark:border-[#27272a] shadow-2xs">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300 border border-indigo-100 dark:border-zinc-700 shadow-2xs">
            <Monitor className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-base font-extrabold text-gray-900 dark:text-white">
                {logCode}
              </h4>
              <span className="text-xs font-semibold text-[#5850EC] dark:text-zinc-400">
                ({imsCode})
              </span>
              {isUserReport && (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-zinc-800 dark:text-zinc-300 dark:border dark:border-zinc-700">
                  User Issue Report
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-zinc-400 flex items-center gap-1.5 mt-1">
              <Calendar className="h-3.5 w-3.5" />
              <span>{currentLog.log_date_formatted || new Date(currentLog.log_date).toLocaleString()}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`inline-flex items-center rounded-xl px-3 py-1 text-xs font-bold border ${typeBadge.bg}`}
          >
            {typeBadge.label}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold border ${
              currentLog.resolution_status === 'RESOLVED'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80'
                : currentLog.resolution_status === 'IN_PROGRESS'
                ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80'
                : currentLog.resolution_status === 'REFERRED_TO_DISPOSAL'
                ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-zinc-800/90 dark:text-purple-300 dark:border-zinc-700/80'
                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:border-zinc-700/80'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-current mr-1.5" />
            {currentLog.resolution_status === 'REFERRED_TO_DISPOSAL' ? 'Referred to Disposal' : currentLog.resolution_status}
          </span>
        </div>
      </div>

      {/* ── Progressive Step Navigation (View Report First → Take Action) ── */}
      <div className="flex items-center gap-2 p-1.5 rounded-xl bg-gray-100/80 dark:bg-[#18181b] border border-gray-200/60 dark:border-[#27272a]">
        <button
          type="button"
          onClick={() => setActiveTab('report')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'report'
              ? 'bg-white dark:bg-zinc-800 text-[#5850EC] dark:text-white shadow-2xs'
              : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>1. View Report & Context</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('action')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'action'
              ? 'bg-white dark:bg-zinc-800 text-[#5850EC] dark:text-white shadow-2xs'
              : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Wrench className="h-4 w-4" />
          <span>2. Take Action & Resolve</span>
          {currentLog.resolution_status !== 'RESOLVED' && (
            <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
          )}
        </button>
      </div>

      {/* ── TAB 1: VIEW REPORT & DEVICE CONTEXT (READ FIRST) ── */}
      {activeTab === 'report' && (
        <div className="space-y-5 animate-fade-in">
          {/* Device Context Grid */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-[#27272a]">
              <h5 className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 flex items-center gap-2">
                <Monitor className="h-4 w-4 text-[#5850EC] dark:text-zinc-400" />
                <span>Device Context & Specifications</span>
              </h5>
              {computer?.id ? (
                <Link
                  to={`/computers/${computer.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#5850EC] dark:text-zinc-200 dark:hover:text-white hover:underline cursor-pointer"
                >
                  <span>View in Inventory</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <span className="text-xs text-gray-400 dark:text-zinc-500">General Device</span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                  Computer Name / Host
                </span>
                <span className="font-bold text-gray-900 dark:text-white mt-0.5 block text-sm">
                  {computerName}
                </span>
              </div>
              <div>
                <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                  IMS Code
                </span>
                <span className="font-bold text-gray-900 dark:text-white mt-0.5 block text-sm">
                  {imsCode || '—'}
                </span>
              </div>
              <div>
                <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                  Department
                </span>
                <span className="font-bold text-gray-900 dark:text-white mt-0.5 block text-sm">
                  {departmentName}
                </span>
              </div>
              <div>
                <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                  Assigned User / Reporter
                </span>
                <span className="font-bold text-gray-900 dark:text-white mt-0.5 block text-sm">
                  {currentLog.assigned_user || currentLog.authorized_by || 'Staff'}
                </span>
                {(() => {
                  const contact = extractContactInfoFromDescription(currentLog.description)
                  if (!contact.phone && !contact.email) return null
                  return (
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-[#5850EC] dark:text-zinc-300 flex-wrap">
                      {contact.phone && (
                        <span className="inline-flex items-center gap-1 font-mono bg-purple-50 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-purple-100 dark:border-zinc-700">
                          📞 {contact.phone}
                        </span>
                      )}
                      {contact.email && (
                        <span className="inline-flex items-center gap-1 bg-purple-50 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-purple-100 dark:border-zinc-700">
                          ✉️ {contact.email}
                        </span>
                      )}
                    </div>
                  )
                })()}
              </div>

              {(resolvedIp || computer?.ip_address) && (
                <div>
                  <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                    IP Address
                  </span>
                  <span className="font-mono font-medium text-gray-800 dark:text-zinc-200 mt-0.5 block">
                    {resolvedIp || computer?.ip_address}
                  </span>
                </div>
              )}
              {computer?.serial_no && (
                <div>
                  <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                    Serial No
                  </span>
                  <span className="font-mono font-medium text-gray-800 dark:text-zinc-200 mt-0.5 block">
                    {computer.serial_no}
                  </span>
                </div>
              )}
              {computer?.processor && (
                <div>
                  <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                    Processor
                  </span>
                  <span className="font-medium text-gray-800 dark:text-zinc-200 mt-0.5 block truncate">
                    {computer.processor}
                  </span>
                </div>
              )}
              {computer?.ram && (
                <div>
                  <span className="text-gray-400 dark:text-zinc-500 block uppercase font-semibold text-[10px]">
                    RAM Memory
                  </span>
                  <span className="font-medium text-gray-800 dark:text-zinc-200 mt-0.5 block">
                    {computer.ram}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Reported Problem Description */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h5 className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#7C3AED] dark:text-zinc-400" />
                <span>Reported Problem / Activity Description</span>
              </h5>
              {isUserReport && (
                <span className="text-[10px] font-bold text-purple-700 dark:text-zinc-300 bg-purple-50 dark:bg-zinc-800 px-2 py-0.5 rounded-md border border-purple-200 dark:border-zinc-700">
                  User Portal Submission
                </span>
              )}
            </div>
            <div className="p-4 rounded-xl bg-[#F8F9FD] dark:bg-[#18181b] border border-gray-100 dark:border-[#27272a] text-xs sm:text-sm leading-relaxed text-gray-800 dark:text-zinc-200 whitespace-pre-wrap">
              {extractCleanLogDescription(currentLog.description) || currentLog.description}
            </div>
          </div>

          {/* Current Resolution State & Action Prompt */}
          <div className="rounded-2xl border border-indigo-100 dark:border-[#27272a] bg-indigo-50/40 dark:bg-zinc-900/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#4338CA] dark:text-zinc-400">
                  Current Resolution Status:
                </span>
                <strong className="text-xs font-extrabold text-gray-900 dark:text-white">
                  {currentLog.resolution_status}
                </strong>
              </div>
              <p className="text-xs text-gray-600 dark:text-zinc-400">
                {currentLog.action_taken
                  ? `Recorded Action: "${currentLog.action_taken.slice(0, 100)}${currentLog.action_taken.length > 100 ? '...' : ''}"`
                  : 'No resolution notes recorded yet. Proceed to Step 2 to record what was done.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('action')
                if (currentLog.resolution_status === 'UNRESOLVED') {
                  setStatus('IN_PROGRESS')
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5850EC] hover:bg-[#4F46E5] text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 px-5 py-2.5 text-xs font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <Wrench className="h-4 w-4" />
              <span>Proceed to Take Action →</span>
            </button>
          </div>
        </div>
      )}

      {/* ── TAB 2: TAKE ACTION & RECORD RESOLUTION (ACT) ── */}
      {activeTab === 'action' && (
        <form onSubmit={handleSaveAction} className="space-y-5 animate-fade-in">
          {/* Action Step 1: Set Status */}
          <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#121215] p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-300">
                Update Resolution Status *
              </label>
              <span className="text-[11px] text-gray-400 dark:text-zinc-500">
                Select current progress of this issue
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setStatus('UNRESOLVED')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  status === 'UNRESOLVED'
                    ? 'bg-rose-50 border-rose-400 text-rose-700 dark:bg-zinc-800 dark:border-zinc-500 dark:text-zinc-100 ring-2 ring-rose-400/20 dark:ring-zinc-600/40'
                    : 'border-gray-200 dark:border-[#27272a] text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800'
                }`}
              >
                <AlertTriangle className="h-4 w-4 mb-1 text-rose-500 dark:text-zinc-400" />
                <span>Unassigned</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('IN_PROGRESS')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  status === 'IN_PROGRESS'
                    ? 'bg-amber-50 border-amber-400 text-amber-700 dark:bg-zinc-800 dark:border-zinc-500 dark:text-zinc-100 ring-2 ring-amber-400/20 dark:ring-zinc-600/40'
                    : 'border-gray-200 dark:border-[#27272a] text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800'
                }`}
              >
                <Clock3 className="h-4 w-4 mb-1 text-amber-500 dark:text-zinc-400" />
                <span>In Progress / Servicing</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('RESOLVED')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  status === 'RESOLVED'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-700 dark:bg-zinc-800 dark:border-zinc-500 dark:text-zinc-100 ring-2 ring-emerald-400/20 dark:ring-zinc-600/40'
                    : 'border-gray-200 dark:border-[#27272a] text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800'
                }`}
              >
                <Check className="h-4 w-4 mb-1 text-emerald-500 dark:text-zinc-400" />
                <span>Resolved & Verified</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('REFERRED_TO_DISPOSAL')}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  status === 'REFERRED_TO_DISPOSAL'
                    ? 'bg-purple-50 border-purple-400 text-purple-700 dark:bg-zinc-800 dark:border-zinc-500 dark:text-zinc-100 ring-2 ring-purple-400/20 dark:ring-zinc-600/40'
                    : 'border-gray-200 dark:border-[#27272a] text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800'
                }`}
              >
                <Archive className="h-4 w-4 mb-1 text-purple-500 dark:text-zinc-400" />
                <span>Referred to Disposal</span>
              </button>
            </div>

            {status === 'REFERRED_TO_DISPOSAL' && computer?.id && (
              <div className="p-4 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Archive className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                    <span className="text-xs font-bold text-gray-900 dark:text-white">
                      Hardware Disposal Recommendation (IT Support)
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#7C3AED] dark:text-purple-300">
                    Device Status: {computer?.status || 'ACTIVE'}
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-zinc-300">
                  This hardware device ({computerName || 'Device'} - {imsCode}) can be directly decommissioned and disposed by IT Support.
                </p>
                {computer?.status !== 'DISPOSED' && (
                  <button
                    type="button"
                    onClick={() => setIsDisposeModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-3 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Dispose Asset Now as IT Support</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Action Step 2: Performer & Channel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SearchableSelect
              id="modal-performer-select"
              label="Performing Administrator / Technician *"
              placeholder="Select administrator / staff"
              value={performer}
              onChange={(val) => setPerformer(String(val))}
              options={
                adminUsers.length > 0
                  ? adminUsers
                  : [{ value: currentAdminName, label: `${currentAdminName} (Current User)` }]
              }
            />

            <SearchableSelect
              id="modal-action-source-select"
              label="Support Channel / Action Source"
              placeholder="Select support channel"
              value={actionSource}
              onChange={(val) => setActionSource(String(val))}
              options={ACTION_SOURCE_OPTIONS}
            />
          </div>

          {/* Action Step 3: Work Done Resolution Notes Editor */}
          <ResolutionNotesEditor
            id="modal-action-taken"
            label="Action Taken / What Was Done"
            required
            descriptionText="Describe diagnostic results, repairs, replacements, or guidance provided"
            value={actionTaken}
            onChange={setActionTaken}
            placeholder="• [Diagnostic]: Inspected symptoms and verified logs&#10;• [Action]: Performed troubleshooting steps and verified hardware&#10;• [Tested & Verified]: System confirmed fully operational and returned to user."
          />

          {/* Action Step 4: Timing Duration with SearchableSelect */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SearchableSelect
              id="modal-start-time-select"
              label="Action Start Time"
              placeholder="Select start time"
              value={startTime}
              onChange={(val) => setStartTime(String(val))}
              options={startTimeOptions}
            />

            <SearchableSelect
              id="modal-end-time-select"
              label="Action End Time"
              placeholder="Select end time"
              value={endTime}
              onChange={(val) => setEndTime(String(val))}
              options={endTimeOptions}
            />
          </div>

          {/* Submit Action Button */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className="rounded-xl border border-gray-200 dark:border-[#27272a] px-4 py-2.5 text-xs font-bold text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              ← Back to Report
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#5850EC] hover:bg-[#4F46E5] dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 px-6 py-2.5 text-xs font-bold text-white shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white dark:border-zinc-900 border-t-transparent mr-1" />
                  <span>Saving Action…</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Action & Update Status</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* ── Footer Navigation ── */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-[#27272a]">
        <div className="flex items-center gap-3">
          <Link
            to={`/logs/${currentLog.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5850EC] dark:text-zinc-300 hover:underline"
          >
            <span>Open Standalone Page</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Report</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-gray-100 dark:bg-zinc-800 px-5 py-2 text-xs font-semibold text-gray-700 dark:text-zinc-200 hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>

      {/* ── IT Support Disposal Modal ── */}
      {isDisposeModalOpen && (
        <Modal
          isOpen={isDisposeModalOpen}
          onClose={() => setIsDisposeModalOpen(false)}
          title="Dispose Hardware Asset (IT Support)"
          icon={Trash2}
          maxWidth="max-w-lg"
        >
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-[#27272a] space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-zinc-400">Device:</span>
                <span className="font-bold text-gray-900 dark:text-white">{computerName || 'Computer'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-zinc-400">IMS Code:</span>
                <span className="font-bold text-gray-900 dark:text-white">{imsCode}</span>
              </div>
            </div>

            <Select
              label="Disposal Reason *"
              value={disposeReason}
              onChange={(e) => setDisposeReason(e.target.value)}
              options={[
                { value: 'BEYOND_ECONOMIC_REPAIR', label: 'Beyond Economic Repair' },
                { value: 'OBSOLETE', label: 'End of Lifecycle / Obsolete' },
                { value: 'PHYSICAL_DAMAGE', label: 'Irreparable Physical Damage' },
                { value: 'UPGRADED', label: 'Replaced by New Hardware' },
                { value: 'LOST_STOLEN', label: 'Lost or Stolen' },
              ]}
            />

            <Select
              label="Approved By *"
              value={disposeApprovedBy}
              onChange={(e) => setDisposeApprovedBy(e.target.value)}
              options={[
                { value: 'IT Support', label: 'IT Support' },
                { value: 'ASMD', label: 'ASMD (Asset & Service Management Division)' },
              ]}
              helperText="Authorized authority for disposal (IT Support / ASMD)"
            />

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                Disposal Notes / Decommissioning Justification
              </label>
              <textarea
                rows={3}
                placeholder="Enter justification for disposal..."
                value={disposeRemarks}
                onChange={(e) => setDisposeRemarks(e.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#121215] px-4 py-2 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-[#27272a]">
              <button
                type="button"
                onClick={() => setIsDisposeModalOpen(false)}
                className="rounded-xl border border-gray-200 dark:border-[#27272a] px-4 py-2 text-xs font-bold text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDisposing}
                onClick={handleConfirmDisposeFromLog}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                {isDisposing ? 'Disposing...' : 'Confirm Disposal'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
