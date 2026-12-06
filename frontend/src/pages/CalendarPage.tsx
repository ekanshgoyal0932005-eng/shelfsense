import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Clock, Pill } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn, formatDate, formatDaysRemaining, getFreshnessStyle } from '@/lib/utils'
import { PageTransition } from '@/components/ui/MotionPrimitives'
import { CategoryIllustration } from '@/components/ui/CategoryIllustration'
import type { InventoryItem } from '@/types'

interface CalendarResponse {
  events_by_date: Record<string, InventoryItem[]>
  upcoming: InventoryItem[]
  unconfirmed_medicines: InventoryItem[]
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function CalendarPage() {
  const navigate = useNavigate()
  const now = new Date()
  const [viewMonth, setViewMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState<string>(now.toISOString().slice(0, 10))
  const [itemTypeFilter, setItemTypeFilter] = useState<'all' | 'pantry' | 'medicine'>('all')
  const [monthDir, setMonthDir] = useState(1)

  const monthKey = `${viewMonth.getFullYear()}-${String(viewMonth.getMonth() + 1).padStart(2, '0')}`

  const { data } = useQuery({
    queryKey: ['calendar', itemTypeFilter, monthKey],
    queryFn: () =>
      apiFetch<CalendarResponse>(`/analytics/calendar?item_type=${itemTypeFilter}&month=${monthKey}`),
  })

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear()
    const month = viewMonth.getMonth()
    const firstDayIdx = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = []
    for (let i = 0; i < firstDayIdx; i++) cells.push({ dateStr: null, dayNum: null })
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ dateStr: ds, dayNum: d })
    }
    return cells
  }, [viewMonth])

  const eventsByDate = data?.events_by_date ?? {}
  const selectedItems = eventsByDate[selectedDate] ?? []
  const todayStr = new Date().toISOString().slice(0, 10)

  const shiftMonth = (delta: number) => {
    setMonthDir(delta)
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#30352F]">Expiry Calendar</h1>
          <p className="mt-1 text-sm text-[#858A83]">
            Click any highlighted date to inspect expiring groceries or medicines.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-[#EAE6DD] bg-white p-1 shadow-sm">
          {[
            { id: 'all', label: 'All Items' },
            { id: 'pantry', label: 'Groceries' },
            { id: 'medicine', label: 'Medicines' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setItemTypeFilter(tab.id as 'all' | 'pantry' | 'medicine')}
              className={cn(
                'relative rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors',
                itemTypeFilter === tab.id ? 'bg-[#30352F] text-white' : 'text-[#858A83] hover:text-[#30352F]',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Calendar Grid */}
        <div className="lg:col-span-8 rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-[#30352F]">
              {viewMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] p-2 hover:bg-[#F3F0E9]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1))
                  setSelectedDate(todayStr)
                }}
                className="rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold hover:bg-[#F3F0E9]"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] p-2 hover:bg-[#F3F0E9]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#858A83] mb-2">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={monthKey}
              initial={{ opacity: 0, x: monthDir * 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: monthDir * -14 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-7 gap-2"
            >
              {calendarDays.map((cell, idx) => {
                if (!cell.dateStr || !cell.dayNum) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-2xl bg-[#FAF9F6]/40" />
                }
                const dayItems = eventsByDate[cell.dateStr] || []
                const isSelected = selectedDate === cell.dateStr
                const isToday = todayStr === cell.dateStr

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr!)}
                    className={cn(
                      'h-20 rounded-2xl border p-2 text-left flex flex-col justify-between transition-all',
                      isSelected
                        ? 'border-[#6D8C67] bg-[#E4EDE2]/50 ring-2 ring-[#A8BFA3]/30'
                        : 'border-[#F3F0E9] bg-[#FAF9F6] hover:border-[#EAE6DD] hover:bg-white',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'text-xs font-bold',
                          isToday
                            ? 'flex h-6 w-6 items-center justify-center rounded-full bg-[#30352F] text-white'
                            : 'text-[#30352F]',
                        )}
                      >
                        {cell.dayNum}
                      </span>
                      {dayItems.length > 0 && (
                        <span className="text-[10px] font-bold text-[#858A83]">{dayItems.length}</span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {dayItems.slice(0, 4).map((it) => {
                        const style = getFreshnessStyle(it.freshness)
                        return <span key={it.id} className={cn('h-2 w-2 rounded-full', style.dot)} title={it.name} />
                      })}
                    </div>
                  </button>
                )
              })}
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[#858A83] pt-4 border-t border-[#F3F0E9]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#6D8C67]" /> Fresh
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D6B13A]" /> Within 3 days
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DE7A5B]" /> Urgent / Today
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D65B4A]" /> Expired
            </span>
          </div>
        </div>

        {/* Selected Date Breakdown + Upcoming */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-[22px] border border-[#EAE6DD] bg-white p-5 shadow-card">
            <h3 className="text-base font-bold text-[#30352F]">{formatDate(selectedDate)}</h3>
            <p className="text-xs text-[#858A83]">
              {selectedItems.length} item(s) expiring on this date
            </p>

            <div className="mt-4 space-y-2.5">
              {selectedItems.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF9F6] p-5 text-center text-xs text-[#858A83]">
                  No items expiring on this day.
                </div>
              ) : (
                selectedItems.map((item) => {
                  const style = getFreshnessStyle(item.freshness)
                  return (
                    <div
                      key={item.id}
                      onClick={() => navigate(item.item_type === 'medicine' ? '/medicines' : '/pantry')}
                      className="cursor-pointer rounded-2xl border border-[#F3F0E9] bg-[#FAF9F6] p-3 flex items-center justify-between gap-2 hover:border-[#A8BFA3]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CategoryIllustration category={item.category} itemType={item.item_type} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#30352F] truncate">{item.name}</p>
                          <p className="text-[11px] text-[#858A83]">
                            {item.quantity} {item.unit} · {item.item_type}
                          </p>
                        </div>
                      </div>
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', style.bg, style.text)}>
                        {style.label}
                      </span>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="rounded-[22px] border border-[#EAE6DD] bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#BA6247]" />
              <h3 className="text-sm font-bold text-[#30352F]">Upcoming 7-Day Reminders</h3>
            </div>
            <div className="mt-3 space-y-2">
              {(data?.upcoming ?? []).slice(0, 6).map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs py-1.5 border-b border-[#F3F0E9] last:border-0">
                  <span className="font-semibold text-[#30352F] truncate pr-2">{item.name}</span>
                  <span className="shrink-0 text-[11px] font-semibold text-[#9F4B32]">
                    {formatDaysRemaining(item.days_remaining)}
                  </span>
                </div>
              ))}
              {(data?.upcoming ?? []).length === 0 && (
                <p className="text-xs text-[#858A83]">No items expiring in the next 7 days.</p>
              )}
            </div>

            {(data?.unconfirmed_medicines ?? []).length > 0 && (
              <div className="mt-4 rounded-2xl bg-[#EFEBF9] p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Pill className="h-4 w-4 text-[#5A4B8C]" />
                  <span className="text-xs font-semibold text-[#5A4B8C]">
                    {data?.unconfirmed_medicines.length} medicine(s) awaiting printed date
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/medicines')}
                  className="text-xs font-bold text-[#5A4B8C] underline"
                >
                  Fix
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
