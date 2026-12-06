import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CheckCircle2, IndianRupee, Percent, ShoppingBag, TrendingDown } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { PageTransition, SkeletonCard, StaggerCard, StaggerGrid } from '@/components/ui/MotionPrimitives'
import type { DashboardAnalytics } from '@/types'

export function AnalyticsPage() {
  const [period, setPeriod] = useState<'monthly' | 'weekly'>('monthly')

  const { data, isLoading } = useQuery({
    queryKey: ['analytics-overview', period],
    queryFn: () => apiFetch<DashboardAnalytics>(`/analytics/overview?period=${period}`),
  })

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    )
  }

  const { summary, trend_series, category_breakdown, savings_history } = data

  const kpis = [
    {
      label: 'Total Money Saved',
      value: formatCurrency(summary.money_saved),
      sub: `${summary.items_saved} items consumed before expiry`,
      icon: IndianRupee,
      bg: 'bg-[#E4EDE2]',
      color: 'text-[#557A4E]',
    },
    {
      label: 'Money Lost (Waste)',
      value: formatCurrency(summary.money_lost),
      sub: `${summary.items_wasted} wasted/disposed item(s)`,
      icon: TrendingDown,
      bg: 'bg-[#FCECE6]',
      color: 'text-[#BA6247]',
    },
    {
      label: 'This Month Spending',
      value: formatCurrency(summary.monthly_spending),
      sub: 'From scanned receipts & entries',
      icon: ShoppingBag,
      bg: 'bg-[#EFEBF9]',
      color: 'text-[#7362AB]',
    },
    {
      label: 'Waste Percentage',
      value: `${summary.waste_percentage}%`,
      sub: 'Share of resolved items wasted',
      icon: Percent,
      bg: 'bg-[#FBF6E2]',
      color: 'text-[#9E8225]',
    },
  ]

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#30352F]">Savings & Waste Analytics</h1>
          <p className="mt-1 text-sm text-[#858A83]">
            Transparent metrics calculated strictly from your real inventory, receipt, and consumption history.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-[#EAE6DD] bg-white p-1 shadow-sm">
          {(['monthly', 'weekly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={cn(
                'rounded-xl px-4 py-1.5 text-xs font-semibold capitalize transition-colors',
                period === p ? 'bg-[#30352F] text-white' : 'text-[#858A83] hover:text-[#30352F]',
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <StaggerCard key={k.label} className="rounded-[20px] border border-[#EAE6DD] bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#858A83]">
                  {k.label}
                </span>
                <div className={cn('flex h-10 w-10 items-center justify-center rounded-2xl', k.bg)}>
                  <Icon className={cn('h-5 w-5', k.color)} />
                </div>
              </div>
              <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#30352F]">{k.value}</p>
              <p className="mt-1 text-xs text-[#858A83]">{k.sub}</p>
            </StaggerCard>
          )
        })}
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Comparison Chart */}
        <div className="lg:col-span-7 rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
          <h2 className="text-base font-bold text-[#30352F]">
            {period === 'monthly' ? 'Monthly' : 'Weekly'} Savings, Waste & Spending
          </h2>
          <p className="text-xs text-[#858A83] mb-4">Compare rescued grocery value against wasted products</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend_series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F0E9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#858A83' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#858A83' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 16, borderColor: '#EAE6DD', fontSize: 12 }}
                />
                <Bar dataKey="saved" name="Saved (₹)" fill="#A8BFA3" radius={[8, 8, 0, 0]} />
                <Bar dataKey="wasted" name="Wasted (₹)" fill="#F4C7B8" radius={[8, 8, 0, 0]} />
                <Bar dataKey="spent" name="Purchased (₹)" fill="#C7BCEB" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Waste Analysis */}
        <div className="lg:col-span-5 rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
          <h2 className="text-base font-bold text-[#30352F]">Category-Wise Breakdown</h2>
          <p className="text-xs text-[#858A83] mb-4">Saved vs. wasted value by product category</p>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {category_breakdown.map((cat) => (
              <div key={cat.category} className="rounded-2xl border border-[#F3F0E9] bg-[#FAF9F6] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#30352F]">
                  <span>{cat.category}</span>
                  <span className="text-[#858A83]">{cat.active} active</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs">
                  <span className="text-[#3F5D3A] font-semibold">
                    Saved: {formatCurrency(cat.saved)} ({cat.consumed_count})
                  </span>
                  <span className="text-[#9F4B32] font-semibold">
                    Wasted: {formatCurrency(cat.wasted)} ({cat.wasted_count})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Savings & Waste History Log */}
      <div className="rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-[#30352F]">Consumption & Waste History</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#F3F0E9] text-[11px] font-bold uppercase tracking-wider text-[#858A83]">
                <th className="py-3 px-3">Item</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Outcome</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F0E9]">
              {savings_history.map((row) => (
                <tr key={row.id} className="hover:bg-[#FAF9F6]">
                  <td className="py-3 px-3 font-semibold text-[#30352F]">{row.name}</td>
                  <td className="py-3 px-3 text-[#858A83]">{row.category}</td>
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold capitalize',
                        row.status === 'consumed'
                          ? 'bg-[#E4EDE2] text-[#3F5D3A]'
                          : 'bg-[#FCECE6] text-[#9F4B32]',
                      )}
                    >
                      {row.status === 'consumed' && <CheckCircle2 className="h-3 w-3" />}
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#858A83]">{formatDate(row.date)}</td>
                  <td className="py-3 px-3 text-right font-bold text-[#30352F]">
                    {formatCurrency(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PageTransition>
  )
}
