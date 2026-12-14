import { useState } from 'react'
import { motion } from 'framer-motion'
import { CalendarClock, Clock, Lock } from 'lucide-react'
import { CategoryIcon, CreditChip, MemberAvatar, RatingLabel } from '@/components/common'
import { HoverVideo } from '@/components/media/Video'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { availableSlots, findMember, offerRating } from '@/lib/engine'
import { CATEGORY_CLIPS } from '@/lib/media'
import type { Offer } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

const LEVEL_STYLE = {
  Beginner: 'bg-success-soft text-success',
  Intermediate: 'bg-warning-soft text-warning',
  Advanced: 'bg-danger-soft text-destructive',
} as const

export function OfferCard({ offer, onBook }: { offer: Offer; onBook: (offer: Offer) => void }) {
  const { state, me, now } = useStore()
  const [hover, setHover] = useState(false)
  const mentor = findMember(state, offer.mentorId)
  const rating = offerRating(state, offer.id)
  const open = availableSlots(state, offer, now)
  const fullyBooked = open.length === 0
  const own = offer.mentorId === me.id

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.35 }}
      className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_1px_0_rgba(27,35,39,0.04)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(27,35,39,0.55)]"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setHover(true)}
      onBlurCapture={() => setHover(false)}
      data-testid="offer-card"
      aria-label={offer.title}
    >
      <div className="relative">
        <HoverVideo clip={CATEGORY_CLIPS[offer.category]} active={hover} alt="" className="aspect-[16/10]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent" aria-hidden="true" />
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
          <CategoryIcon category={offer.category} className="size-3.5" /> {offer.category}
        </span>
        <CreditChip amount={offer.cost} className="absolute top-3 right-3 shadow-md" />
        <div className="absolute bottom-3 left-3 flex gap-1.5">
          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', LEVEL_STYLE[offer.level])}>{offer.level}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-ink">
            <Clock className="size-3" /> {offer.duration} min
          </span>
        </div>
        {fullyBooked && (
          <span className="absolute right-3 bottom-3 rotate-[-4deg] rounded-md border-2 border-white bg-rosso px-2 py-0.5 text-xs font-extrabold tracking-wide text-white uppercase shadow-lg">
            Fully Booked
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg leading-snug font-bold tracking-tight">{offer.title}</h3>
        <RatingLabel average={rating.average} count={rating.count} className="mt-1.5" />
        <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{offer.description}</p>
        {offer.tags.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
            {offer.tags.map((t) => (
              <li key={t}>
                <Badge variant="secondary" className="rounded-full text-[11px] font-medium">
                  #{t}
                </Badge>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-5">
          <div className="mb-4 flex items-center justify-between gap-3 border-t pt-4">
            <span className="flex min-w-0 items-center gap-2">
              {mentor && <MemberAvatar member={mentor} className="size-7 ring-0" />}
              <span className="min-w-0">
                <span className="block text-[11px] text-muted-foreground">Mentor</span>
                <span className="block truncate text-sm font-semibold" data-testid="offer-mentor">
                  {mentor?.name ?? 'Unknown'}
                </span>
              </span>
            </span>
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1 text-xs font-semibold',
                fullyBooked ? 'text-destructive' : 'text-success',
              )}
              data-testid="offer-slots"
            >
              <CalendarClock className="size-3.5" />
              {fullyBooked ? 'Fully Booked' : `${open.length} slot${open.length === 1 ? '' : 's'} available`}
            </span>
          </div>
          {own ? (
            <Button
              variant="secondary"
              className="w-full gap-2 rounded-xl"
              onClick={() => onBook(offer)}
              aria-label="Your own offer: view time slots"
            >
              <Lock className="size-4" /> Your own offer · view slots
            </Button>
          ) : fullyBooked ? (
            <Button variant="secondary" className="w-full rounded-xl" disabled>
              Fully Booked
            </Button>
          ) : (
            <Button className="w-full rounded-xl" onClick={() => onBook(offer)}>
              Book a session
            </Button>
          )}
        </div>
      </div>
    </motion.article>
  )
}
