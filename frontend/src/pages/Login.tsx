import { useState, useEffect } from 'react'
import { loginSchema, type LoginFormValues } from '../schemas/auth.schema'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocation, useNavigate, Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { PATHS } from '../routes/paths'
import { showTopRightToast } from '../utils/sweetalert'
import { Input } from '../components/Input'
import { Button } from '../components/Button'
import { Eye, EyeOff, X, ArrowLeft } from 'lucide-react'
import nrbBackground from '../assets/nrb-background.png'

interface LocationState {
  from?: {
    pathname: string
  }
}

export default function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const { status, error, login } = useAuth()

  // Remove dark theme on login page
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

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  })

  // If user is already authenticated, redirect immediately away from login
  if (status === 'authenticated') {
    const redirectTo =
      (location.state as LocationState | null)?.from?.pathname ?? PATHS.LOGS
    return <Navigate to={redirectTo} replace />
  }

  const onSubmit = async (data: LoginFormValues) => {
    const success = await login({ username: data.username, password: data.password, remember_me: false })

    if (success) {
      showTopRightToast('Welcome back! Login successful.', 'success')
      const redirectTo =
        (location.state as LocationState | null)?.from?.pathname ?? PATHS.LOGS
      navigate(redirectTo, { replace: true })
    }
    // SweetAlert toast removed on login failure as requested
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-8 font-sans">
      {/* Zoomed-Out Fixed Background */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-cover bg-no-repeat pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.55)), url(${nrbBackground})`,
          backgroundPosition: 'center 30%',
        }}
      />
      <div className="relative w-full max-w-[440px] rounded-3xl bg-white p-8 shadow-2xl sm:p-10 text-gray-900 border border-gray-100">
        <button
          type="button"
          onClick={() => navigate(PATHS.LANDING)}
          className="absolute right-5 top-5 text-gray-400 transition-colors hover:text-gray-600 cursor-pointer p-1 rounded-lg"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-8">
          <Link
            to={PATHS.LANDING}
            className="group mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#7C3AED] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-1" />
            <span>Back to Home</span>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Sign in
          </h1>
          <p className="text-sm text-gray-500 mt-1.5">Enter your credentials to access the inventory system</p>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
          <Input
            id="username"
            label="Username"
            type="text"
            placeholder="Enter username"
            autoComplete="username"
            error={errors.username?.message}
            {...register('username')}
          />

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-semibold text-gray-700">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="flex items-center gap-1 text-xs font-medium text-gray-500 transition-colors hover:text-[#7C3AED] cursor-pointer"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Show</span>
                  </>
                )}
              </button>
            </div>
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter password"
              autoComplete="current-password"
              error={errors.password?.message}
              {...register('password')}
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 border border-red-100">
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full justify-center rounded-2xl py-3.5 text-base font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-md hover:shadow-lg transition-all"
            isLoading={status === 'authenticating'}
            disabled={status === 'authenticating'}
          >
            {status === 'authenticating' ? 'Signing in…' : 'Sign in'}
          </Button>

          <div className="flex items-center justify-end pt-1 text-xs">
            <Link
              to={PATHS.REPORT_ISSUE}
              className="font-semibold text-[#7C3AED] hover:text-[#6D28D9] hover:underline transition-colors cursor-pointer"
            >
              Need help? Report Device Issue →
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
