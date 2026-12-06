import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  Edit3,
  LayoutGrid,
  List,
  MapPin,
  Minus,
  Plus,
  Search,
  Sparkles,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import {
  cn,
  formatCurrency,
  formatDate,
  formatDaysRemaining,
  getFreshnessStyle,
} from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import {
  AnimatedNumber,
  AnimatedProgress,
  PageTransition,
  SkeletonCard,
  SlideDrawer,
  StaggerCard,
  StaggerGrid,
} from '@/components/ui/MotionPrimitives'
import { ProductCardBanner, getCategoryImage } from '@/components/ui/CategoryIllustration'
import { ItemFormModal } from '@/components/inventory/ItemFormModal'
import { PANTRY_CATEGORIES, type InventoryItem } from '@/types'

export function PantryPage() {
  const queryClient = useQueryClient()
  const { globalSearch, pushToast } = useAppStore()
  const [localSearch, setLocalSearch] = useState('')
  const [category, setCategory] = useState<string>('All')
  const [freshnessFilter, setFreshnessFilter] = useState<string>('all')
  const [sort, setSort] = useState<string>('expiry_asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [statusTab, setStatusTab] = useState<'active' | 'history'>('active')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)
  const [inspectedItem, setInspectedItem] = useState<InventoryItem | null>(null)

  const searchTerm = (localSearch || globalSearch).trim()

  const { data, isLoading } = useQuery({
    queryKey: ['items', 'pantry', statusTab, category, sort, searchTerm],
    queryFn: () => {
      const params = new URLSearchParams({
        item_type: 'pantry',
        status: statusTab,
        sort,
      })
      if (category !== 'All') params.set('category', category)
      if (searchTerm) params.set('search', searchTerm)
      return apiFetch<{ items: InventoryItem[]; count: number }>(`/items?${params.toString()}`)
    },
  })

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['items'] })
    queryClient.invalidateQueries({ queryKey: ['analytics-overview'] })
    queryClient.invalidateQueries({ queryKey: ['calendar'] })
    queryClient.invalidateQueries({ queryKey: ['recipes'] })
  }

  const consumeMutation = useMutation({
    mutationFn: (item: InventoryItem) => apiFetch(`/items/${item.id}/consume`, { method: 'POST' }),
    onSuccess: (_, item) => {
      invalidateAll()
      if (inspectedItem?.id === item.id) setInspectedItem(null)
      pushToast({ title: `Consumed ${item.name}`, description: `Saved ${formatCurrency(item.price)}` })
    },
  })

  const adjustQtyMutation = useMutation({
    mutationFn: ({ item, delta }: { item: InventoryItem; delta: number }) => {
      const nextQty = Math.max(0.5, Number((item.quantity + delta).toFixed(2)))
      return apiFetch<{ item: InventoryItem }>(`/items/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity: nextQty }),
      })
    },
    onSuccess: (res) => {
      invalidateAll()
      if (inspectedItem?.id === res.item.id) setInspectedItem(res.item)
    },
  })

  const wasteMutation = useMutation({
    mutationFn: (item: InventoryItem) => apiFetch(`/items/${item.id}/waste`, { method: 'POST' }),
    onSuccess: (_, item) => {
      invalidateAll()
      if (inspectedItem?.id === item.id) setInspectedItem(null)
      pushToast({ title: `Marked ${item.name} as wasted`, tone: 'peach' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/items/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      invalidateAll()
      if (inspectedItem?.id === id) setInspectedItem(null)
      pushToast({ title: 'Item removed from pantry' })
    },
  })

  const rawItems = data?.items ?? []
  const items =
    statusTab === 'active' && freshnessFilter !== 'all'
      ? rawItems.filter((i) => i.freshness === freshnessFilter)
      : rawItems
  const totalValue = rawItems.reduce((acc, it) => acc + (it.price || 0), 0)
  const urgentCount = rawItems.filter((i) => i.freshness === 'urgent' || i.freshness === 'expired').length
  const freshCount = rawItems.filter((i) => i.freshness === 'fresh').length

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B302A]">My Pantry</h1>
          <p className="mt-1 text-sm text-[#7B8079]">
            Track groceries, freshness tiers, and estimated shelf-life across your kitchen.
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ y: -2, boxShadow: '0 12px 28px -10px rgba(43,48,42,0.35)' }}
          whileTap={{ scale: 0.96 }}
          onClick={() => {
            setEditingItem(null)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#2B302A] px-5 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-[#3a4038] transition-colors"
        >
          <Plus className="h-4 w-4 text-[#A8BFA3]" />
          Add Pantry Item
        </motion.button>
      </div>

      {/* Interactive Freshness Hero Strip */}
      {statusTab === 'active' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:col-span-5 rounded-[22px] border border-[#E6E0D4] bg-gradient-to-br from-white via-white to-[#E4EDE2]/45 p-5 shadow-card flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#7B8079]">Active Pantry Value</p>
              <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#2B302A] tabular-nums">
                <AnimatedNumber value={totalValue} format={(n) => formatCurrency(n)} />
              </p>
              <p className="mt-1 text-xs text-[#557A4E] font-semibold">
                {freshCount} fresh · {urgentCount} need attention
              </p>
            </div>
            <div className="h-14 w-14 overflow-hidden rounded-2xl border border-white shadow-sm shrink-0">
              <img src="/images/produce.jpg" alt="Fresh pantry produce" className="h-full w-full object-cover" />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="md:col-span-7 rounded-[22px] border border-[#E6E0D4] bg-white/95 p-5 shadow-card flex flex-col justify-between"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-[#7B8079]">Filter by Freshness</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { id: 'all', label: `All (${rawItems.length})` },
                { id: 'fresh', label: `Fresh (${freshCount})` },
                { id: 'expiring_soon', label: 'Within 3 Days' },
                { id: 'urgent', label: 'Urgent' },
                { id: 'expired', label: 'Expired' },
              ].map((pill) => {
                const active = freshnessFilter === pill.id
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFreshnessFilter(pill.id)}
                    className={cn(
                      'relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                      active ? 'text-white' : 'bg-[#F3F0E9] text-[#5E635C] hover:bg-[#EAE5DA]',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="pantry-freshness-pill"
                        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                        className="absolute inset-0 rounded-full bg-[#2B302A] shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{pill.label}</span>
                  </button>
                )
              })}
            </div>
          </motion.div>
        </div>
      )}

      {/* Controls Bar */}
      <div className="rounded-[20px] border border-[#EAE6DD] bg-white p-4 shadow-card space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858A83]" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter pantry items..."
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] py-2 pl-10 pr-4 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl bg-[#F3F0E9] p-1">
              {(['active', 'history'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusTab(tab)}
                  className={cn(
                    'relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    statusTab === tab ? 'text-[#30352F]' : 'text-[#858A83]',
                  )}
                >
                  {statusTab === tab && (
                    <motion.span
                      layoutId="pantry-status-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      className="absolute inset-0 rounded-lg bg-white shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab === 'active' ? 'In Stock' : 'Consumed / Wasted'}</span>
                </button>
              ))}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort pantry items"
              className="rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#30352F] focus:outline-none"
            >
              <option value="expiry_asc">Expiry: Soonest First</option>
              <option value="expiry_desc">Expiry: Latest First</option>
              <option value="name">Name: A to Z</option>
              <option value="newest">Recently Added</option>
            </select>

            <div className="inline-flex rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] p-1">
              {(['grid', 'list'] as const).map((mode) => {
                const Icon = mode === 'grid' ? LayoutGrid : List
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-label={mode === 'grid' ? 'Grid view' : 'List view'}
                    onClick={() => setViewMode(mode)}
                    className={cn(
                      'relative rounded-lg p-1.5 transition-colors',
                      viewMode === mode ? 'text-[#30352F]' : 'text-[#858A83]',
                    )}
                  >
                    {viewMode === mode && (
                      <motion.span
                        layoutId="pantry-view-pill"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-sm"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4" />
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Animated Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...PANTRY_CATEGORIES].map((cat) => {
            const active = category === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  'relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  active ? 'text-white' : 'bg-[#F3F0E9] text-[#5E635C] hover:bg-[#EAE5DA]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="pantry-cat-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="absolute inset-0 rounded-full bg-[#30352F] shadow-sm"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Items View */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonCard key={i} className="h-72" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-[22px] border border-dashed border-[#DFDAD0] bg-white p-12 text-center"
        >
          <Sparkles className="mx-auto h-9 w-9 text-[#A8BFA3]" />
          <p className="mt-3 text-base font-bold text-[#30352F]">No pantry items match this filter</p>
          <p className="mt-1 text-sm text-[#858A83]">
            Add an item manually or scan a grocery receipt to populate your pantry.
          </p>
        </motion.div>
      ) : viewMode === 'grid' ? (
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <AnimatePresence mode="popLayout">
            {items.map((item) => {
              const style = getFreshnessStyle(item.freshness)
              return (
                <StaggerCard
                  key={item.id}
                  onClick={() => setInspectedItem(item)}
                  className="cursor-pointer rounded-[20px] border border-[#EAE6DD] bg-white shadow-card hover:shadow-soft transition-shadow flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <ProductCardBanner
                      name={item.name}
                      category={item.category}
                      itemType="pantry"
                      badge={
                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm shadow-sm',
                            style.bg,
                            style.text,
                            style.border,
                          )}
                        >
                          {statusTab === 'active' ? style.label : item.status}
                        </span>
                      }
                    />

                    <div className="p-4 pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#30352F] truncate">{item.name}</h3>
                          <p className="mt-0.5 text-xs text-[#858A83] truncate">
                            {item.quantity} {item.unit}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-extrabold text-[#30352F]">
                          {formatCurrency(item.price)}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF9F6] p-2.5 text-xs">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-[#858A83]">Purchased</p>
                          <p className="mt-0.5 font-semibold text-[#30352F]">{formatDate(item.purchase_date)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-[#858A83]">
                            {item.expiry_source === 'estimated' ? 'Est. Expiry' : 'Expiry'}
                          </p>
                          <p className="mt-0.5 font-semibold text-[#30352F]">{formatDate(item.expiry_date)}</p>
                        </div>
                      </div>

                      {statusTab === 'active' && (
                        <div className="mt-2.5">
                          <AnimatedProgress
                            height="h-1.5"
                            value={
                              item.days_remaining === null
                                ? 50
                                : Math.max(4, Math.min(100, (item.days_remaining / 14) * 100))
                            }
                            barClassName={
                              item.freshness === 'expired'
                                ? 'bg-[#D65B4A]'
                                : item.freshness === 'urgent'
                                  ? 'bg-[#DE7A5B]'
                                  : item.freshness === 'expiring_soon'
                                    ? 'bg-[#D6B13A]'
                                    : 'bg-[#A8BFA3]'
                            }
                          />
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className={cn('font-semibold', style.text)}>
                          {statusTab === 'active'
                            ? formatDaysRemaining(item.days_remaining)
                            : `${item.status === 'consumed' ? 'Saved' : 'Wasted'} ${formatCurrency(item.price)}`}
                        </span>

                        {statusTab === 'active' && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-1 py-0.5"
                          >
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.85 }}
                              aria-label={`Decrease quantity for ${item.name}`}
                              onClick={() => adjustQtyMutation.mutate({ item, delta: -1 })}
                              disabled={item.quantity <= 1 || adjustQtyMutation.isPending}
                              className="rounded-lg p-1 text-[#858A83] hover:bg-white hover:text-[#30352F] disabled:opacity-35"
                            >
                              <Minus className="h-3 w-3" />
                            </motion.button>
                            <motion.span
                              key={item.quantity}
                              initial={{ scale: 1.25 }}
                              animate={{ scale: 1 }}
                              className="px-1.5 text-[11px] font-bold text-[#30352F]"
                            >
                              {item.quantity}
                            </motion.span>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.85 }}
                              aria-label={`Increase quantity for ${item.name}`}
                              onClick={() => adjustQtyMutation.mutate({ item, delta: 1 })}
                              disabled={adjustQtyMutation.isPending}
                              className="rounded-lg p-1 text-[#858A83] hover:bg-white hover:text-[#30352F]"
                            >
                              <Plus className="h-3 w-3" />
                            </motion.button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[#F3F0E9] bg-[#FAF9F6]/50"
                  >
                    {statusTab === 'active' ? (
                      <div className="flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => consumeMutation.mutate(item)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#E4EDE2] px-2.5 py-1.5 text-xs font-semibold text-[#3F5D3A] hover:bg-[#d6e4d3] transition-colors"
                        >
                          <Check className="h-3.5 w-3.5" /> Consumed
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => wasteMutation.mutate(item)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#FCECE6] px-2.5 py-1.5 text-xs font-semibold text-[#9F4B32] hover:bg-[#f7ddd4] transition-colors"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Wasted
                        </motion.button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#858A83]">
                        Resolved {formatDate(item.resolved_at)}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        aria-label={`Edit ${item.name}`}
                        onClick={() => {
                          setEditingItem(item)
                          setModalOpen(true)
                        }}
                        className="rounded-xl p-1.5 text-[#858A83] hover:bg-white hover:text-[#30352F]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        aria-label={`Delete ${item.name}`}
                        onClick={() => deleteMutation.mutate(item.id)}
                        className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#FBEAE7] hover:text-[#B84A39]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </motion.button>
                    </div>
                  </div>
                </StaggerCard>
              )
            })}
          </AnimatePresence>
        </StaggerGrid>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[22px] border border-[#EAE6DD] bg-white shadow-card overflow-x-auto"
        >
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#F3F0E9] text-[11px] font-bold uppercase tracking-wider text-[#858A83]">
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Qty</th>
                <th className="py-3.5 px-4">Expiry</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F0E9]">
              {items.map((item) => {
                const style = getFreshnessStyle(item.freshness)
                return (
                  <tr
                    key={item.id}
                    onClick={() => setInspectedItem(item)}
                    className="cursor-pointer hover:bg-[#FAF9F6] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={getCategoryImage(item.category, 'pantry', item.name)}
                          alt={item.name}
                          className="h-9 w-9 rounded-xl object-cover border border-[#EAE6DD]"
                        />
                        <span className="font-semibold text-[#30352F]">{item.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#858A83]">{item.category}</td>
                    <td className="py-3 px-4 text-xs text-[#30352F]">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#30352F]">{formatDate(item.expiry_date)}</td>
                    <td className="py-3 px-4">
                      <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-semibold', style.bg, style.text)}>
                        {formatDaysRemaining(item.days_remaining)}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()} className="py-3 px-4 text-right space-x-1">
                      {statusTab === 'active' && (
                        <button
                          type="button"
                          onClick={() => consumeMutation.mutate(item)}
                          className="rounded-lg bg-[#E4EDE2] px-2.5 py-1 text-xs font-semibold text-[#3F5D3A]"
                        >
                          Use
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item)
                          setModalOpen(true)
                        }}
                        className="rounded-lg bg-[#F3F0E9] px-2.5 py-1 text-xs font-semibold text-[#30352F]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(item.id)}
                        className="rounded-lg bg-[#FBEAE7] px-2.5 py-1 text-xs font-semibold text-[#9C3527]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </motion.div>
      )}

      {/* Slide-Over Interactive Detail Drawer */}
      <SlideDrawer
        open={!!inspectedItem}
        onClose={() => setInspectedItem(null)}
        title={inspectedItem?.name || ''}
        subtitle={inspectedItem ? `${inspectedItem.category} · ${formatCurrency(inspectedItem.price)}` : ''}
      >
        {inspectedItem && (
          <div className="space-y-5">
            <div className="overflow-hidden rounded-2xl border border-[#EAE6DD]">
              <img
                src={getCategoryImage(inspectedItem.category, 'pantry', inspectedItem.name)}
                alt={inspectedItem.name}
                className="h-44 w-full object-cover"
              />
            </div>

            <div className="rounded-2xl bg-[#FAF9F6] border border-[#F3F0E9] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#858A83]">Freshness Meter</span>
                <span className={getFreshnessStyle(inspectedItem.freshness).text}>
                  {formatDaysRemaining(inspectedItem.days_remaining)}
                </span>
              </div>
              <AnimatedProgress
                value={
                  inspectedItem.days_remaining === null
                    ? 50
                    : Math.max(0, Math.min(100, (inspectedItem.days_remaining / 14) * 100))
                }
                barClassName={
                  inspectedItem.freshness === 'expired'
                    ? 'bg-[#D65B4A]'
                    : inspectedItem.freshness === 'urgent'
                      ? 'bg-[#DE7A5B]'
                      : inspectedItem.freshness === 'expiring_soon'
                        ? 'bg-[#D6B13A]'
                        : 'bg-[#A8BFA3]'
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-[#EAE6DD] p-3">
                <span className="text-[10px] font-bold uppercase text-[#858A83] flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Storage
                </span>
                <p className="mt-1 font-semibold text-[#30352F]">
                  {inspectedItem.storage_location || 'Pantry / Fridge'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#EAE6DD] p-3">
                <span className="text-[10px] font-bold uppercase text-[#858A83] flex items-center gap-1">
                  <Store className="h-3 w-3" /> Store
                </span>
                <p className="mt-1 font-semibold text-[#30352F]">
                  {inspectedItem.merchant || 'Manual Entry'}
                </p>
              </div>
            </div>

            {inspectedItem.notes && (
              <div className="rounded-2xl bg-[#F3F0E9]/60 p-3.5 text-xs text-[#30352F]">
                <p className="font-bold text-[#858A83] uppercase text-[10px] mb-1">Notes</p>
                {inspectedItem.notes}
              </div>
            )}

            {inspectedItem.status === 'active' && (
              <div className="flex flex-col gap-2.5 pt-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => consumeMutation.mutate(inspectedItem)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#30352F] py-3 text-sm font-semibold text-white hover:bg-[#3f463e]"
                >
                  <Check className="h-4 w-4 text-[#A8BFA3]" />
                  Mark Consumed (Save {formatCurrency(inspectedItem.price)})
                </motion.button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectedItem
                      setInspectedItem(null)
                      setEditingItem(target)
                      setModalOpen(true)
                    }}
                    className="rounded-2xl border border-[#EAE6DD] bg-white py-2.5 text-xs font-semibold text-[#30352F] hover:bg-[#FAF9F6]"
                  >
                    Edit Item
                  </button>
                  <button
                    type="button"
                    onClick={() => wasteMutation.mutate(inspectedItem)}
                    className="rounded-2xl bg-[#FCECE6] py-2.5 text-xs font-semibold text-[#9F4B32] hover:bg-[#f7ddd4]"
                  >
                    Mark as Wasted
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </SlideDrawer>

      <ItemFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        itemType="pantry"
        editingItem={editingItem}
      />
    </PageTransition>
  )
}
