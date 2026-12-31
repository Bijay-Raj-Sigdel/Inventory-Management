import { useState, useRef, useEffect } from 'react'
import { Search, ChevronDown, Check, X } from 'lucide-react'

export interface SelectOption {
  value: string | number
  label: string
}

interface SearchableSelectProps {
  label?: string
  error?: string
  helperText?: string
  options: SelectOption[] | string[] | number[]
  value: string | number | ''
  onChange: (value: string | number) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
  isLoading?: boolean
}

export function SearchableSelect({
  label,
  error,
  helperText,
  options,
  value,
  onChange,
  placeholder = 'Select an option',
  disabled = false,
  className = '',
  id,
  isLoading = false,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Normalize options to SelectOption[]
  const normalizedOptions: SelectOption[] = options.map((opt) => {
    if (typeof opt === 'object' && opt !== null && 'value' in opt && 'label' in opt) {
      return opt as SelectOption
    }
    return { value: opt as string | number, label: String(opt) }
  })

  // Selected option label
  const selectedOption = normalizedOptions.find((opt) => String(opt.value) === String(value))

  // Filter options based on search query
  const filteredOptions = normalizedOptions.filter((opt) =>
    opt.label.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setSearchQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Auto focus search input when opened
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen])

  const handleSelect = (val: string | number) => {
    onChange(val)
    setIsOpen(false)
    setSearchQuery('')
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('')
    setSearchQuery('')
  }

  return (
    <div ref={containerRef} className={`relative w-full space-y-2 ${isOpen ? 'z-30' : ''} ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-semibold text-gray-700 dark:text-zinc-200"
        >
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between rounded-xl border bg-white dark:bg-[#18181b] px-4 py-3 min-h-[44px] text-left text-sm text-gray-900 dark:text-[#f4f4f5] outline-none transition-all duration-200 ease-out shadow-2xs ${
          error
            ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
            : 'border-gray-200 dark:border-[#27272a] hover:border-gray-300 dark:hover:border-zinc-600 focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 dark:focus:ring-purple-400/20'
        } ${
          disabled
            ? 'cursor-not-allowed bg-gray-50 dark:bg-[#0f0f11] text-gray-400 dark:text-zinc-600 opacity-50'
            : 'cursor-pointer'
        }`}
      >
        <span
          className={
            selectedOption && value !== ''
              ? 'text-gray-900 dark:text-[#f4f4f5] font-normal truncate'
              : 'text-gray-400 dark:text-zinc-500 truncate'
          }
        >
          {selectedOption && value !== '' ? selectedOption.label : placeholder}
        </span>
        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {selectedOption && value !== '' && !disabled && (
            <span
              onClick={handleClear}
              className="rounded-md p-1 text-gray-400 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer transition-colors"
              title="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-gray-400 dark:text-zinc-500 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {/* Helper text / error */}
      {error && <p className="text-xs font-medium text-red-500 dark:text-red-400">{error}</p>}
      {!error && helperText && <p className="text-xs text-gray-500 dark:text-zinc-400">{helperText}</p>}

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-96 rounded-2xl border border-gray-100 dark:border-[#27272a] bg-white dark:bg-[#18181b] p-2 shadow-xl dark:shadow-2xl ring-1 ring-black/5 dark:ring-white/10 flex flex-col animate-in fade-in-50 zoom-in-95">
          {/* Search Bar */}
          <div className="relative mb-2 px-1 pt-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-zinc-500" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsOpen(false)
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  if (filteredOptions.length > 0) {
                    handleSelect(filteredOptions[0].value)
                  }
                }
              }}
              className="w-full rounded-xl border border-gray-200 dark:border-[#27272a] bg-gray-50 dark:bg-[#0f0f11] py-2 pl-9 pr-3 text-sm text-gray-800 dark:text-[#f4f4f5] placeholder-gray-400 dark:placeholder-zinc-500 outline-none focus:border-[#7C3AED] dark:focus:border-purple-400 focus:bg-white dark:focus:bg-[#0f0f11] focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          {/* Options Count Header */}
          <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold text-gray-400 dark:text-zinc-500 border-b border-gray-100 dark:border-[#27272a] mb-1">
            <span>{isLoading ? 'Loading…' : `${filteredOptions.length} available`}</span>
            <span>Scroll or type to search</span>
          </div>

          {/* Options List */}
          <div className="overflow-y-auto max-h-72 space-y-1 pr-1 [scrollbar-width:thin] [scrollbar-color:rgba(156,163,175,0.5)_transparent]">
            {isLoading ? (
              <div className="px-4 py-6 text-center text-sm text-gray-400 dark:text-zinc-500">
                Loading options…
              </div>
            ) : filteredOptions.length === 0 ? (
              <div className="px-4 py-3 text-center text-sm text-gray-400 dark:text-zinc-500">
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-zinc-800 font-semibold text-[#7C3AED] dark:text-white'
                        : 'text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800/80 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-[#7C3AED] dark:text-white" />
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
