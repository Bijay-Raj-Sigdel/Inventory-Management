import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Landmark,
  Monitor,
  ArrowRight,
  ClipboardCheck,
} from 'lucide-react'
import { PATHS } from '../routes/paths'
import nrbBackground from '../assets/nrb-background.png'

export default function Landing() {
  const navigate = useNavigate()

  useEffect(() => {
    const root = document.documentElement
    const hadDark = root.classList.contains('dark')

    if (hadDark) root.classList.remove('dark')

    return () => {
      if (hadDark) root.classList.add('dark')
    }
  }, [])

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-3 py-3 font-sans sm:px-5 sm:py-4">

      {/* Background */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-cover bg-no-repeat"
        style={{
          backgroundImage: `
            linear-gradient(
              rgba(15, 23, 42, 0.30),
              rgba(15, 23, 42, 0.30)
            ),
            url(${nrbBackground})
          `,
          backgroundPosition: 'center 30%',
        }}
      />

      {/* Main Panel */}
      <div className="w-full max-w-5xl rounded-[1.5rem] border border-white/60 bg-white/[0.96] p-4 shadow-2xl backdrop-blur-xl sm:p-5 lg:p-6">

        {/* Header */}
        <header className="mb-3 text-center sm:mb-4">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50/90 px-3 py-1.5 text-[11px] font-semibold text-violet-500 shadow-sm sm:text-xs">
            <Landmark className="h-3.5 w-3.5" />
            <span>
              Nepal Rastra Bank · Central Bank of Nepal
            </span>
          </div>

          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl lg:text-4xl">
            NRB IT Help Desk
          </h1>
        </header>

        {/* Inner Content Panel */}
        <section className="rounded-[1.5rem] bg-white p-2 sm:p-3 lg:p-4">
          <div className="space-y-3 sm:space-y-4">

            {/* Report Issue - Larger Card */}
            <button
              type="button"
              onClick={() => navigate(PATHS.REPORT_ISSUE)}
              aria-label="Report a technical issue"
              className="group flex min-h-[190px] w-full items-center gap-3 rounded-[1.35rem] bg-[#F1F0FC] px-4 py-4 text-left transition-all duration-300 hover:bg-[#EAE8FC] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-violet-400 sm:min-h-[210px] sm:gap-5 sm:px-6 sm:py-5"
            >
              {/* Monitor Icon */}
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6650D9] to-[#4930B8] text-white shadow-sm transition-transform duration-300 group-hover:scale-105 sm:h-24 sm:w-24">
                <Monitor
                  className="h-8 w-8 sm:h-12 sm:w-12"
                  strokeWidth={2.2}
                />
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1 py-1">
                <h2 className="text-lg font-extrabold leading-tight tracking-tight text-[#101C50] sm:text-xl lg:text-2xl">
                  Report Issue
                </h2>

                <p className="mt-1.5 text-xs leading-relaxed text-[#73768A] sm:text-sm lg:text-base">
                  Experiencing computer failure, slow performance,
                  printer or network issue? Submit an issue ticket.
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[#85869E] sm:text-xs lg:text-sm">
                  <span>Software</span>
                  <span>•</span>
                  <span>Hardware</span>
                  <span>•</span>
                  <span>Network</span>
                  <span>•</span>
                  <span>Others</span>
                </div>
              </div>

              {/* Arrow */}
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/40 text-[#5137B8] transition-all duration-300 group-hover:translate-x-1 group-hover:bg-white sm:h-14 sm:w-14">
                <ArrowRight
                  className="h-6 w-6 sm:h-8 sm:w-8"
                  strokeWidth={2.5}
                />
              </div>
            </button>

            {/* Track Issue Status - Smaller Card */}
            <button
              type="button"
              onClick={() => navigate(PATHS.TRACK_ISSUE)}
              aria-label="Track issue status"
              className="group flex min-h-[78px] w-full items-center gap-3 overflow-hidden rounded-[1.25rem] bg-gradient-to-r from-[#FFF0F4] to-[#FCEFF5] px-4 py-2.5 text-left transition-all duration-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-rose-300 sm:min-h-[86px] sm:gap-4 sm:px-5 sm:py-2.5"
            >
              {/* Clipboard Icon */}
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#C52E64] to-[#A51F50] text-white transition-transform duration-300 group-hover:scale-105 sm:h-16 sm:w-16">
                <ClipboardCheck
                  className="h-6 w-6 sm:h-8 sm:w-8"
                  strokeWidth={2}
                />
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1 py-1">
                <h2 className="text-lg font-extrabold leading-tight tracking-tight text-[#101C50] sm:text-xl lg:text-2xl">
                  Track Issue Status
                </h2>

                <p className="mt-1 text-xs text-[#73768A] sm:text-sm lg:text-base">
                  Check the status of your request.
                </p>
              </div>

              {/* Arrow */}
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100/40 text-[#B72B5A] transition-all duration-300 group-hover:translate-x-1 group-hover:bg-white sm:h-12 sm:w-12">
                <ArrowRight
                  className="h-6 w-6 sm:h-7 sm:w-7"
                  strokeWidth={2.5}
                />
              </div>
            </button>

          </div>
        </section>

        {/* Footer */}
        <footer className="mt-3 border-t border-gray-100 pt-3 text-center sm:mt-4">
          <p className="text-[9px] font-medium leading-relaxed text-gray-400 sm:text-[10px]">
            Nepal Rastra Bank
            <span className="mx-1">·</span>
            Information Technology Department
            <span className="mx-1">|</span>
            <a
              href="mailto:hwsupport@nrb.org.np"
              className="transition-colors hover:text-violet-600"
            >
              hwsupport@nrb.org.np
            </a>
          </p>
        </footer>

      </div>
    </main>
  )
}


