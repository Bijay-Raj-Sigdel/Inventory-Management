import React from 'react'
import { X, RotateCcw, Filter } from 'lucide-react'
import { Button } from './Button'

export interface FilterTag {
  key: string
  label: string
  onRemove: () => void
}

interface FilterPanelProps {
  isOpen: boolean
  activeCount: number
  onClearAll: () => void
  children: React.ReactNode
  filterTags?: FilterTag[]
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  isOpen,
  activeCount,
  onClearAll,
  children,
  filterTags = [],
}) => {
  if (!isOpen) return null

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#121215] p-4 shadow-sm transition-all duration-200">
      {/* Filter Header */}
      <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-[#27272a]">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Filter Results</h3>
          {activeCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-purple-100 dark:bg-purple-950/80 px-2 py-0.5 text-xs font-semibold text-[#7C3AED] dark:text-purple-300">
              {activeCount} active
            </span>
          )}
        </div>

        {activeCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={onClearAll}
            className="text-xs text-gray-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 border-dashed"
          >
            <RotateCcw className="h-3 w-3 mr-1" />
            Clear All
          </Button>
        )}
      </div>

      {/* Filter Fields Grid */}
      <div className="grid grid-cols-4 gap-3 pt-3">
        {children}
      </div>

      {/* Active Filter Tags */}
      {filterTags.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-100 dark:border-[#27272a] flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">Applied:</span>
          {filterTags.map((tag) => (
            <span
              key={tag.key}
              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/40 px-2.5 py-1 text-xs font-medium text-[#7C3AED] dark:text-purple-300"
            >
              {tag.label}
              <button
                type="button"
                onClick={tag.onRemove}
                className="rounded-full p-0.5 hover:bg-purple-200 dark:hover:bg-purple-800/60 text-purple-600 dark:text-purple-300 transition-colors"
                title="Remove filter"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
