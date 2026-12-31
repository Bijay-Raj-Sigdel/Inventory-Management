import { useEffect, type ReactNode, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { X, Landmark } from 'lucide-react'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  subtitle?: string
  icon?: ComponentType<{ className?: string }>
  headerActions?: ReactNode
  children: ReactNode
  maxWidth?: string
}

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle = 'Nepal Rastra Bank',
  icon: Icon = Landmark,
  headerActions,
  children,
  maxWidth = 'max-w-2xl',
}: ModalProps) => {
  // Lock background scroll when open & enable Escape key listener
  useEffect(() => {
    if (!isOpen) return

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = originalOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div className={`flex w-full ${maxWidth} flex-col rounded-3xl bg-white dark:bg-[#121215] border border-gray-100 dark:border-[#27272a] shadow-2xl my-auto animate-modal-pop transform transition-all duration-300 overflow-hidden`}>
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27272a] px-6 py-5 sm:px-8 sm:py-6 shrink-0 bg-white/50 dark:bg-[#121215]/50 backdrop-blur-xs">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED] dark:bg-zinc-800 dark:border dark:border-zinc-700 text-white shadow-xs">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">{title}</h2>
              {subtitle && (
                <p className="text-xs font-semibold text-[#7C3AED] dark:text-purple-400 mt-0.5 uppercase tracking-wider">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Modal Body / Content */}
        <div className="max-h-[calc(90vh-90px)] overflow-y-auto">
          {children}
        </div>
      </div>
    </div>,
    document.body
  )
}
