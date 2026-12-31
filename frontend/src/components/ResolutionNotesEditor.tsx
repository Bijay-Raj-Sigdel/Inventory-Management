import React, { useState, useRef, useMemo, useEffect } from 'react'
import {
  Sparkles,
  Check,
  X,
  List,
  ListOrdered,
  CheckSquare,
  Clock,
  Terminal,
  Maximize2,
  Minimize2,
  Copy,
  Trash2,
  Eye,
  Edit3,
  Search,
  ChevronDown,
  ChevronUp,
  Wrench,
  HelpCircle,
} from 'lucide-react'

export interface ResolutionPresetItem {
  id: string
  category: 'Hardware' | 'Software' | 'Network' | 'Security' | 'Printer' | 'Component' | 'Diagnostic'
  title: string
  text: string
}

export const DEFAULT_PRESET_ACTIONS: ResolutionPresetItem[] = [
  {
    id: 'hw-ram',
    category: 'Hardware',
    title: 'RAM Reseating & Dusting',
    text: 'Cleaned dust with compressed air, inspected RAM slots, and reseated RAM sticks.',
  },
  {
    id: 'hw-thermal',
    category: 'Hardware',
    title: 'Thermal Paste & Heatsink',
    text: 'Replaced dried thermal compound on CPU/GPU, cleaned fan blades, and confirmed normal operating temperatures.',
  },
  {
    id: 'hw-replace',
    category: 'Component',
    title: 'Faulty Part Replacement',
    text: 'Replaced faulty hardware component with tested spare; executed stability test under load.',
  },
  {
    id: 'sw-os',
    category: 'Software',
    title: 'OS & Driver Updates',
    text: 'Applied latest OS cumulative updates and updated device chipset and display drivers.',
  },
  {
    id: 'sw-sfc',
    category: 'Diagnostic',
    title: 'System File & DISM Repair',
    text: 'Executed `sfc /scannow` and `DISM /Online /Cleanup-Image /RestoreHealth` to repair corrupted Windows system files.',
  },
  {
    id: 'sw-reinstall',
    category: 'Software',
    title: 'Clean App Reinstall',
    text: 'Uninstalled corrupted application, wiped residual registry keys/cache, and installed clean approved version.',
  },
  {
    id: 'net-dns',
    category: 'Network',
    title: 'Network & DNS Binding',
    text: 'Reconfigured network adapter, cleared IP conflicts, set primary DNS to domain controller, and flushed DNS cache.',
  },
  {
    id: 'net-cable',
    category: 'Network',
    title: 'Patch Cable & Port Switch',
    text: 'Replaced damaged RJ45 Cat6 patch cord, patched to alternate switch port, and verified 1 Gbps duplex negotiation.',
  },
  {
    id: 'sec-scan',
    category: 'Security',
    title: 'Antivirus Malware Scan',
    text: 'Ran full antivirus malware scan, quarantined suspicious items, and confirmed endpoint real-time protection.',
  },
  {
    id: 'sec-creds',
    category: 'Security',
    title: 'Credential & Session Reset',
    text: 'Reset user Active Directory domain credentials, revoked invalid sessions, and re-authenticated workstation.',
  },
  {
    id: 'prt-spool',
    category: 'Printer',
    title: 'Printer Spooler Reset',
    text: 'Stopped spooler service, cleared `%SystemRoot%\\System32\\Spool\\Printers`, restarted spooler, and printed test page.',
  },
  {
    id: 'prt-driver',
    category: 'Printer',
    title: 'Printer Driver & Queue Rebind',
    text: 'Removed outdated generic driver, installed vendor PCL6 package, and reconnected network shared print queue.',
  },
]

