import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Search,
  Shield,
  Home,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock3,
  ClipboardList,
  Hash,
} from 'lucide-react'
import {
  publicApi,
  type TrackedLog,
  type TrackIssuePayload,
} from '../api/publicApi'
import { PATHS } from '../routes/paths'
import nrbBackground from '../assets/nrb-background.png'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { Pagination } from '../components/Pagination'
import { extractCleanLogDescription } from '../utils/logUtils'

// ─── Types ───────────────────────────────────────────────────────────────────

type ResolutionStatus =
  | 'RESOLVED'
  | 'UNRESOLVED'
  | 'IN_PROGRESS'
  | 'REFERRED_TO_DISPOSAL'
  | string

interface FormErrors {
  staffCode?: string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(dateStr: string): string {
  if (!dateStr) return '—'
  try {
    return new Date(dateStr).toLocaleString('en-NP', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return dateStr
  }
}

function humanizeLogType(raw: string): string {
  const map: Record<string, string> = {
    UPDATE: 'Update',
    ERROR: 'Error',
    MAINTENANCE: 'Maintenance',
    ASSIGNMENT: 'Assignment',
    SECURITY: 'Security',
    OTHER: 'Other',
    HARDWARE: 'Hardware',
    SOFTWARE: 'Software',
    NETWORK: 'Network',
  }
  return map[raw?.toUpperCase()] ?? raw ?? '—'
}

/** Resolver column logic per the spec */
function resolverCell(log: TrackedLog): string {
  const status = (log.resolution_status ?? '').toUpperCase()
  if (status === 'UNRESOLVED') return 'N/A'
  return log.resolver_name?.trim() || '—'
}

// ─── Status badge (light-theme, inline) ──────────────────────────────────────

interface StatusBadgeInlineProps {
  status: ResolutionStatus
}

function StatusBadgeInline({ status }: StatusBadgeInlineProps) {
  const upper = (status ?? '').toUpperCase()

  type BadgeConfig = {
    label: string
    className: string
    Icon: React.ElementType
  }

  const config: BadgeConfig = (() => {
    switch (upper) {
      case 'RESOLVED':
        return {
          label: 'Resolved',
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          Icon: CheckCircle2,
        }
      case 'IN_PROGRESS':
        return {
          label: 'In Progress',
          className: 'bg-amber-50 text-amber-700 border-amber-200',
          Icon: Clock3,
        }
      case 'REFERRED_TO_DISPOSAL':
        return {
          label: 'Referred to Disposal',
          className: 'bg-gray-100 text-gray-600 border-gray-200',
          Icon: AlertCircle,
        }
      default:
        // UNRESOLVED
        return {
          label: 'Unassigned',
          className: 'bg-rose-50 text-rose-700 border-rose-200',
          Icon: AlertCircle,
        }
    }
  })()

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${config.className}`}
    >
      <config.Icon className="h-3 w-3 shrink-0" />
      {config.label}
    </span>
  )
}

const ROWS_PER_PAGE = 10

// ─── Main Component ───────────────────────────────────────────────────────────

export default function TrackIssuePortal() {
  // ── Form state
  const [staffCode, setStaffCode] = useState<string>('')
  const [errors, setErrors] = useState<FormErrors>({})

  // ── Fetch state
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [logs, setLogs] = useState<TrackedLog[] | null>(null)
  const [staffInfo, setStaffInfo] = useState<{
    name?: string | null
    department?: string | null
    staffCode?: string | null
  } | null>(null)
  const [currentPage, setCurrentPage] = useState<number>(1)

  // Force light theme (mirrors ReportIssuePortal)
  useEffect(() => {
    const root = document.documentElement
    const hadDark = root.classList.contains('dark')
    if (hadDark) root.classList.remove('dark')
    return () => {
      if (hadDark) root.classList.add('dark')
    }
  }, [])

  // ── Validation
  function validate(): boolean {
    const next: FormErrors = {}
    if (!staffCode.trim()) next.staffCode = 'Staff code is required.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  // ── Submit
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    if (!validate()) return

    setIsLoading(true)
    setFetchError(null)
    setLogs(null)
    setStaffInfo(null)
    setCurrentPage(1)

    const cleanStaffCode = staffCode.trim()
    const payload: TrackIssuePayload = {
      staff_code: cleanStaffCode,
    }

    try {
      const [result, lookup] = await Promise.all([
        publicApi.trackIssue(payload),
        publicApi.lookupStaff(cleanStaffCode).catch(() => null),
      ])
      setLogs(result)
      if (lookup?.found) {
        setStaffInfo({
          name: lookup.reporter_name,
          department: lookup.department_name,
          staffCode: lookup.staff_code,
        })
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; detail?: string } } }
      const msg =
        axiosErr?.response?.data?.error ??
        axiosErr?.response?.data?.detail ??
        'Failed to fetch issue logs. Please check your staff code and try again.'
      setFetchError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  // ── Reset
  function handleReset(): void {
    setStaffCode('')
    setErrors({})
    setLogs(null)
    setStaffInfo(null)
    setFetchError(null)
    setCurrentPage(1)
  }

  // Derived staff details
  const staffName =
    logs?.find((l) => l.staff_name?.trim())?.staff_name?.trim() ||
    logs?.find((l) => l.reporter_name?.trim())?.reporter_name?.trim() ||
    staffInfo?.name?.trim() ||
    ''

  const matchedStaffCode =
    logs?.find((l) => l.staff_code?.trim())?.staff_code?.trim() ||
    staffInfo?.staffCode?.trim() ||
    staffCode.trim()

  const departmentName =
    logs?.find((l) => l.department_name?.trim())?.department_name?.trim() ||
    staffInfo?.department?.trim() ||
    ''

  // ── Pagination logic
  const totalLogs = logs?.length ?? 0
  const totalPages = Math.max(1, Math.ceil(totalLogs / ROWS_PER_PAGE))
  const safePage = Math.min(Math.max(1, currentPage), totalPages)
  const paginatedLogs = logs
    ? logs.slice((safePage - 1) * ROWS_PER_PAGE, safePage * ROWS_PER_PAGE)
    : []

  const pageNumbers = (() => {
    const pages: (number | '...')[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else if (safePage <= 3) {
      pages.push(1, 2, 3, '...', totalPages - 2, totalPages - 1, totalPages)
    } else if (safePage >= totalPages - 2) {
      pages.push(1, '...', totalPages - 2, totalPages - 1, totalPages)
    } else {
      pages.push(1, '...', safePage - 1, safePage, safePage + 1, '...', totalPages)
    }
    return pages
  })()

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="relative flex min-h-screen items-start justify-center px-4 py-8 sm:py-12 font-sans">
      {/* Fixed background — matches ReportIssuePortal */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-cover bg-no-repeat pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.55)), url(${nrbBackground})`,
          backgroundPosition: 'center 30%',
        }}
      />

