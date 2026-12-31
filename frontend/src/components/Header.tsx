import { useState, useRef, useEffect, type ReactNode } from 'react'
import { ArrowLeft, Calendar as CalendarIcon, X, Check, Filter } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PATHS } from '../routes/paths'
import { TIME_RANGE_OPTIONS } from '../utils/dateFilter'

export interface HeaderProps {
  title: string
  subtitle?: string
  timeRange?: string
  onTimeRangeChange?: (range: string) => void
  startDate?: string
  endDate?: string
  onDateRangeChange?: (start: string, end: string) => void
  actions?: ReactNode
  showTimeRanges?: boolean
  showBackButton?: boolean
}

export const Header = ({
  title,
  subtitle,
  timeRange: controlledTimeRange,
  onTimeRangeChange,
  startDate: controlledStartDate,
  endDate: controlledEndDate,
  onDateRangeChange,
  actions,
  showTimeRanges = true,
  showBackButton = false,
}: HeaderProps) => {
  const navigate = useNavigate()

  // Internal state when not controlled from outside
  const [internalTimeRange, setInternalTimeRange] = useState<string>('All')
  const [internalStartDate, setInternalStartDate] = useState<string>('')
  const [internalEndDate, setInternalEndDate] = useState<string>('')

  const activeTimeRange = controlledTimeRange !== undefined ? controlledTimeRange : internalTimeRange
  const activeStartDate = controlledStartDate !== undefined ? controlledStartDate : internalStartDate
  const activeEndDate = controlledEndDate !== undefined ? controlledEndDate : internalEndDate

  // Custom Date Range Popover state
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false)
  const [tempStart, setTempStart] = useState('')
  const [tempEnd, setTempEnd] = useState('')
  const popoverRef = useRef<HTMLDivElement>(null)

  // Keep temp date inputs in sync when popover opens
  useEffect(() => {
    if (isDatePickerOpen) {
      setTempStart(activeStartDate || '')
      setTempEnd(activeEndDate || '')
    }
  }, [isDatePickerOpen, activeStartDate, activeEndDate])

  // Close popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsDatePickerOpen(false)
      }
    }
    if (isDatePickerOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isDatePickerOpen])

  const handleRangeClick = (range: string) => {
    const nextRange = activeTimeRange === range && range !== 'All' ? 'All' : range

    if (onDateRangeChange) {
      onDateRangeChange('', '')
    } else {
      setInternalStartDate('')
      setInternalEndDate('')
    }

    if (onTimeRangeChange) {
      onTimeRangeChange(nextRange)
    } else {
      setInternalTimeRange(nextRange)
    }
  }

  const handleApplyCustomDates = () => {
    if (onTimeRangeChange) {
      onTimeRangeChange('All')
    } else {
      setInternalTimeRange('All')
    }

    if (onDateRangeChange) {
      onDateRangeChange(tempStart, tempEnd)
    } else {
      setInternalStartDate(tempStart)
      setInternalEndDate(tempEnd)
    }
    setIsDatePickerOpen(false)
  }

  const handleClearCustomDates = () => {
    setTempStart('')
    setTempEnd('')
    if (onDateRangeChange) {
      onDateRangeChange('', '')
    } else {
      setInternalStartDate('')
      setInternalEndDate('')
    }
    setIsDatePickerOpen(false)
  }

  const hasCustomDateRange = Boolean(activeStartDate || activeEndDate)
  const hasActiveTimeFilter = (activeTimeRange && activeTimeRange !== 'All') || hasCustomDateRange

  const formatCustomRangeLabel = () => {
    if (activeStartDate && activeEndDate) {
      return `${activeStartDate} → ${activeEndDate}`
    }
    if (activeStartDate) {
      return `From ${activeStartDate}`
    }
    if (activeEndDate) {
      return `Until ${activeEndDate}`
    }
    return 'Select dates'
  }

  return (
    <div className="mb-6 flex flex-col gap-3">
      {/* ── Main Header Row: Title (Left) + Quick Ranges & Select Dates (Right in same line) ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left Side: Title & Subtitle */}
        <div className="min-w-0">
          {showBackButton && (
            <button
              type="button"
              onClick={() => navigate(PATHS.DASHBOARD)}
              className="group mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED] dark:text-zinc-400 transition-colors hover:text-[#6D28D9] dark:hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
              <span>Back to Overview</span>
            </button>
          )}
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {/* Right Side: Quick Relative Time Ranges & Select Date Button in SAME line */}
        {showTimeRanges && (
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {/* Quick Relative Time Ranges */}
            <div className="inline-flex rounded-xl border border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#121215] p-1 shadow-2xs">
              {TIME_RANGE_OPTIONS.map((range) => {
                const isSelected = !hasCustomDateRange && activeTimeRange === range
                return (
                  <button
                    key={range}
                    type="button"
                    onClick={() => handleRangeClick(range)}
                    className={`rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1 text-xs transition-all duration-200 cursor-pointer active:scale-95 ${
                      isSelected
                        ? 'bg-[#7C3AED] text-white font-bold shadow-xs dark:bg-white dark:text-zinc-950'
                        : 'font-medium text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {range}
                  </button>
                )
              })}
            </div>

            {/* Custom Date Range Popover Button */}
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setIsDatePickerOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 sm:px-3 sm:py-1.5 text-xs font-medium shadow-2xs transition-all duration-200 active:scale-95 cursor-pointer ${
                  hasCustomDateRange
                    ? 'border-[#7C3AED] bg-purple-50 text-[#7C3AED] font-semibold dark:bg-[#27272a] dark:border-purple-500 dark:text-white'
                    : 'border-gray-200/80 dark:border-[#27272a] bg-white dark:bg-[#18181b] text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-[#27272a]'
                }`}
              >
                <CalendarIcon className={`h-3.5 w-3.5 ${hasCustomDateRange ? 'text-[#7C3AED] dark:text-white' : 'text-gray-500 dark:text-zinc-400'}`} />
                <span>{formatCustomRangeLabel()}</span>
              </button>

              {/* Date Range Popover */}
              {isDatePickerOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-2xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#121215] p-4 shadow-xl z-30 animate-modal-pop">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-[#27272a]">
                    <div className="flex items-center gap-1.5">
                      <Filter className="h-3.5 w-3.5 text-[#7C3AED]" />
                      <span className="text-xs font-bold text-gray-800 dark:text-zinc-200">Custom Date Range</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsDatePickerOpen(false)}
                      className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3 py-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 dark:text-zinc-400 mb-1">
                        From Date
                      </label>
                      <input
                        type="date"
                        value={tempStart}
                        onChange={(e) => setTempStart(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#18181b] px-3 py-1.5 text-xs text-gray-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 dark:text-zinc-400 mb-1">
                        To Date
                      </label>
                      <input
                        type="date"
                        value={tempEnd}
                        onChange={(e) => setTempEnd(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#18181b] px-3 py-1.5 text-xs text-gray-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-[#27272a]">
                    <button
                      type="button"
                      onClick={handleClearCustomDates}
                      className="text-xs text-gray-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 cursor-pointer font-medium"
                    >
                      Clear
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsDatePickerOpen(false)}
                        className="rounded-lg px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyCustomDates}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-3 py-1 text-xs font-bold shadow-xs cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        <span>Apply</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Clear Filter Badge if active */}
            {hasActiveTimeFilter && (
              <button
                type="button"
                onClick={() => {
                  if (onTimeRangeChange) onTimeRangeChange('All')
                  else setInternalTimeRange('All')
                  if (onDateRangeChange) onDateRangeChange('', '')
                  else {
                    setInternalStartDate('')
                    setInternalEndDate('')
                  }
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-100 dark:bg-zinc-800 text-[11px] font-medium text-gray-600 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700 cursor-pointer"
                title="Reset date filters"
              >
                <X className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Optional Actions Row (renders underneath if actions prop is passed) */}
      {actions && (
        <div className="flex items-center justify-end gap-2 flex-wrap">
          {actions}
        </div>
      )}
    </div>
  )
}
