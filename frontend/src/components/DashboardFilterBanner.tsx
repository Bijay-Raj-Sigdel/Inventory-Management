import { ListFilter, X } from 'lucide-react'
import { Link } from 'react-router-dom'

interface DashboardFilterBannerProps {
  label: string
  onClear: () => void
  /** Other pages holding records that the same dashboard figure counts. */
  related?: { label: string; to: string }[]
}

export function DashboardFilterBanner({ label, onClear, related = [] }: DashboardFilterBannerProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs text-violet-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-2 font-semibold"><ListFilter className="h-4 w-4" />Showing only: {label}</span>
        {related.length > 0 && (
          <span>
            Also counted on the dashboard:{' '}
            {related.map((link, index) => (
              <span key={link.to}>
                {index > 0 && ', '}
                <Link to={link.to} className="font-semibold underline">{link.label}</Link>
              </span>
            ))}
          </span>
        )}
      </div>
      <button type="button" onClick={onClear} className="inline-flex cursor-pointer items-center gap-1 font-semibold hover:underline">
        <X className="h-3.5 w-3.5" /> Show all
      </button>
    </div>
  )
}
