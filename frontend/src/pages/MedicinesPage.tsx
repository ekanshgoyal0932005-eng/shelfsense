import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  Edit3,
  MapPin,
  PackageMinus,
  Plus,
  ShieldAlert,
  Trash2,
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
  Modal,
  PageTransition,
  SkeletonCard,
  SlideDrawer,
  StaggerCard,
  StaggerGrid,
} from '@/components/ui/MotionPrimitives'
import { ProductCardBanner, getCategoryImage } from '@/components/ui/CategoryIllustration'
import { ItemFormModal } from '@/components/inventory/ItemFormModal'
import { MEDICINE_CATEGORIES, type InventoryItem } from '@/types'

export function MedicinesPage() {
  const queryClient = useQueryClient()
  const { globalSearch, pushToast } = useAppStore()
  const [category, setCategory] = useState('All')
  const [tab, setTab] = useState<'active' | 'history'>('active')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingMed, setEditingMed] = useState<InventoryItem | null>(null)
  const [confirmMed, setConfirmMed] = useState<InventoryItem | null>(null)
  const [confirmDate, setConfirmDate] = useState('')
  const [inspectedMed, setInspectedMed] = useState<InventoryItem | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['items', 'medicine', tab, category, globalSearch],
    queryFn: () => {
      const params = new URLSearchParams({ item_type: 'medicine', status: tab })
      if (category !== 'All') params.set('category', category)
      if (globalSearch.trim()) params.set('search', globalSearch.trim())
      return apiFetch<{ items: InventoryItem[] }>(`/items?${params.toString()}`)
    },
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['items'] })
    queryClient.invalidateQueries({ queryKey: ['analytics-overview'] })
    queryClient.invalidateQueries({ queryKey: ['calendar'] })
  }

  const confirmExpiryMutation = useMutation({
    mutationFn: ({ id, dateStr }: { id: string; dateStr: string }) =>
      apiFetch(`/items/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ expiry_date: dateStr, expiry_source: 'manufacturer' }),
      }),
    onSuccess: () => {
      invalidate()
      pushToast({ title: 'Manufacturer expiry confirmed' })
      setConfirmMed(null)
    },
  })

  const consumeMutation = useMutation({
    mutationFn: (item: InventoryItem) =>
      apiFetch(`/items/${item.id}/consume`, {
        method: 'POST',
        body: JSON.stringify({ quantity: item.quantity > 1 ? 1 : undefined }),
      }),
    onSuccess: (_, item) => {
      invalidate()
      pushToast({ title: `Logged usage of ${item.name}` })
    },
    onError: (err: Error) => {
      pushToast({ title: 'Blocked for safety', description: err.message, tone: 'error' })
    },
  })

  const disposeMutation = useMutation({
    mutationFn: (item: InventoryItem) => apiFetch(`/items/${item.id}/waste`, { method: 'POST' }),
    onSuccess: (_, item) => {
      invalidate()
      if (inspectedMed?.id === item.id) setInspectedMed(null)
      pushToast({ title: `Marked ${item.name} as safely disposed`, tone: 'lavender' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/items/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      invalidate()
      if (inspectedMed?.id === id) setInspectedMed(null)
      pushToast({ title: 'Medicine entry removed' })
    },
  })

  const items = data?.items ?? []
  const unconfirmedMeds = items.filter((m) => tab === 'active' && m.freshness === 'unknown')

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#30352F]">Medicine Cabinet</h1>
          <p className="mt-1 text-sm text-[#858A83]">
            Track manufacturer-printed expiry dates, stock levels, and disposal history.
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => {
            setEditingMed(null)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#30352F] px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-[#3f463e] transition-colors"
        >
          <Plus className="h-4 w-4 text-[#C7BCEB]" />
          Add Medicine
        </motion.button>
      </div>

      {/* Safety Notice */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-start gap-3 rounded-[20px] border border-[#D5CCF0] bg-gradient-to-r from-[#EFEBF9] to-white p-4"
      >
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#64539E]" />
        <div className="text-xs text-[#30352F] leading-relaxed">
          <span className="font-bold">Safety-First Tracking:</span> ShelfSense never estimates or invents medicine expiry dates and never provides dosage advice. Always verify the manufacturer&apos;s printed date on your packaging and consult a pharmacist before taking or disposing of medication.
        </div>
      </motion.div>

      {/* Unconfirmed Medicines Banner */}
      <AnimatePresence>
        {unconfirmedMeds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-[20px] border border-[#F4C7B8] bg-[#FCECE6]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-[#9F4B32] shrink-0" />
              <div>
                <p className="text-sm font-bold text-[#30352F]">
                  {unconfirmedMeds.length} medicine(s) need manufacturer expiry confirmation
                </p>
                <p className="text-xs text-[#858A83]">
                  {unconfirmedMeds.map((m) => m.name).join(', ')}
                </p>
              </div>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                setConfirmMed(unconfirmedMeds[0])
                setConfirmDate('')
              }}
              className="shrink-0 rounded-xl bg-white border border-[#F4C7B8] px-3.5 py-2 text-xs font-bold text-[#9F4B32] hover:bg-[#FCECE6]"
            >
              Confirm Printed Date
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs & Category Pills */}
      <div className="rounded-[20px] border border-[#EAE6DD] bg-white p-4 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[#F3F0E9] p-1">
            {(['active', 'history'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  'relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  tab === t ? 'text-[#30352F]' : 'text-[#858A83]',
                )}
              >
                {tab === t && (
                  <motion.span
                    layoutId="med-tab-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="absolute inset-0 rounded-lg bg-white shadow-sm"
                  />
                )}
                <span className="relative z-10">{t === 'active' ? 'Active Cabinet' : 'Medicine History'}</span>
              </button>
            ))}
          </div>
          <span className="text-xs text-[#858A83]">{items.length} item(s)</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...MEDICINE_CATEGORIES].map((cat) => {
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
                    layoutId="med-cat-pill"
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

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonCard key={i} className="h-72" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-[#DFDAD0] bg-white p-12 text-center">
          <p className="text-base font-bold text-[#30352F]">No medicine records found</p>
          <p className="mt-1 text-sm text-[#858A83]">Add a medicine or scan a pharmacy receipt to track expiry dates.</p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <AnimatePresence mode="popLayout">
            {items.map((med) => {
              const style = getFreshnessStyle(med.freshness)
              const isExpired = med.freshness === 'expired'
              const isUnknown = med.freshness === 'unknown'

              return (
                <StaggerCard
                  key={med.id}
                  onClick={() => setInspectedMed(med)}
                  className="cursor-pointer rounded-[20px] border border-[#EAE6DD] bg-white shadow-card hover:shadow-soft transition-shadow flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    <ProductCardBanner
                      name={med.name}
                      category={med.category}
                      itemType="medicine"
                      badge={
                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm shadow-sm',
                            style.bg,
                            style.text,
                            style.border,
                          )}
                        >
                          {tab === 'active' ? style.label : med.status}
                        </span>
                      }
                    />

                    <div className="p-5 pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#30352F] truncate">{med.name}</h3>
                          <p className="mt-0.5 text-xs text-[#858A83]">
                            {med.category}
                            {med.dosage_info ? ` · ${med.dosage_info}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-extrabold text-[#30352F]">
                          {formatCurrency(med.price)}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#FAF9F6] p-3 text-xs">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-[#858A83]">Stock</p>
                          <p className="mt-0.5 font-bold text-[#30352F]">
                            {med.quantity} {med.unit}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-[#858A83]">Purchased</p>
                          <p className="mt-0.5 font-semibold text-[#30352F]">{formatDate(med.purchase_date)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-[#858A83]">Mfr. Expiry</p>
                          <p className={cn('mt-0.5 font-bold', isUnknown ? 'text-[#5A4B8C]' : 'text-[#30352F]')}>
                            {med.expiry_date ? formatDate(med.expiry_date) : 'Unknown'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {med.is_low_stock && tab === 'active' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF6E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#7F6717]">
                            <PackageMinus className="h-3 w-3" /> Low stock reminder
                          </span>
                        )}
                        <span className={cn('text-xs font-semibold', style.text)}>
                          {isUnknown
                            ? 'Awaiting manufacturer printed expiry date'
                            : formatDaysRemaining(med.days_remaining)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-[#F3F0E9] bg-[#FAF9F6]/50"
                  >
                    {tab === 'active' ? (
                      <div className="flex items-center gap-1.5">
                        {isUnknown && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              setConfirmMed(med)
                              setConfirmDate('')
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#EFEBF9] px-3 py-1.5 text-xs font-semibold text-[#5A4B8C] hover:bg-[#e4dcf7]"
                          >
                            <CalendarCheck className="h-3.5 w-3.5" /> Confirm Date
                          </motion.button>
                        )}
                        {!isExpired ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => consumeMutation.mutate(med)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#E4EDE2] px-3 py-1.5 text-xs font-semibold text-[#3F5D3A] hover:bg-[#d6e4d3]"
                          >
                            <Check className="h-3.5 w-3.5" /> Log Used (1)
                          </motion.button>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#9C3527]">
                            Do not consume — expired
                          </span>
                        )}
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => disposeMutation.mutate(med)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#FCECE6] px-2.5 py-1.5 text-xs font-semibold text-[#9F4B32] hover:bg-[#f7ddd4]"
                        >
                          Dispose
                        </motion.button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#858A83]">
                        Logged {formatDate(med.resolved_at)}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${med.name}`}
                        onClick={() => {
                          setEditingMed(med)
                          setModalOpen(true)
                        }}
                        className="rounded-xl p-1.5 text-[#858A83] hover:bg-white hover:text-[#30352F]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${med.name}`}
                        onClick={() => deleteMutation.mutate(med.id)}
                        className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#FBEAE7] hover:text-[#B84A39]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </StaggerCard>
              )
            })}
          </AnimatePresence>
        </StaggerGrid>
      )}

      {/* Slide-Over Medicine Inspector */}
      <SlideDrawer
        open={!!inspectedMed}
        onClose={() => setInspectedMed(null)}
        title={inspectedMed?.name || ''}
        subtitle={inspectedMed ? `${inspectedMed.category} · ${inspectedMed.dosage_info || 'Label info unset'}` : ''}
      >
        {inspectedMed && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-[#EAE6DD]">
              <img
                src={getCategoryImage(inspectedMed.category, 'medicine')}
                alt={inspectedMed.name}
                className="h-44 w-full object-cover"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-[#EAE6DD] p-3">
                <span className="text-[10px] font-bold uppercase text-[#858A83] flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Cabinet Location
                </span>
                <p className="mt-1 font-semibold text-[#30352F]">
                  {inspectedMed.storage_location || 'Medicine Cabinet'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#EAE6DD] p-3">
                <span className="text-[10px] font-bold uppercase text-[#858A83]">Manufacturer Expiry</span>
                <p className="mt-1 font-semibold text-[#30352F]">
                  {inspectedMed.expiry_date ? formatDate(inspectedMed.expiry_date) : 'Unknown'}
                </p>
              </div>
            </div>
            {inspectedMed.notes && (
              <div className="rounded-2xl bg-[#EFEBF9]/60 p-3.5 text-xs text-[#30352F]">{inspectedMed.notes}</div>
            )}
          </div>
        )}
      </SlideDrawer>

      <ItemFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        itemType="medicine"
        editingItem={editingMed}
      />

      <Modal
        open={!!confirmMed}
        onClose={() => setConfirmMed(null)}
        title="Confirm Manufacturer Expiry Date"
        subtitle={confirmMed ? `Check the printed EXP date on ${confirmMed.name}` : ''}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (confirmMed && confirmDate) {
              confirmExpiryMutation.mutate({ id: confirmMed.id, dateStr: confirmDate })
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">
              Printed Manufacturer Expiry Date *
            </label>
            <input
              type="date"
              required
              value={confirmDate}
              onChange={(e) => setConfirmDate(e.target.value)}
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmMed(null)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-[#858A83] hover:bg-[#F3F0E9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={confirmExpiryMutation.isPending}
              className="rounded-xl bg-[#30352F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3f463e]"
            >
              Save Confirmed Date
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  )
}
