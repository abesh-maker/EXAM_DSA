import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, ChevronDown, CircleCheck, Loader2, NotebookPen, Star, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { CategoryIcon, MemberAvatar, StatusBadge, Stars } from '@/components/common'
import { Button } from '@/components/ui/button'
import { SessionNotes } from '@/components/sessions/SessionNotes'
import { findMember, notesFor } from '@/lib/engine'
import { credits, fmtTime, relativeTime } from '@/lib/format'
import type { Booking } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

export function SessionCard({
  booking,
  onCancel,
  onRate,
  notesOpen: notesOpenByDefault = false,
}: {
  booking: Booking
  onCancel: (b: Booking) => void
  onRate: (b: Booking) => void
  notesOpen?: boolean
}) {
  const { state, me, now, complete } = useStore()
  const [completing, setCompleting] = useState(false)
  const mentor = findMember(state, booking.mentorId)
  const learner = findMember(state, booking.learnerId)
  const review = state.reviews.find((r) => r.bookingId === booking.id)
  const isLearner = booking.learnerId === me.id
  const isMentor = booking.mentorId === me.id
  const start = new Date(booking.start)
  const started = start.getTime() <= now.getTime()
  const ended = new Date(booking.end).getTime() <= now.getTime()
  const canHaveNotes = booking.status !== 'Cancelled' && started
  const noteCount = notesFor(state, booking.id, me.id).length
  const [notesOpen, setNotesOpen] = useState(notesOpenByDefault)

  async function markComplete() {
    setCompleting(true)
    const res = await complete(booking.id)
    setCompleting(false)
    if (res.ok) toast.success('Session completed', { description: `${credits(res.earned)} added to your wallet.` })
    else toast.error('Could not complete the session', { description: res.error })
  }

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="grid gap-4 rounded-2xl border bg-card p-4 transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(27,35,39,0.5)] sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5"
      data-testid="session-card"
      aria-label={`${booking.skillTitle}, ${booking.status}`}
    >
      <div
        className={cn(
          'flex w-16 flex-col items-center justify-center rounded-xl py-2 text-center',
          booking.status === 'Booked' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
        )}
        aria-hidden="true"
      >
        <span className="text-[11px] font-semibold tracking-wide uppercase opacity-75">
          {start.toLocaleDateString(undefined, { month: 'short' })}
        </span>
        <span className="text-2xl leading-none font-extrabold tabular-nums">{start.getDate()}</span>
        <span className="text-[11px] font-semibold opacity-75">{start.toLocaleDateString(undefined, { weekday: 'short' })}</span>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={booking.status} />
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-[11px] font-bold',
              isMentor ? 'bg-accent text-accent-foreground' : 'bg-secondary text-secondary-foreground',
            )}
          >
            {isMentor ? 'You teach' : 'You learn'}
          </span>
          {booking.status === 'Booked' && started && !ended && (
            <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">In progress</span>
          )}
          {booking.status === 'Booked' && ended && (
            <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">Awaiting completion</span>
          )}
        </div>
        <h3 className="mt-2 flex items-center gap-2 text-base font-bold tracking-tight">
          <CategoryIcon category={booking.category} className="size-4 shrink-0 text-sanguigna dark:text-glow-soft" />
          <span className="truncate">{booking.skillTitle}</span>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            {mentor && <MemberAvatar member={mentor} className="size-5 ring-0" />}
            <span>
              Mentor <strong className="font-semibold text-foreground">{mentor?.name}</strong>
            </span>
          </span>
          <ArrowRight className="hidden size-3.5 sm:block" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5">
            {learner && <MemberAvatar member={learner} className="size-5 ring-0" />}
            <span>
              Learner <strong className="font-semibold text-foreground">{learner?.name}</strong>
            </span>
          </span>
        </div>
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <div>
            <dt className="inline">Time </dt>
            <dd className="inline font-semibold text-foreground tabular-nums">
              {fmtTime(booking.start)}–{fmtTime(booking.end)}
            </dd>
          </div>
          <div>
            <dt className="inline">Duration </dt>
            <dd className="inline font-semibold text-foreground">{booking.duration} min</dd>
          </div>
          <div>
            <dt className="inline">Cost </dt>
            <dd className="inline font-semibold text-foreground">{credits(booking.cost)}</dd>
          </div>
          <div>
            <dt className="inline">Booking </dt>
            <dd className="inline font-mono font-semibold text-foreground">{booking.id}</dd>
          </div>
          {booking.status === 'Cancelled' && (
            <div>
              <dt className="inline">Refund </dt>
              <dd className="inline font-semibold text-foreground">{credits(booking.refundAmount ?? 0)}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="flex flex-col items-stretch gap-2 sm:items-end">
        <div className="flex items-center gap-2 text-sm sm:justify-end" data-testid="session-rating">
          {review ? (
            <span className="inline-flex items-center gap-1.5" aria-label={`Rated ${review.stars} out of 5`}>
              <Stars value={review.stars} /> <span className="font-semibold">{review.stars}/5</span>
            </span>
          ) : booking.status === 'Completed' ? (
            <span className="text-xs text-muted-foreground">Not rated yet</span>
          ) : booking.status === 'Booked' ? (
            <span className="text-xs text-muted-foreground">{relativeTime(booking.start, now)}</span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {isLearner && booking.status === 'Booked' && !ended && (
            <Button variant="outline" size="sm" className="gap-1.5 rounded-lg" onClick={() => onCancel(booking)}>
              <XCircle className="size-4" /> Cancel
            </Button>
          )}
          {isMentor && booking.status === 'Booked' && (
            <Button
              size="sm"
              className="gap-1.5 rounded-lg"
              onClick={markComplete}
              disabled={completing}
              variant={started ? 'default' : 'outline'}
              title={started ? undefined : 'Sessions can be completed once they have started'}
            >
              {completing ? <Loader2 className="size-4 animate-spin" /> : <CircleCheck className="size-4" />}
              Mark completed
            </Button>
          )}
          {canHaveNotes && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 rounded-lg"
              onClick={() => setNotesOpen((o) => !o)}
              aria-expanded={notesOpen}
              aria-controls={`notes-${booking.id}`}
            >
              <NotebookPen className="size-4" /> Notes
              {noteCount > 0 && <span className="rounded-full bg-muted px-1.5 text-[11px] font-bold tabular-nums">{noteCount}</span>}
              <ChevronDown className={cn('size-3.5 transition-transform', notesOpen && 'rotate-180')} />
            </Button>
          )}
          {isLearner && booking.status === 'Completed' && !review && (
            <Button size="sm" className="gap-1.5 rounded-lg" onClick={() => onRate(booking)}>
              <Star className="size-4" /> Rate session
            </Button>
          )}
        </div>
        {isMentor && booking.status === 'Booked' && !started && (
          <p className="text-[11px] text-muted-foreground sm:text-right">Can be completed after it starts</p>
        )}
      </div>

      {canHaveNotes && notesOpen && (
        <div id={`notes-${booking.id}`} className="sm:col-span-3">
          <SessionNotes booking={booking} />
        </div>
      )}
    </motion.li>
  )
}
