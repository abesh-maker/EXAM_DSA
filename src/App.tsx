import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, Outlet, Route, Routes, useLocation, type Location } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Compass } from 'lucide-react'
import { EmptyState } from '@/components/common'
import { Footer } from '@/components/layout/Footer'
import { IntroCurtain } from '@/components/layout/IntroCurtain'
import { Navbar } from '@/components/layout/Navbar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppStoreProvider, useStore } from '@/store/AppStore'
import type { AppState } from '@/lib/types'

const LandingPage = lazy(() => import('@/pages/LandingPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const MarketplacePage = lazy(() => import('@/pages/MarketplacePage'))
const SessionsPage = lazy(() => import('@/pages/SessionsPage'))
const WalletPage = lazy(() => import('@/pages/WalletPage'))
const MentorDeskPage = lazy(() => import('@/pages/MentorDeskPage'))

function PageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-3 pt-24 sm:px-5" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-[300px] w-full rounded-[2rem]" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-2xl border bg-card p-4">
            <Skeleton className="aspect-[16/10] w-full rounded-xl" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-32">
      <EmptyState
        icon={Compass}
        titleAs="h1"
        title="This page wandered off"
        action={
          <Button asChild className="rounded-full">
            <Link to="/">Back to the home page</Link>
          </Button>
        }
      >
        The address you opened does not exist in Mubahisa (مباحثہ).
      </EmptyState>
    </div>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

function Shell() {
  const { prefs } = useStore()
  return (
    <MotionConfig reducedMotion={prefs.motion === 'off' ? 'always' : 'user'}>
      <TooltipProvider delayDuration={250}>
        <a
          href="#main"
          className="sr-only z-[200] rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <IntroCurtain />
        <Navbar />
        <main id="main" className="min-h-[70vh] pb-24 has-[[data-flush-bottom]]:pb-0">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
        <Footer />
        <Toaster position="top-center" richColors closeButton />
      </TooltipProvider>
    </MotionConfig>
  )
}

export function AppRoutes({ location }: { location?: Location }) {
  return (
    <Routes location={location}>
      <Route element={<Shell />}>
        <Route index element={<LandingPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="marketplace" element={<MarketplacePage />} />
        <Route path="sessions" element={<SessionsPage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="mentor" element={<MentorDeskPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default function App({ initialState }: { initialState?: AppState }) {
  return (
    <AppStoreProvider initialState={initialState}>
      <BrowserRouter>
        <ScrollToTop />
        <AppRoutes />
      </BrowserRouter>
    </AppStoreProvider>
  )
}
