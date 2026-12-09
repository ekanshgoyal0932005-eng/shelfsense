import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/types'

export interface ToastMessage {
  id: string
  title: string
  description?: string
  tone?: 'sage' | 'peach' | 'lavender' | 'error'
}

interface AppState {
  token: string | null
  user: User | null
  isSignedOut: boolean
  globalSearch: string
  mobileNavOpen: boolean
  rightPanelOpen: boolean
  accentTheme: 'sage' | 'lavender' | 'peach'
  currency: string
  reducedMotion: boolean
  toasts: ToastMessage[]
  setAuth: (token: string | null, user: User | null) => void
  signOut: () => void
  setGlobalSearch: (q: string) => void
  setMobileNavOpen: (open: boolean) => void
  setRightPanelOpen: (open: boolean) => void
  setAccentTheme: (theme: 'sage' | 'lavender' | 'peach') => void
  setCurrency: (currency: string) => void
  setReducedMotion: (val: boolean) => void
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void
  dismissToast: (id: string) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isSignedOut: false,
      globalSearch: '',
      mobileNavOpen: false,
      rightPanelOpen: true,
      accentTheme: 'sage',
      currency: 'INR',
      reducedMotion: false,
      toasts: [],
      setAuth: (token, user) => set({ token, user, isSignedOut: false }),
      signOut: () => set({ token: null, user: null, isSignedOut: true }),
      setGlobalSearch: (globalSearch) => set({ globalSearch }),
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
      setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
      setAccentTheme: (accentTheme) => set({ accentTheme }),
      setCurrency: (currency) => set({ currency }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      pushToast: (toast) =>
        set((state) => {
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
          setTimeout(() => {
            useAppStore.getState().dismissToast(id)
          }, 4200)
          return { toasts: [...state.toasts.slice(-3), { ...toast, id }] }
        }),
      dismissToast: (id) =>
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'shelfsense-app-store',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isSignedOut: state.isSignedOut,
        accentTheme: state.accentTheme,
        currency: state.currency,
        reducedMotion: state.reducedMotion,
      }),
    },
  ),
)
