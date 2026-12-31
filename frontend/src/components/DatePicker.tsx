 import { useState, useRef, useEffect, useId } from 'react'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X, Clock } from 'lucide-react'
import clsx from 'clsx'
import { adToBs, formatDisplayDate } from '../utils/nepaliDate'

export interface DatePickerProps {
  label?: string
  value?: string // YYYY-MM-DD
  onChange: (value: string) => void
  error?: string
  helperText?: string
  placeholder?: string
  disabled?: boolean
  readOnly?: boolean
  minDate?: string
  maxDate?: string
  id?: string
  name?: string
  className?: string
  showQuickPresets?: boolean
  showBsBadge?: boolean
  presetMode?: 'all' | 'todayOnly'
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const DAYS_OF_WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

export function DatePicker({
  label,
  value = '',
  onChange,
  error,
  helperText,
  placeholder = 'Select date (YYYY-MM-DD)',
  disabled = false,
  readOnly = false,
  minDate,
  maxDate,
  id,
  className,
  showQuickPresets = true,
  showBsBadge = true,
  presetMode = 'all',
}: DatePickerProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const containerRef = useRef<HTMLDivElement>(null)

  const [isOpen, setIsOpen] = useState(false)

  // Parse initial view date
  const parsedDate = value ? new Date(value + 'T00:00:00') : new Date()
  const validParsed = !isNaN(parsedDate.getTime()) ? parsedDate : new Date()

  const [viewYear, setViewYear] = useState<number>(validParsed.getFullYear())
  const [viewMonth, setViewMonth] = useState<number>(validParsed.getMonth())

  // Keep view in sync when value changes externally
  useEffect(() => {
    if (value) {
      const d = new Date(value + 'T00:00:00')
      if (!isNaN(d.getTime())) {
        setViewYear(d.getFullYear())
        setViewMonth(d.getMonth())
      }
    }
  }, [value])

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Calendar math
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay()

  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate()

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const formatDateStr = (y: number, m: number, d: number): string => {
    const mm = String(m + 1).padStart(2, '0')
    const dd = String(d).padStart(2, '0')
    return `${y}-${mm}-${dd}`
  }

  const handleSelectDay = (day: number, monthOffset = 0) => {
    if (disabled || readOnly) return
    let targetYear = viewYear
    let targetMonth = viewMonth + monthOffset

    if (targetMonth < 0) {
      targetMonth = 11
      targetYear -= 1
    } else if (targetMonth > 11) {
      targetMonth = 0
      targetYear += 1
    }

    const dateStr = formatDateStr(targetYear, targetMonth, day)

    if (minDate && dateStr < minDate) return
    if (maxDate && dateStr > maxDate) return

    onChange(dateStr)
    setIsOpen(false)
  }

  const handleSelectToday = () => {
    const today = new Date()
    const y = today.getFullYear()
    const m = today.getMonth()
    const d = today.getDate()
    setViewYear(y)
    setViewMonth(m)
    handleSelectDay(d, 0)
  }

  const handleAddYears = (yearsToAdd: number) => {
    const baseDate = value ? new Date(value + 'T00:00:00') : new Date()
    const targetDate = new Date(baseDate)
    targetDate.setFullYear(targetDate.getFullYear() + yearsToAdd)

    const y = targetDate.getFullYear()
    const m = targetDate.getMonth()
    const d = targetDate.getDate()
    setViewYear(y)
    setViewMonth(m)
    const dateStr = formatDateStr(y, m, d)
    onChange(dateStr)
    setIsOpen(false)
  }

  const handleClear = () => {
    onChange('')
    setIsOpen(false)
  }

  // Generate grid cells
  const gridCells = []

  // Leading days from previous month
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthDays - i
    gridCells.push({
      day,
      monthOffset: -1,
      isCurrentMonth: false,
      dateStr: formatDateStr(viewYear, viewMonth - 1, day),
    })
  }

  // Days of current month
  const todayStr = formatDateStr(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatDateStr(viewYear, viewMonth, d)
    gridCells.push({
      day: d,
      monthOffset: 0,
      isCurrentMonth: true,
      dateStr,
      isToday: dateStr === todayStr,
      isSelected: value === dateStr,
    })
  }

