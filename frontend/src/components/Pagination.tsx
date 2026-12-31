import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'

interface PaginationProps {
  currentPage: number
  totalPages: number
  pageNumbers: (number | '...')[]
  onPageChange: (page: number) => void
}

export const Pagination = ({
  currentPage,
  totalPages,
  pageNumbers,
  onPageChange,
}: PaginationProps) => {
  return (
    <div className="flex items-center justify-between border-t border-gray-100 dark:border-[#27272a] px-4 py-3">
      {/* Previous */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage === 1}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        Previous
      </Button>

      {/* Page Numbers */}
      <div className="flex items-center gap-1">
        {pageNumbers.map((page, idx) =>
          page === '...' ? (
            <span key={`dots-${idx}`} className="px-2 text-xs text-gray-400 dark:text-zinc-500">
              …
            </span>
          ) : (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              className={`h-8 w-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                currentPage === page
                  ? 'bg-[#7C3AED] dark:bg-white text-white dark:text-zinc-950 dark:font-bold shadow-sm'
                  : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 dark:hover:text-white'
              }`}
            >
              {page}
            </button>
          )
        )}
      </div>

      {/* Next */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage === totalPages}
      >
        Next
        <ChevronRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}
