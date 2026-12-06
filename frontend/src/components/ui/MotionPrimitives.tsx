import React, { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const springGentle = { type: 'spring' as const, stiffness: 320, damping: 28, mass: 0.9 }
export const easeSmooth = [0.22, 1, 0.36, 1] as const

export function PageTransition({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: easeSmooth }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.055,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerCard({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.32, ease: easeSmooth } },
      }}
      whileHover={onClick ? { y: -2, transition: { duration: 0.18 } } : undefined}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedProgress({
  value,
  max = 100,
  barClassName = 'bg-[#A8BFA3]',
  trackClassName = 'bg-[#F3F0E9]',
  height = 'h-2',
}: {
  value: number
  max?: number
  barClassName?: string
  trackClassName?: string
  height?: string
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div className={cn('w-full overflow-hidden rounded-full', height, trackClassName)}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.7, ease: easeSmooth }}
        className={cn('h-full rounded-full', barClassName)}
      />
    </div>
  )
}

export function CircularRing({
  value,
  max,
  size = 96,
  strokeWidth = 9,
  color = '#A8BFA3',
  trackColor = '#F3F0E9',
  label,
  sublabel,
}: {
  value: number
  max: number
  size?: number
  strokeWidth?: number
  color?: string
  trackColor?: string
  label: string
  sublabel?: string
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const offset = circumference * (1 - pct)

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.85, ease: easeSmooth }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold text-[#30352F] leading-none">{label}</span>
        {sublabel && <span className="mt-0.5 text-[11px] font-medium text-[#858A83]">{sublabel}</span>}
      </div>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  maxWidth?: string
}) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#30352F]/25 backdrop-blur-[2px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={springGentle}
            className={cn(
              'relative z-10 w-full rounded-[22px] border border-[#EAE6DD] bg-white p-6 shadow-float max-h-[90vh] overflow-y-auto',
              maxWidth,
            )}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F3F0E9]">
              <div>
                <h2 className="text-lg font-bold text-[#30352F]">{title}</h2>
                {subtitle && <p className="mt-0.5 text-sm text-[#858A83]">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#F3F0E9] hover:text-[#30352F] transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="pt-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-[20px] border border-[#EAE6DD] bg-white p-5',
        className,
      )}
    >
      <div className="h-4 w-1/3 rounded-full bg-[#F3F0E9]" />
      <div className="mt-4 h-7 w-1/2 rounded-full bg-[#FAF9F6]" />
      <div className="mt-3 h-3 w-2/3 rounded-full bg-[#F3F0E9]" />
    </div>
  )
}
