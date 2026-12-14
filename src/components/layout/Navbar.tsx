import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Store,
  Sun,
  Wallet,
} from 'lucide-react'
import { Wordmark } from '@/components/common'
import { MemberSwitcher, ResetDemoDialog } from '@/components/layout/MemberSwitcher'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { getBalance } from '@/lib/engine'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

export const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/marketplace', label: 'Marketplace', icon: Store },
  { to: '/sessions', label: 'My Sessions', icon: CalendarDays },
  { to: '/wallet', label: 'Credit Wallet', icon: Wallet },
  { to: '/mentor', label: 'Mentor Desk', icon: GraduationCap },
] as const

function PrefToggles({ withLabels = false }: { withLabels?: boolean }) {
  const { prefs, setTheme, setMotion } = useStore()
  const dark = prefs.theme === 'dark'
  const moving = prefs.motion === 'on'
  const items = [
    {
      label: dark ? 'Switch to light mode' : 'Switch to dark mode',
      short: dark ? 'Light mode' : 'Dark mode',
      icon: dark ? Sun : Moon,
      onClick: () => setTheme(dark ? 'light' : 'dark'),
    },
    {
      label: moving ? 'Pause videos and animations' : 'Play videos and animations',
      short: moving ? 'Pause motion' : 'Play motion',
      icon: moving ? Pause : Play,
      onClick: () => setMotion(moving ? 'off' : 'on'),
    },
  ]
  if (withLabels)
    return (
      <div className="grid grid-cols-2 gap-2">
        {items.map((i) => (
          <Button key={i.short} variant="outline" className="justify-start gap-2 rounded-xl" onClick={i.onClick}>
            <i.icon className="size-4" /> {i.short}
          </Button>
        ))}
      </div>
    )
  return (
    <>
      {items.map((i) => (
        <Tooltip key={i.short}>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full" onClick={i.onClick} aria-label={i.label}>
              <i.icon className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{i.label}</TooltipContent>
        </Tooltip>
      ))}
    </>
  )
}

export function Navbar() {
  const { state, me } = useStore()
  const balance = getBalance(state, me.id)
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const overHero = (location.pathname === '/' || location.pathname === '/dashboard') && !scrolled

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <nav
        aria-label="Main"
        className={cn(
          'mx-auto flex h-14 max-w-7xl items-center gap-2 rounded-full border px-2.5 pl-4 transition-all duration-500 sm:pl-5',
          overHero
            ? 'border-white/15 bg-black/20 text-white backdrop-blur-md [&_.text-muted-foreground]:text-white/70 [&_.urdu]:text-glow-soft'
            : 'border-border/70 bg-background/80 shadow-[0_8px_30px_-12px_rgba(27,35,39,0.25)] backdrop-blur-xl',
        )}
      >
        <Link to="/" className="mr-auto shrink-0 text-lg lg:mr-4" aria-label="Mubahisa (مباحثہ) home">
          <Wordmark />
        </Link>

        <ul className="mr-auto hidden items-center gap-0.5 lg:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-3.5 py-2 text-sm font-semibold transition-colors',
                    isActive
                      ? overHero
                        ? 'bg-white/90 text-ink'
                        : 'bg-primary text-primary-foreground'
                      : overHero
                        ? 'text-white/85 hover:bg-white/15'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <Link
          to="/wallet"
          className={cn(
            'hidden items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold tabular-nums transition-colors sm:inline-flex',
            overHero ? 'bg-white/15 hover:bg-white/25' : 'bg-accent text-accent-foreground hover:bg-accent/80',
          )}
          aria-label={`Balance: ${balance} credits. Open wallet`}
          data-testid="nav-balance"
        >
          <span className="size-2 rounded-full bg-glow shadow-[0_0_10px_var(--glow)]" aria-hidden="true" />
          {balance} cr
        </Link>

        <div className="hidden items-center md:flex">
          <PrefToggles />
        </div>

        <MemberSwitcher className={overHero ? 'border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white' : ''} />

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[86vw] max-w-sm bg-background p-0">
            <SheetHeader className="border-b p-5">
              <SheetTitle className="text-left text-lg">
                <Wordmark />
              </SheetTitle>
              <SheetDescription className="text-left">
                Signed in as demo member <strong className="text-foreground">{me.name}</strong> · {balance} credits
              </SheetDescription>
            </SheetHeader>
            <nav aria-label="Mobile" className="flex flex-col gap-1 p-3">
              {NAV_LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-4 py-3 text-base font-semibold',
                      isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
                    )
                  }
                >
                  <l.icon className="size-5" /> {l.label}
                </NavLink>
              ))}
            </nav>
            <div className="space-y-2 border-t p-4">
              <PrefToggles withLabels />
              <Button variant="outline" className="w-full justify-start gap-2 rounded-xl" onClick={() => setResetOpen(true)}>
                <RotateCcw className="size-4" /> Reset demo data
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </nav>
      <ResetDemoDialog open={resetOpen} onOpenChange={setResetOpen} />
    </header>
  )
}
