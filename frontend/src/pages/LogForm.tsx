/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useMemo } from 'react'
import {
  Monitor,
  Shield,
} from 'lucide-react'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { Select } from '../components/Select'
import { SearchableSelect } from '../components/SearchableSelect'
import { ResolutionNotesEditor } from '../components/ResolutionNotesEditor'
import type { LogPayload, LogType, LogStatus, ComputerLog } from '../types/log'
import type { DepartmentOption } from '../api/dropdownApi'
import { useAuth } from '../context/AuthContext'
import { getStoredUser } from '../utils/tokenStorage'
import { userService } from '../api/userApi'
import { computerApi } from '../api/computerApi'

interface ComputerOption {
  id: number
  ims_code?: string | null
  host_name?: string | null
  ip_address?: string | null
  model?: { name: string } | null
  department?: { id: number; name: string } | null
}

interface LogFormProps {
  onCancel: () => void
  onSave: (payload: LogPayload) => Promise<void>
  isSaving?: boolean
  initialValues?: ComputerLog | null
  computers?: ComputerOption[]
  departments?: DepartmentOption[]
  currentUserName?: string
}

const LOG_TYPE_OPTIONS: { value: LogType; label: string }[] = [
  { value: 'UPDATE', label: 'Update / Patch' },
  { value: 'ERROR', label: 'Error / System Failure' },
  { value: 'MAINTENANCE', label: 'Maintenance / Servicing' },
  { value: 'ASSIGNMENT', label: 'Assignment / Transfer' },
  { value: 'SECURITY', label: 'Security Patch / Antivirus' },
  { value: 'OTHER', label: 'Other Activity' },
]

