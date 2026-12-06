import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Check,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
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
import { PageTransition, SkeletonCard, StaggerCard, StaggerGrid } from '@/components/ui/MotionPrimitives'
import { CategoryIllustration } from '@/components/ui/CategoryIllustration'
import { ItemFormModal } from '@/components/inventory/ItemFormModal'
import { PANTRY_CATEGORIES, type InventoryItem } from '@/types'

export function PantryPage() {
  const queryClient = useQueryClient()
  const { globalSearch, pushToast } = useAppStore()
  const [localSearch, setLocalSearch] = useState('')
  const [category, setCategory] = useState<string>('All')
  const [sort, setSort] = useState<string>('expiry_asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [statusTab, setStatusTab] = useState<'active' | 'history'>('active')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)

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
      pushToast({ title: `Consumed ${item.name}`, description: `Saved ${formatCurrency(item.price)}` })
    },
  })

  const wasteMutation = useMutation({
    mutationFn: (item: InventoryItem) => apiFetch(`/items/${item.id}/waste`, { method: 'POST' }),
    onSuccess: (_, item) => {
      invalidateAll()
      pushToast({ title: `Marked ${item.name} as wasted`, tone: 'peach' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/items/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll()
      pushToast({ title: 'Item removed from pantry' })
    },
  })

  const items = data?.items ?? []

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#30352F]">My Pantry</h1>
          <p className="mt-1 text-sm text-[#858A83]">
            Track groceries, freshness tiers, and estimated shelf-life across your kitchen.
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            setEditingItem(null)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#30352F] px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-[#3f463e] transition-colors"
        >
          <Plus className="h-4 w-4 text-[#A8BFA3]" />
          Add Pantry Item
        </motion.button>
      </div>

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
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] py-2 pl-10 pr-4 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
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
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors capitalize',
                    statusTab === tab ? 'bg-white text-[#30352F] shadow-sm' : 'text-[#858A83]',
                  )}
                >
                  {tab === 'active' ? 'In Stock' : 'Consumed / Wasted'}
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
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode('grid')}
                className={cn(
                  'rounded-lg p-1.5 transition-colors',
                  viewMode === 'grid' ? 'bg-white text-[#30352F] shadow-sm' : 'text-[#858A83]',
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode('list')}
                className={cn(
                  'rounded-lg p-1.5 transition-colors',
                  viewMode === 'list' ? 'bg-white text-[#30352F] shadow-sm' : 'text-[#858A83]',
                )}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...PANTRY_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                category === cat
                  ? 'bg-[#30352F] text-white shadow-sm'
                  : 'bg-[#F3F0E9] text-[#5E635C] hover:bg-[#EAE5DA]',
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Items View */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-[#DFDAD0] bg-white p-12 text-center">
          <p className="text-base font-bold text-[#30352F]">No pantry items match this filter</p>
          <p className="mt-1 text-sm text-[#858A83]">
            Add an item manually or scan a grocery receipt to populate your pantry.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const style = getFreshnessStyle(item.freshness)
            return (
              <StaggerCard
                key={item.id}
                className="rounded-[20px] border border-[#EAE6DD] bg-white p-5 shadow-card flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIllustration category={item.category} itemType="pantry" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#30352F] truncate">{item.name}</h3>
                        <p className="text-xs text-[#858A83] truncate">
                          {item.quantity} {item.unit} · {item.category}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        style.bg,
                        style.text,
                        style.border,
                      )}
                    >
                      {statusTab === 'active' ? style.label : item.status}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF9F6] p-3 text-xs">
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

                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span className={cn('font-semibold', style.text)}>
                      {statusTab === 'active'
                        ? formatDaysRemaining(item.days_remaining)
                        : `${item.status === 'consumed' ? 'Saved' : 'Wasted'} ${formatCurrency(item.price)}`}
                    </span>
                    <span className="font-semibold text-[#30352F]">{formatCurrency(item.price)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F3F0E9]">
                  {statusTab === 'active' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => consumeMutation.mutate(item)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#E4EDE2] px-2.5 py-1.5 text-xs font-semibold text-[#3F5D3A] hover:bg-[#d6e4d3]"
                      >
                        <Check className="h-3.5 w-3.5" /> Consumed
                      </button>
                      <button
                        type="button"
                        onClick={() => wasteMutation.mutate(item)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#FCECE6] px-2.5 py-1.5 text-xs font-semibold text-[#9F4B32] hover:bg-[#f7ddd4]"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Wasted
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#858A83]">
                      Resolved {formatDate(item.resolved_at)}
                    </span>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => {
                        setEditingItem(item)
                        setModalOpen(true)
                      }}
                      className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#F3F0E9] hover:text-[#30352F]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => deleteMutation.mutate(item.id)}
                      className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#FBEAE7] hover:text-[#B84A39]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </StaggerCard>
            )
          })}
        </StaggerGrid>
      ) : (
        <div className="rounded-[22px] border border-[#EAE6DD] bg-white shadow-card overflow-x-auto">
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
                  <tr key={item.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4 font-semibold text-[#30352F]">{item.name}</td>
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
                    <td className="py-3 px-4 text-right space-x-1">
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
        </div>
      )}

      <ItemFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        itemType="pantry"
        editingItem={editingItem}
      />
    </PageTransition>
  )
}