  // Trailing days for next month to complete 6 weeks grid (42 cells total)
  const remainingCells = 42 - gridCells.length
  for (let d = 1; d <= remainingCells; d++) {
    gridCells.push({
      day: d,
      monthOffset: 1,
      isCurrentMonth: false,
      dateStr: formatDateStr(viewYear, viewMonth + 1, d),
    })
  }

  const bsInfo = value ? adToBs(value) : null
  const displayFormatted = value ? formatDisplayDate(value) : ''

  // Year options list for drop-down (1990 to 2045)
  const yearOptions = Array.from({ length: 56 }, (_, i) => 1990 + i)

  return (
    <div ref={containerRef} className={clsx('relative w-full space-y-2', className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-gray-700 dark:text-zinc-200"
        >
          {label}
        </label>
      )}

      {/* Input Field Display */}
      <div className="relative flex items-center">
        <button
          type="button"
          id={inputId}
          disabled={disabled}
          onClick={() => !readOnly && !disabled && setIsOpen((prev) => !prev)}
          className={clsx(
            'w-full text-left rounded-xl border px-4 py-3 text-sm min-h-[44px] transition-all duration-200 ease-out outline-none flex items-center justify-between',
            readOnly
              ? 'border-gray-200 dark:border-[#27272a] bg-gray-50/80 dark:bg-[#0f0f11] text-gray-600 dark:text-zinc-400 cursor-default'
              : 'bg-white dark:bg-[#18181b] text-gray-900 dark:text-[#f4f4f5] shadow-2xs',
            !readOnly &&
              !disabled &&
              (error
                ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                : 'border-gray-200 dark:border-[#27272a] hover:border-gray-300 dark:hover:border-zinc-600 focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 dark:focus:ring-purple-400/20'),
            disabled && 'opacity-50 cursor-not-allowed bg-gray-50 dark:bg-[#0f0f11]'
          )}
        >
          <div className="flex items-center gap-2.5 truncate">
            <CalendarIcon className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
            {value ? (
              <span className="font-medium text-gray-900 dark:text-zinc-100 truncate">
                {value} <span className="text-gray-400 dark:text-zinc-500 font-normal">({displayFormatted})</span>
              </span>
            ) : (
              <span className="text-gray-400 dark:text-zinc-500 truncate">{placeholder}</span>
            )}
          </div>

          <div className="flex items-center gap-1 ml-2 shrink-0">
            {value && !disabled && !readOnly && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear date"
                onClick={(e) => {
                  e.stopPropagation()
                  handleClear()
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation()
                    handleClear()
                  }
                }}
                className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </button>
      </div>

      {/* BS Date Conversion Badge under input */}
      {showBsBadge && bsInfo && (
        <div className="flex items-center gap-2 text-xs text-purple-700 dark:text-purple-300 bg-purple-50/80 dark:bg-purple-950/40 border border-purple-200/60 dark:border-purple-800/40 px-3 py-1.5 rounded-xl">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>BS Date: <strong className="font-semibold">{bsInfo.formatted}</strong></span>
        </div>
      )}

      {error && (
        <p id={`${inputId}-error`} className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {!error && helperText && (
        <p className="text-xs text-gray-500 dark:text-zinc-400">{helperText}</p>
      )}

      {/* Interactive Calendar Popover Dropdown */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-80 rounded-2xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#18181b] p-4 shadow-xl dark:shadow-2xl backdrop-blur-md animate-in fade-in-50 zoom-in-95">
          {/* Header Controls */}
          <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-gray-100 dark:border-[#27272a]">
            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="text-xs font-semibold bg-gray-100 dark:bg-[#27272a] text-gray-900 dark:text-zinc-100 rounded-lg px-2 py-1 border border-transparent hover:border-gray-300 dark:hover:border-zinc-600 outline-none cursor-pointer"
              >
                {MONTH_NAMES.map((month, idx) => (
                  <option key={month} value={idx}>
                    {month}
                  </option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="text-xs font-semibold bg-gray-100 dark:bg-[#27272a] text-gray-900 dark:text-zinc-100 rounded-lg px-2 py-1 border border-transparent hover:border-gray-300 dark:hover:border-zinc-600 outline-none cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                title="Previous Month"
                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-[#27272a] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                title="Next Month"
                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-[#27272a] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Days of Week */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAYS_OF_WEEK.map((d) => (
              <span key={d} className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider py-1">
                {d}
              </span>
            ))}
          </div>

          {/* 7x6 Calendar Days Grid */}
          <div className="grid grid-cols-7 gap-1 mb-3">
            {gridCells.map((cell, idx) => {
              const isDisabled =
                (minDate && cell.dateStr < minDate) || (maxDate && cell.dateStr > maxDate)

              return (
                <button
                  key={`${cell.dateStr}-${idx}`}
                  type="button"
                  disabled={Boolean(isDisabled)}
                  onClick={() => handleSelectDay(cell.day, cell.monthOffset)}
                  className={clsx(
                    'h-8 w-8 mx-auto flex items-center justify-center text-xs rounded-xl font-medium transition-all duration-150',
                    cell.isSelected
                      ? 'bg-[#7C3AED] dark:bg-purple-600 text-white font-bold shadow-md scale-105'
                      : cell.isCurrentMonth
                      ? 'text-gray-800 dark:text-zinc-200 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-700 dark:hover:text-purple-300'
                      : 'text-gray-300 dark:text-zinc-600 hover:bg-gray-50 dark:hover:bg-zinc-800/40',
                    cell.isToday && !cell.isSelected && 'ring-2 ring-purple-500/50 dark:ring-purple-400/50 font-bold',
                    isDisabled && 'opacity-25 cursor-not-allowed hover:bg-transparent'
                  )}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>

          {/* Quick Shortcuts & Action Footer */}
          {showQuickPresets && (
            <div className="pt-3 border-t border-gray-100 dark:border-[#27272a] space-y-2">
              <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-zinc-400">
                <span className="font-semibold text-gray-600 dark:text-zinc-300">Quick Presets:</span>
                {value && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-red-500 hover:text-red-600 dark:text-red-400 font-medium hover:underline"
                  >
                    Clear Date
                  </button>
                )}
              </div>

              {presetMode === 'todayOnly' ? (
                <div className="flex">
                  <button
                    type="button"
                    onClick={handleSelectToday}
                    className="w-full px-2 py-1.5 text-[11px] font-medium rounded-lg bg-gray-100 dark:bg-[#27272a] text-gray-700 dark:text-zinc-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 hover:text-purple-700 dark:hover:text-purple-300 transition-colors text-center"
                  >
                    Today
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectToday}
                    className="px-2 py-1 text-[11px] font-medium rounded-lg bg-gray-100 dark:bg-[#27272a] text-gray-700 dark:text-zinc-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 hover:text-purple-700 dark:hover:text-purple-300 transition-colors text-center"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddYears(1)}
                    title="Set 1 Year from current date"
                    className="px-2 py-1 text-[11px] font-medium rounded-lg bg-gray-100 dark:bg-[#27272a] text-gray-700 dark:text-zinc-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 hover:text-purple-700 dark:hover:text-purple-300 transition-colors text-center"
                  >
                    +1 Year
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddYears(2)}
                    title="Set 2 Years from current date"
                    className="px-2 py-1 text-[11px] font-medium rounded-lg bg-gray-100 dark:bg-[#27272a] text-gray-700 dark:text-zinc-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 hover:text-purple-700 dark:hover:text-purple-300 transition-colors text-center"
                  >
                    +2 Years
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddYears(3)}
                    title="Set 3 Years from current date"
                    className="px-2 py-1 text-[11px] font-medium rounded-lg bg-gray-100 dark:bg-[#27272a] text-gray-700 dark:text-zinc-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 hover:text-purple-700 dark:hover:text-purple-300 transition-colors text-center"
                  >
                    +3 Years
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
