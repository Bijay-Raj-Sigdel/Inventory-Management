import { useState, useEffect, useRef, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Monitor,
  Search,
  FileText,
  Shield,
  Check,
  Copy,
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertCircle,
  Clock3,
  Home,
  Languages,
  Edit3,
  X,
  Building2,
} from 'lucide-react'
import { publicApi, type PublicDevice, type IssueReportPayload } from '../api/publicApi'
import type { DepartmentOption } from '../api/dropdownApi'
import { PATHS } from '../routes/paths'
import nrbBackground from '../assets/nrb-background.png'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { SearchableSelect } from '../components/SearchableSelect'
import { showSuccessAlert, showErrorAlert } from '../utils/sweetalert'
import {
  type Language,
  LOG_TYPE_OPTIONS_BY_LANG,
  URGENCY_OPTIONS_BY_LANG,
  REPORT_ISSUE_TRANSLATIONS,
} from '../locales/reportIssueTranslations'

// Set to true to show the Device Selection section again.
// The section code is kept intact below; it is only hidden.
const SHOW_DEVICE_SELECTION = false

export default function ReportIssuePortal() {
  // Language switcher state
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('nrb_portal_lang')
    return saved === 'np' ? 'np' : 'en'
  })

  const t = REPORT_ISSUE_TRANSLATIONS[language]
  const logTypeOptions = LOG_TYPE_OPTIONS_BY_LANG[language]
  const urgencyOptions = URGENCY_OPTIONS_BY_LANG[language]

  const toggleLanguage = () => {
    const next: Language = language === 'en' ? 'np' : 'en'
    setLanguage(next)
    localStorage.setItem('nrb_portal_lang', next)
  }

  // Device search and selection state
  const [devices, setDevices] = useState<PublicDevice[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [isLoadingDevices, setIsLoadingDevices] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [selectedDevice, setSelectedDevice] = useState<PublicDevice | null>(null)
  const [isCustomHostname, setIsCustomHostname] = useState(false)
  const [customHostname, setCustomHostname] = useState('')
  const [customIms, setCustomIms] = useState('')
  const [showAllDetails, setShowAllDetails] = useState(false)

  // Form inputs
  const [reporterName, setReporterName] = useState('')
  const [staffCode, setStaffCode] = useState('')
  const [isLookingUpStaff, setIsLookingUpStaff] = useState(false)
  const [staffAutofilled, setStaffAutofilled] = useState(false)
  const autofilledCodeRef = useRef<string | null>(null)
  const [reporterPhone, setReporterPhone] = useState('')
  const [reporterEmail, setReporterEmail] = useState('')
  const [departmentId, setDepartmentId] = useState<string>('')
  const [issueCategory, setIssueCategory] = useState('')
  const [urgency, setUrgency] = useState('NORMAL')
  const [description, setDescription] = useState('')

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedTicket, setSubmittedTicket] = useState<{
    logId: string
    date: string
    reporter: string
    staffCode?: string
    phone?: string
    device: string
    ims: string
    ip?: string
    department: string
    description: string
    category: string
    urgency: string
  } | null>(null)
  const [copiedTicketId, setCopiedTicketId] = useState(false)

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({})

  const searchBoxRef = useRef<HTMLDivElement>(null)

  // Force light theme on public report issue portal
  useEffect(() => {
    const root = document.documentElement
    const hadDark = root.classList.contains('dark')
    if (hadDark) {
      root.classList.remove('dark')
    }
    return () => {
      if (hadDark) {
        root.classList.add('dark')
      }
    }
  }, [])

  // Load initial devices and departments from backend
  useEffect(() => {
    setIsLoadingDevices(true)
    Promise.all([
      publicApi.getDevices().catch(() => []),
      publicApi.getDepartments().catch(() => []),
    ])
      .then(([devList, deptList]) => {
        setDevices(devList)
        setDepartments(deptList)
      })
      .finally(() => {
        setIsLoadingDevices(false)
      })
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Filter devices across loaded inventory records
  const filteredDevices = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    if (!q) return devices
    return devices.filter((d) => {
      const host = (d.host_name || '').toLowerCase()
      const ims = (d.ims_code || '').toLowerCase()
      const model = (d.model_name || '').toLowerCase()
      const brand = (d.brand_name || '').toLowerCase()
      const dept = (d.department_name || '').toLowerCase()
      const ip = (d.ip_address || '').toLowerCase()
      const serial = (d.serial_no || '').toLowerCase()
      return (
        host.includes(q) ||
        ims.includes(q) ||
        model.includes(q) ||
        brand.includes(q) ||
        dept.includes(q) ||
        ip.includes(q) ||
        serial.includes(q)
      )
    })
  }, [devices, searchTerm])

  // Debounced remote search query when typing
  useEffect(() => {
    const q = searchTerm.trim()
    if (!q || q.length < 2) return

    const timer = setTimeout(async () => {
      try {
        const remoteDevices = await publicApi.getDevices(q)
        if (remoteDevices && remoteDevices.length > 0) {
          setDevices((prev) => {
            const existingIds = new Set(prev.map((d) => d.id))
            const newOnes = remoteDevices.filter((d) => !existingIds.has(d.id))
            if (newOnes.length === 0) return prev
            return [...prev, ...newOnes]
          })
        }
      } catch (err) {
        console.warn('Remote device search fallback error:', err)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchTerm])

  // Auto-fetch reporter name and department when staff code is entered
  useEffect(() => {
    const code = staffCode.trim()
    if (!code || code.length < 2) {
      if (autofilledCodeRef.current) {
        setReporterName('')
        setDepartmentId('')
        setReporterPhone('')
        setReporterEmail('')
        autofilledCodeRef.current = null
      }
      setStaffAutofilled(false)
      return
    }

    let isCurrent = true

    const timer = setTimeout(async () => {
      try {
        setIsLookingUpStaff(true)
        const info = await publicApi.lookupStaff(code)
        if (!isCurrent) return

        // Exact match check: info.found must be true and returned staff_code must match entered code
        const isExactMatch =
          info.found &&
          (!info.staff_code || info.staff_code.trim().toLowerCase() === code.toLowerCase())

        if (isExactMatch) {
          autofilledCodeRef.current = code.toLowerCase()
          if (info.reporter_name) {
            setReporterName(info.reporter_name)
            setErrors((prev) => {
              const next = { ...prev }
              delete next.reporterName
              return next
            })
          }
          if (info.department_id) {
            setDepartmentId(String(info.department_id))
          }
          if (info.phone) {
            setReporterPhone(info.phone)
            setErrors((prev) => {
              const next = { ...prev }
              delete next.reporterPhone
              return next
            })
          }
          if (info.email) {
            setReporterEmail(info.email)
          }
          setStaffAutofilled(true)
        } else {
          // If previous details were autofilled from a different staff code, reset them
          if (autofilledCodeRef.current && autofilledCodeRef.current !== code.toLowerCase()) {
            setReporterName('')
            setDepartmentId('')
            setReporterPhone('')
            setReporterEmail('')
            autofilledCodeRef.current = null
          }
          setStaffAutofilled(false)
        }
      } catch (err) {
        console.warn('Failed to lookup staff details:', err)
        if (isCurrent) {
          setStaffAutofilled(false)
        }
      } finally {
        if (isCurrent) {
          setIsLookingUpStaff(false)
        }
      }
    }, 400)

    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [staffCode])

  const handleSelectDevice = (device: PublicDevice) => {
    setSelectedDevice(device)
    setSearchTerm(device.host_name || device.ims_code || '')
    setIsCustomHostname(false)
    setIsDropdownOpen(false)
    setShowAllDetails(false)
    if (errors.hostname) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next.hostname
        return next
      })
    }
  }

  const handleClearSelection = () => {
    setSelectedDevice(null)
    setSearchTerm('')
    setIsCustomHostname(false)
    setIsDropdownOpen(true)
  }

  const isFormValid = useMemo(() => {
    const hasDevice = !!selectedDevice || (isCustomHostname && !!customHostname.trim()) || (!isCustomHostname && !!searchTerm.trim())
    return (
      (!SHOW_DEVICE_SELECTION || hasDevice) &&
      !!reporterName.trim() &&
      !!staffCode.trim() &&
      !!reporterPhone.trim() &&
      !!issueCategory.trim() &&
      description.trim().length >= 8
    )
  }, [selectedDevice, isCustomHostname, customHostname, searchTerm, reporterName, staffCode, reporterPhone, issueCategory, description])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (SHOW_DEVICE_SELECTION && !selectedDevice && !isCustomHostname && !searchTerm.trim()) {
      newErrors.hostname = t.errSelectHostname
    } else if (SHOW_DEVICE_SELECTION && isCustomHostname && !customHostname.trim()) {
      newErrors.hostname = t.errEnterHostname
    }

    if (!reporterName.trim()) {
      newErrors.reporterName = t.errReporterNameRequired
    }

    if (!staffCode.trim()) {
      newErrors.staffCode = t.errStaffCodeRequired
    }

    if (!issueCategory.trim()) {
      newErrors.issueCategory = t.errCategoryRequired
    }

    if (!reporterPhone.trim()) {
      newErrors.reporterPhone = t.errPhoneRequired
    }

    if (!description.trim()) {
      newErrors.description = t.errDescriptionRequired
    } else if (description.trim().length < 8) {
      newErrors.description = t.errDescriptionMinLength
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    try {
      const finalHostName = selectedDevice
        ? (selectedDevice.host_name || selectedDevice.ims_code || '')
        : isCustomHostname
        ? customHostname.trim()
        : searchTerm.trim()

      const finalIms = selectedDevice
        ? (selectedDevice.ims_code || '')
        : isCustomHostname
        ? customIms.trim()
        : ''

      const selectedDeptObj = departments.find((d) => String(d.id) === departmentId)
      const deptName = selectedDeptObj?.name || 'IT'

      const payload: IssueReportPayload = {
        computer_id: selectedDevice && selectedDevice.id > 0 ? selectedDevice.id : null,
        host_name: finalHostName,
        ims_code: finalIms,
        reporter_name: reporterName.trim(),
        staff_code: staffCode.trim() || undefined,
        reporter_phone: reporterPhone.trim() || undefined,
        reporter_email: reporterEmail.trim() || undefined,
        department_id: departmentId ? Number(departmentId) : null,
        issue_category: issueCategory,
        urgency: urgency,
        description: description.trim(),
      }

      const response = await publicApi.reportIssue(payload)

      const finalIp = selectedDevice?.ip_address || (isCustomHostname ? customIms : '') || ''

      setSubmittedTicket({
        logId: response.log_id || `LOG-2026-${response.id || 'NEW'}`,
        date: new Date().toLocaleString(),
        reporter: reporterName.trim(),
        staffCode: staffCode.trim(),
        phone: reporterPhone.trim(),
        device: finalHostName || '',
        ims: finalIms || selectedDevice?.ims_code || '',
        ip: finalIp,
        department: deptName,
        description: description.trim(),
        category: issueCategory,
        urgency: urgency,
      })

      showSuccessAlert(
        language === 'np' ? 'सफल भयो!' : 'Success!',
        language === 'np'
          ? `समस्या प्रतिवेदन सफलतापूर्वक दर्ता भयो। टिकट आइडी ${response.log_id || 'LOG-NEW'} हो।`
          : `Issue report created successfully. Ticket ID is ${response.log_id || 'LOG-NEW'}.`
      )
    } catch (err: any) {
      console.error('Failed to submit issue', err)
      const errorMsg =
        err?.response?.data?.error ||
        (language === 'np'
          ? 'समस्या दर्ता गर्न सकिएन। कृपया नेटवर्क जडान जाँच गरी पुनः प्रयास गर्नुहोस्।'
          : 'Failed to submit the issue report. Please check your connection and try again.')
      showErrorAlert(language === 'np' ? 'दर्ता असफल' : 'Submission Failed', errorMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCopyTicket = () => {
    if (submittedTicket?.logId) {
      navigator.clipboard.writeText(submittedTicket.logId)
      setCopiedTicketId(true)
      setTimeout(() => setCopiedTicketId(false), 2000)
    }
  }

  const handleResetForm = () => {
    setSelectedDevice(null)
    setSearchTerm('')
    setIsCustomHostname(false)
    setCustomHostname('')
    setCustomIms('')
    setShowAllDetails(false)
    setReporterName('')
    setStaffCode('')
    autofilledCodeRef.current = null
    setStaffAutofilled(false)
    setReporterPhone('')
    setReporterEmail('')
    setDepartmentId('')
    setIssueCategory('')
    setUrgency('NORMAL')
    setDescription('')
    setErrors({})
    setSubmittedTicket(null)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-8 sm:py-12 font-sans">
      {/* Zoomed-Out Fixed Background */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-cover bg-no-repeat pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.55)), url(${nrbBackground})`,
          backgroundPosition: 'center 30%',
        }}
      />
      <div className="w-full max-w-4xl rounded-3xl bg-white border border-gray-100 p-6 sm:p-10 shadow-2xl space-y-6 sm:space-y-8">
        {/* ── Header Navigation with Nepali/English Switcher ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-100">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-100/80 text-[11px] font-semibold text-[#7C3AED] mb-2">
              <Shield className="h-3 w-3" />
              <span>{t.portalBadge}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
              {t.portalTitle}
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              {t.portalSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            {/* 🌐 Nepali / English Language Switcher Button */}
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-purple-200 bg-purple-50/90 hover:bg-purple-100 px-3.5 py-2.5 text-xs font-bold text-[#7C3AED] shadow-2xs hover:shadow-xs transition-all active:scale-95 cursor-pointer"
              title={t.langToggleTitle}
            >
              <Languages className="h-4 w-4 text-[#7C3AED]" />
              <span>{language === 'en' ? '🇳🇵 नेपाली' : '🇬🇧 English'}</span>
            </button>

            <Link
              to={PATHS.LANDING}
              className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 px-4 py-2.5 text-xs font-bold text-gray-700 shadow-2xs hover:shadow-xs transition-all active:scale-95 cursor-pointer w-fit group"
            >
              <Home className="h-4 w-4 text-[#7C3AED] transition-transform duration-200 group-hover:scale-110" />
              <span>{t.homeBtn}</span>
            </Link>
          </div>
        </div>

        {submittedTicket ? (
          /* ── Post-Submission Success Card ── */
          <div className="space-y-6 animate-fade-in-up">
            {/* Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-gray-50/80 border border-gray-100 shadow-2xs">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-2xs">
                  <Monitor className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-gray-900 flex items-center gap-2">
                    <span>{submittedTicket.logId}</span>
                    {(submittedTicket.ip || submittedTicket.ims) && (
                      <span className="text-xs font-semibold text-[#5850EC] font-mono">
                        ({submittedTicket.ip ? `IP: ${submittedTicket.ip}` : submittedTicket.ims})
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-1">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{submittedTicket.date}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyTicket}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 px-3.5 py-2 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  {copiedTicketId ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{t.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-gray-500" />
                      <span>{t.copyIdBtn}</span>
                    </>
                  )}
                </button>
                <span className="inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold border bg-rose-50 text-rose-700 border-rose-200">
                  <AlertCircle className="mr-1.5 h-3.5 w-3.5 text-rose-500" />
                  {t.unresolvedBadge}
                </span>
              </div>
            </div>

            {/* Device Context Grid */}
            <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 space-y-4 shadow-2xs">
              <h5 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                {t.deviceSpecTitle}
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-6 text-sm">
                <div>
                  <span className="text-gray-400 block text-xs uppercase font-semibold">
                    {t.fieldHostname}
                  </span>
                  <span className="font-bold text-gray-900 mt-0.5 block break-words">
                    {submittedTicket.device || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-xs uppercase font-semibold">
                    {t.fieldImsCode}
                  </span>
                  <span className="font-bold text-gray-900 mt-0.5 block break-words">
                    {submittedTicket.ims || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-xs uppercase font-semibold">
                    {t.fieldDepartment}
                  </span>
                  <span className="font-bold text-gray-900 mt-0.5 block break-words">
                    {submittedTicket.department}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-xs uppercase font-semibold">
                    {t.reportedByLabel}
                  </span>
                  <span className="font-bold text-gray-900 mt-0.5 block break-words">
                    {submittedTicket.reporter}
                    {submittedTicket.phone && (
                      <span className="block text-xs font-normal text-gray-500 font-mono mt-0.5">
                        {submittedTicket.phone}
                      </span>
                    )}
                  </span>
                </div>
                {submittedTicket.staffCode && (
                  <div>
                    <span className="text-gray-400 block text-xs uppercase font-semibold">
                      {t.staffCodeSummaryLabel}
                    </span>
                    <span className="font-bold text-gray-900 font-mono mt-0.5 block break-words">
                      {submittedTicket.staffCode}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-gray-400 block text-xs uppercase font-semibold">
                    {t.issueCategoryLabel}
                  </span>
                  <span className="font-bold text-gray-900 mt-0.5 block break-words">
                    {logTypeOptions.find((opt) => opt.value === submittedTicket.category)?.label || submittedTicket.category}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-xs uppercase font-semibold">
                    {t.priorityLabel}
                  </span>
                  <span className="font-bold text-gray-900 mt-0.5 block break-words">
                    {urgencyOptions.find((opt) => opt.value === submittedTicket.urgency)?.label || submittedTicket.urgency}
                  </span>
                </div>
              </div>
            </div>

            {/* Description Section */}
            <div className="space-y-2">
              <h5 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#7C3AED]" />
                <span>{t.descriptionOfActivityLabel}</span>
              </h5>
              <div className="p-5 rounded-2xl bg-[#F8F9FD] border border-gray-100 text-sm leading-relaxed text-gray-800 whitespace-pre-wrap">
                {submittedTicket.description}
              </div>
            </div>

            {/* Resolution Notice */}
            <div className="p-4 rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 text-xs text-gray-500 flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-amber-500 shrink-0" />
              <span>{t.resolutionNotice}</span>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-gray-100 gap-3">
              <Button variant="outline" size="md" onClick={handleResetForm} className="cursor-pointer w-full sm:w-auto">
                <RefreshCw className="h-4 w-4 mr-1.5" />
                <span>{t.reportAnotherBtn}</span>
              </Button>
              <Link to={PATHS.LANDING} className="w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="md"
                  className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 font-bold cursor-pointer w-full sm:w-auto flex items-center gap-1.5"
                >
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  <span>{t.backToHomeBtn}</span>
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          /* ── Main Reporting Form ── */
          <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
            {/* ── Section 1: Device Selection (Search Driven) ── */}
            {SHOW_DEVICE_SELECTION && (
            <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-5 sm:p-7 space-y-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pb-3.5 border-b border-gray-200/70">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#5850EC] border border-indigo-100 shadow-2xs">
                    <Monitor className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold tracking-wide text-gray-800 truncate">
                      {t.deviceContextTitle}
                    </h4>
                    <p className="text-xs text-gray-500 truncate">{t.deviceContextSubtitle}</p>
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {selectedDevice && (
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-indigo-50/70 text-indigo-700 border border-indigo-200 px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>{language === 'np' ? 'यन्त्र परिवर्तन' : 'Change Device'}</span>
                    </button>
                  )}
                  {!isCustomHostname && !selectedDevice && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomHostname(true)
                        setIsDropdownOpen(false)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-purple-50/70 text-purple-700 border border-purple-200 px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{language === 'np' ? 'म्यानुअल प्रविष्टि' : 'Enter Manually'}</span>
                    </button>
                  )}
                  {isCustomHostname && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomHostname(false)
                        setIsDropdownOpen(false)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-indigo-50/70 text-indigo-700 border border-indigo-200 px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>{language === 'np' ? 'सूचीमा खोज्नुहोस्' : 'Search in Inventory'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* ── State A: Selected Device Card ── */}
              {selectedDevice && !isCustomHostname ? (
                <div className="rounded-2xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3.5 animate-fade-in">
                  {/* Primary Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#5850EC] border border-indigo-100 shadow-2xs">
                        <Monitor className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base sm:text-lg font-bold text-gray-900 tracking-tight font-mono">
                            {selectedDevice.host_name || selectedDevice.ims_code || 'Workstation'}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Check className="h-3 w-3 text-emerald-600 shrink-0" />
                            <span>{t.verifiedBadge}</span>
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {[selectedDevice.brand_name, selectedDevice.model_name, selectedDevice.department_name]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
                      {selectedDevice.ip_address ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-mono font-bold text-xs border border-emerald-200/80 shadow-2xs">
                          <span>IP: {selectedDevice.ip_address}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-lg bg-gray-50 text-gray-400 font-mono text-xs border border-gray-200">
                          <span>{t.noIp}</span>
                        </span>
                      )}

                      {/* View details toggle button */}
                      <button
                        type="button"
                        id="btn-toggle-all-details"
                        onClick={() => setShowAllDetails(!showAllDetails)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#7C3AED] hover:text-[#6D28D9] bg-purple-50 hover:bg-purple-100/80 border border-purple-200/70 transition-all cursor-pointer shadow-2xs active:scale-95"
                      >
                        <span>{showAllDetails ? t.hideSpecsBtn : t.viewSpecsBtn}</span>
                        {showAllDetails ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {/* Change Device Button */}
                      <button
                        type="button"
                        onClick={handleClearSelection}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 transition-all cursor-pointer"
                      >
                        <Search className="h-3 w-3" />
                        <span>{language === 'np' ? 'बदल्नुहोस्' : 'Change'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Details Section */}
                  {showAllDetails && (
                    <div className="p-3.5 rounded-xl bg-gray-50/80 border border-gray-100 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-in">
                      <div>
                        <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{t.fieldHostname}</span>
                        <span className="font-bold text-gray-900 font-mono mt-0.5 block truncate">
                          {selectedDevice.host_name || 'N/A'}
                        </span>
                      </div>

                      <div>
                        <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{t.fieldIpAddress}</span>
                        <span className="font-bold text-emerald-700 font-mono mt-0.5 block truncate">
                          {selectedDevice.ip_address || t.noIp}
                        </span>
                      </div>

                      {selectedDevice.department_name && (
                        <div>
                          <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{t.fieldDepartment}</span>
                          <span className="font-bold text-gray-900 mt-0.5 block truncate">
                            {selectedDevice.department_name}
                          </span>
                        </div>
                      )}

                      {selectedDevice.ims_code && (
                        <div>
                          <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{t.fieldImsCode}</span>
                          <span className="font-bold text-gray-900 font-mono mt-0.5 block truncate">
                            {selectedDevice.ims_code}
                          </span>
                        </div>
                      )}

                      {(selectedDevice.brand_name || selectedDevice.model_name) && (
                        <div>
                          <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{t.viewModelBrand}</span>
                          <span className="font-medium text-gray-800 mt-0.5 block truncate">
                            {[selectedDevice.brand_name, selectedDevice.model_name].filter(Boolean).join(' ')}
                          </span>
                        </div>
                      )}

                      {(selectedDevice.processor || selectedDevice.ram) && (
                        <div>
                          <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{t.fieldProcessor} / {t.fieldRam}</span>
                          <span className="font-medium text-gray-800 mt-0.5 block truncate">
                            {[selectedDevice.processor, selectedDevice.ram].filter(Boolean).join(' • ')}
                          </span>
                        </div>
                      )}

                      {selectedDevice.operating_system && (
                        <div>
                          <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{language === 'np' ? 'अपरेटिङ सिस्टम' : 'Operating System'}</span>
                          <span className="font-medium text-gray-800 mt-0.5 block truncate">
                            {selectedDevice.operating_system}
                          </span>
                        </div>
                      )}

                      {selectedDevice.serial_no && (
                        <div>
                          <span className="text-gray-400 block text-[10px] font-semibold uppercase tracking-wider">{t.fieldSerialNo}</span>
                          <span className="font-mono font-medium text-gray-800 mt-0.5 block truncate">
                            {selectedDevice.serial_no}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : isCustomHostname ? (
                /* ── State B: Manual Device Entry Mode ── */
                <div className="rounded-2xl border border-gray-200/90 bg-white p-5 sm:p-6 shadow-xs space-y-4 animate-fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200/60">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-[#7C3AED] border border-purple-100 shadow-2xs">
                        <Edit3 className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-gray-800">
                          {language === 'np' ? 'म्यानुअल यन्त्र विवरण' : 'Manual Device Entry'}
                        </h4>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {language === 'np'
                            ? 'यन्त्र सूचीमा दर्ता नभएमा वा सही नभेटिएमा म्यानुअल रूपमा प्रविष्ट गर्नुहोस्'
                            : 'Enter workstation details manually if not found in inventory'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomHostname(false)
                        setIsDropdownOpen(false)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>{language === 'np' ? 'सूचीमा खोज्नुहोस्' : 'Search in Inventory'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <Input
                      id="custom-hostname"
                      label={t.customHostnameLabel}
                      placeholder={t.customHostnamePlaceholder}
                      value={customHostname}
                      onChange={(e) => {
                        setCustomHostname(e.target.value)
                        if (errors.hostname) {
                          setErrors((prev) => {
                            const next = { ...prev }
                            delete next.hostname
                            return next
                          })
                        }
                      }}
                      error={errors.hostname}
                    />
                    <Input
                      id="custom-ims"
                      label={t.customImsLabel}
                      placeholder={t.customImsPlaceholder}
                      value={customIms}
                      onChange={(e) => setCustomIms(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                /* ── State C: Device Search Input & Results (Default) ── */
                <div className="space-y-4" ref={searchBoxRef}>
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="space-y-0.5">
                      <label
                        htmlFor="device-search-input"
                        className="block text-sm font-bold text-gray-800"
                      >
                        {t.deviceHostnameLabel}
                      </label>
                      <p className="text-xs text-gray-500">
                        {language === 'np'
                          ? 'आफ्नो कम्प्युटर वा यन्त्र खोज्न यहाँ होस्टनाम, IMS कोड, मोडल, विभाग वा आईपी टाइप गर्नुहोस्'
                          : 'Search for your workstation by Hostname, IMS Code, Model, Department, or IP address'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomHostname(true)
                        setIsDropdownOpen(false)
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800 hover:underline cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3 text-gray-400" />
                      <span>{language === 'np' ? 'म्यानुअल प्रविष्टि गर्नुहोस्' : 'Enter details manually'}</span>
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                    <input
                      id="device-search-input"
                      type="text"
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value)
                        setIsDropdownOpen(true)
                        if (errors.hostname) {
                          setErrors((prev) => {
                            const next = { ...prev }
                            delete next.hostname
                            return next
                          })
                        }
                      }}
                      onFocus={() => setIsDropdownOpen(true)}
                      placeholder={t.deviceHostnamePlaceholder}
                      autoComplete="off"
                      className={`w-full rounded-xl border bg-white py-3 pl-10 pr-10 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#7C3AED] focus:outline-hidden focus:ring-2 focus:ring-[#7C3AED]/20 transition-all ${
                        errors.hostname
                          ? 'border-red-500 focus:border-red-500 ring-2 ring-red-500/20'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm('')
                          setIsDropdownOpen(false)
                        }}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400 hover:text-gray-700 cursor-pointer p-1"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {errors.hostname && (
                    <p className="text-xs font-medium text-red-600">
                      {errors.hostname}
                    </p>
                  )}

                  {/* Dropdown Options List */}
                  {isDropdownOpen && (
                    <div className="relative z-20 w-full max-h-72 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl divide-y divide-gray-100 animate-in fade-in-50 duration-150">
                      {isLoadingDevices ? (
                        <div className="p-4 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
                          <RefreshCw className="h-4 w-4 animate-spin text-[#7C3AED]" />
                          <span>{t.loadingDevices}</span>
                        </div>
                      ) : filteredDevices.length === 0 ? (
                        <div className="p-4 text-center text-xs text-gray-500 space-y-2">
                          <p className="font-semibold text-gray-700">
                            {searchTerm.trim()
                              ? t.noDeviceMatching.replace('{query}', searchTerm)
                              : 'No devices available or unable to connect to backend.'}
                          </p>
                          {searchTerm.trim() && (
                            <div className="flex items-center justify-center gap-3 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsCustomHostname(true)
                                  setCustomHostname(searchTerm)
                                  setIsDropdownOpen(false)
                                }}
                                className="text-xs font-bold text-[#7C3AED] hover:underline cursor-pointer"
                              >
                                {t.useCustomHostname.replace('{query}', searchTerm)}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          {filteredDevices.map((dev) => (
                            <button
                              key={dev.id}
                              type="button"
                              onClick={() => handleSelectDevice(dev)}
                              className="w-full text-left p-2.5 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-between gap-3 group cursor-pointer"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-gray-900 group-hover:text-[#7C3AED] truncate">
                                    {dev.host_name || dev.ims_code || (dev.serial_no ? `SN: ${dev.serial_no}` : t.unnamedHost)}
                                  </span>
                                  {dev.ims_code && dev.host_name && (
                                    <span className="text-[10px] font-mono text-gray-400">
                                      ({dev.ims_code})
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-gray-500 truncate flex items-center gap-1.5">
                                  {dev.department_name && (
                                    <span className="inline-flex items-center gap-1 font-medium text-gray-600">
                                      <Building2 className="h-3 w-3 text-gray-400" />
                                      {dev.department_name}
                                    </span>
                                  )}
                                  {[dev.brand_name, dev.model_name].filter(Boolean).length > 0 && (
                                    <span>• {[dev.brand_name, dev.model_name].filter(Boolean).join(' ')}</span>
                                  )}
                                </p>
                              </div>
                              <div className="text-right shrink-0 font-mono text-xs">
                                {dev.ip_address ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold text-[11px] border border-emerald-200/60">
                                    {dev.ip_address}
                                  </span>
                                ) : (
                                  <span className="text-gray-400 text-[10px]">
                                    {t.noIp}
                                  </span>
                                )}
                              </div>
                            </button>
                          ))}
                          <div className="p-2 text-center text-[11px] text-gray-500 bg-gray-50/70 border-t border-gray-100 rounded-b-lg select-none">
                            {t.allComputersLoaded.replace('{total}', String(filteredDevices.length))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            )}
              {/* ── Section 3: Problem Description ── */}
            <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-6 sm:p-7 space-y-6 shadow-2xs">
              <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-[#5850EC] shadow-2xs">
                  <FileText className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold tracking-wide text-gray-800">
                    {t.descriptionSectionTitle}
                  </h4>
                  <p className="text-xs text-gray-500">{t.descriptionSectionSubtitle}</p>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="issue-description"
                  className="block text-sm font-semibold text-gray-700"
                >
                  {t.descriptionLabel}
                </label>
                <textarea
                  id="issue-description"
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value)
                    if (errors.description) {
                      setErrors((prev) => {
                        const next = { ...prev }
                        delete next.description
                        return next
                      })
                    }
                  }}
                  className={`w-full rounded-2xl border bg-white p-4 text-sm text-gray-900 focus:border-[#7C3AED] focus:outline-hidden focus:ring-2 focus:ring-[#7C3AED]/20 transition-all ${
                    errors.description
                      ? 'border-red-500 ring-2 ring-red-500/20'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                />
                {errors.description && (
                  <p className="text-xs font-medium text-red-500">
                    {errors.description}
                  </p>
                )}
              </div>
            </div>

            {/* ── Section 3: Reporter & Classification ── */}
            <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-6 sm:p-7 space-y-5 shadow-2xs">
              <div className="flex items-center gap-3 pb-3 border-b border-gray-200/60">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-[#5850EC] shadow-2xs">
                  <Shield className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold tracking-wide text-gray-800">
                    {t.reporterSectionTitle}
                  </h4>
                  <p className="text-xs text-gray-500">{t.reporterSectionSubtitle}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <Input
                    id="staff-code"
                    label={t.staffCodeLabel}
                    placeholder={t.staffCodePlaceholder}
                    value={staffCode}
                    onChange={(e) => {
                      setStaffCode(e.target.value)
                      if (errors.staffCode) {
                        setErrors((prev) => {
                          const next = { ...prev }
                          delete next.staffCode
                          return next
                        })
                      }
                    }}
                    error={errors.staffCode}
                  />
                  {isLookingUpStaff && (
                    <p className="text-[11px] text-[#7C3AED] mt-1 flex items-center gap-1 font-medium">
                      <RefreshCw className="h-3 w-3 animate-spin" />
                      <span>{language === 'np' ? 'कर्मचारी विवरण खोज्दै...' : 'Looking up staff details...'}</span>
                    </p>
                  )}
                  {staffAutofilled && !isLookingUpStaff && (
                    <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                      <Check className="h-3 w-3" />
                      <span>{language === 'np' ? 'अघिल्लो विवरण स्वतः भरियो' : 'Previous staff details auto-filled'}</span>
                    </p>
                  )}
                </div>
                <Input
                  id="reporter-name"
                  label={t.reporterNameLabel}
                  placeholder={t.reporterNamePlaceholder}
                  value={reporterName}
                  onChange={(e) => {
                    setReporterName(e.target.value)
                    if (errors.reporterName) {
                      setErrors((prev) => {
                        const next = { ...prev }
                        delete next.reporterName
                        return next
                      })
                    }
                  }}
                  error={errors.reporterName}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Input
                  id="reporter-phone"
                  label={t.phoneLabel}
                  placeholder={t.phonePlaceholder}
                  value={reporterPhone}
                  onChange={(e) => {
                    setReporterPhone(e.target.value)
                    if (errors.reporterPhone) {
                      setErrors((prev) => {
                        const next = { ...prev }
                        delete next.reporterPhone
                        return next
                      })
                    }
                  }}
                  error={errors.reporterPhone}
                />
                <Input
                  id="reporter-email"
                  label={t.emailLabel}
                  placeholder={t.emailPlaceholder}
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <SearchableSelect
                  id="reporter-department"
                  label={t.departmentLabel}
                  placeholder={t.departmentPlaceholder}
                  value={departmentId}
                  onChange={(val) => setDepartmentId(String(val))}
                  options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
                />
                <SearchableSelect
                  id="issue-category"
                  label={t.categoryLabel}
                  placeholder={t.categoryPlaceholder}
                  value={issueCategory}
                  onChange={(val) => {
                    setIssueCategory(String(val))
                    if (errors.issueCategory) {
                      setErrors((prev) => {
                        const next = { ...prev }
                        delete next.issueCategory
                        return next
                      })
                    }
                  }}
                  options={logTypeOptions}
                  error={errors.issueCategory}
                />
                <SearchableSelect
                  id="issue-urgency"
                  label={t.urgencyLabel}
                  placeholder={t.urgencyPlaceholder}
                  value={urgency}
                  onChange={(val) => setUrgency(String(val))}
                  options={urgencyOptions}
                />
              </div>
            </div>


            {/* ── Section 4: Action Footer ── */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-gray-100">
              <Button
                variant="outline"
                size="md"
                type="button"
                onClick={handleResetForm}
                disabled={isSubmitting}
                className="cursor-pointer w-full sm:w-auto"
              >
                {t.clearFormBtn}
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                disabled={isSubmitting || !isFormValid}
                className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-8 font-bold cursor-pointer w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                    <span>{t.submittingReportBtn}</span>
                  </>
                ) : (
                  <span>{t.submitReportBtn}</span>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
