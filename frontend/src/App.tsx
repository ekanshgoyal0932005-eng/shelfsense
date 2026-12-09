import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { apiFetch } from '@/lib/api'
import { useAppStore } from '@/store/useAppStore'
import { AppShell } from '@/components/layout/AppShell'
import { ToastStack } from '@/components/ui/ToastStack'
import { OverviewPage } from '@/pages/OverviewPage'
import { PantryPage } from '@/pages/PantryPage'
import { MedicinesPage } from '@/pages/MedicinesPage'
import { ScannerPage } from '@/pages/ScannerPage'
import { CalendarPage } from '@/pages/CalendarPage'
import { RecipesPage } from '@/pages/RecipesPage'
import { ShoppingListPage } from '@/pages/ShoppingListPage'
import { AnalyticsPage } from '@/pages/AnalyticsPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { ForgotPasswordPage, LoginPage, SignupPage } from '@/pages/AuthPages'
import type { User } from '@/types'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
})

function AnimatedAppRoutes() {
  const location = useLocation()
  const { user, isSignedOut, setAuth, setCurrency } = useAppStore()

  useEffect(() => {
    if (!user && !isSignedOut) {
      apiFetch<{ user: User }>('/auth/me')
        .then((res) => setAuth(null, res.user))
        .catch(() => {})
    }
    if (!isSignedOut) {
      apiFetch<{ settings: { currency?: string } }>('/settings')
        .then((res) => {
          if (res.settings?.currency) setCurrency(res.settings.currency)
        })
        .catch(() => {})
    }
  }, [user, isSignedOut, setAuth, setCurrency])

  const isAuthRoute = ['/login', '/signup', '/forgot-password'].includes(location.pathname)

  if (isAuthRoute) {
    return (
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Routes>
      </AnimatePresence>
    )
  }

  return (
    <AppShell>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/pantry" element={<PantryPage />} />
          <Route path="/medicines" element={<MedicinesPage />} />
          <Route path="/scanner" element={<ScannerPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/recipes" element={<RecipesPage />} />
          <Route path="/shopping" element={<ShoppingListPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </AppShell>
  )
}

export default function App() {
  const reducedMotion = useAppStore((s) => s.reducedMotion)

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
        <BrowserRouter>
          <AnimatedAppRoutes />
          <ToastStack />
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  )
}
