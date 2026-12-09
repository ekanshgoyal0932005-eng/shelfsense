import React, { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  ChefHat,
  ChevronRight,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Pill,
  Receipt,
  Refrigerator,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  User as UserIcon,
  X,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn, formatDaysRemaining, getFreshnessStyle } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import { NotificationPopover } from '@/components/layout/NotificationPopover'
import type { DashboardAnalytics } from '@/types'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/pantry', label: 'My Pantry', icon: Refrigerator },
  { to: '/medicines', label: 'Medicines', icon: Pill },
  { to: '/scanner', label: 'Receipt Scanner', icon: Receipt },
  { to: '/calendar', label: 'Expiry Calendar', icon: CalendarDays },
  { to: '/recipes', label: 'Smart Recipes', icon: ChefHat },
  { to: '/shopping', label: 'Shopping List', icon: ShoppingCart },
  { to: '/analytics', label: 'Savings & Waste', icon: TrendingUp },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/pantry', label: 'Pantry', icon: Refrigerator },
  { to: '/scanner', label: 'Scan', icon: Receipt },
  { to: '/medicines', label: 'Meds', icon: Pill },
  { to: '/recipes', label: 'Recipes', icon: ChefHat },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    user,
    globalSearch,
    setGlobalSearch,
    mobileNavOpen,
    setMobileNavOpen,
    rightPanelOpen,
    setRightPanelOpen,
    accentTheme,
    setAccentTheme,
    signOut,
  } = useAppStore()
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  const { data: overview } = useQuery({
    queryKey: ['analytics-overview', 'monthly'],
    queryFn: () => apiFetch<DashboardAnalytics>('/analytics/overview?period=monthly'),
  })

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (location.pathname !== '/pantry' && location.pathname !== '/medicines') {
      navigate('/pantry')
    }
  }

  const handleSignOut = () => {
    setProfileMenuOpen(false)
    signOut()
    navigate('/login')
  }

  const initials = (user?.name || 'Maya Lin')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const themeAccentBg =
    accentTheme === 'lavender'
      ? 'from-[#C7BCEB] to-[#9E8FD6]'
      : accentTheme === 'peach'
        ? 'from-[#F4C7B8] to-[#DF9E88]'
        : 'from-[#A8BFA3] to-[#789971]'

  return (
    <div data-theme={accentTheme} className="relative min-h-screen text-[#2B302A] flex overflow-x-hidden">
      {/* Subtle Ambient Floating Pastel Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <motion.div
          animate={{ y: [0, -24, 0], x: [0, 14, 0], scale: [1, 1.05, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-[#E4EDE2]/45 blur-3xl"
        />
        <motion.div
          animate={{ y: [0, 22, 0], x: [0, -18, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/3 -right-24 h-[420px] w-[420px] rounded-full bg-[#EFEBF9]/50 blur-3xl"
        />
        <motion.div
          animate={{ y: [0, -18, 0], x: [0, 12, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-[#FCECE6]/45 blur-3xl"
        />
      </div>

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[264px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E8E3D9] bg-white/80 backdrop-blur-xl px-4 py-5 z-30">
        <div className="flex items-center gap-3 px-2">
          <motion.div
            whileHover={{ rotate: -6, scale: 1.06 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-soft',
              themeAccentBg,
            )}
          >
            <Leaf className="h-5 w-5" />
          </motion.div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-[#2B302A]">ShelfSense</span>
            <p className="text-[11px] font-medium text-[#7B8079]">AI Pantry &amp; Care</p>
          </div>
        </div>

        <motion.button
          type="button"
          whileHover={{ y: -2, boxShadow: '0 12px 28px -10px rgba(43,48,42,0.35)' }}
          whileTap={{ scale: 0.96 }}
          onClick={() => navigate('/scanner')}
          className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-[#2B302A] px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-[#3a4038] transition-colors"
        >
          <Receipt className="h-4 w-4 text-[#A8BFA3]" />
          Scan Receipt
        </motion.button>

        <nav className="mt-6 flex-1 space-y-1 overflow-y-auto pr-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active =
              item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  active ? 'text-[#2B302A] font-semibold' : 'text-[#7B8079] hover:text-[#2B302A]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-2xl bg-gradient-to-r from-[#F3F0E9] to-[#FAF9F6] border border-[#E6E0D4] shadow-sm"
                  />
                )}
                <Icon
                  className={cn(
                    'relative z-10 h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110',
                    active ? 'text-[#557A4E]' : '',
                  )}
                />
                <span className="relative z-10">{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="mt-4 rounded-[20px] border border-[#E6E0D4] bg-gradient-to-br from-[#F3F0E9]/90 to-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B302A]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#6D8C67] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#6D8C67]" />
              </span>
              {user?.is_demo ? 'Live Demo Active' : user?.household_name || 'Household'}
            </span>
            <Sparkles className="h-3.5 w-3.5 text-[#7968B0]" />
          </div>
          <p className="mt-1.5 text-[11px] text-[#7B8079] leading-relaxed">
            {user?.is_demo
              ? 'Exploring sample household data. All edits, receipts & recipes update live.'
              : 'Synced household inventory & expiry tracking.'}
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-[#2B302A]/25 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              className="relative z-10 flex h-full w-72 flex-col bg-[#FAF9F6] border-r border-[#E8E3D9] p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A8BFA3] text-white">
                    <Leaf className="h-5 w-5" />
                  </div>
                  <span className="text-lg font-extrabold text-[#2B302A]">ShelfSense</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-xl p-1.5 text-[#7B8079] hover:bg-[#F3F0E9]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-6 space-y-1 flex-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileNavOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium',
                          isActive
                            ? 'bg-[#F3F0E9] text-[#2B302A] font-semibold'
                            : 'text-[#7B8079] hover:bg-[#F3F0E9]/60',
                        )
                      }
                    >
                      <Icon className="h-[18px] w-[18px]" />
                      {item.label}
                    </NavLink>
                  )
                })}
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content + Top Bar */}
      <div className="flex-1 lg:pl-[264px] flex flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b border-[#E8E3D9]/80 bg-[#FAF9F6]/85 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open menu"
                className="lg:hidden rounded-xl border border-[#E8E3D9] bg-white p-2 text-[#2B302A]"
              >
                <Menu className="h-5 w-5" />
              </button>

              <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7B8079]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search pantry, medicines, or stores..."
                  className="w-full rounded-2xl border border-[#E8E3D9] bg-white/95 py-2 pl-10 pr-4 text-sm text-[#2B302A] placeholder:text-[#7B8079] focus:border-[#A8BFA3] focus:outline-none focus:ring-2 focus:ring-[#A8BFA3]/25 transition-all shadow-sm"
                />
              </form>
            </div>

            <div className="flex items-center gap-2">
              {/* Live Pastel Theme Swatch Switcher */}
              <div
                className="hidden md:flex items-center gap-1 rounded-2xl border border-[#E8E3D9] bg-white p-1 shadow-sm"
                title="Switch Pastel Accent Theme"
              >
                {[
                  { id: 'sage' as const, color: 'bg-[#A8BFA3]', label: 'Sage Ivory' },
                  { id: 'lavender' as const, color: 'bg-[#C7BCEB]', label: 'Soft Lavender' },
                  { id: 'peach' as const, color: 'bg-[#F4C7B8]', label: 'Warm Peach' },
                ].map((t) => (
                  <motion.button
                    key={t.id}
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => setAccentTheme(t.id)}
                    aria-label={`Switch theme to ${t.label}`}
                    title={t.label}
                    className={cn(
                      'h-6 w-6 rounded-xl transition-all flex items-center justify-center',
                      t.color,
                      accentTheme === t.id ? 'ring-2 ring-[#2B302A] scale-105' : 'opacity-70 hover:opacity-100',
                    )}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => setRightPanelOpen(!rightPanelOpen)}
                title="Toggle Expiry Pulse Panel"
                className="hidden xl:flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E8E3D9] bg-white text-[#7B8079] hover:text-[#2B302A] hover:bg-[#F3F0E9] transition-colors shadow-sm"
              >
                {rightPanelOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
              </button>

              <NotificationPopover />

              <div className="relative">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-label="Account menu"
                  className="flex items-center gap-2.5 rounded-2xl border border-[#E8E3D9] bg-white py-1.5 pl-1.5 pr-3 hover:bg-[#F3F0E9] transition-colors shadow-sm"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-[#C7BCEB] to-[#A89AD9] text-xs font-bold text-[#2B302A]">
                    {initials}
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-xs font-semibold text-[#2B302A] leading-none">
                      {user?.name || 'Maya Lin'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#7B8079] leading-none">
                      {user?.is_demo ? 'Demo Household' : user?.household_name || 'Member'}
                    </p>
                  </div>
                </motion.button>

                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.97 }}
                      className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E8E3D9] bg-white p-2 shadow-float z-50"
                    >
                      <div className="px-3 py-2 border-b border-[#F3F0E9]">
                        <p className="text-xs font-bold text-[#2B302A]">{user?.name || 'Maya Lin'}</p>
                        <p className="text-[11px] text-[#7B8079] truncate">
                          {user?.email || 'demo@shelfsense.app'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false)
                          navigate('/settings')
                        }}
                        className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#2B302A] hover:bg-[#F3F0E9]"
                      >
                        <UserIcon className="h-3.5 w-3.5 text-[#7B8079]" />
                        Profile &amp; Preferences
                      </button>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#B84A39] hover:bg-[#FBEAE7]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out / Switch Account
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        <div className="flex flex-1 min-w-0">
          <main className="flex-1 min-w-0 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
            {children}
          </main>

          {/* Optional Right-Side Contextual Panel on Desktop */}
          <AnimatePresence>
            {rightPanelOpen && (
              <motion.aside
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 296 }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.25 }}
                className="hidden xl:block shrink-0 border-l border-[#E8E3D9] bg-white/45 backdrop-blur-sm overflow-hidden"
              >
                <div className="w-[296px] p-5 space-y-5 sticky top-16">
                  <div className="rounded-[22px] border border-[#E8E3D9] bg-white p-4 shadow-card">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#2B302A] flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#DE7A5B] animate-pulse" />
                        Expiry Pulse
                      </h3>
                      <button
                        type="button"
                        onClick={() => navigate('/calendar')}
                        className="text-xs font-semibold text-[#557A4E] hover:underline inline-flex items-center"
                      >
                        Calendar <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {(overview?.priority_items || []).slice(0, 4).map((item) => {
                        const style = getFreshnessStyle(item.freshness)
                        return (
                          <motion.div
                            key={item.id}
                            whileHover={{ x: 3 }}
                            onClick={() => navigate(item.item_type === 'medicine' ? '/medicines' : '/pantry')}
                            className="cursor-pointer rounded-2xl border border-[#F3F0E9] bg-[#FAF9F6] p-2.5 hover:border-[#A8BFA3] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#2B302A] truncate">
                                {item.name}
                              </span>
                              <span className={cn('h-2 w-2 rounded-full shrink-0', style.dot)} />
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#7B8079]">
                              {formatDaysRemaining(item.days_remaining)}
                            </p>
                          </motion.div>
                        )
                      })}
                      {(overview?.priority_items || []).length === 0 && (
                        <p className="text-xs text-[#7B8079]">All stocked items are fresh.</p>
                      )}
                    </div>
                  </div>

                  <motion.div
                    whileHover={{ y: -2 }}
                    className="rounded-[22px] border border-[#D5CCF0] bg-gradient-to-br from-[#EFEBF9] via-white to-[#FCECE6]/40 p-4 shadow-card"
                  >
                    <p className="text-xs font-bold text-[#5A4B8C] uppercase tracking-wider">Smart Rescue</p>
                    <p className="mt-1.5 text-xs text-[#2B302A] leading-relaxed">
                      Cook expiring produce first! Check Smart Recipes to rescue groceries before they spoil.
                    </p>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => navigate('/recipes')}
                      className="mt-3 w-full rounded-xl bg-white border border-[#D5CCF0] py-2 text-xs font-semibold text-[#5A4B8C] hover:bg-[#EFEBF9] transition-colors shadow-sm"
                    >
                      Explore Rescue Recipes
                    </motion.button>
                  </motion.div>
                </div>
              </motion.aside>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex lg:hidden items-center justify-around border-t border-[#E8E3D9] bg-white/95 backdrop-blur-md px-2 py-2"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon
          const active = tab.to === '/' ? location.pathname === '/' : location.pathname.startsWith(tab.to)
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium transition-colors',
                active ? 'text-[#557A4E] font-semibold' : 'text-[#7B8079]',
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
