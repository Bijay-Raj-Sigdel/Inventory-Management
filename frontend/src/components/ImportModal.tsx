import React, { useState, useRef } from 'react'
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Download,
  Loader2,
  FileText,
  Trash2,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'
import { importApi, type ImportResult } from '../api'

interface ImportModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  type: 'computer' | 'printer'
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  type,
}) => {
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [showWarnings, setShowWarnings] = useState(true)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isComputer = type === 'computer'
  const entityLabel = isComputer ? 'Computers' : 'Printers'

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0]
      validateAndSetFile(selected)
    }
  }

  const validateAndSetFile = (selected: File) => {
    const ext = selected.name.split('.').pop()?.toLowerCase()
    if (['xlsx', 'xls', 'csv'].includes(ext || '')) {
      setFile(selected)
      setErrorMsg(null)
      setResult(null)
    } else {
      setErrorMsg('Please upload a valid Excel (.xlsx, .xls) or CSV (.csv) file.')
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0])
    }
  }

  const handleClearFile = () => {
    setFile(null)
    setResult(null)
    setErrorMsg(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleDownloadTemplate = () => {
    let headers: string[] = []
    let sampleRow: string[] = []

    if (isComputer) {
      headers = [
        'Department',
        'IMS Code',
        'Device Type',
        'Brand',
        'Model',
        'Serial Number',
        'Fiscal Year',
        'Purchase Date',
        'Warranty End Date',
        'Vendor Name',
        'Vendor Email',
        'Processor',
        'RAM',
        'Storage Type',
        'Storage Capacity',
        'Operating System',
        'Status',
        'IP Address',
        'Host Name',
        'Domain',
        'Antivirus',
        'Installed Applications',
        'Security Hardening',
        'Last Hardening Date',
      ]
      sampleRow = [
        'IT',
        'IMS-COMP-001',
        'Desktop',
        'Dell Inc',
        'Optiplex AIO 7410 65W',
        'SN-DELL-8821',
        '2080/81',
        '2024-01-15',
        '2027-01-15',
        'Sample Vendor',
        'vendor@example.com',
        'Intel Core i7',
        '16GB',
        'SSD',
        '512 GB',
        'Windows 11',
        'Active',
        '192.0.2.21',
        'PC-001',
        'nrb.gov.np',
        'Windows Defender',
        'Standard (Office, Chrome, PDF)',
        'Level 1 (Basic)',
        '2025-09-14',
      ]
    } else {
      headers = [
        'Department',
        'IMS Code',
        'Device Label',
        'Brand',
        'Model',
        'Serial Number',
        'Printer Type',
        'Printer Function',
        'Fiscal Year',
        'Purchase Date',
        'Warranty End Date',
        'Vendor Name',
        'Vendor Email',
        'Status',
        'IP Address',
        'Host Name',
        'Domain',
      ]
      sampleRow = [
        'IT',
        'IMS-PR-001',
        'Network LaserJet Printer',
        'HP',
        'LaserJet Pro MFP 4103fdn',
        'SN-HP-0001',
        'Laser',
        'Multifunctional',
        '2080/81',
        '2024-01-15',
        '2027-01-15',
        'Sample Vendor',
        'vendor@example.com',
        'Active',
        '192.0.2.22',
        'PRT-001',
        'nrb.gov.np',
      ]
    }

    const escapeCsv = (val: string) => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`
      }
      return val
    }

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [
        headers.map(escapeCsv).join(','),
        sampleRow.map(escapeCsv).join(','),
      ].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute(
      'download',
      isComputer ? 'Computers_Import_Template.csv' : 'Printers_Import_Template.csv'
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleUpload = async () => {
    if (!file) {
      setErrorMsg('Please select a file to import.')
      return
    }

    setIsUploading(true)
    setErrorMsg(null)
    setResult(null)

    try {
      let res: ImportResult
      if (isComputer) {
        res = await importApi.importComputers(file)
      } else {
        res = await importApi.importPrinters(file)
      }

      setResult(res)
      if (res.success) {
        onSuccess()
      }
    } catch (err: any) {
      console.error('Import error:', err)
      const message =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to import file. Please check data format and try again.'
      setErrorMsg(message)
    } finally {
      setIsUploading(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Bulk Import ${entityLabel}`}
      subtitle="Nepal Rastra Bank • Data Import"
      icon={FileSpreadsheet}
      maxWidth="max-w-2xl"
    >
      <div className="p-6 sm:p-8 space-y-6">
        {/* Info Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500/10 via-indigo-500/5 to-transparent border border-purple-200/70 dark:border-purple-900/50 p-4.5 sm:p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED]/10 dark:bg-[#7C3AED]/20 text-[#7C3AED] dark:text-purple-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-gray-900 dark:text-zinc-100 text-sm">
                  {entityLabel} Spreadsheet Import
                </span>
                <span className="rounded-full bg-purple-100 dark:bg-purple-950/80 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#7C3AED] dark:text-purple-300">
                  Excel & CSV
                </span>
              </div>
              <p className="text-gray-600 dark:text-zinc-300 leading-relaxed">
                Upload your dataset. Column headers will be automatically mapped, and related
                departments, brands, and models will be resolved seamlessly.
              </p>
            </div>
          </div>
        </div>

        {/* Dropzone / File Picker */}
        {!result && (
          <div className="space-y-3">
            {!file ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`group relative rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all duration-200 cursor-pointer flex flex-col items-center justify-center ${
                  isDragging
                    ? 'border-[#7C3AED] bg-purple-50/80 dark:bg-purple-950/30 scale-[1.01]'
                    : 'border-gray-200 dark:border-zinc-700/80 hover:border-[#7C3AED] dark:hover:border-purple-500 bg-gray-50/60 hover:bg-purple-50/30 dark:bg-[#18181b]/50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white dark:bg-zinc-800 shadow-sm border border-gray-100 dark:border-zinc-700 text-[#7C3AED] dark:text-purple-400 group-hover:scale-110 transition-transform duration-200 mb-3.5">
                  <Upload className="h-6 w-6" />
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-bold text-gray-800 dark:text-zinc-100">
                    Click to select file <span className="font-normal text-gray-500 dark:text-zinc-400">or drag & drop</span>
                  </p>
                  <p className="text-xs text-gray-500 dark:text-zinc-400">
                    Supports Microsoft Excel (.xlsx, .xls) and CSV (.csv)
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1.5">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border border-gray-200/60 dark:border-zinc-700">
                    .XLSX
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border border-gray-200/60 dark:border-zinc-700">
                    .XLS
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border border-gray-200/60 dark:border-zinc-700">
                    .CSV
                  </span>
                </div>
              </div>
            ) : (
              /* Selected File Card */
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 sm:p-5 transition-all animate-fadeIn">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800">
                      <FileSpreadsheet className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-gray-900 dark:text-zinc-100 truncate max-w-[280px] sm:max-w-xs">
                          {file.name}
                        </p>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                          Ready
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                        {formatFileSize(file.size)} • Click "Import Now" to process
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="p-2 rounded-xl text-gray-500 hover:text-gray-700 dark:text-zinc-400 dark:hover:text-white hover:bg-white dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      title="Choose a different file"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleClearFile}
                      disabled={isUploading}
                      className="p-2 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Remove file"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            )}
          </div>
        )}

        {/* Uploading progress / loader banner */}
        {isUploading && (
          <div className="rounded-2xl border border-purple-200 dark:border-purple-800/60 bg-purple-50/60 dark:bg-purple-950/30 p-5 text-center space-y-3 animate-fadeIn">
            <div className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-purple-100 dark:bg-purple-900 text-[#7C3AED] dark:text-purple-300 animate-spin">
              <Loader2 className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-gray-900 dark:text-zinc-100">
                Processing {entityLabel} Dataset...
              </h4>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                Validating columns, checking duplicates, and saving records to inventory.
              </p>
            </div>
          </div>
        )}

        {/* Error message card */}
        {errorMsg && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-3 animate-fadeIn">
            <AlertCircle className="h-5 w-5 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-rose-900 dark:text-rose-200">Import Failed</p>
              <div className="leading-relaxed break-words text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            </div>
          </div>
        )}

        {/* Success / Result details */}
        {result && (
          <div className="space-y-4 animate-fadeIn">
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-200 dark:border-emerald-800 p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/80 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    Import Completed Successfully!
                  </h4>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300/90 mt-0.5">
                    {result.message}
                  </p>
                </div>
              </div>

              {/* KPI Stat Cards */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-white dark:bg-[#18181b] border border-emerald-100 dark:border-zinc-800 text-center shadow-2xs">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-zinc-500">
                    Created
                  </span>
                  <p className="text-lg sm:text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {result.created_count}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-[#18181b] border border-indigo-100 dark:border-zinc-800 text-center shadow-2xs">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-zinc-500">
                    Updated
                  </span>
                  <p className="text-lg sm:text-xl font-extrabold text-[#7C3AED] dark:text-purple-400 mt-0.5">
                    {result.updated_count}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-[#18181b] border border-gray-100 dark:border-zinc-800 text-center shadow-2xs">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-zinc-500">
                    Total
                  </span>
                  <p className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white mt-0.5">
                    {result.total_processed}
                  </p>
                </div>
              </div>
            </div>

            {/* Warnings / Adjustments */}
            {result.errors && result.errors.length > 0 && (
              <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setShowWarnings(!showWarnings)}
                  className="w-full flex items-center justify-between p-3.5 font-bold text-amber-900 dark:text-amber-200 hover:bg-amber-100/50 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span>Adjustment Notices ({result.errors.length} rows)</span>
                  </span>
                  {showWarnings ? (
                    <ChevronUp className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  )}
                </button>
                {showWarnings && (
                  <div className="px-4 pb-3.5 pt-1 border-t border-amber-200/60 dark:border-amber-800/60">
                    <ul className="list-disc list-inside space-y-1.5 max-h-36 overflow-y-auto text-[11.5px] text-amber-800 dark:text-amber-300">
                      {result.errors.map((err, i) => (
                        <li key={i} className="leading-relaxed">
                          {err}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Modal Actions Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-5 border-t border-gray-100 dark:border-[#27272a]">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-zinc-300 hover:text-[#7C3AED] dark:hover:text-purple-400 transition-colors cursor-pointer group"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-100 dark:bg-zinc-800 group-hover:bg-purple-100 dark:group-hover:bg-purple-950 text-gray-500 dark:text-zinc-400 group-hover:text-[#7C3AED] dark:group-hover:text-purple-400 transition-colors">
              <Download className="h-3.5 w-3.5" />
            </div>
            <span>Download Sample CSV Template</span>
          </button>

          <div className="flex items-center justify-end gap-3">
            {result ? (
              <>
                <Button
                  variant="outline"
                  size="md"
                  type="button"
                  onClick={handleClearFile}
                  className="font-semibold cursor-pointer"
                >
                  Import Another File
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="button"
                  onClick={onClose}
                  className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold px-6 cursor-pointer"
                >
                  Done
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="md"
                  type="button"
                  onClick={onClose}
                  disabled={isUploading}
                  className="font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="button"
                  onClick={handleUpload}
                  disabled={!file || isUploading}
                  className="bg-[#7C3AED] hover:bg-[#6D28D9] dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-950 text-white font-bold px-6 cursor-pointer"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Importing…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>Import Records</span>
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