      <div className="w-full max-w-6xl rounded-3xl bg-white border border-gray-100 p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-100">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-100/80 text-[11px] font-semibold text-[#7C3AED] mb-2">
              <Shield className="h-3 w-3" />
              <span>IT Support Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
              Track Your Issue Status
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Enter your Staff Code used when reporting the issue to view its current status and resolution history.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <Link
              to={PATHS.LANDING}
              className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 px-4 py-2.5 text-xs font-bold text-gray-700 shadow-2xs hover:shadow-xs transition-all active:scale-95 cursor-pointer w-fit group"
            >
              <Home className="h-4 w-4 text-[#7C3AED] transition-transform duration-200 group-hover:scale-110" />
              <span>Home</span>
            </Link>
          </div>
        </div>

        {/* ── Search Form — single inline row ── */}
        <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4 sm:p-5 shadow-2xs">
          <form onSubmit={handleSubmit} noValidate>
            <div className="flex flex-col sm:flex-row sm:items-start gap-3">

              {/* Staff Code */}
              <div className="flex-1 space-y-1">
                <label htmlFor="track-staff-code" className="block text-xs font-semibold text-gray-600">
                  <span className="inline-flex items-center gap-1">
                    <Hash className="h-3 w-3 text-[#7C3AED]" />
                    Enter Staff Code
                  </span>
                </label>
                <Input
                  id="track-staff-code"
                  type="text"
                  placeholder="e.g. STF-1029 or 12345"
                  value={staffCode}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setStaffCode(e.target.value)
                    if (errors.staffCode) setErrors((prev) => ({ ...prev, staffCode: undefined }))
                  }}
                  error={errors.staffCode}
                />
              </div>

              {/* Buttons — aligned to input bottom */}
              <div className="flex items-end gap-2 pb-0 sm:pt-[1.375rem]">
                <Button
                  variant="outline"
                  size="md"
                  type="button"
                  onClick={handleReset}
                  disabled={isLoading}
                  className="cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                  Clear
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  disabled={isLoading}
                  className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent mr-1.5" />
                      <span>Searching…</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-3.5 w-3.5 mr-1.5" />
                      <span>Track Issues</span>
                    </>
                  )}
                </Button>
              </div>

            </div>
          </form>
        </div>

        {/* ── Fetch Error ── */}
        {fetchError && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-500" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* ── Results ── */}
        {logs !== null && (
          <div className="space-y-4">
            {logs.length === 0 ? (
              /* Empty state */
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 py-14 text-center">
                <ClipboardList className="h-10 w-10 text-gray-300" />
                <p className="text-sm font-semibold text-gray-500">
                  No issues found under Staff Code "{staffCode}".
                </p>
                <p className="text-xs text-gray-400 max-w-xs">
                  Make sure you enter the exact Staff Code submitted during issue reporting.
                </p>
              </div>
            ) : (
              <>
                {/* ── Staff Information Card ── */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-purple-100 bg-purple-50/40 px-5 py-3 shadow-2xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                    <span className="text-gray-500 font-medium">Staff Name:</span>
                    <span className="font-bold text-gray-900">
                      {staffName || 'Staff Member'}
                    </span>

                    {matchedStaffCode && (
                      <>
                        <span className="hidden sm:inline text-gray-300">•</span>
                        <span className="text-gray-500 font-medium">Staff Code:</span>
                        <span className="font-mono font-semibold text-gray-800">
                          {matchedStaffCode}
                        </span>
                      </>
                    )}

                    {departmentName && (
                      <>
                        <span className="hidden sm:inline text-gray-300">•</span>
                        <span className="text-gray-500 font-medium">Department:</span>
                        <span className="font-semibold text-gray-800">
                          {departmentName}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="inline-flex items-center px-3 py-1 rounded-full bg-purple-100/80 border border-purple-200/60 text-xs font-bold text-[#7C3AED] self-start sm:self-center shrink-0">
                    {logs.length} {logs.length === 1 ? 'Issue' : 'Issues'} Found
                  </div>
                </div>

                {/* ── List of Issues Header ── */}
                <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">
                      List of Issues
                    </h3>
                  </div>
                </div>

                {/* Results table */}
                <div className="overflow-x-auto rounded-2xl border border-gray-100 shadow-2xs">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 bg-gray-50/80">
                        {(
                          [
                            'Date',
                            'Staff Name',
                            'Issue Type',
                            'Issue Summary',
                            'Status',
                            'Resolver',
                          ] as const
                        ).map((col) => (
                          <th
                            key={col}
                            scope="col"
                            className="whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-gray-400"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {paginatedLogs.map((log) => {
                        const resolver = resolverCell(log)
                        const cleanSummary = extractCleanLogDescription(log.description)
                        const logStaffName = log.staff_name || log.reporter_name || staffName || '—'
                        return (
                          <tr
                            key={log.id}
                            className="hover:bg-gray-50/60 transition-colors"
                          >
                            {/* Date */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-gray-600 font-mono">
                              {formatDate(log.log_date)}
                            </td>

                            {/* Staff Name */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-gray-900">
                              {logStaffName}
                            </td>

                            {/* Log Type */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100">
                                {humanizeLogType(log.log_type)}
                              </span>
                            </td>

                            {/* Log Summary */}
                            <td className="px-4 py-3.5 text-xs text-gray-700 max-w-xs">
                              <p
                                className="line-clamp-2 leading-relaxed"
                                title={cleanSummary || undefined}
                              >
                                {cleanSummary || '—'}
                              </p>
                            </td>

                            {/* Status */}
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <StatusBadgeInline status={log.resolution_status} />
                            </td>

                            {/* Resolver */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                              {resolver === 'N/A' ? (
                                <span className="text-gray-400 font-medium">N/A</span>
                              ) : (
                                <span className="font-semibold text-gray-800">{resolver}</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <Pagination
                      currentPage={safePage}
                      totalPages={totalPages}
                      pageNumbers={pageNumbers}
                      onPageChange={setCurrentPage}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ── Footer tip ── */}
        <div className="flex items-center gap-2 rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 px-4 py-3.5 text-xs text-gray-500">
          <Clock3 className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            Issue statuses are updated by IT staff. For urgent concerns, please contact the IT
            Department directly at{' '}
            <span className="font-semibold text-gray-700"><a
              href="mailto:hwsupport@nrb.org.np"
              className="transition-colors hover:text-violet-600"
            >
              hwsupport@nrb.org.np
            </a></span>.
          </span>
        </div>
      </div>
    </div>
  )
}