export const QUICK_TAGS = [
  { label: 'Diagnostic', tag: '[Diagnostic]:' },
  { label: 'Hardware', tag: '[Hardware]:' },
  { label: 'Software', tag: '[Software]:' },
  { label: 'Network', tag: '[Network]:' },
  { label: 'Replaced', tag: '[Replaced]:' },
  { label: 'Configured', tag: '[Configured]:' },
  { label: 'Tested', tag: '[Tested & Verified]:' },
  { label: 'User Advised', tag: '[User Guidance]:' },
]

export const IT_SNIPPETS = [
  { name: 'Flush DNS & Renew IP', cmd: 'ipconfig /flushdns && ipconfig /renew' },
  { name: 'System File Check (SFC)', cmd: 'sfc /scannow' },
  { name: 'DISM Health Restore', cmd: 'DISM /Online /Cleanup-Image /RestoreHealth' },
  { name: 'Force Group Policy Update', cmd: 'gpupdate /force' },
  { name: 'Restart Printer Spooler', cmd: 'net stop spooler && net start spooler' },
  { name: 'Check Disk Scan', cmd: 'chkdsk C: /f /r' },
  { name: 'Ping Gateway Check', cmd: 'ping -t 192.168.1.1' },
]

export interface ResolutionNotesEditorProps {
  value: string
  onChange: (value: string) => void
  id?: string
  label?: string
  descriptionText?: string
  placeholder?: string
  required?: boolean
  error?: string
  minRows?: number
  className?: string
  showTemplatesByDefault?: boolean
  presets?: ResolutionPresetItem[]
}

