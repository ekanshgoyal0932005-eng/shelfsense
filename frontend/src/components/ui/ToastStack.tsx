import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

export function ToastStack() {
  const toasts = useAppStore((s) => s.toasts)
  const dismissToast = useAppStore((s) => s.dismissToast)

  return (
    <div className="fixed bottom-20 right-4 z-[60] flex flex-col gap-2 md:bottom-6 md:right-6 max-w-sm w-full pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => {
          const isErr = toast.tone === 'error'
          const Icon = isErr ? AlertCircle : toast.tone === 'lavender' ? Info : CheckCircle2
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-3.5 shadow-float',
                isErr ? 'border-[#EBB8B0]' : 'border-[#EAE6DD]',
              )}
            >
              <Icon
                className={cn(
                  'mt-0.5 h-5 w-5 shrink-0',
                  isErr ? 'text-[#B84A39]' : toast.tone === 'lavender' ? 'text-[#7968B0]' : 'text-[#6D8C67]',
                )}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#30352F]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#858A83]">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-lg p-1 text-[#858A83] hover:bg-[#F3F0E9]"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
