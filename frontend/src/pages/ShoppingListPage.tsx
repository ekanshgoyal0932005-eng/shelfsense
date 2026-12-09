import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  Copy,
  PackagePlus,
  Plus,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn, formatCurrency } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import { PageTransition, SkeletonCard } from '@/components/ui/MotionPrimitives'
import { PANTRY_CATEGORIES } from '@/types'

interface ShoppingItem {
  id: string
  name: string
  category: string
  item_type: 'pantry' | 'medicine'
  quantity: number
  unit: string
  estimated_price: number
  checked: boolean
  source: string
}

interface ShoppingSuggestion {
  source_item_id: string
  name: string
  category: string
  item_type: 'pantry' | 'medicine'
  quantity: number
  unit: string
  estimated_price: number
  reason: string
}

export function ShoppingListPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const pushToast = useAppStore((s) => s.pushToast)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<string>('Fruits & Vegetables')
  const [quantity, setQuantity] = useState('1')
  const unit = 'unit'
  const [price, setPrice] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['shopping-list'],
    queryFn: () => apiFetch<{ items: ShoppingItem[]; suggestions: ShoppingSuggestion[] }>('/shopping'),
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['shopping-list'] })
    queryClient.invalidateQueries({ queryKey: ['items'] })
    queryClient.invalidateQueries({ queryKey: ['analytics-overview'] })
    queryClient.invalidateQueries({ queryKey: ['calendar'] })
  }

  const addMutation = useMutation({
    mutationFn: (payload: {
      name: string
      category: string
      item_type?: string
      quantity?: number
      unit?: string
      estimated_price?: number
      source?: string
    }) =>
      apiFetch('/shopping', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      invalidate()
      setName('')
      setPrice('')
      pushToast({ title: 'Added to shopping list' })
    },
  })

  const syncLowStockMutation = useMutation({
    mutationFn: () => apiFetch<{ added_count: number }>('/shopping/sync-low-stock', { method: 'POST' }),
    onSuccess: (res) => {
      invalidate()
      pushToast({
        title: res.added_count
          ? `Added ${res.added_count} low-stock item(s)`
          : 'All low-stock items are already queued',
      })
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (item: ShoppingItem) =>
      apiFetch(`/shopping/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ checked: !item.checked }),
      }),
    onSuccess: invalidate,
  })

  const restockMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ restocked_count: number }>('/shopping/restock-checked', { method: 'POST' }),
    onSuccess: (res) => {
      invalidate()
      pushToast({
        title: `Restocked ${res.restocked_count} item(s) into inventory`,
        description: 'Estimated shelf-life applied automatically for pantry items.',
      })
    },
    onError: (err: Error) => {
      pushToast({ title: 'Nothing checked', description: err.message, tone: 'error' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/shopping/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    addMutation.mutate({
      name: name.trim(),
      category,
      quantity: Math.max(0.1, Number(quantity) || 1),
      unit: unit.trim() || 'unit',
      estimated_price: Math.max(0, Number(price) || 0),
    })
  }

  const items = data?.items ?? []
  const suggestions = data?.suggestions ?? []
  const checkedCount = items.filter((i) => i.checked).length
  const totalEstimate = items.reduce((acc, i) => acc + (i.estimated_price || 0) * (i.quantity || 1), 0)

  const copyList = () => {
    if (!items.length) return
    const text = items
      .map((i) => `${i.checked ? '[x]' : '[ ]'} ${i.name} (${i.quantity} ${i.unit})`)
      .join('\n')
    navigator.clipboard?.writeText(text)
    pushToast({ title: 'Shopping list copied to clipboard' })
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B302A]">
            Smart Shopping List
          </h1>
          <p className="mt-1 text-sm text-[#7B8079]">
            Auto-queue low-stock or depleted items, check them off while shopping, and restock into your pantry in one tap.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => syncLowStockMutation.mutate()}
            disabled={syncLowStockMutation.isPending}
            className="inline-flex items-center gap-2 rounded-2xl border border-[#C8DAC3] bg-[#E4EDE2]/70 px-4 py-2.5 text-xs font-bold text-[#3F5D3A] hover:bg-[#E4EDE2]"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', syncLowStockMutation.isPending && 'animate-spin')} />
            Sync Low-Stock Items
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={checkedCount === 0 || restockMutation.isPending}
            onClick={() => restockMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#2B302A] px-4 py-2.5 text-xs font-semibold text-white shadow-soft hover:bg-[#3a4038] disabled:opacity-45"
          >
            <PackagePlus className="h-4 w-4 text-[#A8BFA3]" />
            Restock Checked ({checkedCount})
          </motion.button>
        </div>
      </div>

      {/* Add Item Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-[22px] border border-[#E6E0D4] bg-white/95 p-5 shadow-card grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-[#2B302A] mb-1">Item Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Fresh Paneer or Oat Milk"
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2 text-sm focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-semibold text-[#2B302A] mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2 text-sm"
          >
            {PANTRY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-1">
          <label className="block text-xs font-semibold text-[#2B302A] mb-1">Qty</label>
          <input
            type="number"
            min="0.1"
            step="any"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-2.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#2B302A] mb-1">Est. Price</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            disabled={addMutation.isPending}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2B302A] py-2.5 text-sm font-semibold text-white hover:bg-[#3a4038]"
          >
            <Plus className="h-4 w-4 text-[#A8BFA3]" /> Add
          </motion.button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Active Checklist */}
        <div className="lg:col-span-8 rounded-[22px] border border-[#E6E0D4] bg-white/95 p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-[#F3F0E9] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#2B302A]">Grocery &amp; Restock Queue ({items.length})</h2>
              <p className="text-xs text-[#7B8079]">
                Estimated basket total: <span className="font-bold text-[#2B302A] tabular-nums">{formatCurrency(totalEstimate)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={copyList}
              disabled={!items.length}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#2B302A] hover:bg-[#F3F0E9] disabled:opacity-40"
            >
              <Copy className="h-3.5 w-3.5" /> Copy List
            </button>
          </div>

          {isLoading ? (
            <SkeletonCard />
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DFDAD0] bg-[#FAF9F6] p-10 text-center">
              <ShoppingCart className="mx-auto h-9 w-9 text-[#A8BFA3]" />
              <p className="mt-3 text-sm font-bold text-[#2B302A]">Your shopping queue is empty</p>
              <p className="mt-1 text-xs text-[#7B8079]">
                Add items above or tap a smart restock suggestion on the right.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <AnimatePresence mode="popLayout">
                {items.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors',
                      item.checked
                        ? 'border-[#C8DAC3] bg-[#E4EDE2]/35'
                        : 'border-[#F3F0E9] bg-[#FAF9F6] hover:bg-white',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleMutation.mutate(item)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors',
                          item.checked
                            ? 'border-[#557A4E] bg-[#557A4E] text-white'
                            : 'border-[#D5CFC2] bg-white',
                        )}
                      >
                        {item.checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={cn(
                            'text-sm font-semibold truncate',
                            item.checked ? 'text-[#7B8079] line-through' : 'text-[#2B302A]',
                          )}
                        >
                          {item.name}
                        </p>
                        <p className="text-[11px] text-[#7B8079]">
                          {item.quantity} {item.unit} · {item.category}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-bold text-[#2B302A] tabular-nums">
                        {formatCurrency(item.estimated_price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => deleteMutation.mutate(item.id)}
                        className="rounded-lg p-1.5 text-[#858A83] hover:bg-[#FBEAE7] hover:text-[#B84A39]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Auto-Restock Suggestions */}
        <div className="lg:col-span-4 rounded-[22px] border border-[#E6E0D4] bg-white/95 p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#2B302A] flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#7968B0]" />
              Smart Restock Picks
            </h3>
            <button
              type="button"
              onClick={() => navigate('/pantry')}
              className="text-xs font-semibold text-[#557A4E] hover:underline"
            >
              Pantry
            </button>
          </div>
          <p className="text-xs text-[#7B8079]">
            Suggested from your low-stock and recently consumed items.
          </p>

          <div className="space-y-2.5">
            {suggestions.length === 0 ? (
              <p className="text-xs text-[#7B8079] py-4 text-center">No new restock suggestions right now.</p>
            ) : (
              suggestions.map((sug) => (
                <motion.div
                  key={sug.source_item_id}
                  whileHover={{ x: 2 }}
                  className="rounded-2xl border border-[#F3F0E9] bg-[#FAF9F6] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#2B302A] truncate">{sug.name}</p>
                    <p className="text-[11px] text-[#7B8079]">
                      {sug.reason} · {formatCurrency(sug.estimated_price)}
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() =>
                      addMutation.mutate({
                        name: sug.name,
                        category: sug.category,
                        item_type: sug.item_type,
                        quantity: sug.quantity,
                        unit: sug.unit,
                        estimated_price: sug.estimated_price,
                        source: 'smart_suggestion',
                      })
                    }
                    className="shrink-0 rounded-xl bg-[#E4EDE2] px-2.5 py-1.5 text-xs font-bold text-[#3F5D3A] hover:bg-[#d6e4d3]"
                  >
                    + Add
                  </motion.button>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
