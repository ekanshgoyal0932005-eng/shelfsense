import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { useAppStore } from '@/store/useAppStore'
import type { FreshnessLevel } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, currency?: string): string {
  const activeCurrency = currency || useAppStore.getState().currency || 'INR'
  const locale = activeCurrency === 'INR' ? 'en-IN' : 'en-US'
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: activeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `₹${amount.toFixed(2)}`
  }
}

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Unknown'
  const clean = isoDate.slice(0, 10)
  const [y, m, d] = clean.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const dt = new Date(y, m - 1, d)
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDaysRemaining(days: number | null): string {
  if (days === null) return 'Needs confirmation'
  if (days < -1) return `Expired ${Math.abs(days)} days ago`
  if (days === -1) return 'Expired yesterday'
  if (days === 0) return 'Expires today'
  if (days === 1) return 'Expires tomorrow'
  return `${days} days left`
}

export function getFreshnessStyle(freshness: FreshnessLevel) {
  switch (freshness) {
    case 'fresh':
      return {
        label: 'Fresh',
        bg: 'bg-[#E4EDE2]',
        text: 'text-[#3F5D3A]',
        dot: 'bg-[#6D8C67]',
        border: 'border-[#C8DAC3]',
      }
    case 'expiring_soon':
      return {
        label: 'Expiring Soon',
        bg: 'bg-[#FBF6E2]',
        text: 'text-[#7F6717]',
        dot: 'bg-[#D6B13A]',
        border: 'border-[#EFE0A5]',
      }
    case 'urgent':
      return {
        label: 'Urgent',
        bg: 'bg-[#FCECE6]',
        text: 'text-[#9F4B32]',
        dot: 'bg-[#DE7A5B]',
        border: 'border-[#F4C7B8]',
      }
    case 'expired':
      return {
        label: 'Expired',
        bg: 'bg-[#FBEAE7]',
        text: 'text-[#9C3527]',
        dot: 'bg-[#D65B4A]',
        border: 'border-[#EBB8B0]',
      }
    case 'unknown':
    default:
      return {
        label: 'Unconfirmed',
        bg: 'bg-[#EFEBF9]',
        text: 'text-[#5A4B8C]',
        dot: 'bg-[#8B7AC9]',
        border: 'border-[#D5CCF0]',
      }
  }
}

export function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000))
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  return `${diffDay}d ago`
}
