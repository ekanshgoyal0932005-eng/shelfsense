import React, { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Barcode, Loader2 } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { useAppStore } from '@/store/useAppStore'
import { Modal } from '@/components/ui/MotionPrimitives'
import { MEDICINE_CATEGORIES, PANTRY_CATEGORIES, type InventoryItem, type ItemType } from '@/types'

interface ItemFormModalProps {
  open: boolean
  onClose: () => void
  itemType: ItemType
  editingItem?: InventoryItem | null
}

export function ItemFormModal({ open, onClose, itemType, editingItem }: ItemFormModalProps) {
  const queryClient = useQueryClient()
  const pushToast = useAppStore((s) => s.pushToast)
  const categories = itemType === 'medicine' ? MEDICINE_CATEGORIES : PANTRY_CATEGORIES
  const todayIso = new Date().toISOString().slice(0, 10)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<string>(categories[0])
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState(itemType === 'medicine' ? 'tablets' : 'unit')
  const [price, setPrice] = useState('0.00')
  const [purchaseDate, setPurchaseDate] = useState(todayIso)
  const [expiryDate, setExpiryDate] = useState('')
  const [unknownExpiry, setUnknownExpiry] = useState(false)
  const [dosageInfo, setDosageInfo] = useState('')
  const [lowStockThreshold, setLowStockThreshold] = useState(itemType === 'medicine' ? '5' : '1')
  const [storageLocation, setStorageLocation] = useState('')
  const [notes, setNotes] = useState('')
  const [barcode, setBarcode] = useState('')
  const [barcodeLoading, setBarcodeLoading] = useState(false)
  const [error, setError] = useState('')

  const handleBarcodeLookup = async () => {
    const clean = barcode.replace(/\D/g, '')
    if (clean.length < 6) {
      setError('Enter at least 6 digits for a product barcode.')
      return
    }
    setError('')
    setBarcodeLoading(true)
    try {
      const res = await apiFetch<{
        found: boolean
        name?: string
        category?: string
        unit?: string
        expiry_hint?: string
        error?: string
      }>(`/items/barcode/${clean}`)
      if (!res.found || !res.name) {
        setError(res.error || 'Product not found for that barcode.')
        return
      }
      setName(res.name)
      if (res.category && categories.includes(res.category as never)) {
        setCategory(res.category)
      }
      if (res.unit) setUnit(res.unit)
      pushToast({ title: `Found ${res.name}`, description: 'Prefilled from OpenFoodFacts.' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Barcode lookup failed.')
    } finally {
      setBarcodeLoading(false)
    }
  }

  useEffect(() => {
    if (!open) return
    setError('')
    if (editingItem) {
      setName(editingItem.name)
      setCategory(editingItem.category)
      setQuantity(String(editingItem.quantity))
      setUnit(editingItem.unit)
      setPrice(String(editingItem.price ?? 0))
      setPurchaseDate(editingItem.purchase_date.slice(0, 10))
      setExpiryDate(editingItem.expiry_date ? editingItem.expiry_date.slice(0, 10) : '')
      setUnknownExpiry(itemType === 'medicine' && !editingItem.expiry_date)
      setDosageInfo(editingItem.dosage_info || '')
      setLowStockThreshold(String(editingItem.low_stock_threshold ?? 1))
      setStorageLocation(editingItem.storage_location || '')
      setNotes(editingItem.notes || '')
    } else {
      setName('')
      setCategory(categories[0])
      setQuantity('1')
      setUnit(itemType === 'medicine' ? 'tablets' : 'unit')
      setPrice('')
      setPurchaseDate(todayIso)
      setExpiryDate('')
      setUnknownExpiry(false)
      setDosageInfo('')
      setLowStockThreshold(itemType === 'medicine' ? '5' : '1')
      setStorageLocation(itemType === 'medicine' ? 'Medicine Cabinet' : 'Fridge / Pantry')
      setNotes('')
    }
  }, [open, editingItem, itemType, todayIso])

  const mutation = useMutation({
    mutationFn: async () => {
      const parsedQty = Math.max(0.1, Number(quantity) || 1)
      const parsedPrice = Math.max(0, Number(price) || 0)
      const parsedLow = Math.max(0, Number(lowStockThreshold) || 1)

      const effectiveExpiry = unknownExpiry ? null : expiryDate.trim() || null
      const payload = {
        name: name.trim(),
        item_type: itemType,
        category,
        quantity: parsedQty,
        unit: unit.trim() || 'unit',
        price: parsedPrice,
        purchase_date: purchaseDate,
        expiry_date: effectiveExpiry,
        expiry_source:
          itemType === 'medicine'
            ? effectiveExpiry
              ? 'manufacturer'
              : 'unknown'
            : effectiveExpiry
              ? 'manual'
              : 'estimated',
        dosage_info: itemType === 'medicine' ? dosageInfo.trim() || null : null,
        low_stock_threshold: parsedLow,
        storage_location: storageLocation.trim() || null,
        notes: notes.trim() || null,
      }

      if (editingItem) {
        return apiFetch(`/items/${editingItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      }
      return apiFetch('/items', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] })
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] })
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      pushToast({
        title: editingItem ? 'Item updated' : 'Added to inventory',
        description: `${name.trim()} saved successfully.`,
      })
      onClose()
    },
    onError: (err: Error) => setError(err.message),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Please enter a product name.')
      return
    }
    mutation.mutate()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingItem ? `Edit ${itemType === 'medicine' ? 'Medicine' : 'Pantry Item'}` : `Add ${itemType === 'medicine' ? 'Medicine' : 'Pantry Item'}`}
      subtitle={
        itemType === 'medicine'
          ? 'Enter the manufacturer-printed expiry date from the packaging.'
          : 'Leave expiry blank to auto-estimate from category shelf-life rules.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editingItem && (
          <div className="rounded-2xl border border-[#EAE6DD] bg-[#FAF9F6] p-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#858A83] mb-1.5">
              Quick Barcode Lookup (OpenFoodFacts)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Barcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858A83]" />
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Enter EAN/UPC barcode (e.g. 8901058851762)"
                  className="w-full rounded-xl border border-[#EAE6DD] bg-white py-2 pl-9 pr-3 text-xs text-[#30352F] focus:border-[#A8BFA3] focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={barcodeLoading}
                onClick={handleBarcodeLookup}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E4EDE2] px-3.5 py-2 text-xs font-bold text-[#3F5D3A] hover:bg-[#d6e4d3] disabled:opacity-50"
              >
                {barcodeLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Lookup
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FBEAE7] px-3.5 py-2.5 text-xs font-medium text-[#9C3527]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Product Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={itemType === 'medicine' ? 'e.g., Ibuprofen Tablets' : 'e.g., Organic Baby Spinach'}
            className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Price (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Quantity</label>
            <input
              type="number"
              step="any"
              min="0.01"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Unit</label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="unit / pack"
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Low Alert At</label>
            <input
              type="number"
              min="0"
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {itemType === 'medicine' && (
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">
              Strength / Label Info (For reference only)
            </label>
            <input
              type="text"
              value={dosageInfo}
              onChange={(e) => setDosageInfo(e.target.value)}
              placeholder="e.g., 200mg coated tablets"
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Purchase Date</label>
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">
              {itemType === 'medicine' ? 'Manufacturer Expiry Date' : 'Expiry Date (Optional)'}
            </label>
            <input
              type="date"
              disabled={unknownExpiry}
              value={unknownExpiry ? '' : expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] disabled:opacity-50 focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {itemType === 'medicine' && (
          <label className="flex items-center gap-2 text-xs text-[#5A4B8C] bg-[#EFEBF9]/70 rounded-xl px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={unknownExpiry}
              onChange={(e) => setUnknownExpiry(e.target.checked)}
              className="rounded border-[#C7BCEB] accent-[#7968B0]"
            />
            Manufacturer expiry date unavailable right now (mark as Unknown for later confirmation)
          </label>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Storage Location</label>
            <input
              type="text"
              value={storageLocation}
              onChange={(e) => setStorageLocation(e.target.value)}
              placeholder="e.g., Crisper Drawer"
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#30352F] mb-1.5">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional storage note"
              className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#30352F] focus:border-[#A8BFA3] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F3F0E9]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[#858A83] hover:bg-[#F3F0E9] hover:text-[#30352F]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-xl bg-[#30352F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3f463e] disabled:opacity-60 transition-colors"
          >
            {mutation.isPending ? 'Saving...' : editingItem ? 'Save Changes' : 'Add Item'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
