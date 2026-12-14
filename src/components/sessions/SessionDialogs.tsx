import { useEffect, useState } from 'react'
import { Loader2, Star } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { findMember, previewCancellation } from '@/lib/engine'
import { credits, fmtDate, fmtTime } from '@/lib/format'
import type { Booking } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

export function CancelDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
  const { now, cancel } = useStore()
  const [busy, setBusy] = useState(false)
  if (!booking) return null
  const { refund, full } = previewCancellation(booking, now)

  async function confirm() {
    if (!booking) return
    setBusy(true)
    const res = await cancel(booking.id)
    setBusy(false)
    if (res.ok) {
      toast.success('Session cancelled', {
        description: res.refund > 0 ? `${credits(res.refund)} refunded to your wallet.` : 'No credits were refunded (50% of 1 rounds down to 0).',
      })
      onClose()
    } else {
      toast.error('Could not cancel', { description: res.error })
      onClose()
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel this session?</DialogTitle>
          <DialogDescription>
            {booking.skillTitle} · {fmtDate(booking.start)}, {fmtTime(booking.start)}
          </DialogDescription>
        </DialogHeader>
        <div
          className={cn(
            'rounded-xl border p-4 text-sm',
            full ? 'border-success/30 bg-success-soft text-success' : 'border-warning/30 bg-warning-soft text-warning',
          )}
          data-testid="refund-preview"
        >
          {full ? (
            <p>
              The session is more than 2 hours away, so you get a <strong>full refund of {credits(refund)}</strong>.
            </p>
          ) : (
            <p>
              The session starts in less than 2 hours, so you get <strong>50% back: {credits(refund)}</strong> of the{' '}
              {booking.cost} you paid (rounded down).
            </p>
          )}
        </div>
        <p className="text-xs text-muted-foreground">The time slot will be released so someone else can book it.</p>
        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={busy}>
            Keep session
          </Button>
          <Button variant="destructive" className="gap-2 rounded-xl" onClick={confirm} disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {busy ? 'Cancelling…' : 'Cancel session'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

export function ReviewDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
  const { state, rate } = useStore()
  const [stars, setStars] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setStars(0)
    setComment('')
    setError(null)
  }, [booking?.id])

  if (!booking) return null
  const mentor = findMember(state, booking.mentorId)
  const shown = hover || stars

  async function submit() {
    if (!booking) return
    if (stars < 1) {
      setError('Please choose a rating from 1 to 5 stars.')
      return
    }
    setBusy(true)
    const res = await rate(booking.id, stars, comment)
    setBusy(false)
    if (res.ok) {
      toast.success('Thanks for your review!', { description: `You rated ${mentor?.name ?? 'your mentor'} ${stars}/5.` })
      onClose()
    } else {
      setError(res.error)
      toast.error('Could not save your rating', { description: res.error })
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rate your session</DialogTitle>
          <DialogDescription>
            {booking.skillTitle} with {mentor?.name}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-2 py-2">
          <div role="radiogroup" aria-label="Rating" className="flex gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={stars === n}
                aria-label={`${n} star${n === 1 ? '' : 's'}`}
                onMouseEnter={() => setHover(n)}
                onClick={() => {
                  setStars(n)
                  setError(null)
                }}
                className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Star className={cn('size-9 transition-colors', n <= shown ? 'fill-glow text-glow' : 'text-muted-foreground/40')} />
              </button>
            ))}
          </div>
          <p className="h-5 text-sm font-semibold text-muted-foreground">{LABELS[shown]}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="review-comment">Comment (optional)</Label>
          <Textarea
            id="review-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, 500))}
            placeholder="What did you learn? What could be better?"
            className="min-h-24 rounded-xl"
          />
          <p className="text-right text-xs text-muted-foreground">{comment.length}/500</p>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={busy}>
            Later
          </Button>
          <Button className="gap-2 rounded-xl" onClick={submit} disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            Submit rating
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
