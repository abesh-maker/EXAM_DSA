import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CalendarCheck, CircleCheck, Clock, Info, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { CreditChip, MemberAvatar } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { findMember, findOffer, getBalance, isSlotTaken, validateBooking } from '@/lib/engine'
import { fmtDate, fmtLongDate, fmtTime, isSameDay } from '@/lib/format'
import type { Booking, Offer } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

export function BookingDialog({ offer: initial, onClose }: { offer: Offer | null; onClose: () => void }) {
  const { state, me, now, book, switchMember } = useStore()
  const [slotId, setSlotId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<Booking | null>(null)

  // Always read the live offer so availability reflects the latest bookings.
  const offer = initial ? (findOffer(state, initial.id) ?? initial) : null

  useEffect(() => {
    setSlotId(null)
    setError(null)
    setDone(null)
    setBusy(false)
  }, [initial?.id])

  const upcoming = useMemo(
    () =>
      (offer?.slots ?? [])
        .filter((s) => new Date(s.start).getTime() > now.getTime())
        .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()),
    [offer, now],
  )
  const days = useMemo(() => {
    const groups: { day: Date; slots: typeof upcoming }[] = []
    for (const s of upcoming) {
      const d = new Date(s.start)
      const g = groups.find((x) => isSameDay(x.day, d))
      if (g) g.slots.push(s)
      else groups.push({ day: d, slots: [s] })
    }
    return groups
  }, [upcoming])

  if (!offer) return null
  const mentor = findMember(state, offer.mentorId)
  const balance = getBalance(state, me.id)
  const firstFree = upcoming.find((s) => !isSlotTaken(state, s.id))
  const check = validateBooking(state, { learnerId: me.id, offerId: offer.id, slotId: slotId ?? firstFree?.id ?? '' }, now)
  // Without a chosen slot, only warn about rules that apply to every slot.
  const GENERAL = ['OWN_OFFER', 'FULLY_BOOKED', 'BOOKING_LIMIT', 'INSUFFICIENT_CREDITS', 'OFFER_NOT_FOUND']
  const precheck = slotId ? check : check && GENERAL.includes(check.code) ? check : null
  const selected = upcoming.find((s) => s.id === slotId)
  const own = offer.mentorId === me.id
  const others = state.members.filter((m) => m.id !== offer.mentorId)

  async function confirm() {
    if (!offer || !slotId) return
    setBusy(true)
    setError(null)
    const res = await book(offer.id, slotId)
    setBusy(false)
    if (res.ok) {
      setDone(res.booking)
      toast.success('Session booked', { description: `${res.booking.skillTitle} · ${fmtDate(res.booking.start)} ${fmtTime(res.booking.start)}` })
    } else {
      setError(res.error)
      toast.error('Booking failed', { description: res.error })
    }
  }

  return (
    <Dialog open={!!initial} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-xl">
        {done ? (
          <div className="py-2 text-center" data-testid="booking-success">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-success-soft text-success">
              <CircleCheck className="size-7" />
            </div>
            <DialogHeader className="mt-4 items-center text-center sm:text-center">
              <DialogTitle className="text-2xl">Booking confirmed</DialogTitle>
              <DialogDescription>
                {done.skillTitle} with {mentor?.name}
              </DialogDescription>
            </DialogHeader>
            <dl className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-3 rounded-xl border bg-muted/40 p-4 text-left text-sm">
              <dt className="text-muted-foreground">Booking ID</dt>
              <dd className="font-mono font-semibold" data-testid="booking-id">
                {done.id}
              </dd>
              <dt className="text-muted-foreground">When</dt>
              <dd className="font-semibold">
                {fmtDate(done.start)}, {fmtTime(done.start)}–{fmtTime(done.end)}
              </dd>
              <dt className="text-muted-foreground">Credits spent</dt>
              <dd className="font-semibold">{done.cost}</dd>
              <dt className="text-muted-foreground">New balance</dt>
              <dd className="font-semibold">{balance} credits</dd>
            </dl>
            <DialogFooter className="mt-6 sm:justify-center">
              <Button variant="outline" className="rounded-xl" onClick={onClose}>
                Keep browsing
              </Button>
              <Button asChild className="gap-2 rounded-xl">
                <Link to="/sessions" onClick={onClose}>
                  View my sessions <ArrowRight className="size-4" />
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <DialogHeader>
              <p className="eyebrow">{own ? 'Your offer · time slots' : 'Book a session'}</p>
              <DialogTitle className="text-xl leading-snug">{offer.title}</DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {mentor && (
                  <span className="inline-flex items-center gap-1.5">
                    <MemberAvatar member={mentor} className="size-5 ring-0" /> {mentor.name}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" /> {offer.duration} min
                </span>
                <span>{offer.level}</span>
              </DialogDescription>
            </DialogHeader>

            <fieldset className="mt-2">
              <legend className="mb-3 text-sm font-semibold">Choose a time slot</legend>
              {days.length === 0 ? (
                <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  There are no upcoming time slots for this offer.
                </p>
              ) : (
                <div className="space-y-4" role="radiogroup" aria-label="Available time slots">
                  {days.map((g) => (
                    <div key={g.day.toISOString()}>
                      <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        {fmtLongDate(g.day)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {g.slots.map((s) => {
                          const taken = isSlotTaken(state, s.id)
                          const active = s.id === slotId
                          return (
                            <button
                              key={s.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              disabled={taken || busy}
                              onClick={() => {
                                setSlotId(s.id)
                                setError(null)
                              }}
                              className={cn(
                                'rounded-xl border px-3.5 py-2 text-sm font-semibold tabular-nums transition-all focus-visible:ring-2 focus-visible:ring-ring',
                                taken && 'cursor-not-allowed border-dashed text-muted-foreground line-through opacity-60',
                                !taken && !active && 'bg-card hover:border-glow hover:bg-accent/40',
                                active && 'border-primary bg-primary text-primary-foreground shadow-md',
                              )}
                              aria-label={`${fmtLongDate(s.start)} ${fmtTime(s.start)}${taken ? ' (already booked)' : ''}`}
                            >
                              {fmtTime(s.start)}
                              {taken && <span className="sr-only"> booked</span>}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </fieldset>

            <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl border bg-muted/40 p-4 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Cost</p>
                <CreditChip amount={offer.cost} className="mt-1" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Your balance</p>
                <p className="mt-1 font-bold tabular-nums">{balance} credits</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">After booking</p>
                <p className={cn('mt-1 font-bold tabular-nums', balance - offer.cost < 0 && 'text-destructive')}>
                  {balance - offer.cost} credits
                </p>
              </div>
            </div>

            {own && (
              <div className="rounded-xl border border-info/30 bg-info-soft p-4 text-sm" data-testid="own-offer-note">
                <p className="flex items-start gap-2 font-semibold text-info">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  This is your own offer, so you can’t book it yourself.
                </p>
                <p className="mt-1 text-muted-foreground">
                  To book one of these slots, continue as another demo member — your choice of slot is kept.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {others.map((m) => (
                    <Button
                      key={m.id}
                      size="sm"
                      variant="outline"
                      className="gap-2 rounded-full bg-card pl-1"
                      onClick={() => {
                        switchMember(m.id)
                        setError(null)
                      }}
                    >
                      <MemberAvatar member={m} className="size-6 ring-0" />
                      Book as {m.name.split(' ')[0]}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {(error || (precheck && !own)) && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-danger-soft p-3 text-sm text-destructive"
                data-testid="booking-error"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>{error ?? precheck?.error}</span>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              The mentor receives your credits only after the session is completed. Cancel 2+ hours ahead for a full
              refund; later cancellations refund 50% (rounded down).
            </p>

            <DialogFooter>
              <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button className="gap-2 rounded-xl" onClick={confirm} disabled={!selected || busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <CalendarCheck className="size-4" />}
                {busy ? 'Confirming…' : selected ? `Confirm · ${fmtTime(selected.start)}` : 'Select a slot'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