export const ResolutionNotesEditor: React.FC<ResolutionNotesEditorProps> = ({
  value,
  onChange,
  id = 'action-taken-notes-editor',
  label = 'Action Taken / Resolution Notes',
  descriptionText = 'Describe diagnostic findings, actions performed, parts replaced, or technical guidance provided',
  placeholder = '• [Diagnostic]: Inspected symptoms and verified logs\n• [Action]: Performed troubleshooting steps and verified hardware\n• [Tested & Verified]: System confirmed fully operational and returned to user.',
  required = false,
  error,
  minRows = 5,
  className = '',
  showTemplatesByDefault = false,
  presets = DEFAULT_PRESET_ACTIONS,
}) => {
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showTemplates, setShowTemplates] = useState(showTemplatesByDefault)
  const [templateSearch, setTemplateSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [showSnippetsMenu, setShowSnippetsMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const snippetsMenuRef = useRef<HTMLDivElement>(null)

  // Close snippets menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (snippetsMenuRef.current && !snippetsMenuRef.current.contains(e.target as Node)) {
        setShowSnippetsMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Lock body scroll in fullscreen mode
  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isFullscreen])

  // Word, char and line counts
  const stats = useMemo(() => {
    const text = value || ''
    const chars = text.length
    const words = text.trim() ? text.trim().split(/\s+/).length : 0
    const lines = text ? text.split('\n').length : 0
    return { chars, words, lines }
  }, [value])

  // Filter templates
  const filteredTemplates = useMemo(() => {
    return presets.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory
      const matchSearch =
        templateSearch.trim() === '' ||
        p.title.toLowerCase().includes(templateSearch.toLowerCase()) ||
        p.text.toLowerCase().includes(templateSearch.toLowerCase()) ||
        p.category.toLowerCase().includes(templateSearch.toLowerCase())
      return matchCat && matchSearch
    })
  }, [presets, selectedCategory, templateSearch])

  // Helper to insert text at current cursor position
  const insertTextAtCursor = (prefix: string, suffix: string = '') => {
    const textarea = textareaRef.current
    if (!textarea) {
      onChange(value ? `${value}\n${prefix}${suffix}` : `${prefix}${suffix}`)
      return
    }

    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const currentVal = textarea.value
    const before = currentVal.substring(0, start)
    const selection = currentVal.substring(start, end)
    const after = currentVal.substring(end)

    const insertVal = `${prefix}${selection}${suffix}`
    const nextVal = `${before}${insertVal}${after}`
    onChange(nextVal)

    // Defer setting cursor after state update
    setTimeout(() => {
      textarea.focus()
      const newCursorPos = start + prefix.length + selection.length
      textarea.setSelectionRange(newCursorPos, newCursorPos)
    }, 0)
  }

  // Insert timestamp
  const handleInsertTimestamp = () => {
    const now = new Date()
    const timeStr = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    const prefix = value.trim() && !value.endsWith('\n') ? `\n[${timeStr}] - ` : `[${timeStr}] - `
    insertTextAtCursor(prefix)
  }

  // Insert Bullet
  const handleInsertBullet = () => {
    const prefix = value.trim() && !value.endsWith('\n') ? '\n• ' : '• '
    insertTextAtCursor(prefix)
  }

  // Insert Numbered list item
  const handleInsertNumbered = () => {
    const lines = (value || '').split('\n')
    let nextNum = 1
    for (let i = lines.length - 1; i >= 0; i--) {
      const match = lines[i].match(/^\s*(\d+)\.\s/)
      if (match) {
        nextNum = parseInt(match[1], 10) + 1
        break
      }
    }
    const prefix = value.trim() && !value.endsWith('\n') ? `\n${nextNum}. ` : `${nextNum}. `
    insertTextAtCursor(prefix)
  }

  // Insert Checked item
  const handleInsertCheck = () => {
    const prefix = value.trim() && !value.endsWith('\n') ? '\n✓ ' : '✓ '
    insertTextAtCursor(prefix)
  }

  // Insert Tag Pill
  const handleInsertTag = (tag: string) => {
    const prefix = value.trim() && !value.endsWith('\n') ? `\n${tag} ` : `${tag} `
    insertTextAtCursor(prefix)
  }

  // Insert IT Snippet
  const handleInsertSnippet = (cmd: string) => {
    const snippetText = `Executed command: \`${cmd}\``
    const prefix = value.trim() && !value.endsWith('\n') ? `\n• ${snippetText}` : `• ${snippetText}`
    insertTextAtCursor(prefix)
    setShowSnippetsMenu(false)
  }

  // Toggle template in notes
  const handleTogglePreset = (presetText: string) => {
    const cleanPreset = presetText.trim()
    if (value.includes(cleanPreset)) {
      const lines = value.split('\n')
      const filtered = lines.filter((line) => !line.includes(cleanPreset))
      onChange(filtered.join('\n').trim())
    } else {
      if (!value.trim()) {
        onChange(`• ${cleanPreset}`)
      } else {
        onChange(`${value.trim()}\n• ${cleanPreset}`)
      }
    }
  }

  // Smart keyboard handling: enter auto-bullets, numbered increments, tab indentation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      insertTextAtCursor('  ')
      return
    }

    if (e.key === 'Enter') {
      const textarea = textareaRef.current
      if (!textarea) return

      const start = textarea.selectionStart
      const currentVal = textarea.value
      const beforeCursor = currentVal.substring(0, start)
      const lastLine = beforeCursor.split('\n').pop() || ''

      // Bullet auto-continue
      const bulletMatch = lastLine.match(/^(\s*)([•\-\*])\s*(.*)$/)
      if (bulletMatch) {
        const [, indent, bulletSymbol, content] = bulletMatch
        if (content.trim() === '') {
          // Empty bullet line, hitting enter removes the bullet
          e.preventDefault()
          const lineStart = start - lastLine.length
          const nextVal = currentVal.substring(0, lineStart) + currentVal.substring(start)
          onChange(nextVal)
          setTimeout(() => {
            textarea.setSelectionRange(lineStart, lineStart)
          }, 0)
          return
        }
        e.preventDefault()
        insertTextAtCursor(`\n${indent}${bulletSymbol} `)
        return
      }

      // Checkmark auto-continue
      const checkMatch = lastLine.match(/^(\s*)(✓|\[\s*\]|\[x\])\s*(.*)$/i)
      if (checkMatch) {
        const [, indent, checkSymbol, content] = checkMatch
        if (content.trim() === '') {
          e.preventDefault()
          const lineStart = start - lastLine.length
          const nextVal = currentVal.substring(0, lineStart) + currentVal.substring(start)
          onChange(nextVal)
          setTimeout(() => {
            textarea.setSelectionRange(lineStart, lineStart)
          }, 0)
          return
        }
        e.preventDefault()
        insertTextAtCursor(`\n${indent}${checkSymbol} `)
        return
      }

      // Numbered list auto-continue
      const numMatch = lastLine.match(/^(\s*)(\d+)\.\s*(.*)$/)
      if (numMatch) {
        const [, indent, numStr, content] = numMatch
        if (content.trim() === '') {
          e.preventDefault()
          const lineStart = start - lastLine.length
          const nextVal = currentVal.substring(0, lineStart) + currentVal.substring(start)
          onChange(nextVal)
          setTimeout(() => {
            textarea.setSelectionRange(lineStart, lineStart)
          }, 0)
          return
        }
        e.preventDefault()
        const nextNum = parseInt(numStr, 10) + 1
        insertTextAtCursor(`\n${indent}${nextNum}. `)
        return
      }
    }
  }

  // Copy to clipboard
  const handleCopy = async () => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
    }
  }

  // Clear notes
  const handleClear = () => {
    if (!value.trim()) return
    onChange('')
  }

  const categoryBadgeClass = (category: string) => {
    switch (category) {
      case 'Hardware':
        return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800'
      case 'Software':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800'
      case 'Component':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
      case 'Network':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
      case 'Security':
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
      case 'Printer':
        return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
      default:
        return 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800'
    }
  }

  // Formatted preview renderer
  const renderFormattedPreview = () => {
    if (!value.trim()) {
      return (
        <div className="flex flex-col items-center justify-center py-10 text-center text-gray-400 dark:text-zinc-500">
          <HelpCircle className="h-8 w-8 mb-2 opacity-60" />
          <p className="text-xs font-semibold">No resolution notes recorded yet.</p>
          <p className="text-[11px] mt-0.5">Switch back to Editor to write or insert action templates.</p>
        </div>
      )
    }

    const lines = value.split('\n')
    return (
      <div className="space-y-2 py-1">
        {lines.map((line, idx) => {
          const trimmed = line.trim()
          if (!trimmed) {
            return <div key={idx} className="h-2" />
          }

          // Check if line contains tags like [Hardware]:, [Diagnostic]:, etc.
          const prefixTagMatch = trimmed.match(/^(•|\d+\.|✓)\s*\[(.*?)\]:\s*(.*)$/)
          const simpleTagMatch = !prefixTagMatch ? trimmed.match(/^\[(.*?)\]:\s*(.*)$/) : null

          if (prefixTagMatch || simpleTagMatch) {
            const prefix = prefixTagMatch ? prefixTagMatch[1] : ''
            const tagName = prefixTagMatch ? prefixTagMatch[2] : simpleTagMatch![1]
            const rest = prefixTagMatch ? prefixTagMatch[3] : simpleTagMatch![2]
            return (
              <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm">
                {prefix && (
                  <span className="font-bold text-gray-400 dark:text-zinc-500 shrink-0">{prefix}</span>
                )}
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
                  {tagName}
                </span>
                <span className="text-gray-800 dark:text-zinc-200 leading-relaxed">
                  {rest}
                </span>
              </div>
            )
          }

          if (trimmed.startsWith('✓')) {
            return (
              <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                  <Check className="h-3 w-3" />
                </span>
                <span className="text-gray-800 dark:text-zinc-200 font-medium leading-relaxed">
                  {trimmed.replace(/^✓\s*/, '')}
                </span>
              </div>
            )
          }

          if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
            return (
              <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7C3AED] dark:bg-purple-400 shrink-0 mt-2" />
                <span className="text-gray-800 dark:text-zinc-200 leading-relaxed">
                  {trimmed.replace(/^[•\-]\s*/, '')}
                </span>
              </div>
            )
          }

          return (
            <p key={idx} className="text-xs sm:text-sm text-gray-800 dark:text-zinc-200 leading-relaxed font-normal">
              {trimmed}
            </p>
          )
        })}
      </div>
    )
  }

  const editorContent = (
    <div className={`rounded-2xl border transition-all ${
      error
        ? 'border-red-400 dark:border-red-500 ring-2 ring-red-400/20'
        : 'border-gray-200 dark:border-[#27272a] shadow-xs'
    } bg-white dark:bg-[#151518] overflow-hidden`}>
      
      {/* ── Editor Top Header & Action Controls ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-gray-50/90 dark:bg-[#1a1a1e] border-b border-gray-200/80 dark:border-[#27272a]">
        {/* Left: View Tabs & Templates Trigger */}
        <div className="flex items-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-xl bg-gray-200/70 dark:bg-[#121215] border border-gray-300/40 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'edit'
                  ? 'bg-white dark:bg-[#27272a] text-gray-900 dark:text-white shadow-2xs'
                  : 'text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
              <span>Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-white dark:bg-[#27272a] text-gray-900 dark:text-white shadow-2xs'
                  : 'text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
              <span>Preview</span>
              {value.trim() && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowTemplates((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-xl border transition-all cursor-pointer ml-1 ${
              showTemplates
                ? 'bg-purple-100/70 dark:bg-purple-950/60 border-purple-300 dark:border-purple-700 text-purple-800 dark:text-purple-300 shadow-2xs'
                : 'bg-white dark:bg-[#18181b] border-gray-200 dark:border-[#27272a] text-gray-700 dark:text-zinc-300 hover:border-purple-300 dark:hover:border-zinc-700'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
            <span>Templates</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-purple-200/60 dark:bg-purple-900/60 text-purple-900 dark:text-purple-200 font-mono">
              {presets.length}
            </span>
            {showTemplates ? <ChevronUp className="h-3 w-3 ml-0.5" /> : <ChevronDown className="h-3 w-3 ml-0.5" />}
          </button>
        </div>

        {/* Right: Quick Tools (Copy, Clear, Fullscreen) */}
        <div className="flex items-center gap-1">
          {value.trim() && (
            <button
              type="button"
              onClick={handleCopy}
              title="Copy notes to clipboard"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline text-[11px]">Copy</span>
                </>
              )}
            </button>
          )}

          {value.trim() && (
            <button
              type="button"
              onClick={handleClear}
              title="Clear notes"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline text-[11px]">Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? 'Exit full screen' : 'Expand full screen editor'}
            className="p-1.5 rounded-lg text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* ── Collapsible Template Browser ── */}
      {showTemplates && (
        <div className="p-4 bg-purple-50/40 dark:bg-purple-950/20 border-b border-purple-100 dark:border-purple-950/60 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Category tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {['All', 'Hardware', 'Software', 'Network', 'Security', 'Printer', 'Component', 'Diagnostic'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#7C3AED] text-white shadow-2xs'
                      : 'bg-white dark:bg-[#1f1f23] text-gray-600 dark:text-zinc-400 border border-gray-200 dark:border-zinc-800 hover:border-purple-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Template search */}
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 dark:text-zinc-500" />
              <input
                type="text"
                placeholder="Search templates…"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-[#18181b] text-xs text-gray-900 dark:text-zinc-100 placeholder:text-gray-400 focus:outline-hidden focus:border-purple-500"
              />
              {templateSearch && (
                <button
                  type="button"
                  onClick={() => setTemplateSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Template cards grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
            {filteredTemplates.length === 0 ? (
              <div className="col-span-full py-4 text-center text-xs text-gray-500 dark:text-zinc-400">
                No templates matched &quot;{templateSearch}&quot; in {selectedCategory}.
              </div>
            ) : (
              filteredTemplates.map((preset) => {
                const isSelected = value.includes(preset.text)
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleTogglePreset(preset.text)}
                    className={`flex flex-col justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-purple-100/70 dark:bg-purple-950/60 border-purple-400 dark:border-purple-600 shadow-2xs ring-1 ring-purple-400/30'
                        : 'bg-white dark:bg-[#18181b] border-gray-200/80 dark:border-[#27272a] hover:border-purple-300 dark:hover:border-zinc-700 hover:bg-gray-50/60 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.2 rounded-md text-[10px] font-bold border ${categoryBadgeClass(
                          preset.category
                        )}`}
                      >
                        {preset.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold rounded-md px-1.5 py-0.5 transition-colors ${
                          isSelected
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'text-gray-400 dark:text-zinc-500 hover:text-purple-600'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Added</span>
                          </>
                        ) : (
                          <span>+ Insert</span>
                        )}
                      </span>
                    </div>
                    <h6 className="text-[11px] font-bold text-gray-900 dark:text-white line-clamp-1">
                      {preset.title}
                    </h6>
                    <p className="text-[10px] text-gray-500 dark:text-zinc-400 leading-snug line-clamp-2 mt-0.5">
                      {preset.text}
                    </p>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* ── Toolbar: Quick Formatting, Tag Chips & Snippets ── */}
      {activeTab === 'edit' && (
        <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-gray-50/50 dark:bg-[#18181b]/50 border-b border-gray-100 dark:border-[#27272a]">
          {/* List tools */}
          <div className="flex items-center gap-0.5 border-r border-gray-200 dark:border-zinc-700 pr-2 mr-1">
            <button
              type="button"
              onClick={handleInsertBullet}
              title="Add bullet point (•)"
              className="p-1.5 rounded-lg text-gray-700 dark:text-zinc-300 hover:bg-gray-200/70 dark:hover:bg-zinc-800 hover:text-[#7C3AED] transition-colors cursor-pointer"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleInsertNumbered}
              title="Add numbered list (1.)"
              className="p-1.5 rounded-lg text-gray-700 dark:text-zinc-300 hover:bg-gray-200/70 dark:hover:bg-zinc-800 hover:text-[#7C3AED] transition-colors cursor-pointer"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleInsertCheck}
              title="Add task checkmark (✓)"
              className="p-1.5 rounded-lg text-gray-700 dark:text-zinc-300 hover:bg-gray-200/70 dark:hover:bg-zinc-800 hover:text-emerald-600 transition-colors cursor-pointer"
            >
              <CheckSquare className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleInsertTimestamp}
              title="Insert current timestamp [HH:MM AM/PM]"
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 transition-colors cursor-pointer ml-0.5"
            >
              <Clock className="h-3 w-3" />
              <span>Timestamp</span>
            </button>
          </div>

          {/* IT Command Snippet Dropdown */}
          <div className="relative" ref={snippetsMenuRef}>
            <button
              type="button"
              onClick={() => setShowSnippetsMenu((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-gray-700 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 hover:border-purple-400 transition-colors cursor-pointer"
            >
              <Terminal className="h-3 w-3 text-indigo-500" />
              <span>IT Commands</span>
              <ChevronDown className="h-2.5 w-2.5" />
            </button>

            {showSnippetsMenu && (
              <div className="absolute left-0 top-full mt-1 w-64 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-[#18181b] shadow-xl p-1.5 z-30 space-y-1">
                <div className="px-2 py-1 text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">
                  Quick Command Snippets
                </div>
                {IT_SNIPPETS.map((snip, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleInsertSnippet(snip.cmd)}
                    className="w-full text-left px-2 py-1.5 rounded-lg text-xs hover:bg-purple-50 dark:hover:bg-purple-950/40 text-gray-800 dark:text-zinc-200 transition-colors cursor-pointer group"
                  >
                    <div className="font-semibold text-[11px] text-gray-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400">
                      {snip.name}
                    </div>
                    <code className="text-[10px] font-mono text-gray-500 dark:text-zinc-400 block truncate">
                      {snip.cmd}
                    </code>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Tag Pills */}
          <div className="flex flex-wrap items-center gap-1 ml-auto">
            <span className="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 mr-0.5 hidden sm:inline">
              Tags:
            </span>
            {QUICK_TAGS.map((t) => (
              <button
                key={t.tag}
                type="button"
                onClick={() => handleInsertTag(t.tag)}
                className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-purple-100 hover:text-purple-800 dark:hover:bg-purple-950/60 dark:hover:text-purple-300 transition-colors cursor-pointer"
              >
                +{t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Main Textarea / Preview Container ── */}
      <div className="p-3 bg-white dark:bg-[#151518]">
        {activeTab === 'edit' ? (
          <textarea
            ref={textareaRef}
            id={id}
            rows={isFullscreen ? 18 : minRows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className={`w-full resize-y rounded-xl border-0 bg-transparent p-2 text-xs sm:text-sm text-gray-900 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:outline-hidden leading-relaxed font-sans transition-all ${
              isFullscreen ? 'min-h-[400px]' : ''
            }`}
          />
        ) : (
          <div className={`p-3 rounded-xl bg-gray-50/50 dark:bg-[#18181b]/50 border border-gray-100 dark:border-[#27272a] overflow-y-auto ${
            isFullscreen ? 'min-h-[400px]' : 'min-h-[140px]'
          }`}>
            {renderFormattedPreview()}
          </div>
        )}
      </div>

      {/* ── Bottom Status Bar & Counters ── */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50/80 dark:bg-[#18181b]/80 border-t border-gray-100 dark:border-[#27272a] text-[11px] text-gray-500 dark:text-zinc-400">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                value.trim() ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-zinc-600'
              }`}
            />
            {value.trim() ? 'Notes Recorded' : 'Ready for Input'}
          </span>
          <span className="hidden sm:inline text-gray-300 dark:text-zinc-700">•</span>
          <span className="hidden sm:inline">
            Press <kbd className="px-1 py-0.5 rounded bg-gray-200 dark:bg-zinc-800 text-[10px] font-mono">Enter</kbd> to continue lists
          </span>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[10px] text-gray-400 dark:text-zinc-500">
          <span>{stats.lines} {stats.lines === 1 ? 'line' : 'lines'}</span>
          <span>•</span>
          <span>{stats.words} {stats.words === 1 ? 'word' : 'words'}</span>
          <span>•</span>
          <span>{stats.chars} chars</span>
        </div>
      </div>
    </div>
  )

  return (
    <div className={`space-y-2.5 ${className}`}>
      {/* Field Label & Description */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <label
          htmlFor={id}
          className="block text-sm font-semibold text-gray-700 dark:text-zinc-200"
        >
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {descriptionText && (
          <span className="text-xs text-gray-400 dark:text-zinc-500">
            {descriptionText}
          </span>
        )}
      </div>

      {/* Editor Main Render */}
      {editorContent}

      {error && (
        <p className="text-xs font-medium text-red-500 dark:text-red-400">{error}</p>
      )}

      {/* Fullscreen Overlay Modal */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#121215] shadow-2xl border border-gray-200 dark:border-[#27272a] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-[#27272a]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-950 text-[#7C3AED] dark:text-purple-400">
                  <Wrench className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    Full-Screen Resolution Notes Workspace
                  </h3>
                  <p className="text-[11px] text-gray-400 dark:text-zinc-500">
                    Comprehensive technical documentation and resolution step recording
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {editorContent}
            </div>

            <div className="flex items-center justify-end px-6 py-3 border-t border-gray-100 dark:border-[#27272a] bg-gray-50/50 dark:bg-[#18181b]/50">
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Done & Return to Form
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
