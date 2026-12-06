import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  Pill,
  Receipt,
  Sparkles,
} from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { apiFetch } from '@/lib/api'
import { cn, formatCurrency, formatDaysRemaining, formatRelativeTime, getFreshnessStyle } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import {
  AnimatedNumber,
  AnimatedProgress,
  CircularRing,
  PageTransition,
  SkeletonCard,
  StaggerCard,
  StaggerGrid,
} from '@/components/ui/MotionPrimitives'
import { CategoryIllustration } from '@/components/ui/CategoryIllustration'
import type { DashboardAnalytics, InventoryItem } from '@/types'

export function OverviewPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const pushToast = useAppStore((s) => s.pushToast)

  const { data, isLoading } = useQuery({
    queryKey: ['analytics-overview', 'monthly'],
    queryFn: () => apiFetch<DashboardAnalytics>('/analytics/overview?period=monthly'),
  })

  const consumeMutation = useMutation({
    mutationFn: (item: InventoryItem) => apiFetch(`/items/${item.id}/consume`, { method: 'POST' }),
    onSuccess: (_, item) => {
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] })
      queryClient.invalidateQueries({ queryKey: ['items'] })
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      pushToast({
        title: `Marked ${item.name} as consumed`,
        description: `Added ${formatCurrency(item.price)} to your savings.`,
      })
    },
    onError: (err: Error) => {
      pushToast({ title: 'Action blocked', description: err.message, tone: 'error' })
    },
  })

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-72 animate-pulse rounded-2xl bg-[#F3F0E9]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    )
  }

  const { summary, expiry_overview, priority_items, recent_activity, suggestions, trend_series } = data
  const totalTrackedExpiry =
    expiry_overview.expired +
    expiry_overview.expiring_today +
    expiry_overview.within_3_days +
    expiry_overview.fresh
  const freshRate = totalTrackedExpiry > 0 ? Math.round((expiry_overview.fresh / totalTrackedExpiry) * 100) : 100

  const statCards = [
    {
      label: 'Total Items',
      numValue: summary.total_items,
      format: (n: number) => String(Math.round(n)),
      sub: 'Active across pantry & meds',
      icon: Package,
      bg: 'bg-[#E4EDE2]',
      iconColor: 'text-[#557A4E]',
      onClick: () => navigate('/pantry'),
    },
    {
      label: 'Expiring Soon',
      numValue: summary.expiring_soon,
      format: (n: number) => String(Math.round(n)),
      sub: 'Due today or within 3 days',
      icon: Clock,
      bg: 'bg-[#FCECE6]',
      iconColor: 'text-[#BA6247]',
      onClick: () => navigate('/calendar'),
    },
    {
      label: 'Items Saved',
      numValue: summary.items_saved,
      format: (n: number) => String(Math.round(n)),
      sub: 'Consumed before expiry',
      icon: CheckCircle2,
      bg: 'bg-[#EFEBF9]',
      iconColor: 'text-[#7362AB]',
      onClick: () => navigate('/analytics'),
    },
    {
      label: 'Money Saved',
      numValue: summary.money_saved,
      format: (n: number) => formatCurrency(n),
      sub: 'Computed from consumed items',
      icon: IndianRupee,
      bg: 'bg-[#FBF6E2]',
      iconColor: 'text-[#9E8225]',
      onClick: () => navigate('/analytics'),
    },
  ]

  return (
    <PageTransition className="space-y-6">
      {/* Greeting Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#30352F]">
            Good morning! 👋
          </h1>
          <p className="mt-1 text-sm sm:text-base text-[#858A83]">
            Let&apos;s keep your pantry fresh and your savings growing.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => navigate('/scanner')}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#30352F] px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-[#3f463e] transition-colors"
          >
            <Receipt className="h-4 w-4 text-[#A8BFA3]" />
            Upload Receipt
          </motion.button>
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => navigate('/recipes')}
            className="inline-flex items-center gap-2 rounded-2xl border border-[#EAE6DD] bg-white px-4 py-2.5 text-sm font-semibold text-[#30352F] hover:bg-[#F3F0E9] transition-colors"
          >
            <Sparkles className="h-4 w-4 text-[#7968B0]" />
            Smart Recipes
          </motion.button>
        </div>
      </div>

      {/* Stat Cards with Animated Counters */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <StaggerCard
              key={card.label}
              onClick={card.onClick}
              className="cursor-pointer rounded-[20px] border border-[#EAE6DD] bg-white p-5 shadow-card hover:shadow-soft transition-shadow"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#858A83]">
                  {card.label}
                </span>
                <div className={cn('flex h-10 w-10 items-center justify-center rounded-2xl', card.bg)}>
                  <Icon className={cn('h-5 w-5', card.iconColor)} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-[#30352F]">
                <AnimatedNumber value={card.numValue} format={card.format} />
              </p>
              <p className="mt-1 text-xs text-[#858A83]">{card.sub}</p>
            </StaggerCard>
          )
        })}
      </StaggerGrid>

      {/* Expiry Overview + Savings Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="lg:col-span-5 rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#30352F]">Expiry Overview</h2>
              <p className="text-xs text-[#858A83]">Active pantry & medicine shelf status</p>
            </div>
            <CircularRing
              value={freshRate}
              max={100}
              size={78}
              strokeWidth={8}
              color="#A8BFA3"
              label={`${freshRate}%`}
              sublabel="Fresh"
            />
          </div>

          <div className="mt-5 space-y-3.5">
            {[
              { label: 'Fresh Items', count: expiry_overview.fresh, bar: 'bg-[#A8BFA3]' },
              { label: 'Within 3 Days', count: expiry_overview.within_3_days, bar: 'bg-[#F3E4AE]' },
              { label: 'Expiring Today', count: expiry_overview.expiring_today, bar: 'bg-[#F4C7B8]' },
              { label: 'Expired', count: expiry_overview.expired, bar: 'bg-[#E8A598]' },
            ].map((row) => (
              <div
                key={row.label}
                onClick={() => navigate('/pantry')}
                className="cursor-pointer space-y-1.5 rounded-xl p-1.5 -mx-1.5 hover:bg-[#FAF9F6] transition-colors"
              >
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-[#30352F]">{row.label}</span>
                  <span className="font-bold text-[#30352F]">{row.count}</span>
                </div>
                <AnimatedProgress value={row.count} max={Math.max(1, totalTrackedExpiry)} barClassName={row.bar} />
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.05 }}
          className="lg:col-span-7 rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card flex flex-col"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#30352F]">Monthly Savings vs. Waste</h2>
              <p className="text-xs text-[#858A83]">Calculated directly from consumed & wasted inventory</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/analytics')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#557A4E] hover:underline"
            >
              Full Analytics <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-56 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend_series} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="sageGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A8BFA3" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#A8BFA3" stopOpacity={0.04} />
                  </linearGradient>
                  <linearGradient id="peachGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F4C7B8" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#F4C7B8" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#858A83' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#858A83' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 16,
                    borderColor: '#EAE6DD',
                    backgroundColor: '#FFFFFF',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="saved"
                  name="Saved (₹)"
                  stroke="#6D8C67"
                  strokeWidth={2.5}
                  fill="url(#sageGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="wasted"
                  name="Wasted (₹)"
                  stroke="#C9755A"
                  strokeWidth={2}
                  fill="url(#peachGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Today's Priority + Smart Suggestions + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#30352F]">Today&apos;s Priority</h2>
              <p className="text-xs text-[#858A83]">Products needing immediate attention</p>
            </div>
            <span className="rounded-full bg-[#FCECE6] px-2.5 py-1 text-xs font-semibold text-[#9F4B32]">
              {priority_items.length} attention
            </span>
          </div>

          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {priority_items.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF9F6] p-6 text-center text-sm text-[#858A83]">
                  Nothing expiring urgently right now. Great job!
                </div>
              ) : (
                priority_items.slice(0, 5).map((item) => {
                  const style = getFreshnessStyle(item.freshness)
                  const isExpiredMed = item.item_type === 'medicine' && item.freshness === 'expired'
                  return (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 30, transition: { duration: 0.22 } }}
                      whileHover={{ x: 2 }}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#F3F0E9] bg-[#FAF9F6] p-3 hover:border-[#EAE6DD] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIllustration category={item.category} itemType={item.item_type} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#30352F] truncate">{item.name}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', style.bg, style.text)}>
                              {formatDaysRemaining(item.days_remaining)}
                            </span>
                            <span className="text-[11px] text-[#858A83]">{item.category}</span>
                          </div>
                        </div>
                      </div>

                      {isExpiredMed ? (
                        <button
                          type="button"
                          onClick={() => navigate('/medicines')}
                          className="shrink-0 rounded-xl bg-[#FBEAE7] px-3 py-1.5 text-xs font-semibold text-[#9C3527] hover:bg-[#f7d8d3]"
                        >
                          Dispose Safely
                        </button>
                      ) : item.needs_confirmation ? (
                        <button
                          type="button"
                          onClick={() => navigate('/medicines')}
                          className="shrink-0 rounded-xl bg-[#EFEBF9] px-3 py-1.5 text-xs font-semibold text-[#5A4B8C] hover:bg-[#e4dcf7]"
                        >
                          Confirm Date
                        </button>
                      ) : (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => consumeMutation.mutate(item)}
                          disabled={consumeMutation.isPending}
                          className="shrink-0 rounded-xl border border-[#C8DAC3] bg-[#E4EDE2] px-3 py-1.5 text-xs font-semibold text-[#3F5D3A] hover:bg-[#d6e4d3] transition-colors"
                        >
                          Mark Used
                        </motion.button>
                      )}
                    </motion.div>
                  )
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Smart Suggestions */}
          <div className="rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
            <h2 className="text-base font-bold text-[#30352F]">Smart Suggestions</h2>
            <p className="text-xs text-[#858A83]">Personalized from your live inventory</p>
            <div className="mt-4 space-y-3">
              {suggestions.map((sug) => {
                const toneCls =
                  sug.tone === 'lavender'
                    ? 'from-[#EFEBF9] border-[#D5CCF0]'
                    : sug.tone === 'peach'
                      ? 'from-[#FCECE6] border-[#F4C7B8]'
                      : 'from-[#E4EDE2] border-[#C8DAC3]'
                return (
                  <motion.div
                    key={sug.id}
                    whileHover={{ y: -2 }}
                    className={cn('rounded-2xl border bg-gradient-to-br to-white p-3.5 transition-shadow hover:shadow-sm', toneCls)}
                  >
                    <p className="text-sm font-bold text-[#30352F]">{sug.title}</p>
                    <p className="mt-1 text-xs text-[#61665F] leading-relaxed">{sug.description}</p>
                    <button
                      type="button"
                      onClick={() => navigate(sug.route)}
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#30352F] hover:underline"
                    >
                      {sug.action_label} <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </motion.div>
                )
              })}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
            <h2 className="text-base font-bold text-[#30352F]">Recent Activity</h2>
            <div className="mt-3 space-y-3">
              {recent_activity.slice(0, 5).map((act) => {
                const Icon =
                  act.kind === 'receipt_scanned'
                    ? Receipt
                    : act.kind === 'medicine_reminder'
                      ? Pill
                      : act.kind === 'item_wasted'
                        ? AlertTriangle
                        : CheckCircle2
                return (
                  <div key={act.id} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F3F0E9] text-[#557A4E]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#30352F] truncate">{act.title}</p>
                      <p className="text-[11px] text-[#858A83]">{act.detail}</p>
                    </div>
                    <span className="text-[11px] text-[#858A83] shrink-0">
                      {formatRelativeTime(act.created_at)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
