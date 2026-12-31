/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/Button'
import { StatusBadge } from '../components/StatusBadge'
import { DonutChart, type DonutSegment } from '../components/DonutChart'
import { computerApi } from '../api/computerApi'
import { printerApi } from '../api/printerApi'
import { departmentService } from '../api/department'
import { brandApi } from '../api/brandApi'
import { systemDashboardApi, type SystemIndicator } from '../api/systemDashboardApi'
import { isItDepartmentStaff } from '../utils/accessControl'
import {
  Monitor,
  Printer as PrinterIcon,
  Building2,
  Tag,
  Wrench,
  Layers,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  XCircle,
  Clock,
  Activity,
  ChevronRight,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { PATHS } from '../routes/paths'
import { computersLink, indicatorLink, printersLink } from '../utils/dashboardFilters'
import { timeAgo } from '../utils/timeAgo'

function formatDate(dateStr: string): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function CountLink({ count, to, label }: { count: number; to: string | null; label: string }) {
  if (!to || count === 0) return <span className="text-xs font-medium text-gray-700 dark:text-zinc-300">{count}</span>
  return (
    <Link to={to} aria-label={`${label} (${count})`} title={label} className="inline-block min-w-8 rounded px-2 py-0.5 text-xs font-semibold text-violet-700 underline-offset-2 hover:bg-violet-50 hover:underline dark:text-violet-300 dark:hover:bg-zinc-800">
      {count}
    </Link>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const canAccessSystems = isItDepartmentStaff(user)
  const [computers, setComputers] = useState<any[]>([])
  const [printers, setPrinters] = useState<any[]>([])
  const [departments, setDepartments] = useState<any[]>([])
  const [brands, setBrands] = useState<any[]>([])
  const [systemIndicators, setSystemIndicators] = useState<SystemIndicator[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [compRes, printRes, deptRes, brandRes, systemsRes] = await Promise.all([
        computerApi.list().catch(() => []),
        printerApi.list().catch(() => []),
        departmentService.list().catch(() => []),
        brandApi.list().catch(() => []),
        canAccessSystems
          ? systemDashboardApi.summary().catch(() => ({ indicators: [], updated_at: '' }))
          : Promise.resolve({ indicators: [], updated_at: '' }),
      ])
      setComputers(Array.isArray(compRes) ? compRes : [])
      setPrinters(Array.isArray(printRes) ? printRes : [])
      setDepartments(Array.isArray(deptRes) ? deptRes : [])
      setBrands(Array.isArray(brandRes) ? brandRes : [])
      setSystemIndicators(systemsRes.indicators || [])
    } catch (err) {
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  /* ── Exact Backend Metrics ── */
  const totalComputers = computers.length
  const totalPrinters = printers.length
  const totalAssets = totalComputers + totalPrinters
  const totalDepartments = departments.length
  const totalBrands = brands.length

  const allDevices = useMemo(() => {
    const list: { type: 'Computer' | 'Printer'; status: string; raw: any }[] = []
    computers.forEach((c) => list.push({ type: 'Computer', status: c.status || 'ACTIVE', raw: c }))
    printers.forEach((p) => list.push({ type: 'Printer', status: p.status || 'ACTIVE', raw: p }))
    return list
  }, [computers, printers])

  const activeCount = allDevices.filter((d) => d.status === 'ACTIVE').length
  const repairCount = allDevices.filter((d) => d.status === 'REPAIR').length
  const inactiveCount = allDevices.filter((d) => d.status === 'INACTIVE').length
  const disposedCount = allDevices.filter((d) => d.status === 'DISPOSED').length

  /* ── Department Asset Breakdown ── */
  const departmentBreakdown = useMemo(() => {
    return departments.map((dept) => {
      const deptComputers = computers.filter(
        (c) => c.department?.id === dept.id || c.department_id === dept.id
      )
      const deptPrinters = printers.filter(
        (p) => p.department?.id === dept.id || p.department_id === dept.id
      )
      return {
        id: dept.id,
        name: dept.name,
        computers: deptComputers.length,
        printers: deptPrinters.length,
        total: deptComputers.length + deptPrinters.length,
      }
    }).sort((a, b) => b.total - a.total)
  }, [departments, computers, printers])

  /* ── Brand Distribution ── */
  const brandDistribution = useMemo(() => {
    const map: Record<string, { computers: number; printers: number }> = {}

    computers.forEach((c) => {
      const brandName = c.model?.brand?.name || c.brand_name || c.brand || 'Unknown'
      if (!map[brandName]) map[brandName] = { computers: 0, printers: 0 }
      map[brandName].computers++
    })
    printers.forEach((p) => {
      const brandName = p.model?.brand?.name || p.brand_name || p.brand || 'Unknown'
      if (!map[brandName]) map[brandName] = { computers: 0, printers: 0 }
      map[brandName].printers++
    })

    return Object.entries(map)
      .map(([name, counts]) => ({ id: brands.find((brand) => brand.name === name)?.id, name, ...counts, total: counts.computers + counts.printers }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
  }, [brands, computers, printers])


  /* ── Recent Activity Feed ── */
  const recentActivity = useMemo(() => {
    const getLatestDate = (item: any) => {
      const dates = [item.updated_at, item.created_at, item.purchase_date].filter(Boolean)
      if (dates.length === 0) return null
      dates.sort((a, b) => {
        const tA = new Date(a.includes(' ') ? a.replace(' ', 'T') : a).getTime()
        const tB = new Date(b.includes(' ') ? b.replace(' ', 'T') : b).getTime()
        return (isNaN(tB) ? 0 : tB) - (isNaN(tA) ? 0 : tA)
      })
      return dates[0]
    }

    const items: any[] = []
    computers.forEach((c) => {
      items.push({
        type: 'Computer',
        name: c.host_name || c.ims_code || `Computer #${c.id}`,
        status: c.status || 'ACTIVE',
        date: getLatestDate(c),
        department: c.department?.name || '—',
        id: c.id,
        path: `/computers/${c.id}`,
      })
    })
    printers.forEach((p) => {
      items.push({
        type: 'Printer',
        name: p.printer_name || p.ims_code || `Printer #${p.id}`,
        status: p.status || 'ACTIVE',
        date: getLatestDate(p),
        department: p.department?.name || '—',
        id: p.id,
        path: `/printers/${p.id}`,
      })
    })
    return items
      .sort((a, b) => {
        if (a.date && b.date) {
          const tA = new Date(a.date.includes(' ') ? a.date.replace(' ', 'T') : a.date).getTime()
          const tB = new Date(b.date.includes(' ') ? b.date.replace(' ', 'T') : b.date).getTime()
          if (!isNaN(tA) && !isNaN(tB)) return tB - tA
        }
        if (a.date) return -1
        if (b.date) return 1
        return b.id - a.id
      })
      .slice(0, 6)
  }, [computers, printers])

  /* ── Warranty Alerts ── */
  const warrantyAlerts = useMemo(() => {
    const today = new Date()
    const ninetyDays = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000)
    const alerts: any[] = []

    computers.forEach((c) => {
      if (c.warranty_end_date) {
        const endDate = new Date(c.warranty_end_date)
        if (endDate <= ninetyDays && endDate >= today) {
          alerts.push({
            type: 'Computer',
            name: c.host_name || c.ims_code || `Computer #${c.id}`,
            warrantyEnd: c.warranty_end_date,
            path: `/computers/${c.id}`,
          })
        }
      }
    })
    printers.forEach((p) => {
      if (p.warranty_end_date) {
        const endDate = new Date(p.warranty_end_date)
        if (endDate <= ninetyDays && endDate >= today) {
          alerts.push({
            type: 'Printer',
            name: p.printer_name || p.ims_code || `Printer #${p.id}`,
            warrantyEnd: p.warranty_end_date,
            path: `/printers/${p.id}`,
          })
        }
      }
    })
    return alerts.slice(0, 3)
  }, [computers, printers])

  const activeComputers = useMemo(() => computers.filter((c) => (c.status || 'ACTIVE') === 'ACTIVE').length, [computers])
  const repairComputers = useMemo(() => computers.filter((c) => c.status === 'REPAIR').length, [computers])
  const activePrinters = useMemo(() => printers.filter((p) => (p.status || 'ACTIVE') === 'ACTIVE').length, [printers])
  const repairPrinters = useMemo(() => printers.filter((p) => p.status === 'REPAIR').length, [printers])

  // Computers and printers have separate pages, so a shared figure opens the one with matches.
  const devicesLink = (status: string) =>
    computers.some((c) => (c.status || 'ACTIVE') === status) || !printers.some((p) => (p.status || 'ACTIVE') === status)
      ? computersLink({ status })
      : printersLink({ status })

  const cards = [
    {
      title: 'Total Assets',
      to: PATHS.COMPUTERS,
      subtitle: 'Hardware inventory',
      value: isLoading ? '…' : totalAssets.toLocaleString(),
      icon: Layers,
      iconBg: 'bg-purple-50 dark:bg-zinc-800 text-[#7C3AED] dark:text-zinc-200',
      footerLeft: `${activeCount} active in system`,
      footerRight: `${totalAssets > 0 ? Math.round((activeCount / totalAssets) * 100) : 0}% operational`,
      footerDotColor: 'bg-emerald-500',
    },
    {
      title: 'Computers',
      to: PATHS.COMPUTERS,
      subtitle: 'Desktops, Laptops & AIOs',
      value: isLoading ? '…' : totalComputers.toLocaleString(),
      icon: Monitor,
      iconBg: 'bg-blue-50 dark:bg-zinc-800 text-blue-600 dark:text-blue-400',
      footerLeft: `${activeComputers} active in use`,
      footerRight: `${repairComputers} in repair`,
      footerDotColor: 'bg-blue-500',
    },
    {
      title: 'Printers',
      to: PATHS.PRINTERS,
      subtitle: 'Laser & Inkjet network units',
      value: isLoading ? '…' : totalPrinters.toLocaleString(),
      icon: PrinterIcon,
      iconBg: 'bg-purple-50 dark:bg-zinc-800 text-purple-600 dark:text-purple-400',
      footerLeft: `${activePrinters} active in use`,
      footerRight: `${repairPrinters} in repair`,
      footerDotColor: 'bg-purple-500',
    },
    {
      title: 'Departments',
      to: PATHS.DEPARTMENTS,
      subtitle: 'Active organizational units',
      value: isLoading ? '…' : totalDepartments.toLocaleString(),
      icon: Building2,
      iconBg: 'bg-emerald-50 dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400',
      footerLeft: 'Central & Branches',
      footerRight: `${departmentBreakdown.length} units`,
      footerDotColor: 'bg-emerald-500',
    },
    {
      title: 'Brands',
      to: PATHS.BRANDS,
      subtitle: 'Registered manufacturers',
      value: isLoading ? '…' : totalBrands.toLocaleString(),
      icon: Tag,
      iconBg: 'bg-indigo-50 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400',
      footerLeft: 'Hardware makers',
      footerRight: `${totalBrands} registered`,
      footerDotColor: 'bg-indigo-500',
    },
    {
      title: 'Under Repair',
      to: devicesLink('REPAIR'),
      subtitle: 'Hardware needing maintenance',
      value: isLoading ? '…' : repairCount.toLocaleString(),
      icon: Wrench,
      iconBg: 'bg-amber-50 dark:bg-zinc-800 text-amber-600 dark:text-amber-400',
      footerLeft: repairCount > 0 ? 'Maintenance queue' : 'All systems normal',
      footerRight: repairCount > 0 ? 'Requires action' : 'Optimal',
      footerDotColor: repairCount > 0 ? 'bg-amber-500' : 'bg-emerald-500',
    },
  ]

  /* ── Donut Chart Data ── */
  const donutData: DonutSegment[] = useMemo(
    () => [
      {
        id: 'computers',
        label: 'Computers',
        to: PATHS.COMPUTERS,
        value: totalComputers,
        color: '#3B82F6',
        gradientFrom: '#60A5FA',
        gradientTo: '#2563EB',
        icon: Monitor,
      },
      {
        id: 'printers',
        label: 'Printers',
        to: PATHS.PRINTERS,
        value: totalPrinters,
        color: '#A855F7',
        gradientFrom: '#C084FC',
        gradientTo: '#9333EA',
        icon: PrinterIcon,
      },
    ],
    [totalComputers, totalPrinters]
  )

  /* ── Dynamic Status Distribution ── */
  const statusDistribution = [
    {
      label: 'Active',
      count: activeCount,
      pct: totalAssets > 0 ? Math.round((activeCount / totalAssets) * 100) : 0,
      color: 'bg-emerald-500',
      badgeStatus: 'ACTIVE',
    },
    {
      label: 'Under Repair',
      count: repairCount,
      pct: totalAssets > 0 ? Math.round((repairCount / totalAssets) * 100) : 0,
      color: 'bg-amber-500',
      badgeStatus: 'REPAIR',
    },
    {
      label: 'Inactive',
      count: inactiveCount,
      pct: totalAssets > 0 ? Math.round((inactiveCount / totalAssets) * 100) : 0,
      color: 'bg-gray-400',
      badgeStatus: 'INACTIVE',
    },
    {
      label: 'Disposed',
      count: disposedCount,
      pct: totalAssets > 0 ? Math.round((disposedCount / totalAssets) * 100) : 0,
      color: 'bg-red-500',
      badgeStatus: 'DISPOSED',
    },
  ].map((item) => {
    const countOf = (type: string) => allDevices.filter((d) => d.type === type && d.status === item.badgeStatus).length
    return { ...item, computers: countOf('Computer'), printers: countOf('Printer') }
  })

  const rawName = user?.first_name || user?.username || ''
  const firstName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase()
    : 'Admin'

  const hasAlerts = repairCount > 0 || inactiveCount > 0 || warrantyAlerts.length > 0

  return (
    <div className="space-y-6 pb-6">
      {/* ── Header Bar ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-3xl">
            Welcome back, {firstName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-gray-500 dark:text-zinc-400">
              Nepal Rastra Bank Hardware Inventory Overview
            </p>
            <span className="text-gray-300 dark:text-zinc-700">·</span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-100 dark:border-zinc-800 bg-violet-50/60 dark:bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:text-zinc-300">
              <Clock className="h-3 w-3 text-violet-500 dark:text-zinc-400" />
              <span>{now.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</span>
              <span className="opacity-40">|</span>
              <span className="font-mono text-violet-800 dark:text-zinc-200">{now.toLocaleTimeString('en-US')}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={loadData} isLoading={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
          <Link to={PATHS.PRINTERS}>
            <Button variant="outline" size="sm">
              <PrinterIcon className="h-4 w-4" />
              <span>Manage Printers</span>
            </Button>
          </Link>
          <Link to={PATHS.COMPUTERS}>
            <Button variant="primary" size="sm">
              <span>Manage Computers</span>
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Attention Alerts Section ── */}
      {!isLoading && hasAlerts && (
        <div className="grid grid-cols-3 gap-3 animate-fade-in-up">
          {repairCount > 0 && (
            <Link to={devicesLink('REPAIR')} className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 transition-all duration-200 hover:border-amber-300 hover:shadow-xs dark:hover:border-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/70">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-500/10">
                <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-amber-800 dark:text-zinc-200">
                  {repairCount} Device{repairCount !== 1 ? 's' : ''} Under Repair
                </p>
                <p className="text-xs text-amber-600 dark:text-zinc-400 mt-0.5">
                  Hardware currently being serviced or maintained
                </p>
              </div>
            </Link>
          )}

          {inactiveCount > 0 && (
            <Link to={devicesLink('INACTIVE')} className="flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 transition-all duration-200 hover:border-gray-300 hover:shadow-xs dark:hover:border-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/70">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-200 dark:bg-zinc-800">
                <XCircle className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-700 dark:text-zinc-200">
                  {inactiveCount} Inactive Device{inactiveCount !== 1 ? 's' : ''}
                </p>
                <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                  Assets not currently in use or decommissioned
                </p>
              </div>
            </Link>
          )}

          {warrantyAlerts.length > 0 && (
            <Link
              to={`${PATHS.WARRANTY}?tab=EXPIRING`}
              className="group flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 transition-all duration-200 hover:border-red-300 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-100 dark:bg-rose-500/10 group-hover:scale-105 transition-transform">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-rose-400" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-red-800 dark:text-zinc-200 group-hover:underline">
                    {warrantyAlerts.length} Warranty Expiring Soon
                  </p>
                  <p className="text-xs text-red-600 dark:text-zinc-400 mt-0.5 truncate">
                    {warrantyAlerts.map((a) => a.name).join(', ')} — within 90 days
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-red-400 dark:text-zinc-400 mt-1 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      )}

      {/* ── Metric Cards Grid ── */}
      <div className="grid grid-cols-3 gap-6">
        {cards.map((card, idx) => {
          const IconComp = card.icon
          return (
            <Link
              key={idx}
              to={card.to}
              className="group flex flex-col justify-between rounded-2xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-5 shadow-2xs transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg dark:hover:border-zinc-700"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                  {card.title}
                </span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconBg}`}>
                  <IconComp className="h-5 w-5" />
                </div>
              </div>

              <div className="my-3">
                <span className="text-3xl font-bold text-gray-900 dark:text-zinc-100">
                  {card.value}
                </span>
                <p className="mt-0.5 text-xs text-gray-400 dark:text-zinc-500">{card.subtitle}</p>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-gray-50 dark:border-zinc-800/60 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-zinc-300">
                  <span className={`h-1.5 w-1.5 rounded-full ${card.footerDotColor} shrink-0`} />
                  <span>{card.footerLeft}</span>
                </div>
                <span className="font-normal text-gray-400 dark:text-zinc-500">
                  {card.footerRight}
                </span>
              </div>
            </Link>
          )
        })}
      </div>

      {canAccessSystems && (
      <section className="space-y-4" aria-labelledby="systems-kpi-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="systems-kpi-heading" className="text-lg font-bold text-gray-900 dark:text-white">Systems &amp; DR</h2>
            <p className="text-xs text-gray-500 dark:text-zinc-400">Operational indicators from the systems monitoring service</p>
          </div>
          <Link to={PATHS.SYSTEMS_INVENTORY} className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Open systems inventory <ArrowRight className="ml-1 inline h-3 w-3" /></Link>
        </div>

        {systemIndicators.length === 0 && !isLoading ? (
          <div className="border-y border-gray-200 py-6 text-sm text-gray-500 dark:border-zinc-800 dark:text-zinc-400">Systems summary is unavailable.</div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {systemIndicators.map((indicator) => {
                const current = Number(indicator.current_value)
                const previous = Number(indicator.previous_month)
                const hasNumericDelta = Number.isFinite(current) && Number.isFinite(previous)
                const delta = hasNumericDelta ? current - previous : 0
                const percentage = indicator.name.includes('(%)') || indicator.name.includes('COMPLIANCE')
                return (
                  <Link key={indicator.name} to={indicatorLink(indicator.name)} className="block min-w-0 transition-shadow hover:shadow-md dark:hover:bg-zinc-800/70 border-l-2 border-emerald-500 bg-white px-4 py-3 shadow-2xs dark:bg-zinc-900/70">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-h-8 text-[10px] font-semibold uppercase leading-4 text-gray-500 dark:text-zinc-400">{indicator.name}</p>
                      <StatusBadge status={indicator.status} />
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
                      {indicator.current_value}{percentage ? '%' : ''}
                    </p>
                    <p className={`mt-1 text-[11px] font-medium ${delta > 0 ? 'text-emerald-700 dark:text-emerald-300' : delta < 0 ? 'text-rose-700 dark:text-rose-300' : 'text-gray-500 dark:text-zinc-500'}`}>
                      {hasNumericDelta ? `${delta > 0 ? '+' : ''}${delta}${percentage ? ' pp' : ''} vs previous month` : 'Previous month unavailable'}
                    </p>
                  </Link>
                )
              })}
            </div>
            <div className="overflow-x-auto border-y border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/70">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-zinc-800">
                    {['SN', 'Dashboard Indicator', 'Current Value', 'Previous Month', 'Status', 'Remarks'].map((header) => (
                      <th key={header} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-zinc-400">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {systemIndicators.map((indicator, index) => (
                    <tr key={indicator.name} onClick={() => navigate(indicatorLink(indicator.name))} className="group cursor-pointer transition-colors hover:bg-gray-50/80 dark:hover:bg-zinc-800/30 border-b border-gray-50 last:border-0 dark:border-zinc-800/70">
                      <td className="px-4 py-3 tabular-nums text-gray-500 dark:text-zinc-400">{index + 1}</td>
                      <td className="px-4 py-3 font-semibold text-gray-800 dark:text-zinc-200"><Link to={indicatorLink(indicator.name)} onClick={(event) => event.stopPropagation()} className="group-hover:underline">{indicator.name}</Link></td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-gray-900 dark:text-white">{indicator.current_value}{indicator.name.includes('(%)') || indicator.name.includes('COMPLIANCE') ? '%' : ''}</td>
                      <td className="px-4 py-3 tabular-nums text-gray-600 dark:text-zinc-300">{indicator.previous_month}{indicator.name.includes('(%)') || indicator.name.includes('COMPLIANCE') ? '%' : ''}</td>
                      <td className="px-4 py-3"><StatusBadge status={indicator.status} /></td>
                      <td className="max-w-sm px-4 py-3 text-gray-500 dark:text-zinc-400">{indicator.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      )}

      {/* ── Charts Section ── */}
      <div className="grid grid-cols-2 gap-6">
        {/* Device Categories Donut Chart */}
        <div className="flex flex-col justify-between rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">
                Hardware Distribution
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                Breakdown of hardware categories registered in database
              </p>
            </div>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:bg-zinc-800 dark:text-zinc-300">
              {totalAssets} Total Assets
            </span>
          </div>

          <div className="pt-2">
            <DonutChart
              data={donutData}
              totalLabel="Total Assets"
              centerValue={totalAssets}
              isLoading={isLoading}
            />
          </div>
        </div>

        {/* Device Status Breakdown */}
        <div className="flex flex-col rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">
                Device Status Distribution
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                Operational status of all hardware assets
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-around space-y-4">
            {statusDistribution.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.badgeStatus} showDot />
                    {item.computers > 0 && <Link to={computersLink({ status: item.badgeStatus })} className="font-medium text-violet-700 hover:underline dark:text-violet-300">{item.computers} computer{item.computers !== 1 ? 's' : ''}</Link>}
                    {item.printers > 0 && <Link to={printersLink({ status: item.badgeStatus })} className="font-medium text-violet-700 hover:underline dark:text-violet-300">{item.printers} printer{item.printers !== 1 ? 's' : ''}</Link>}
                  </div>
                  <span className="font-semibold text-gray-900 dark:text-zinc-200">
                    {item.count} <span className="text-gray-400 dark:text-zinc-500 font-normal">({item.pct}%)</span>
                  </span>
                </div>
                <div className="overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800 h-2">
                  <div
                    className={`h-full rounded-full ${item.color} transition-all duration-300`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Brand Distribution & Department Table ── */}
      <div className="grid grid-cols-2 gap-6">

        {/* Brand Distribution — Table */}
        <div className="rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 dark:bg-zinc-800 text-indigo-600 dark:text-zinc-300">
              <Tag className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">Brand Distribution</h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400">Assets grouped by manufacturer</p>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 rounded-lg bg-gray-50 dark:bg-zinc-800/50 animate-pulse" />
              ))}
            </div>
          ) : brandDistribution.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-gray-400 dark:text-zinc-600">
              <Tag className="h-8 w-8 mb-2 opacity-40" />
              <p className="text-sm">No brand data available</p>
            </div>
          ) : (
            <div className="overflow-auto max-h-72">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-zinc-800">
                    <th className="pb-2 text-left text-xs font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">
                      Brand
                    </th>
                    <th className="pb-2 text-center text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                      <Monitor className="inline h-3 w-3 mr-1" />PC
                    </th>
                    <th className="pb-2 text-center text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                      <PrinterIcon className="inline h-3 w-3 mr-1" />PR
                    </th>
                    <th className="pb-2 text-right text-xs font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-zinc-800/60">
                  {brandDistribution.map((brand) => (
                    <tr
                      key={brand.name}
                      className="group transition-colors hover:bg-gray-50/80 dark:hover:bg-zinc-800/30"
                    >
                      <td className="py-2.5 pr-2">
                        <span className="font-medium text-gray-800 dark:text-zinc-200 text-xs truncate block max-w-[140px]">
                          {brand.name}
                        </span>
                      </td>
                      <td className="py-2.5 text-center">
                        <CountLink count={brand.computers} to={brand.id ? computersLink({ brand: String(brand.id) }) : null} label={`Computers: ${brand.name}`} />
                      </td>
                      <td className="py-2.5 text-center">
                        <CountLink count={brand.printers} to={brand.id ? printersLink({ brand: String(brand.id) }) : null} label={`Printers: ${brand.name}`} />
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center justify-center h-5 min-w-[20px] rounded-full bg-gray-100 dark:bg-zinc-800 px-2 text-xs font-semibold text-gray-700 dark:text-zinc-300">
                          {brand.total}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Department Asset Table */}
        <div className="rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 dark:bg-zinc-800 text-emerald-600 dark:text-zinc-300">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">Department Assets</h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400">Hardware assigned per department</p>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 rounded-lg bg-gray-50 dark:bg-zinc-800/50 animate-pulse" />
              ))}
            </div>
          ) : departmentBreakdown.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-gray-400 dark:text-zinc-600">
              <Building2 className="h-8 w-8 mb-2 opacity-40" />
              <p className="text-sm">No department data available</p>
            </div>
          ) : (
            <div className="overflow-auto max-h-72">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-zinc-800">
                    <th className="pb-2 text-left text-xs font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">
                      Department
                    </th>
                    <th className="pb-2 text-center text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                      <Monitor className="inline h-3 w-3 mr-1" />PC
                    </th>
                    <th className="pb-2 text-center text-xs font-semibold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                      <PrinterIcon className="inline h-3 w-3 mr-1" />PR
                    </th>
                    <th className="pb-2 text-right text-xs font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-zinc-800/60">
                  {departmentBreakdown.map((dept) => (
                    <tr
                      key={dept.id}
                      className="group transition-colors hover:bg-gray-50/80 dark:hover:bg-zinc-800/30"
                    >
                      <td className="py-2.5 pr-2">
                        <span className="font-medium text-gray-800 dark:text-zinc-200 text-xs truncate block max-w-[140px]">
                          {dept.name}
                        </span>
                      </td>
                      <td className="py-2.5 text-center">
                        <CountLink count={dept.computers} to={dept.id ? computersLink({ department: String(dept.id) }) : null} label={`Computers: ${dept.name}`} />
                      </td>
                      <td className="py-2.5 text-center">
                        <CountLink count={dept.printers} to={dept.id ? printersLink({ department: String(dept.id) }) : null} label={`Printers: ${dept.name}`} />
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center justify-center h-5 min-w-[20px] rounded-full bg-gray-100 dark:bg-zinc-800 px-2 text-xs font-semibold text-gray-700 dark:text-zinc-300">
                          {dept.total}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── Recent Activity Feed ── */}
      <div className="rounded-xl border border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/70 p-6 shadow-2xs">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 dark:bg-zinc-800 text-violet-600 dark:text-zinc-300">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">Recent Activity</h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400">Latest hardware entries in the system</p>
            </div>
          </div>
          <Link to={PATHS.COMPUTERS}>
            <button className="text-xs font-semibold text-violet-600 dark:text-zinc-300 hover:underline flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-gray-100 dark:bg-zinc-800 animate-pulse shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-40 rounded bg-gray-100 dark:bg-zinc-800 animate-pulse" />
                  <div className="h-2.5 w-24 rounded bg-gray-50 dark:bg-zinc-800/60 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : recentActivity.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-gray-400 dark:text-zinc-600">
            <Clock className="h-8 w-8 mb-2 opacity-40" />
            <p className="text-sm">No recent activity found</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {recentActivity.map((item, idx) => (
              <Link
                key={idx}
                to={item.path}
                className="group flex items-center gap-3 rounded-xl border border-gray-50 dark:border-zinc-800/70 bg-gray-50/50 dark:bg-zinc-900/50 p-3 transition-all duration-200 hover:bg-gray-100/70 dark:hover:bg-zinc-800/60 hover:border-gray-200 dark:hover:border-zinc-700"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    item.type === 'Computer'
                      ? 'bg-blue-50 dark:bg-zinc-800 text-blue-600 dark:text-zinc-300 group-hover:bg-blue-100 dark:group-hover:bg-zinc-750'
                      : 'bg-purple-50 dark:bg-zinc-800 text-purple-600 dark:text-zinc-300 group-hover:bg-purple-100 dark:group-hover:bg-zinc-750'
                  }`}
                >
                  {item.type === 'Computer' ? (
                    <Monitor className="h-4 w-4" />
                  ) : (
                    <PrinterIcon className="h-4 w-4" />
                  )}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 justify-between">
                    <p className="truncate text-xs font-semibold text-gray-800 dark:text-zinc-200 group-hover:text-gray-900 dark:group-hover:text-white">
                      {item.name}
                    </p>
                    <StatusBadge status={item.status} className="shrink-0 !text-[10px] !px-1.5 !py-0.5" />
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-gray-400 dark:text-zinc-500 truncate flex items-center gap-1">
                      <Building2 className="h-2.5 w-2.5 shrink-0" />
                      {item.department}
                    </span>
                    <span className="text-[11px] text-gray-300 dark:text-zinc-700">·</span>
                    <span
                      title={item.date ? new Date(item.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Recently added'}
                      className="text-[11px] text-gray-400 dark:text-zinc-500 shrink-0 flex items-center gap-1 cursor-help"
                    >
                      <Clock className="h-2.5 w-2.5" />
                      {timeAgo(item.date, now.getTime())}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Warranty expiry notice */}
        {!isLoading && warrantyAlerts.length > 0 && (
          <div className="mt-4 rounded-lg border border-orange-100 dark:border-zinc-800 bg-orange-50 dark:bg-zinc-900/80 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-orange-700 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" />
                Warranties expiring within 90 days:
              </p>
              <Link
                to={`${PATHS.WARRANTY}?tab=EXPIRING`}
                className="text-[11px] font-semibold text-orange-700 dark:text-amber-400 hover:underline flex items-center gap-0.5"
              >
                <span>View all</span>
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <ul className="mt-2 space-y-1.5">
              {warrantyAlerts.map((a, i) => (
                <li key={i} className="flex items-center justify-between text-xs text-orange-600 dark:text-zinc-400">
                  <Link to={a.path} className="hover:underline font-medium text-orange-700 dark:text-zinc-200">{a.name}</Link>
                  <span className="text-orange-400 dark:text-zinc-500">{formatDate(a.warrantyEnd)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
