import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'

export interface DonutSegment {
  id: string
  label: string
  value: number
  color: string
  gradientFrom: string
  gradientTo: string
  icon?: React.ComponentType<{ className?: string }>
  /** Page listing the records in this segment. */
  to?: string
}

interface DonutChartProps {
  data: DonutSegment[]
  totalLabel?: string
  centerValue?: number | string
  isLoading?: boolean
  className?: string
}

function getArcPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngleDeg: number,
  endAngleDeg: number
) {
  // If full circle (or near 360), avoid overlap glitch
  const angleDiff = Math.min(359.99, endAngleDeg - startAngleDeg)
  const actualEndAngle = startAngleDeg + angleDiff

  const startRad = ((startAngleDeg - 90) * Math.PI) / 180
  const endRad = ((actualEndAngle - 90) * Math.PI) / 180

  const x1Outer = cx + outerR * Math.cos(startRad)
  const y1Outer = cy + outerR * Math.sin(startRad)
  const x2Outer = cx + outerR * Math.cos(endRad)
  const y2Outer = cy + outerR * Math.sin(endRad)

  const x1Inner = cx + innerR * Math.cos(endRad)
  const y1Inner = cy + innerR * Math.sin(endRad)
  const x2Inner = cx + innerR * Math.cos(startRad)
  const y2Inner = cy + innerR * Math.sin(startRad)

  const largeArc = angleDiff > 180 ? 1 : 0

  return `
    M ${x1Outer.toFixed(2)} ${y1Outer.toFixed(2)}
    A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2Outer.toFixed(2)} ${y2Outer.toFixed(2)}
    L ${x1Inner.toFixed(2)} ${y1Inner.toFixed(2)}
    A ${innerR} ${innerR} 0 ${largeArc} 0 ${x2Inner.toFixed(2)} ${y2Inner.toFixed(2)}
    Z
  `
}

export function DonutChart({
  data,
  totalLabel = 'Total Devices',
  centerValue,
  isLoading = false,
  className = '',
}: DonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null)

  const totalSum = useMemo(
    () => data.reduce((acc, item) => acc + item.value, 0),
    [data]
  )

  const displayTotal = centerValue !== undefined ? centerValue : totalSum

  // Calculate slice angles with clean gaps
  const slices = useMemo(() => {
    if (totalSum === 0) return []

    const gapAngle = data.filter((d) => d.value > 0).length > 1 ? 4 : 0
    const totalGapsAngle = gapAngle * data.filter((d) => d.value > 0).length
    const availableAngle = 360 - totalGapsAngle

    let currentAngle = 0

    return data
      .filter((item) => item.value > 0)
      .map((item) => {
        const pct = item.value / totalSum
        const sweepAngle = pct * availableAngle
        const startAngle = currentAngle
        const endAngle = startAngle + sweepAngle

        currentAngle = endAngle + gapAngle

        const path = getArcPath(100, 100, 78, 52, startAngle, endAngle)
        const midAngle = startAngle + sweepAngle / 2

        // Offset coordinates for hover state displacement
        const rad = ((midAngle - 90) * Math.PI) / 180
        const dx = Math.cos(rad) * 6
        const dy = Math.sin(rad) * 6

        return {
          ...item,
          pct: Math.round(pct * 100),
          path,
          dx,
          dy,
        }
      })
  }, [data, totalSum])

  const activeSegment = slices.find((s) => s.id === activeId)

  return (
    <div className={`flex flex-col items-center gap-6 ${className}`}>
      {/* ── SVG Chart Container ── */}
      <div className="relative flex items-center justify-center">
        <svg
          viewBox="0 0 200 200"
          className="h-56 w-56 overflow-visible transition-transform duration-300"
        >
          <defs>
            {/* Gradients */}
            {data.map((item) => (
              <linearGradient
                key={`grad-${item.id}`}
                id={`donut-grad-${item.id}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor={item.gradientFrom} />
                <stop offset="100%" stopColor={item.gradientTo} />
              </linearGradient>
            ))}

            {/* Subtle glow filter */}
            <filter id="donut-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow
                dx="0"
                dy="4"
                stdDeviation="6"
                floodColor="#000000"
                floodOpacity="0.15"
              />
            </filter>
          </defs>

          {/* Background Track Circle */}
          <circle
            cx="100"
            cy="100"
            r="65"
            fill="none"
            stroke="currentColor"
            strokeWidth="26"
            className="text-gray-100 dark:text-[#1e1e24]"
          />

          {/* Render Slices */}
          {totalSum > 0 &&
            slices.map((slice) => {
              const isActive = activeId === slice.id
              const isOtherActive = activeId !== null && !isActive

              return (
                <path
                  key={slice.id}
                  d={slice.path}
                  fill={`url(#donut-grad-${slice.id})`}
                  filter="url(#donut-glow)"
                  className="cursor-pointer transition-all duration-300 ease-out"
                  style={{
                    transform: isActive
                      ? `translate(${slice.dx}px, ${slice.dy}px)`
                      : 'translate(0px, 0px)',
                    opacity: isOtherActive ? 0.5 : 1,
                  }}
                  onMouseEnter={() => setActiveId(slice.id)}
                  onMouseLeave={() => setActiveId(null)}
                />
              )
            })}
        </svg>

        {/* Center Text Hub */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none transition-all duration-200"
        >
          <span className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            {isLoading ? '…' : activeSegment ? activeSegment.value : displayTotal}
          </span>
          <span className="text-xs font-semibold text-gray-500 dark:text-zinc-400">
            {activeSegment ? activeSegment.label : totalLabel}
          </span>
          {activeSegment && (
            <span className="mt-0.5 inline-block rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-600 dark:bg-zinc-800 dark:text-zinc-300">
              {activeSegment.pct}% of total
            </span>
          )}
        </div>
      </div>

      {/* ── Interactive Legend Grid ── */}
      <div className="grid w-full grid-cols-2 gap-3">
        {data.map((item) => {
          const pct = totalSum > 0 ? Math.round((item.value / totalSum) * 100) : 0
          const isActive = activeId === item.id
          const IconComponent = item.icon

          const legendProps = {
            onMouseEnter: () => setActiveId(item.id),
            onMouseLeave: () => setActiveId(null),
            className: `flex items-center justify-between rounded-xl border p-3 transition-all duration-200 ${
                isActive
                  ? 'border-purple-300 bg-purple-50/50 shadow-xs dark:border-zinc-700 dark:bg-zinc-800/70'
                  : 'border-gray-100 bg-gray-50/60 hover:bg-gray-100/80 dark:border-zinc-800/80 dark:bg-zinc-900/60 dark:hover:bg-zinc-800/50'
              }`,
          }
          const content = (
            <>
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3 w-3 rounded-full shadow-xs"
                  style={{ backgroundColor: item.color }}
                />
                <div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-gray-800 dark:text-zinc-200">
                    {IconComponent && <IconComponent className="h-3.5 w-3.5 text-gray-400" />}
                    {item.label}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {item.value}
                </span>
                <span className="ml-1 text-[11px] font-medium text-gray-400 dark:text-zinc-500">
                  ({pct}%)
                </span>
              </div>
            </>
          )

          return item.to
            ? <Link key={item.id} to={item.to} {...legendProps}>{content}</Link>
            : <div key={item.id} {...legendProps}>{content}</div>
        })}
      </div>
    </div>
  )
}
