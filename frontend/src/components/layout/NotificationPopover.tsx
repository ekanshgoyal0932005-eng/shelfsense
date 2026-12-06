import { useState, useRef, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, RefreshCw, Trash2 } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn, formatRelativeTime } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import type { NotificationItem } from '@/types'

const CATEGORY_BADGES: Record<string, { label: string; cls: string }> = {
  expiring_tomorrow: { label: 'Expiring Soon', cls: 'bg-[#FCECE6] text-[#9F4B32]' },
  expiring_three_days: { label: 'Within 3 Days', cls: 'bg-[#FBF6E2] text-[#7F6717]' },
  expired: { label: 'Expired', cls: 'bg-[#FBEAE7] text-[#9C3527]' },
  low_inventory: { label: 'Low Stock', cls: 'bg-[#F3F0E9] text-[#5C615A]' },
  medicine_expiry: { label: 'Medicine', cls: 'bg-[#EFEBF9] text-[#5A4B8C]' },
  smart_recipe: { label: 'Smart Recipe', cls: 'bg-[#E4EDE2] text-[#3F5D3A]' },
}

export function NotificationPopover() {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const pushToast = useAppStore((s) => s.pushToast)

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<{ notifications: NotificationItem[]; unread_count: number }>('/notifications'),
  })

  const checkMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ new_alerts: NotificationItem[]; notifications: NotificationItem[]; unread_count: number }>(
        '/notifications/check',
        { method: 'POST' },
      ),
    onSuccess: (res) => {
      queryClient.setQueryData(['notifications'], {
        notifications: res.notifications,
        unread_count: res.unread_count,
      })
      if (res.new_alerts.length > 0 && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('ShelfSense Reminder', {
          body: res.new_alerts[0].title + ' — ' + res.new_alerts[0].message,
        })
      }
      pushToast({
        title: res.new_alerts.length ? `${res.new_alerts.length} new reminder(s)` : 'All caught up',
        description: res.new_alerts.length
          ? 'Inventory alerts refreshed from live expiry dates.'
          : 'No new expiry or stock alerts found.',
      })
    },
  })

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const markAllMutation = useMutation({
    mutationFn: () => apiFetch('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const clearMutation = useMutation({
    mutationFn: () => apiFetch('/notifications', { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const notifications = data?.notifications ?? []
  const unread = data?.unread_count ?? 0

  return (
    <div ref={containerRef} className="relative">
      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((v) => !v)}
        aria-label="Open notifications"
        className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-[#EAE6DD] bg-white text-[#30352F] hover:bg-[#F3F0E9] transition-colors"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DE7A5B] px-1 text-[10px] font-bold text-white shadow-sm"
          >
            {unread > 9 ? '9+' : unread}
          </motion.span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="absolute right-0 mt-2 w-[340px] sm:w-[390px] rounded-[22px] border border-[#EAE6DD] bg-white p-4 shadow-float z-50"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#F3F0E9]">
              <div>
                <h3 className="text-sm font-bold text-[#30352F]">Notifications & Reminders</h3>
                <p className="text-xs text-[#858A83]">{unread} unread alerts</p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => checkMutation.mutate()}
                  disabled={checkMutation.isPending}
                  title="Check live expiry alerts"
                  className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#F3F0E9] hover:text-[#30352F]"
                >
                  <RefreshCw className={cn('h-4 w-4', checkMutation.isPending && 'animate-spin')} />
                </button>
                <button
                  type="button"
                  onClick={() => markAllMutation.mutate()}
                  title="Mark all as read"
                  className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#F3F0E9] hover:text-[#30352F]"
                >
                  <CheckCheck className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => clearMutation.mutate()}
                  title="Clear notifications"
                  className="rounded-xl p-1.5 text-[#858A83] hover:bg-[#FBEAE7] hover:text-[#B84A39]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 max-h-80 overflow-y-auto space-y-2 pr-1">
              {notifications.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-medium text-[#30352F]">All quiet in your pantry</p>
                  <p className="mt-1 text-xs text-[#858A83]">Click refresh above to scan for upcoming expiries.</p>
                </div>
              ) : (
                notifications.map((n) => {
                  const badge = CATEGORY_BADGES[n.category] || {
                    label: 'Alert',
                    cls: 'bg-[#F3F0E9] text-[#30352F]',
                  }
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => !n.read && markReadMutation.mutate(n.id)}
                      className={cn(
                        'w-full text-left rounded-2xl border p-3 transition-colors',
                        n.read
                          ? 'border-[#F3F0E9] bg-[#FAF9F6]/60 opacity-75'
                          : 'border-[#EAE6DD] bg-white hover:bg-[#FAF9F6]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', badge.cls)}>
                          {badge.label}
                        </span>
                        <span className="text-[11px] text-[#858A83]">{formatRelativeTime(n.created_at)}</span>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-[#30352F] flex items-center gap-1.5">
                        {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-[#DE7A5B]" />}
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#858A83] leading-relaxed">{n.message}</p>
                    </button>
                  )
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
