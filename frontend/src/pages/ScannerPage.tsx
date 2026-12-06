import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Receipt,
  ScanLine,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { createWorker } from 'tesseract.js'
import { apiFetch } from '@/lib/api'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import { AnimatedProgress, PageTransition } from '@/components/ui/MotionPrimitives'
import {
  MEDICINE_CATEGORIES,
  PANTRY_CATEGORIES,
  type ExtractedReceiptItem,
  type ReceiptRecord,
  type ReceiptScanResponse,
} from '@/types'

const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

export function ScannerPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const pushToast = useAppStore((s) => s.pushToast)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const [dragActive, setDragActive] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [scanPhase, setScanPhase] = useState<'idle' | 'uploading' | 'ocr' | 'review' | 'error' | 'success'>('idle')
  const [progress, setProgress] = useState(0)
  const [statusLabel, setStatusLabel] = useState('')
  const [scanResult, setScanResult] = useState<ReceiptScanResponse | null>(null)

  // Editable review state
  const [merchant, setMerchant] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10))
  const [totalAmount, setTotalAmount] = useState(0)
  const [reviewItems, setReviewItems] = useState<ExtractedReceiptItem[]>([])
  const [committedCount, setCommittedCount] = useState(0)

  const { data: receiptsHistory } = useQuery({
    queryKey: ['receipts'],
    queryFn: () => apiFetch<{ receipts: ReceiptRecord[] }>('/receipts'),
  })

  const { data: healthInfo } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<{ external_ocr_configured: boolean; ocr_provider: string }>('/health'),
  })

  const applyScanResponse = (res: ReceiptScanResponse) => {
    setScanResult(res)
    if (!res.success) {
      setScanPhase('error')
      return
    }
    setMerchant(res.merchant || 'Local Market')
    setPurchaseDate(res.purchase_date || new Date().toISOString().slice(0, 10))
    setTotalAmount(res.total_amount || 0)
    setReviewItems(res.items)
    setScanPhase('review')
  }

  const processFile = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop() || ''
    const validExt = ['jpg', 'jpeg', 'png', 'webp', 'pdf'].includes(ext)
    if (!validExt && !ACCEPTED_MIME.includes(file.type)) {
      pushToast({
        title: 'Unsupported file type',
        description: 'Please upload a JPG, PNG, WEBP image or PDF receipt.',
        tone: 'error',
      })
      return
    }

    setSelectedFile(file)
    setScanResult(null)
    if (file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      setPreviewUrl(URL.createObjectURL(file))
    } else {
      setPreviewUrl(null)
    }

    setScanPhase('uploading')
    setProgress(18)
    setStatusLabel('Preparing receipt...')

    try {
      const isPdf = ext === 'pdf' || file.type === 'application/pdf'
      if (isPdf || healthInfo?.external_ocr_configured) {
        setScanPhase('ocr')
        setProgress(55)
        setStatusLabel(isPdf ? 'Extracting text from PDF...' : 'Running backend OCR...')
        const formData = new FormData()
        formData.append('file', file)
        const res = await apiFetch<ReceiptScanResponse>('/receipts/scan', {
          method: 'POST',
          body: formData,
        })
        setProgress(100)
        applyScanResponse(res)
        return
      }

      // Real client-side OCR via Tesseract.js for JPG/PNG/WEBP
      setScanPhase('ocr')
      setStatusLabel('Initializing Tesseract OCR engine...')
      setProgress(25)

      const worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.round(35 + m.progress * 55))
            setStatusLabel(`Reading receipt text (${Math.round(m.progress * 100)}%)...`)
          }
        },
      })

      const {
        data: { text },
      } = await worker.recognize(file)
      await worker.terminate()

      setProgress(94)
      setStatusLabel('Parsing items & estimating shelf-life...')

      const parsed = await apiFetch<ReceiptScanResponse>('/receipts/parse-text', {
        method: 'POST',
        body: JSON.stringify({
          raw_text: text,
          filename: file.name,
          provider: 'tesseract-ocr',
        }),
      })
      setProgress(100)
      applyScanResponse(parsed)
    } catch (err) {
      setScanPhase('error')
      setScanResult({
        success: false,
        provider: 'ocr',
        is_sample: false,
        merchant: null,
        merchant_detected: false,
        purchase_date: null,
        purchase_date_detected: false,
        total_amount: null,
        total_detected: false,
        raw_text: '',
        items: [],
        warnings: [],
        error: err instanceof Error ? err.message : 'Receipt OCR failed unexpectedly.',
      })
    }
  }

  const loadSample = async (sampleId: 'trader_joes' | 'pharmacy_care') => {
    setSelectedFile(null)
    setPreviewUrl(null)
    setScanPhase('ocr')
    setProgress(45)
    setStatusLabel('Loading sample receipt...')
    try {
      const res = await apiFetch<ReceiptScanResponse>(`/receipts/sample/${sampleId}`)
      setProgress(100)
      applyScanResponse(res)
    } catch (err) {
      setScanPhase('error')
      pushToast({
        title: 'Could not load sample receipt',
        description: err instanceof Error ? err.message : 'Unknown error',
        tone: 'error',
      })
    }
  }

  const commitMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ added_count: number }>('/receipts/commit', {
        method: 'POST',
        body: JSON.stringify({
          merchant: merchant.trim() || 'Local Market',
          purchase_date: purchaseDate,
          total_amount: Number(totalAmount) || reviewItems.reduce((acc, i) => acc + i.price * i.quantity, 0),
          provider: scanResult?.provider || 'local',
          is_sample: Boolean(scanResult?.is_sample),
          items: reviewItems.map((it) => ({
            name: it.name,
            item_type: it.item_type,
            category: it.category,
            quantity: Number(it.quantity) || 1,
            unit: it.unit || 'unit',
            price: Number(it.price) || 0,
            purchase_date: purchaseDate,
            expiry_date: it.estimated_expiry_date || null,
            expiry_source:
              it.item_type === 'medicine'
                ? it.estimated_expiry_date
                  ? 'manufacturer'
                  : 'unknown'
                : it.expiry_source,
            dosage_info: it.dosage_info || null,
            low_stock_threshold: it.item_type === 'medicine' ? 5 : 1,
            merchant: merchant.trim() || 'Local Market',
          })),
        }),
      }),
    onSuccess: (res) => {
      setCommittedCount(res.added_count)
      setScanPhase('success')
      queryClient.invalidateQueries({ queryKey: ['items'] })
      queryClient.invalidateQueries({ queryKey: ['receipts'] })
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] })
      queryClient.invalidateQueries({ queryKey: ['calendar'] })
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      pushToast({
        title: `Added ${res.added_count} items to inventory`,
        description: `Receipt from ${merchant} saved.`,
      })
    },
    onError: (err: Error) => {
      pushToast({ title: 'Could not save receipt', description: err.message, tone: 'error' })
    },
  })

  const updateRow = (tempId: string, patch: Partial<ExtractedReceiptItem>) => {
    setReviewItems((prev) =>
      prev.map((row) => {
        if (row.temp_id !== tempId) return row
        const next = { ...row, ...patch }
        if (patch.item_type && patch.item_type !== row.item_type) {
          next.category = patch.item_type === 'medicine' ? 'Pain & Fever' : 'Other'
          if (patch.item_type === 'medicine') {
            next.estimated_expiry_date = null
            next.expiry_source = 'unknown'
          }
        }
        return next
      }),
    )
  }

  const addBlankRow = () => {
    setReviewItems((prev) => [
      ...prev,
      {
        temp_id: `manual-${Date.now().toString(36)}`,
        name: 'New Item',
        quantity: 1,
        unit: 'unit',
        price: 0,
        item_type: 'pantry',
        category: 'Other',
        estimated_expiry_date: null,
        expiry_source: 'estimated',
        expiry_reason: 'Manual addition',
        confidence: 1,
        name_detected: false,
        price_detected: false,
      },
    ])
  }

  const resetScanner = () => {
    setScanPhase('idle')
    setSelectedFile(null)
    setPreviewUrl(null)
    setScanResult(null)
    setReviewItems([])
    setProgress(0)
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#30352F]">Receipt Scanner</h1>
          <p className="mt-1 text-sm text-[#858A83]">
            Upload grocery or pharmacy receipts to extract items with OCR and estimate freshness automatically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadSample('trader_joes')}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[#C8DAC3] bg-[#E4EDE2]/70 px-3.5 py-2 text-xs font-semibold text-[#3F5D3A] hover:bg-[#E4EDE2] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Try Sample Grocery Receipt
          </button>
          <button
            type="button"
            onClick={() => loadSample('pharmacy_care')}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[#D5CCF0] bg-[#EFEBF9]/70 px-3.5 py-2 text-xs font-semibold text-[#5A4B8C] hover:bg-[#EFEBF9] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Try Sample Pharmacy Receipt
          </button>
        </div>
      </div>

      {/* Upload Zone */}
      {(scanPhase === 'idle' || scanPhase === 'uploading' || scanPhase === 'ocr' || scanPhase === 'error') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <motion.div
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragActive(false)
              const f = e.dataTransfer.files?.[0]
              if (f) processFile(f)
            }}
            animate={{
              scale: dragActive ? 1.01 : 1,
              borderColor: dragActive ? '#6D8C67' : '#DFDAD0',
            }}
            className={cn(
              'lg:col-span-7 rounded-[22px] border-2 border-dashed bg-white p-8 text-center shadow-card transition-colors flex flex-col items-center justify-center min-h-[320px]',
              dragActive && 'bg-[#E4EDE2]/30',
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) processFile(f)
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) processFile(f)
              }}
            />

            {scanPhase === 'uploading' || scanPhase === 'ocr' ? (
              <div className="w-full max-w-sm space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E4EDE2] text-[#557A4E]">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
                <div>
                  <p className="text-base font-bold text-[#30352F]">{statusLabel}</p>
                  <p className="mt-1 text-xs text-[#858A83]">
                    Separating detected receipt fields from category shelf-life estimates
                  </p>
                </div>
                <AnimatedProgress value={progress} max={100} height="h-2.5" />
                <p className="text-xs font-semibold text-[#557A4E]">{progress}%</p>
              </div>
            ) : (
              <>
                <motion.div
                  animate={{ y: dragActive ? -4 : 0 }}
                  className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#F3F0E9] text-[#557A4E]"
                >
                  <UploadCloud className="h-8 w-8" />
                </motion.div>
                <h2 className="mt-4 text-lg font-bold text-[#30352F]">
                  Drag & drop your receipt here
                </h2>
                <p className="mt-1 text-sm text-[#858A83] max-w-md">
                  Supports JPG, PNG, WEBP images and text-based PDFs. Built-in OCR reads receipt lines locally in your browser or via your configured OCR API.
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[#30352F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3f463e]"
                  >
                    <FileText className="h-4 w-4 text-[#A8BFA3]" />
                    Browse Files
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-2xl border border-[#EAE6DD] bg-[#FAF9F6] px-5 py-2.5 text-sm font-semibold text-[#30352F] hover:bg-[#F3F0E9]"
                  >
                    <Camera className="h-4 w-4 text-[#7968B0]" />
                    Take Photo
                  </motion.button>
                </div>
              </>
            )}
          </motion.div>

          {/* Preview / Honest OCR Status Panel */}
          <div className="lg:col-span-5 rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#30352F]">Receipt Preview & OCR Engine</h3>
              <p className="mt-0.5 text-xs text-[#858A83]">
                {healthInfo?.external_ocr_configured
                  ? `Connected provider: ${healthInfo.ocr_provider}`
                  : 'Local Tesseract.js (Images) + PyPDF (PDF) · Modular API ready'}
              </p>

              {previewUrl ? (
                <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#EAE6DD] bg-[#FAF9F6] max-h-64 flex items-center justify-center">
                  <img src={previewUrl} alt="Uploaded receipt preview" className="max-h-64 object-contain" />
                  {(scanPhase === 'uploading' || scanPhase === 'ocr') && (
                    <motion.div
                      initial={{ top: '0%' }}
                      animate={{ top: ['0%', '92%', '0%'] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute inset-x-0 h-1 bg-[#6D8C67] shadow-[0_0_12px_#6D8C67]"
                    />
                  )}
                </div>
              ) : selectedFile ? (
                <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#FAF9F6] p-4 border border-[#EAE6DD]">
                  <FileText className="h-8 w-8 text-[#557A4E]" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#30352F] truncate">{selectedFile.name}</p>
                    <p className="text-xs text-[#858A83]">{Math.round(selectedFile.size / 1024)} KB</p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl bg-[#FAF9F6] p-6 text-center border border-[#F3F0E9]">
                  <ScanLine className="mx-auto h-8 w-8 text-[#A8BFA3]" />
                  <p className="mt-2 text-xs text-[#858A83]">
                    No file selected yet. Upload a receipt or click a sample receipt button above.
                  </p>
                </div>
              )}

              {scanPhase === 'error' && scanResult && (
                <div className="mt-4 rounded-2xl border border-[#EBB8B0] bg-[#FBEAE7] p-4 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-[#9C3527] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-[#9C3527]">OCR Extraction Incomplete</p>
                      <p className="mt-0.5 text-xs text-[#7D2B20]">{scanResult.error}</p>
                    </div>
                  </div>
                  {scanResult.raw_text && (
                    <details className="text-[11px] text-[#7D2B20]">
                      <summary className="cursor-pointer font-semibold">Inspect raw OCR text</summary>
                      <pre className="mt-1 max-h-24 overflow-auto rounded-lg bg-white/70 p-2 whitespace-pre-wrap">
                        {scanResult.raw_text}
                      </pre>
                    </details>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Editable Review Table */}
      <AnimatePresence>
        {scanPhase === 'review' && scanResult && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F3F0E9]">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-[#30352F]">Review Extracted Items</h2>
                  <span className="rounded-full bg-[#EFEBF9] px-2.5 py-0.5 text-[11px] font-semibold text-[#5A4B8C]">
                    {scanResult.is_sample ? 'Sample Demo' : `OCR: ${scanResult.provider}`}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#858A83]">
                  Detected fields from your receipt are labeled separately from category shelf-life estimates.
                </p>
              </div>
              <button
                type="button"
                onClick={resetScanner}
                className="text-xs font-semibold text-[#858A83] hover:text-[#30352F]"
              >
                Scan Another File
              </button>
            </div>

            {scanResult.warnings.length > 0 && (
              <div className="rounded-2xl border border-[#EFE0A5] bg-[#FBF6E2] p-3.5 space-y-1">
                {scanResult.warnings.map((w, idx) => (
                  <p key={idx} className="text-xs font-medium text-[#7F6717]">
                    • {w}
                  </p>
                ))}
              </div>
            )}

            {/* Receipt Header Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#30352F]">Merchant</label>
                  <span className="text-[10px] font-semibold text-[#557A4E]">
                    {scanResult.merchant_detected ? 'Detected' : 'Estimated'}
                  </span>
                </div>
                <input
                  type="text"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2 text-sm font-medium text-[#30352F]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#30352F]">Purchase Date</label>
                  <span className="text-[10px] font-semibold text-[#557A4E]">
                    {scanResult.purchase_date_detected ? 'Detected' : 'Estimated'}
                  </span>
                </div>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2 text-sm font-medium text-[#30352F]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#30352F]">Total Amount (₹)</label>
                  <span className="text-[10px] font-semibold text-[#557A4E]">
                    {scanResult.total_detected ? 'Detected' : 'Calculated'}
                  </span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3 py-2 text-sm font-medium text-[#30352F]"
                />
              </div>
            </div>

            {/* Editable Table */}
            <div className="overflow-x-auto rounded-2xl border border-[#EAE6DD]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[11px] font-bold uppercase tracking-wider text-[#858A83]">
                  <tr>
                    <th className="py-3 px-3">Item Name</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3 w-20">Qty</th>
                    <th className="py-3 px-3 w-24">Price (₹)</th>
                    <th className="py-3 px-3">Expiry Date</th>
                    <th className="py-3 px-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F0E9]">
                  {reviewItems.map((row) => {
                    const cats = row.item_type === 'medicine' ? MEDICINE_CATEGORIES : PANTRY_CATEGORIES
                    return (
                      <tr key={row.temp_id} className="hover:bg-[#FAF9F6]/60">
                        <td className="py-2.5 px-3 min-w-[180px]">
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) => updateRow(row.temp_id, { name: e.target.value })}
                            className="w-full rounded-lg border border-[#EAE6DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#30352F]"
                          />
                          <span className="mt-0.5 block text-[10px] text-[#858A83]">
                            {row.name_detected ? 'Detected from receipt' : 'Manual entry'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={row.item_type}
                            onChange={(e) =>
                              updateRow(row.temp_id, { item_type: e.target.value as 'pantry' | 'medicine' })
                            }
                            className="rounded-lg border border-[#EAE6DD] bg-white px-2 py-1.5 text-xs font-medium"
                          >
                            <option value="pantry">Pantry</option>
                            <option value="medicine">Medicine</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={row.category}
                            onChange={(e) => updateRow(row.temp_id, { category: e.target.value })}
                            className="rounded-lg border border-[#EAE6DD] bg-white px-2 py-1.5 text-xs font-medium"
                          >
                            {cats.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={row.quantity}
                            onChange={(e) => updateRow(row.temp_id, { quantity: Number(e.target.value) })}
                            className="w-16 rounded-lg border border-[#EAE6DD] bg-white px-2 py-1.5 text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.price}
                            onChange={(e) => updateRow(row.temp_id, { price: Number(e.target.value) })}
                            className="w-20 rounded-lg border border-[#EAE6DD] bg-white px-2 py-1.5 text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3 min-w-[160px]">
                          <input
                            type="date"
                            value={row.estimated_expiry_date || ''}
                            onChange={(e) =>
                              updateRow(row.temp_id, {
                                estimated_expiry_date: e.target.value || null,
                                expiry_source: row.item_type === 'medicine' ? 'manufacturer' : 'detected',
                              })
                            }
                            className="w-full rounded-lg border border-[#EAE6DD] bg-white px-2 py-1.5 text-xs"
                          />
                          <span
                            className={cn(
                              'mt-0.5 block text-[10px] font-semibold',
                              row.item_type === 'medicine' && !row.estimated_expiry_date
                                ? 'text-[#5A4B8C]'
                                : row.expiry_source === 'estimated'
                                  ? 'text-[#A68B2E]'
                                  : 'text-[#557A4E]',
                            )}
                          >
                            {row.item_type === 'medicine' && !row.estimated_expiry_date
                              ? 'Unknown — confirm printed date'
                              : row.expiry_source === 'estimated'
                                ? 'Estimated by category rule'
                                : 'Confirmed date'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setReviewItems((prev) => prev.filter((r) => r.temp_id !== row.temp_id))
                            }
                            className="rounded-lg p-1.5 text-[#858A83] hover:bg-[#FBEAE7] hover:text-[#B84A39]"
                            aria-label={`Remove ${row.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={addBlankRow}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6DD] bg-[#FAF9F6] px-3.5 py-2 text-xs font-semibold text-[#30352F] hover:bg-[#F3F0E9]"
              >
                <Plus className="h-4 w-4" /> Add Missing Item
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={reviewItems.length === 0 || commitMutation.isPending}
                onClick={() => commitMutation.mutate()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#30352F] px-6 py-3 text-sm font-semibold text-white shadow-soft hover:bg-[#3f463e] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4 text-[#A8BFA3]" />
                {commitMutation.isPending
                  ? 'Saving to Inventory...'
                  : `Confirm & Add ${reviewItems.length} Item(s)`}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success State */}
      {scanPhase === 'success' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-[22px] border border-[#C8DAC3] bg-gradient-to-br from-[#E4EDE2] to-white p-10 text-center shadow-card"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#6D8C67] text-white shadow-soft"
          >
            <CheckCircle2 className="h-9 w-9" />
          </motion.div>
          <h2 className="mt-4 text-xl font-extrabold text-[#30352F]">
            Receipt Saved! {committedCount} Item(s) Added
          </h2>
          <p className="mt-1 text-sm text-[#5C615A]">
            Your pantry and expiry reminders have been updated from {merchant}.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/pantry')}
              className="rounded-2xl bg-[#30352F] px-5 py-2.5 text-sm font-semibold text-white"
            >
              View My Pantry
            </button>
            <button
              type="button"
              onClick={resetScanner}
              className="rounded-2xl border border-[#EAE6DD] bg-white px-5 py-2.5 text-sm font-semibold text-[#30352F]"
            >
              Scan Another Receipt
            </button>
          </div>
        </motion.div>
      )}

      {/* Receipt History */}
      <div className="rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-card">
        <h2 className="text-base font-bold text-[#30352F]">Recent Scanned Receipts</h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {(receiptsHistory?.receipts ?? []).map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-[#F3F0E9] bg-[#FAF9F6] p-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#EAE6DD] text-[#557A4E]">
                  <Receipt className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#30352F] truncate">{r.merchant}</p>
                  <p className="text-xs text-[#858A83]">
                    {formatDate(r.purchase_date)} · {r.item_count} items
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold text-[#30352F]">{formatCurrency(r.total_amount)}</span>
            </div>
          ))}
        </div>
      </div>
    </PageTransition>
  )
}
