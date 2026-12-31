import clsx from 'clsx'

export type StatusType = 'ACTIVE' | 'INACTIVE' | 'REPAIR' | 'DISPOSED' | string

interface StatusBadgeProps {
  status: StatusType
  showDot?: boolean
  label?: string
  className?: string
}

const statusConfig: Record<string, { text: string; dot: string; bg: string; defaultLabel: string }> = {
  ACTIVE: {
    text: 'text-emerald-600 dark:text-emerald-400',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50',
    defaultLabel: 'Active',
  },
  REPAIR: {
    text: 'text-orange-600 dark:text-amber-400',
    dot: 'bg-orange-500',
    bg: 'bg-orange-50 dark:bg-amber-950/60 dark:border dark:border-amber-800/50',
    defaultLabel: 'Under Repair',
  },
  INACTIVE: {
    text: 'text-gray-500 dark:text-zinc-400',
    dot: 'bg-gray-400',
    bg: 'bg-gray-100 dark:bg-zinc-800/80 dark:border dark:border-zinc-700/50',
    defaultLabel: 'Inactive',
  },
  DISPOSED: {
    text: 'text-red-600 dark:text-red-400',
    dot: 'bg-red-500',
    bg: 'bg-red-50 dark:bg-red-950/60 dark:border dark:border-red-800/50',
    defaultLabel: 'Disposed',
  },
  HEALTHY: {
    text: 'text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50',
    defaultLabel: 'Healthy',
  },
  SUCCESS: {
    text: 'text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50',
    defaultLabel: 'Success',
  },
  PASS: {
    text: 'text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60 dark:border dark:border-emerald-800/50',
    defaultLabel: 'Pass',
  },
  WARNING: {
    text: 'text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
    bg: 'bg-amber-50 dark:bg-amber-950/60 dark:border dark:border-amber-800/50',
    defaultLabel: 'Warning',
  },
  CRITICAL: {
    text: 'text-red-700 dark:text-red-300',
    dot: 'bg-red-500',
    bg: 'bg-red-50 dark:bg-red-950/60 dark:border dark:border-red-800/50',
    defaultLabel: 'Critical',
  },
  FAIL: {
    text: 'text-red-700 dark:text-red-300',
    dot: 'bg-red-500',
    bg: 'bg-red-50 dark:bg-red-950/60 dark:border dark:border-red-800/50',
    defaultLabel: 'Fail',
  },
  INFO: {
    text: 'text-blue-700 dark:text-blue-300',
    dot: 'bg-blue-500',
    bg: 'bg-blue-50 dark:bg-blue-950/60 dark:border dark:border-blue-800/50',
    defaultLabel: 'Info',
  },
}

export function StatusBadge({ status, showDot = false, label, className }: StatusBadgeProps) {
  if (!status || status === 'null' || status === 'undefined') {
    return <span className="text-gray-400 dark:text-zinc-500 text-xs font-medium">—</span>
  }
  const normalizedKey = String(status).toUpperCase()
  const config = statusConfig[normalizedKey] ?? {
    text: 'text-gray-500 dark:text-zinc-400',
    dot: 'bg-gray-400',
    bg: 'bg-gray-100 dark:bg-zinc-800/80 dark:border dark:border-zinc-700/50',
    defaultLabel: status,
  }

  const displayLabel = label ?? config.defaultLabel ?? status

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow-2xs transition-all duration-200',
        config.bg,
        config.text,
        className
      )}
    >
      {showDot && (
        <span className="relative flex h-2 w-2 items-center justify-center">
          <span className={clsx('absolute inline-flex h-full w-full animate-ping rounded-full opacity-75', config.dot)} />
          <span className={clsx('relative inline-flex h-1.5 w-1.5 rounded-full', config.dot)} />
        </span>
      )}
      {displayLabel}
    </span>
  )
}
