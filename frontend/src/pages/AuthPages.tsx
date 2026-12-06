import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertCircle, ArrowRight, CheckCircle2, Leaf, Sparkles } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { useAppStore } from '@/store/useAppStore'
import type { User } from '@/types'

function FloatingPastelBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <motion.div
        animate={{ y: [0, -18, 0], x: [0, 10, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#E4EDE2]/80 blur-2xl"
      />
      <motion.div
        animate={{ y: [0, 20, 0], x: [0, -12, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute right-0 top-1/4 h-96 w-96 rounded-full bg-[#EFEBF9]/80 blur-2xl"
      />
      <motion.div
        animate={{ y: [0, -14, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-[#FCECE6]/75 blur-2xl"
      />
    </div>
  )
}

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="relative min-h-screen bg-[#FAF9F6] flex items-center justify-center p-4">
      <FloatingPastelBackdrop />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 w-full max-w-md rounded-[24px] border border-[#EAE6DD] bg-white/95 p-7 sm:p-8 shadow-float"
      >
        <div className="flex items-center gap-2.5 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#A8BFA3] to-[#87A581] text-white">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold text-[#30352F]">ShelfSense</span>
            <p className="text-[11px] text-[#858A83]">Smart Pantry & Medicine Tracker</p>
          </div>
        </div>
        <h1 className="text-2xl font-extrabold text-[#30352F]">{title}</h1>
        <p className="mt-1 text-sm text-[#858A83]">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </motion.div>
    </div>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const { setAuth, pushToast } = useAppStore()
  const [email, setEmail] = useState('demo@shelfsense.app')
  const [password, setPassword] = useState('shelfsense123')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await apiFetch<{ access_token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      setAuth(res.access_token, res.user)
      pushToast({ title: `Welcome back, ${res.user.name}` })
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const handleDemo = async () => {
    setLoading(true)
    try {
      const res = await apiFetch<{ access_token: string; user: User }>('/auth/demo', { method: 'POST' })
      setAuth(res.access_token, res.user)
      pushToast({ title: 'Entered Demo Household' })
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login unavailable')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to track freshness, receipts, and savings.">
      <form onSubmit={handleLogin} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-[#FBEAE7] p-3 text-xs font-medium text-[#9C3527]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-[#30352F]">Password</label>
            <Link to="/forgot-password" className="text-xs font-semibold text-[#557A4E] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-[#30352F] py-3 text-sm font-semibold text-white hover:bg-[#3f463e] disabled:opacity-60"
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <div className="mt-4 pt-4 border-t border-[#F3F0E9] space-y-3">
        <button
          type="button"
          onClick={handleDemo}
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#C8DAC3] bg-[#E4EDE2]/60 py-2.5 text-xs font-bold text-[#3F5D3A] hover:bg-[#E4EDE2]"
        >
          <Sparkles className="h-4 w-4" />
          Continue with Demo Household
        </button>
        <p className="text-center text-xs text-[#858A83]">
          New to ShelfSense?{' '}
          <Link to="/signup" className="font-bold text-[#30352F] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}

export function SignupPage() {
  const navigate = useNavigate()
  const { setAuth, pushToast } = useAppStore()
  const [name, setName] = useState('')
  const [householdName, setHouseholdName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await apiFetch<{ access_token: string; user: User }>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          household_name: householdName || `${name}'s Pantry`,
        }),
      })
      setAuth(res.access_token, res.user)
      pushToast({ title: 'Welcome to ShelfSense!' })
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-up failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Create your pantry" subtitle="Start tracking groceries, medicines, and food waste.">
      <form onSubmit={handleSignup} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-[#FBEAE7] p-3 text-xs font-medium text-[#9C3527]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Household Name</label>
          <input
            type="text"
            value={householdName}
            onChange={(e) => setHouseholdName(e.target.value)}
            placeholder="Rivera Kitchen"
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Password (min 6 chars)</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#30352F] py-3 text-sm font-semibold text-white hover:bg-[#3f463e]"
        >
          {loading ? 'Creating account...' : 'Create Account'} <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-[#858A83]">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-[#30352F] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [responseMsg, setResponseMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setResponseMsg(res.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Reset password" subtitle="Enter your account email to prepare reset instructions.">
      {responseMsg ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-2xl bg-[#E4EDE2] p-4 text-xs text-[#3F5D3A]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{responseMsg}</p>
          </div>
          <Link
            to="/login"
            className="block w-full text-center rounded-2xl bg-[#30352F] py-3 text-sm font-semibold text-white"
          >
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="demo@shelfsense.app"
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-[#30352F] py-3 text-sm font-semibold text-white"
          >
            {loading ? 'Preparing...' : 'Send Reset Link'}
          </button>
          <p className="text-center text-xs text-[#858A83]">
            <Link to="/login" className="font-bold text-[#30352F] hover:underline">
              Return to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
