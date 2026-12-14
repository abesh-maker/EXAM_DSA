import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, MessageSquareQuote, Presentation, Star } from 'lucide-react'
import { AnimatedNumber, CategoryIcon, CreditChip, EmptyState, MemberAvatar, RatingLabel, Stars } from '@/components/common'
import { PageBanner } from '@/components/layout/PageBanner'
import { CreateOfferForm } from '@/components/mentor/CreateOfferForm'
import { SessionCard } from '@/components/sessions/SessionCard'
import { CancelDialog, ReviewDialog } from '@/components/sessions/SessionDialogs'
import { availableSlots, findMember, isSlotTaken, memberStats, offerRating } from '@/lib/engine'
import { fmtDate, fmtTime } from '@/lib/format'
import { PAGE_CLIPS } from '@/lib/media'
import type { Booking } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

export default function MentorDeskPage() {
  const { state, me, now } = useStore()
  const stats = memberStats(state, me.id)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [rating, setRating] = useState<Booking | null>(null)
  const toComplete = state.bookings
    .filter((b) => b.mentorId === me.id && b.status === 'Booked')
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
  const offers = state.offers
    .filter((o) => o.mentorId === me.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const reviews = state.reviews
    .filter((r) => r.mentorId === me.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  return (
    <>
      <PageBanner
        clip={PAGE_CLIPS.mentor}
        eyebrow="Mentor Desk"
        title={
          <>
            Shape what you <span className="glow-text">know</span>
          </>
        }
        aside={
          <div className="flex gap-6 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-md">
            <div>
              <p className="flex items-center gap-1 text-3xl font-extrabold tabular-nums">
                {stats.mentorRating.average?.toFixed(1) ?? '—'} <Star className="size-5 fill-glow text-glow" />
              </p>
              <p className="text-xs text-white/70">{stats.mentorRating.count} reviews</p>
            </div>
            <div>
              <p className="text-3xl font-extrabold tabular-nums">{stats.completedAsMentor}</p>
              <p className="text-xs text-white/70">sessions taught</p>
            </div>
          </div>
        }
      >
        Publish offers, complete the sessions you teach, and read what learners say.
      </PageBanner>

      <section className="mx-auto mt-8 max-w-7xl px-3 sm:px-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Skill offers', value: stats.offersCreated },
            { label: 'Awaiting you', value: stats.upcomingAsMentor },
            { label: 'Credits earned', value: stats.earned },
            { label: 'Mentor rating', value: stats.mentorRating.average ?? 0, decimals: 1, none: stats.mentorRating.average === null },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border bg-card p-4">
              <p className="text-3xl font-extrabold tracking-tight">
                {s.none ? '—' : <AnimatedNumber value={s.value} decimals={s.decimals ?? 0} />}
              </p>
              <p className="text-sm text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <h2 className="text-2xl font-bold tracking-tight">Sessions you teach</h2>
          <p className="text-sm text-muted-foreground">
            Mark a session completed once it has started. The learner’s credits are then paid to you.
          </p>
          <div className="mt-4">
            {toComplete.length === 0 ? (
              <EmptyState icon={CalendarCheck} title="Nothing to complete right now">
                When learners book your offers, their sessions will appear here.
              </EmptyState>
            ) : (
              <ul className="space-y-3">
                {toComplete.map((b) => (
                  <SessionCard key={b.id} booking={b} onCancel={setCancelling} onRate={setRating} />
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.1fr_1fr]">
          <CreateOfferForm />

          <div>
            <h2 className="text-2xl font-bold tracking-tight">Your skill offers</h2>
            <p className="text-sm text-muted-foreground">{offers.length} published · slots update live as people book.</p>
            {offers.length === 0 && (
              <EmptyState icon={Presentation} title="No offers yet" className="mt-4">
                Use the form to publish your first skill.
              </EmptyState>
            )}
            <ul className="mt-4 space-y-3" data-testid="my-offers">
              {offers.map((o) => {
                const r = offerRating(state, o.id)
                const upcoming = o.slots.filter((s) => new Date(s.start) > now)
                const open = availableSlots(state, o, now).length
                return (
                    <li key={o.id} className="min-w-0 rounded-2xl border bg-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                            <CategoryIcon category={o.category} className="size-3.5" /> {o.category} · {o.level} · {o.duration} min
                          </p>
                          <h3 className="mt-1 font-bold tracking-tight">{o.title}</h3>
                          <RatingLabel average={r.average} count={r.count} className="mt-1" />
                        </div>
                        <CreditChip amount={o.cost} />
                      </div>
                      <p className={cn('mt-3 text-xs font-semibold', open ? 'text-success' : 'text-destructive')}>
                        {open ? `${open} of ${upcoming.length} upcoming slots open` : 'Fully Booked'}
                      </p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {upcoming.map((s) => {
                          const taken = isSlotTaken(state, s.id)
                          return (
                            <li
                              key={s.id}
                              className={cn(
                                'rounded-lg border px-2 py-1 text-[11px] font-semibold tabular-nums',
                                taken ? 'border-info/30 bg-info-soft text-info' : 'bg-background',
                              )}
                            >
                              {fmtDate(s.start)} {fmtTime(s.start)}
                              {taken && ' · booked'}
                            </li>
                          )
                        })}
                      </ul>
                    </li>
                )
              })}
            </ul>
          </div>
        </div>

        <div className="mt-12">
          <h2 className="text-2xl font-bold tracking-tight">Reviews from learners</h2>
          <div className="mt-4">
            {reviews.length === 0 ? (
              <EmptyState icon={MessageSquareQuote} title="No reviews yet">
                Reviews appear after learners rate completed sessions.
              </EmptyState>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {reviews.map((r) => {
                  const learner = findMember(state, r.learnerId)
                  const offer = state.offers.find((o) => o.id === r.offerId)
                  return (
                    <li key={r.id} className="flex min-w-0 flex-col rounded-2xl border bg-card p-5">
                      <Stars value={r.stars} size="size-4" />
                      <p className="mt-3 flex-1 text-sm">{r.comment ? `“${r.comment}”` : <em className="text-muted-foreground">No comment</em>}</p>
                      <div className="mt-4 flex items-center gap-2 border-t pt-3 text-xs">
                        {learner && <MemberAvatar member={learner} className="size-7 ring-0" />}
                        <div className="min-w-0">
                          <p className="font-semibold">{learner?.name}</p>
                          <p className="truncate text-muted-foreground">
                            {offer?.title} · {fmtDate(r.createdAt)}
                          </p>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            Want to learn instead?{' '}
            <Link to="/marketplace" className="font-semibold text-sanguigna underline-offset-2 hover:underline dark:text-glow-soft">
              Browse the marketplace
            </Link>
          </p>
        </div>
      </section>

      {cancelling && <CancelDialog booking={cancelling} onClose={() => setCancelling(null)} />}
      {rating && <ReviewDialog booking={rating} onClose={() => setRating(null)} />}
    </>
  )
}