const ACTION_SOURCE_OPTIONS = [
  { value: 'Physical On-Site Visit', label: 'Physical On-Site Visit' },
  { value: 'Team Viewer', label: 'Team Viewer' },
  { value: 'AnyDesk', label: 'AnyDesk' },
  { value: 'Remote Desktop (RDP)', label: 'Remote Desktop (RDP)' },
  { value: 'SSH / Terminal', label: 'SSH / Terminal' },
  { value: 'Phone Support', label: 'Phone Support' },
  { value: 'Hardware Lab', label: 'Hardware Lab' },
  { value: 'Help Portal', label: 'Help Portal' },
  { value: 'Other', label: 'Other' },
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

export const LogForm: React.FC<LogFormProps> = ({
  onCancel,
  onSave,
  isSaving = false,
  initialValues,
  computers = [],
  departments = [],
  currentUserName,
}) => {
  const { user } = useAuth()
  const loggedInName = useMemo(() => {
    const u = user || getStoredUser()
    if (!u) return currentUserName || 'Admin'
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim()
    return fullName || u.username || currentUserName || 'Admin'
  }, [user, currentUserName])

  const [adminUsers, setAdminUsers] = useState<{ value: string; label: string }[]>([
    { value: loggedInName, label: `${loggedInName} (Current User)` },
  ])

  const [deviceList, setDeviceList] = useState<ComputerOption[]>(computers)
  const [isLoadingDevices, setIsLoadingDevices] = useState(false)

  useEffect(() => {
    if (computers && computers.length > 0) {
      setDeviceList(computers)
    } else {
      setIsLoadingDevices(true)
      computerApi
        .list()
        .then((list: any) => {
          if (Array.isArray(list) && list.length > 0) {
            setDeviceList(list)
          }
        })
        .catch(console.error)
        .finally(() => setIsLoadingDevices(false))
    }
  }, [computers])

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

        const matchingUser = users.find(
          (u) =>
            (user?.id && u.id === user.id) ||
            (user?.username && u.username?.toLowerCase() === user.username?.toLowerCase()) ||
            (loggedInName &&
              (u.full_name?.toLowerCase() === loggedInName.toLowerCase() ||
                u.username?.toLowerCase() === loggedInName.toLowerCase()))
        )

        const resolvedName = matchingUser
          ? matchingUser.full_name ||
            [matchingUser.first_name, matchingUser.last_name].filter(Boolean).join(' ').trim() ||
            matchingUser.username
          : loggedInName

        if (!mapped.some((o) => o.value.toLowerCase() === resolvedName.toLowerCase())) {
          mapped.unshift({ value: resolvedName, label: `${resolvedName} (Current User)` })
        }

        setAdminUsers(mapped)
        if (!initialValues?.authorized_by) {
          setAuthorizedBy(resolvedName)
        }
      })
      .catch(() => {
        setAdminUsers([{ value: loggedInName, label: `${loggedInName} (Current User)` }])
      })
  }, [user, loggedInName, initialValues])

  const [computerId, setComputerId] = useState<string>(
    initialValues?.computer?.id
      ? String(initialValues.computer.id)
      : initialValues?.computer_id
      ? String(initialValues.computer_id)
      : ''
  )
  const [customIms, setCustomIms] = useState<string>(
    initialValues?.computer_ims || initialValues?.computer?.ims_code || ''
  )
  const [computerName, setComputerName] = useState<string>(
    initialValues?.computer?.host_name || ''
  )
  const [assignedUser, setAssignedUser] = useState<string>(
    initialValues?.assigned_user || ''
  )
  const [logType, setLogType] = useState<LogType>(initialValues?.log_type || 'UPDATE')
  const [departmentId, setDepartmentId] = useState<string>(
    initialValues?.department?.id
      ? String(initialValues.department.id)
      : initialValues?.department_id
      ? String(initialValues.department_id)
      : ''
  )
  const [authorizedBy, setAuthorizedBy] = useState<string>(
    initialValues?.authorized_by || loggedInName
  )
  const [performerRole, setPerformerRole] = useState<string>(
    initialValues?.performer_role || 'Senior Systems Administrator'
  )
  const [ipAddress, setIpAddress] = useState<string>(
    initialValues?.ip_address || initialValues?.computer?.ip_address || ''
  )
  const [actionSource, setActionSource] = useState<string>(
    initialValues?.action_source || 'Physical On-Site Visit'
  )
  const [startTime, setStartTime] = useState<string>(
    initialValues?.start_time || '10:00 AM'
  )
  const [endTime, setEndTime] = useState<string>(
    initialValues?.end_time || '11:00 AM'
  )
  const [resolutionStatus, setResolutionStatus] = useState<LogStatus>(
    initialValues?.resolution_status || 'RESOLVED'
  )
  const [description, setDescription] = useState<string>(initialValues?.description || '')
  const [actionTaken, setActionTaken] = useState<string>(initialValues?.action_taken || '')
  const [errors, setErrors] = useState<Record<string, string>>({})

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

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!description.trim()) {
      errs.description = 'Description is required'
    }
    if (!authorizedBy.trim()) {
      errs.authorizedBy = 'Performed By is required'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleComputerChange = (idStr: string) => {
    setComputerId(idStr)
    if (!idStr) {
      setCustomIms('')
      setComputerName('')
      setIpAddress('')
      return
    }

    const selected =
      deviceList.find((c) => String(c.id) === idStr) ||
      (initialValues?.computer && String(initialValues.computer.id) === idStr
        ? (initialValues.computer as ComputerOption)
        : null)

    if (selected) {
      if (selected.ims_code) setCustomIms(selected.ims_code)
      if (selected.host_name) setComputerName(selected.host_name)
      if (selected.ip_address) setIpAddress(selected.ip_address)
      if (selected.department?.id) setDepartmentId(String(selected.department.id))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const selectedComp = deviceList.find((c) => String(c.id) === computerId)
    const fallbackIms = customIms || selectedComp?.ims_code || selectedComp?.host_name || 'Device'

    const payload: LogPayload = {
      computer_id: computerId ? Number(computerId) : null,
      computer_ims: fallbackIms,
      log_type: logType,
      department_id: departmentId ? Number(departmentId) : null,
      authorized_by: authorizedBy.trim(),
      performer_role: performerRole.trim() || 'Senior Systems Administrator',
      assigned_user: assignedUser.trim() || null,
      ip_address: ipAddress.trim() || null,
      action_source: actionSource,
      start_time: startTime.trim() || null,
      end_time: endTime.trim() || null,
      resolution_status: resolutionStatus,
      description: description.trim(),
      action_taken: actionTaken.trim() || null,
    }

    await onSave(payload)
  }

  const computerOptions = useMemo(() => {
    const list = [...deviceList]

    if (
      initialValues?.computer?.id &&
      !list.some((c) => String(c.id) === String(initialValues.computer!.id))
    ) {
      list.unshift(initialValues.computer as ComputerOption)
    } else if (
      initialValues?.computer_id &&
      !list.some((c) => String(c.id) === String(initialValues.computer_id))
    ) {
      list.unshift({
        id: initialValues.computer_id,
        ims_code: initialValues.computer_ims || undefined,
        host_name: initialValues.computer?.host_name || undefined,
      } as ComputerOption)
    }

    const options = list.map((c) => {
      const parts = [
        c.ims_code ? `IMS: ${c.ims_code}` : null,
        c.host_name,
        c.ip_address,
        c.model?.name,
        c.department?.name ? `(${c.department.name})` : null,
      ].filter(Boolean)
      const label = parts.length > 0 ? parts.join(' • ') : `Device #${c.id}`
      return { value: String(c.id), label }
    })

    return [
      { value: '', label: '— No Associated Device (Clear Selection) —' },
      ...options,
    ]
  }, [deviceList, initialValues])

  const deptOptions = [
    { value: '', label: 'Default (IT Department)' },
    ...departments.map((d) => ({ value: String(d.id), label: d.name })),
  ]

  return (
    <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6 sm:space-y-8">
      {/* ── Section 1: Device Context ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-zinc-800 text-[#5850EC] dark:text-zinc-300 shadow-2xs">
            <Monitor className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Device Context
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Associated workstation or device records</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <SearchableSelect
            id="log-computer-select"
            label="Associated Device"
            placeholder="Search & select device (IMS, Hostname, IP, Model)..."
            value={computerId}
            onChange={(val) => handleComputerChange(String(val))}
            options={computerOptions}
            isLoading={isLoadingDevices}
          />
          <Input
            id="log-custom-ims"
            label="IMS Code *"
            placeholder="e.g. NRB/IT/2021/459"
            value={customIms}
            onChange={(e) => setCustomIms(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            id="log-comp-name"
            label="Computer / Host Name"
            placeholder="Enter computer hostname (e.g. NRB-WS-FIN-021)"
            value={computerName}
            onChange={(e) => setComputerName(e.target.value)}
          />
          <Input
            id="log-assigned-user"
            label="Assigned User"
            placeholder="Enter assigned employee / staff name"
            value={assignedUser}
            onChange={(e) => setAssignedUser(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Select
            id="log-department-select"
            label="Department"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            options={deptOptions}
          />
          <Input
            id="log-ip-address"
            label="Device IP Address"
            placeholder="Enter device IPv4 address (e.g. 192.168.10.42)"
            value={ipAddress}
            onChange={(e) => setIpAddress(e.target.value)}
          />
        </div>
      </div>

      {/* ── Section 2: Administrative Audit & Status ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60 dark:border-[#27272a]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-zinc-800 text-[#5850EC] dark:text-zinc-300 shadow-2xs">
            <Shield className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-gray-800 dark:text-zinc-200">
              Administrative Audit & Classification
            </h4>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Activity classification, performed authority, and session duration</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Select
            id="log-type-select"
            label="Log Type *"
            value={logType}
            onChange={(e) => setLogType(e.target.value as LogType)}
            options={LOG_TYPE_OPTIONS}
          />
          <Select
            id="log-status-select"
            label="Resolution Status *"
            value={resolutionStatus}
            onChange={(e) => setResolutionStatus(e.target.value as LogStatus)}
            options={[
              { value: 'RESOLVED', label: 'Resolved' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'UNRESOLVED', label: 'Unresolved / Critical' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <SearchableSelect
            id="log-authorized-by"
            label="Performed By *"
            placeholder="Select administrator / staff"
            value={authorizedBy}
            onChange={(val) => setAuthorizedBy(String(val))}
            error={errors.authorizedBy}
            options={
              adminUsers.length > 0
                ? adminUsers
                : [{ value: loggedInName, label: `${loggedInName} (Current User)` }]
            }
          />
          <Input
            id="log-performer-role"
            label="Performer Role / Title"
            placeholder="e.g. Senior Systems Administrator / IT Support Officer"
            value={performerRole}
            onChange={(e) => setPerformerRole(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <SearchableSelect
            id="log-action-source"
            label="Action Source"
            placeholder="Select action source"
            value={actionSource}
            onChange={(val) => setActionSource(String(val))}
            options={ACTION_SOURCE_OPTIONS}
          />
          <SearchableSelect
            id="log-start-time"
            label="Start Period"
            placeholder="Select start time"
            value={startTime}
            onChange={(val) => setStartTime(String(val))}
            options={startTimeOptions}
          />
          <SearchableSelect
            id="log-end-time"
            label="End Period"
            placeholder="Select end time"
            value={endTime}
            onChange={(val) => setEndTime(String(val))}
            options={endTimeOptions}
          />
        </div>
      </div>

      {/* ── Section 3: Activity Description & Resolution Notes ── */}
      <div className="rounded-2xl border border-gray-100 dark:border-[#27272a] bg-gray-50/70 dark:bg-[#18181b]/70 p-6 sm:p-7 space-y-6 shadow-2xs">
        <div className="space-y-2">
          <label
            htmlFor="log-description"
            className="block text-sm font-semibold text-gray-700 dark:text-zinc-200"
          >
            Description of Activity *
          </label>
          <textarea
            id="log-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detail problem symptoms, error messages, and triggers (e.g. System reported repeated BSOD errors following Windows security patch KB5023706. Performed full hardware diagnostic check)..."
            className={`w-full rounded-2xl border bg-white dark:bg-[#18181b] p-4 text-sm text-gray-900 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:border-[#7C3AED] dark:focus:border-zinc-500 focus:outline-hidden focus:ring-2 focus:ring-[#7C3AED]/20 dark:focus:ring-zinc-700/40 transition-all ${
              errors.description
                ? 'border-red-400 dark:border-red-500 ring-2 ring-red-400/20'
                : 'border-gray-200 dark:border-[#27272a] hover:border-gray-300 dark:hover:border-zinc-600'
            }`}
          />
          {errors.description && (
            <p className="text-xs font-medium text-red-500 dark:text-red-400">{errors.description}</p>
          )}
        </div>

        <ResolutionNotesEditor
          id="log-action-taken"
          label="Action Taken / Resolution Notes"
          descriptionText="Describe diagnostic results, repairs, replacements, or guidance provided"
          value={actionTaken}
          onChange={setActionTaken}
          placeholder="• [Diagnostic]: Inspected symptoms and verified logs&#10;• [Action]: Performed troubleshooting steps and verified hardware&#10;• [Tested & Verified]: System confirmed fully operational and returned to user."
        />
      </div>

      {/* ── Footer Actions ── */}
      <div className="flex items-center justify-end gap-3.5 pt-6 border-t border-gray-100 dark:border-[#27272a]">
        <Button variant="outline" size="md" type="button" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          type="submit"
          disabled={isSaving}
          className="bg-[#7C3AED] hover:bg-[#6D28D9] dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 text-white px-6 cursor-pointer font-bold"
        >
          {isSaving ? 'Saving…' : initialValues ? 'Update Log' : 'Create Log'}
        </Button>
      </div>
    </form>
  )
}
