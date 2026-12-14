import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { CalendarDays, CalendarX, List, Radio } from 'lucide-react'
import { EmptyState, MemberAvatar } from '@/components/common'
import { PageBanner } from '@/components/layout/PageBanner'
import { SessionCard } from '@/components/sessions/SessionCard'
import { SessionNotes } from '@/components/sessions/SessionNotes'
import { CancelDialog, ReviewDialog } from '@/components/sessions/SessionDialogs'
import { SessionsCalendar } from '@/components/sessions/SessionsCalendar'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { findMember, isLive, sessionsFor } from '@/lib/engine'
import { fmtTime } from '@/lib/format'
import { PAGE_CLIPS } from '@/lib/media'
import type { Booking } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

const STATUS_TABS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
] as const
type StatusTab = (typeof STATUS_TABS)[number]['value']

const ROLES = [
  { value: 'all', label: 'All roles' },
  { value: 'learner', label: 'As learner' },
  { value: 'mentor', label: 'As mentor' },
] as const
type Role = (typeof ROLES)[number]['value']

const ms = (iso: string) => new Date(iso).getTime()

export default function SessionsPage() {
  const { state, me, now } = useStore()
  const [params, setParams] = useSearchParams()
  const tab = (STATUS_TABS.find((t) => t.value === params.get('status'))?.value ?? 'upcoming') as StatusTab
  const role = (ROLES.find((r) => r.value === params.get('role'))?.value ?? 'all') as Role
  const view = params.get('view') === 'calendar' ? 'calendar' : 'list'
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [rating, setRating] = useState<Booking | null>(null)

  const set = (k: string, v: string, def: string) => {
    const p = new URLSearchParams(params)
    if (v === def) p.delete(k)
    else p.set(k, v)
    setParams(p, { replace: true })
  }

  const mine = useMemo(() => {
    const all = sessionsFor(state, me.id)
    return role === 'all' ? all : all.filter((b) => (role === 'learner' ? b.learnerId === me.id : b.mentorId === me.id))
  }, [state, me.id, role])

  const liveNow = sessionsFor(state, me.id).filter((b) => isLive(b, now))

  const counts = {
    upcoming: mine.filter((b) => b.status === 'Booked').length,
    completed: mine.filter((b) => b.status === 'Completed').length,
    cancelled: mine.filter((b) => b.status === 'Cancelled').length,
    all: mine.length,
  }

  const shown = useMemo(() => {
    switch (tab) {
      case 'upcoming':
        return mine.filter((b) => b.status === 'Booked').sort((a, b) => ms(a.start) - ms(b.start))
      case 'completed':
        return mine.filter((b) => b.status === 'Completed').sort((a, b) => ms(b.start) - ms(a.start))
      case 'cancelled':
        return mine.filter((b) => b.status === 'Cancelled').sort((a, b) => ms(b.start) - ms(a.start))
      default:
        return [...mine].sort((a, b) => {
          const ab = a.status === 'Booked' ? 0 : 1
          const bb = b.status === 'Booked' ? 0 : 1
          return ab - bb || (ab === 0 ? ms(a.start) - ms(b.start) : ms(b.start) - ms(a.start))
        })
    }
  }, [mine, tab])

  return (
    <>
      <PageBanner
        clip={PAGE_CLIPS.sessions}
        eyebrow="My Sessions"
        title={
          <>
            Every hour you <span className="glow-text">share</span>
          </>
        }
        aside={
          <div className="flex gap-6 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-md">
            <div>
              <p className="text-3xl font-extrabold tabular-nums">{counts.upcoming}</p>
              <p className="text-xs text-white/70">upcoming</p>
            </div>
            <div>
              <p className="text-3xl font-extrabold tabular-nums">{counts.completed}</p>
              <p className="text-xs text-white/70">completed</p>
            </div>
          </div>
        }
      >
        Sessions you are learning and teaching. Cancel, complete and rate them here.
      </PageBanner>

      {liveNow.length > 0 && (
        <section className="mx-auto mt-8 max-w-7xl px-3 sm:px-5" aria-labelledby="live-title" data-testid="live-now">
          <div className="rounded-3xl bg-ink p-4 text-[#f4efe6] sm:p-6">
            <h2 id="live-title" className="eyebrow flex items-center gap-2 text-glow-soft">
              <Radio className="size-4 animate-pulse text-rosso" /> Live now · take running notes
            </h2>
            <div className={cn('mt-4 grid gap-4', liveNow.length > 1 && 'lg:grid-cols-2')}>
              {liveNow.map((b) => {
                const other = findMember(state, b.mentorId === me.id ? b.learnerId : b.mentorId)
                const minsLeft = Math.max(0, Math.ceil((new Date(b.end).getTime() - now.getTime()) / 60_000))
                return (
                  <div key={b.id} className="min-w-0">
                    <div className="mb-3 flex items-center gap-3">
                      {other && <MemberAvatar member={other} className="size-9 ring-white/10" />}
                      <div className="min-w-0">
                        <p className="truncate font-bold">{b.skillTitle}</p>
                        <p className="truncate text-xs text-white/65">
                          {b.mentorId === me.id ? 'Teaching' : 'With'} {other?.name} · {fmtTime(b.start)}–{fmtTime(b.end)} ·{' '}
                          {minsLeft} min left
                        </p>
                      </div>
                    </div>
                    <SessionNotes booking={b} className="border-white/10 bg-[#f4efe6] text-ink dark:bg-card dark:text-foreground" />
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto mt-8 max-w-7xl px-3 sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={tab} onValueChange={(v) => set('status', v, 'upcoming')}>
            <TabsList className="grid w-full grid-cols-2 gap-1 rounded-xl p-1 group-data-[orientation=horizontal]/tabs:h-auto sm:inline-flex sm:w-fit">
              {STATUS_TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value} className="h-9 gap-1.5 rounded-lg px-3 py-1.5">
                  {t.label}
                  <span className="rounded-full bg-background/70 px-1.5 text-[11px] font-bold tabular-nums">{counts[t.value]}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border bg-card p-1" role="group" aria-label="Role">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => set('role', r.value, 'all')}
                  aria-pressed={role === r.value}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors',
                    role === r.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="flex rounded-xl border bg-card p-1" role="group" aria-label="View">
              {[
                { v: 'list', icon: List, label: 'List' },
                { v: 'calendar', icon: CalendarDays, label: 'Calendar' },
              ].map((x) => (
                <button
                  key={x.v}
                  type="button"
                  onClick={() => set('view', x.v, 'list')}
                  aria-pressed={view === x.v}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors',
                    view === x.v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <x.icon className="size-4" /> {x.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6">
          {view === 'calendar' ? (
            <SessionsCalendar sessions={tab === 'all' ? mine : shown} />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={CalendarX}
              title={
                tab === 'upcoming'
                  ? 'No upcoming sessions'
                  : tab === 'completed'
                    ? 'No completed sessions yet'
                    : tab === 'cancelled'
                      ? 'No cancelled sessions'
                      : 'No sessions yet'
              }
              action={
                <Button asChild className="rounded-xl">
                  <Link to="/marketplace">Browse the marketplace</Link>
                </Button>
              }
            >
              {tab === 'upcoming'
                ? 'Book a session in the marketplace and it will show up here.'
                : 'Sessions appear here as you learn and teach.'}
            </EmptyState>
          ) : (
            <ul className="space-y-3" data-testid="session-list">
              <AnimatePresence initial={false}>
                {shown.map((b) => (
                  <SessionCard key={b.id} booking={b} onCancel={setCancelling} onRate={setRating} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </section>

      {cancelling && <CancelDialog booking={cancelling} onClose={() => setCancelling(null)} />}
      {rating && <ReviewDialog booking={rating} onClose={() => setRating(null)} />}
    </>
  )
}
