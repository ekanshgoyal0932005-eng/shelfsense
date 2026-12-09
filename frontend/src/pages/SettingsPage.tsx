import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Bell,
  Copy,
  Database,
  Download,
  Home,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Users,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import { PageTransition } from '@/components/ui/MotionPrimitives'
import type { UserSettings } from '@/types'

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (val: boolean) => void
  label: string
  description: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#F3F0E9] bg-[#FAF9F6] p-3.5">
      <div>
        <p className="text-sm font-semibold text-[#30352F]">{label}</p>
        <p className="text-xs text-[#858A83]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors p-0.5',
          checked ? 'bg-[#6D8C67]' : 'bg-[#D7D2C8]',
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className={cn(
            'inline-block h-5 w-5 rounded-full bg-white shadow-sm',
            checked ? 'translate-x-5' : 'translate-x-0',
          )}
        />
      </button>
    </div>
  )
}

export function SettingsPage() {
  const queryClient = useQueryClient()
  const { user, token, setAuth, setAccentTheme, setCurrency, setReducedMotion, pushToast } = useAppStore()
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'appearance' | 'data'>('profile')
  const [joinCode, setJoinCode] = useState('')

  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiFetch<{ settings: UserSettings }>('/settings'),
  })

  const { data: householdData } = useQuery({
    queryKey: ['household'],
    queryFn: () =>
      apiFetch<{
        household: {
          id: string
          name: string
          invite_code: string
          members: Array<{ id: string; name: string; email: string; role: string }>
        }
      }>('/settings/household'),
  })

  const [form, setForm] = useState<UserSettings | null>(null)

  useEffect(() => {
    if (data?.settings) {
      setForm(data.settings)
    }
  }, [data])

  const saveMutation = useMutation({
    mutationFn: (patch: Partial<UserSettings>) =>
      apiFetch<{ settings: UserSettings }>('/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(['settings'], res)
      setAccentTheme(res.settings.accent_theme)
      setCurrency(res.settings.currency)
      setReducedMotion(res.settings.reduced_motion)
      if (user) {
        setAuth(token, {
          ...user,
          name: res.settings.profile_name,
          household_name: res.settings.household_name,
        })
      }
      pushToast({ title: 'Preferences saved' })
    },
  })

  const regenCodeMutation = useMutation({
    mutationFn: () => apiFetch('/settings/household/regenerate-code', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] })
      pushToast({ title: 'Generated new household invite code' })
    },
  })

  const joinHouseholdMutation = useMutation({
    mutationFn: (code: string) =>
      apiFetch('/settings/household/join', {
        method: 'POST',
        body: JSON.stringify({ invite_code: code }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] })
      queryClient.invalidateQueries({ queryKey: ['settings'] })
      setJoinCode('')
      pushToast({ title: 'Joined household!' })
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not join household', description: err.message, tone: 'error' })
    },
  })

  const resetDemoMutation = useMutation({
    mutationFn: () => apiFetch('/settings/reset-demo', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries()
      pushToast({ title: 'Demo household data restored' })
    },
  })

  const clearMutation = useMutation({
    mutationFn: () => apiFetch('/settings/clear-inventory', { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries()
      pushToast({ title: 'Inventory and receipt history cleared', tone: 'peach' })
    },
  })

  const enableBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      pushToast({
        title: 'Browser notifications unavailable',
        description: 'Your current browser environment does not expose the Web Notification API.',
        tone: 'error',
      })
      return
    }
    const perm = await Notification.requestPermission()
    if (perm === 'granted') {
      const next = { ...form!, browser_notifications_enabled: true }
      setForm(next)
      saveMutation.mutate({ browser_notifications_enabled: true })
      new Notification('ShelfSense Alerts Enabled', {
        body: 'You will receive reminders before groceries or medicines expire.',
      })
    } else {
      pushToast({
        title: 'Notification permission not granted',
        description: 'Allow notifications in browser site settings to enable push reminders.',
        tone: 'lavender',
      })
    }
  }

  const handleExport = async () => {
    const exported = await apiFetch<Record<string, unknown>>('/settings/export')
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `shelfsense-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    pushToast({ title: 'Household backup downloaded' })
  }

  const tabs = [
    { id: 'profile', label: 'Profile & Household', icon: Home },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Theme & Motion', icon: Palette },
    { id: 'data', label: 'Data Management', icon: Database },
  ] as const

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#30352F]">Settings</h1>
        <p className="mt-1 text-sm text-[#858A83]">
          Customize your household profile, reminder schedule, theme, and data backups.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition-all',
                active
                  ? 'bg-[#30352F] text-white shadow-soft'
                  : 'border border-[#EAE6DD] bg-white text-[#858A83] hover:text-[#30352F]',
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      {form && (
        <div className="rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card max-w-3xl">
          {activeTab === 'profile' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                saveMutation.mutate({
                  profile_name: form.profile_name,
                  household_name: form.household_name,
                  household_size: form.household_size,
                  currency: form.currency,
                })
              }}
              className="space-y-4"
            >
              <h2 className="text-base font-bold text-[#30352F]">Profile & Household Preferences</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Display Name</label>
                  <input
                    type="text"
                    value={form.profile_name}
                    onChange={(e) => setForm({ ...form, profile_name: e.target.value })}
                    className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Household Name</label>
                  <input
                    type="text"
                    value={form.household_name}
                    onChange={(e) => setForm({ ...form, household_name: e.target.value })}
                    className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Household Size</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={form.household_size}
                    onChange={(e) => setForm({ ...form, household_size: Number(e.target.value) })}
                    className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Currency</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="CAD">CAD ($)</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-[#30352F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3f463e]"
              >
                <Save className="h-4 w-4 text-[#A8BFA3]" />
                Save Profile
              </button>

              {/* Household Multi-Member Sharing */}
              {householdData?.household && (
                <div className="mt-6 pt-6 border-t border-[#F3F0E9] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#30352F] flex items-center gap-2">
                        <Users className="h-4 w-4 text-[#6D8C67]" />
                        Household Sharing &amp; Members
                      </h3>
                      <p className="text-xs text-[#858A83]">
                        Share this invite code with family members or roommates to collaborate.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE6DD] bg-[#FAF9F6] p-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#858A83]">
                        Invite Code
                      </p>
                      <p className="mt-0.5 text-lg font-extrabold tracking-widest text-[#30352F]">
                        {householdData.household.invite_code}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(householdData.household.invite_code)
                          pushToast({ title: 'Invite code copied' })
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6DD] bg-white px-3 py-2 text-xs font-semibold text-[#30352F] hover:bg-[#F3F0E9]"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => regenCodeMutation.mutate()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6DD] bg-white px-3 py-2 text-xs font-semibold text-[#30352F] hover:bg-[#F3F0E9]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> New Code
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {householdData.household.members.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#E4EDE2]/70 px-3 py-1 text-xs font-semibold text-[#3F5D3A]"
                      >
                        {m.name} ({m.role})
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                      placeholder="Enter code to join another household (e.g. SHLF-1A2B)"
                      className="flex-1 rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!joinCode.trim() || joinHouseholdMutation.isPending}
                      onClick={() => joinHouseholdMutation.mutate(joinCode)}
                      className="rounded-xl bg-[#EFEBF9] px-4 py-2 text-xs font-bold text-[#5A4B8C] hover:bg-[#e4dcf7] disabled:opacity-50"
                    >
                      Join
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#30352F]">Reminder & Alert Rules</h2>
                  <p className="text-xs text-[#858A83]">
                    Control which inventory checks trigger alerts in your notification center.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={enableBrowserNotifications}
                  className="rounded-xl border border-[#C8DAC3] bg-[#E4EDE2] px-3.5 py-2 text-xs font-semibold text-[#3F5D3A]"
                >
                  {form.browser_notifications_enabled ? 'Browser Alerts Active' : 'Enable Browser Alerts'}
                </button>
              </div>

              <div className="space-y-2.5">
                <ToggleSwitch
                  checked={form.notify_expiring_tomorrow}
                  onChange={(v) => {
                    setForm({ ...form, notify_expiring_tomorrow: v })
                    saveMutation.mutate({ notify_expiring_tomorrow: v })
                  }}
                  label="Expiring today & tomorrow"
                  description="High-priority alerts 24 hours before food spoils"
                />
                <ToggleSwitch
                  checked={form.notify_three_days}
                  onChange={(v) => {
                    setForm({ ...form, notify_three_days: v })
                    saveMutation.mutate({ notify_three_days: v })
                  }}
                  label="Expiring within 3 days"
                  description="Early reminder to plan meals around upcoming items"
                />
                <ToggleSwitch
                  checked={form.notify_medicine}
                  onChange={(v) => {
                    setForm({ ...form, notify_medicine: v })
                    saveMutation.mutate({ notify_medicine: v })
                  }}
                  label="Medicine expiry & confirmation reminders"
                  description="Alerts for unconfirmed or approaching manufacturer expiry dates"
                />
                <ToggleSwitch
                  checked={form.notify_low_stock}
                  onChange={(v) => {
                    setForm({ ...form, notify_low_stock: v })
                    saveMutation.mutate({ notify_low_stock: v })
                  }}
                  label="Low-stock alerts"
                  description="Notify when staple groceries or medicines fall below threshold"
                />
              </div>

              <div className="rounded-2xl bg-[#F3F0E9]/70 p-3.5 text-xs text-[#5C615A] leading-relaxed">
                <strong>Background Push Setup:</strong> In-app and Browser Notification API alerts run immediately via{' '}
                <code>POST /api/notifications/check</code>. For unattended background push while the tab is closed, configure a daily cron job calling <code>/api/notifications/check</code> and attach Web Push VAPID keys in production.
              </div>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-[#30352F]">Pastel Theme & Accessibility</h2>
                <p className="text-xs text-[#858A83]">Choose your preferred accent tone and motion comfort.</p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'sage', label: 'Sage Ivory', swatch: 'bg-[#A8BFA3]' },
                  { id: 'lavender', label: 'Soft Lavender', swatch: 'bg-[#C7BCEB]' },
                  { id: 'peach', label: 'Warm Peach', swatch: 'bg-[#F4C7B8]' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      const accent = t.id as 'sage' | 'lavender' | 'peach'
                      setForm({ ...form, accent_theme: accent })
                      saveMutation.mutate({ accent_theme: accent })
                    }}
                    className={cn(
                      'rounded-2xl border p-4 text-left transition-all',
                      form.accent_theme === t.id
                        ? 'border-[#30352F] bg-[#FAF9F6] shadow-sm'
                        : 'border-[#EAE6DD] bg-white hover:bg-[#FAF9F6]',
                    )}
                  >
                    <div className={cn('h-6 w-12 rounded-full', t.swatch)} />
                    <p className="mt-2.5 text-xs font-bold text-[#30352F]">{t.label}</p>
                  </button>
                ))}
              </div>

              <ToggleSwitch
                checked={form.reduced_motion}
                onChange={(v) => {
                  setForm({ ...form, reduced_motion: v })
                  saveMutation.mutate({ reduced_motion: v })
                }}
                label="Reduced motion"
                description="Minimize spring and page transitions across the interface"
              />
            </div>
          )}

          {activeTab === 'data' && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[#30352F]">Data Management</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-[#EAE6DD] bg-[#FAF9F6] p-4 hover:bg-[#F3F0E9] text-left"
                >
                  <Download className="h-5 w-5 text-[#557A4E]" />
                  <p className="text-sm font-bold text-[#30352F]">Export JSON</p>
                  <p className="text-xs text-[#858A83]">Download pantry, medicines & receipts</p>
                </button>

                <button
                  type="button"
                  onClick={() => resetDemoMutation.mutate()}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-[#D5CCF0] bg-[#EFEBF9]/60 p-4 hover:bg-[#EFEBF9] text-left"
                >
                  <RotateCcw className="h-5 w-5 text-[#64539E]" />
                  <p className="text-sm font-bold text-[#30352F]">Restore Demo Data</p>
                  <p className="text-xs text-[#858A83]">Reset sample household records</p>
                </button>

                <button
                  type="button"
                  onClick={() => clearMutation.mutate()}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-[#EBB8B0] bg-[#FBEAE7]/60 p-4 hover:bg-[#FBEAE7] text-left"
                >
                  <Trash2 className="h-5 w-5 text-[#9C3527]" />
                  <p className="text-sm font-bold text-[#9C3527]">Clear Inventory</p>
                  <p className="text-xs text-[#858A83]">Start fresh with an empty pantry</p>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </PageTransition>
  )
}
