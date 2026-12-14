// Centralized, pure business logic. Every function takes the current state and
// an explicit `now`, and returns a brand-new state (never mutates its input).
// The UI, the seed data and the tests all go through these same functions, so
// one set of rules guards every credit that moves.

import {
  CATEGORIES,
  DURATIONS,
  FULL_REFUND_WINDOW_MS,
  LEVELS,
  MAX_ACTIVE_BOOKINGS,
  MAX_COST,
  MAX_SLOTS_PER_OFFER,
  MAX_NOTES_PER_SESSION,
  MAX_TAGS,
  MIN_COST,
  NOTE_MAX_LENGTH,
  type AppState,
  type Booking,
  type Category,
  type Duration,
  type Level,
  type Member,
  type Offer,
  type Review,
  type SessionNote,
  type Slot,
  type Transaction,
  type TransactionType,
} from './types'

// ---------------------------------------------------------------------------
// Results and errors
// ---------------------------------------------------------------------------

export type ErrorCode =
  | 'MEMBER_NOT_FOUND'
  | 'OFFER_NOT_FOUND'
  | 'SLOT_NOT_FOUND'
  | 'BOOKING_NOT_FOUND'
  | 'OWN_OFFER'
  | 'FULLY_BOOKED'
  | 'SLOT_IN_PAST'
  | 'SLOT_TAKEN'
  | 'BOOKING_LIMIT'
  | 'TIME_CONFLICT'
  | 'INSUFFICIENT_CREDITS'
  | 'NOT_LEARNER'
  | 'NOT_MENTOR'
  | 'ALREADY_CANCELLED'
  | 'ALREADY_COMPLETED'
  | 'NOT_BOOKED'
  | 'SESSION_ENDED'
  | 'NOT_STARTED'
  | 'DUPLICATE_TRANSACTION'
  | 'NOT_COMPLETED'
  | 'ALREADY_RATED'
  | 'INVALID_RATING'
  | 'INVALID_OFFER'
  | 'NOT_PARTICIPANT'
  | 'INVALID_NOTE'
  | 'NOTE_NOT_FOUND'

export interface EngineError {
  ok: false
  code: ErrorCode
  error: string
  fieldErrors?: OfferFieldErrors
}

export type EngineResult<T = object> = ({ ok: true; state: AppState } & T) | EngineError

const fail = (code: ErrorCode, error: string, extra?: Partial<EngineError>): EngineError => ({
  ok: false,
  code,
  error,
  ...extra,
})

// ---------------------------------------------------------------------------
// IDs
// ---------------------------------------------------------------------------

export type IdFactory = (prefix: string) => string

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export const randomId: IdFactory = (prefix) => {
  const bytes = new Uint8Array(8)
  globalThis.crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length]
  return `${prefix}-${out}`
}

/** Generates an id that is guaranteed not to collide with ids already in use. */
function uniqueId(ids: IdFactory, prefix: string, taken: (id: string) => boolean): string {
  for (let i = 0; i < 50; i++) {
    const id = ids(prefix)
    if (!taken(id)) return id
  }
  throw new Error(`Could not generate a unique ${prefix} id`)
}

// ---------------------------------------------------------------------------
// Time helpers
// ---------------------------------------------------------------------------

const ms = (iso: string) => new Date(iso).getTime()
export const slotEnd = (start: string, duration: number) =>
  new Date(ms(start) + duration * 60_000).toISOString()
export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  aStart < bEnd && bStart < aEnd

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

export const findMember = (s: AppState, id: string) => s.members.find((m) => m.id === id)
export const findOffer = (s: AppState, id: string) => s.offers.find((o) => o.id === id)
export const findBooking = (s: AppState, id: string) => s.bookings.find((b) => b.id === id)

export function getBalance(s: AppState, memberId: string): number {
  const member = findMember(s, memberId)
  if (!member) return 0
  return s.transactions
    .filter((t) => t.memberId === memberId)
    .reduce((sum, t) => sum + t.amount, member.startingBalance)
}

export interface WalletSummary {
  startingBalance: number
  balance: number
  earned: number
  spent: number
  refunded: number
  transactions: Transaction[]
  /** True when balance === startingBalance + sum(ledger). Always true by construction. */
  verified: boolean
}

export function getWallet(s: AppState, memberId: string): WalletSummary {
  const member = findMember(s, memberId)
  const start = member?.startingBalance ?? 0
  const txs = s.transactions
    .filter((t) => t.memberId === memberId)
    .sort((a, b) => ms(b.createdAt) - ms(a.createdAt) || b.id.localeCompare(a.id))
  const sumOf = (type: TransactionType) =>
    txs.filter((t) => t.type === type).reduce((n, t) => n + Math.abs(t.amount), 0)
  const earned = sumOf('Earning')
  const spent = sumOf('Booking')
  const refunded = sumOf('Refund')
  const balance = getBalance(s, memberId)
  return {
    startingBalance: start,
    balance,
    earned,
    spent,
    refunded,
    transactions: txs,
    verified: balance === start + txs.reduce((n, t) => n + t.amount, 0) && balance === start + earned - spent + refunded,
  }
}

/** A slot is taken while a non-cancelled booking holds it. */
export const isSlotTaken = (s: AppState, slotId: string) =>
  s.bookings.some((b) => b.slotId === slotId && b.status !== 'Cancelled')

export const availableSlots = (s: AppState, offer: Offer, now: Date): Slot[] =>
  offer.slots
    .filter((slot) => ms(slot.start) > now.getTime() && !isSlotTaken(s, slot.id))
    .sort((a, b) => ms(a.start) - ms(b.start))

export const isFullyBooked = (s: AppState, offer: Offer, now: Date) =>
  availableSlots(s, offer, now).length === 0

export const activeBookings = (s: AppState, learnerId: string) =>
  s.bookings.filter((b) => b.learnerId === learnerId && b.status === 'Booked')

export interface RatingStats {
  average: number | null
  count: number
}

function ratingOf(reviews: Review[]): RatingStats {
  if (reviews.length === 0) return { average: null, count: 0 }
  const avg = reviews.reduce((n, r) => n + r.stars, 0) / reviews.length
  return { average: Math.round(avg * 10) / 10, count: reviews.length }
}

export const offerRating = (s: AppState, offerId: string) =>
  ratingOf(s.reviews.filter((r) => r.offerId === offerId))
export const mentorRating = (s: AppState, mentorId: string) =>
  ratingOf(s.reviews.filter((r) => r.mentorId === mentorId))

export function sessionsFor(s: AppState, memberId: string): Booking[] {
  return s.bookings
    .filter((b) => b.learnerId === memberId || b.mentorId === memberId)
    .sort((a, b) => ms(a.start) - ms(b.start))
}

export function refundFor(cost: number, start: string, now: Date): number {
  const msUntil = ms(start) - now.getTime()
  return msUntil >= FULL_REFUND_WINDOW_MS ? cost : Math.floor(cost / 2)
}

export interface MemberStats {
  balance: number
  earned: number
  spent: number
  refunded: number
  upcomingAsLearner: number
  upcomingAsMentor: number
  completedAsLearner: number
  completedAsMentor: number
  offersCreated: number
  mentorRating: RatingStats
}

export function memberStats(s: AppState, memberId: string): MemberStats {
  const w = getWallet(s, memberId)
  const mine = sessionsFor(s, memberId)
  const count = (pred: (b: Booking) => boolean) => mine.filter(pred).length
  return {
    balance: w.balance,
    earned: w.earned,
    spent: w.spent,
    refunded: w.refunded,
    upcomingAsLearner: count((b) => b.learnerId === memberId && b.status === 'Booked'),
    upcomingAsMentor: count((b) => b.mentorId === memberId && b.status === 'Booked'),
    completedAsLearner: count((b) => b.learnerId === memberId && b.status === 'Completed'),
    completedAsMentor: count((b) => b.mentorId === memberId && b.status === 'Completed'),
    offersCreated: s.offers.filter((o) => o.mentorId === memberId).length,
    mentorRating: mentorRating(s, memberId),
  }
}

export interface LeaderboardRow {
  member: Member
  rating: RatingStats
  sessionsTaught: number
  creditsEarned: number
}

export function leaderboard(s: AppState): LeaderboardRow[] {
  return s.members
    .map((member) => ({
      member,
      rating: mentorRating(s, member.id),
      sessionsTaught: s.bookings.filter((b) => b.mentorId === member.id && b.status === 'Completed').length,
      creditsEarned: getWallet(s, member.id).earned,
    }))
    .sort(
      (a, b) =>
        (b.rating.average ?? 0) - (a.rating.average ?? 0) ||
        b.sessionsTaught - a.sessionsTaught ||
        b.creditsEarned - a.creditsEarned,
    )
}

/** Offers the member could book right now, ranked by interest, novelty and rating. */
export function recommendations(s: AppState, memberId: string, now: Date, limit = 4): Offer[] {
  const member = findMember(s, memberId)
  if (!member) return []
  const learnedCategories = new Set(
    s.bookings.filter((b) => b.learnerId === memberId && b.status !== 'Cancelled').map((b) => b.category),
  )
  const activeOfferIds = new Set(activeBookings(s, memberId).map((b) => b.offerId))
  return s.offers
    .filter((o) => o.mentorId !== memberId && !activeOfferIds.has(o.id) && !isFullyBooked(s, o, now))
    .map((o) => {
      const r = offerRating(s, o.id)
      const score =
        (member.interests.includes(o.category) ? 4 : 0) +
        (learnedCategories.has(o.category) ? 0 : 1.5) +
        (r.average ?? 3.5) +
        Math.min(r.count, 5) * 0.1
      return { o, score }
    })
    .sort((a, b) => b.score - a.score || a.o.cost - b.o.cost)
    .filter((x, i, all) => all.findIndex((y) => y.o.category === x.o.category) === i) // one per category
    .slice(0, limit)
    .map((x) => x.o)
}

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

export interface BookingInput {
  learnerId: string
  offerId: string
  slotId: string
}

/** Validates every booking rule. Returns null when the booking is allowed. */
export function validateBooking(s: AppState, input: BookingInput, now: Date): EngineError | null {
  const learner = findMember(s, input.learnerId)
  if (!learner) return fail('MEMBER_NOT_FOUND', 'The selected member does not exist.')
  const offer = findOffer(s, input.offerId)
  if (!offer) return fail('OFFER_NOT_FOUND', 'This skill offer does not exist or has been removed.')
  const slot = offer.slots.find((sl) => sl.id === input.slotId)
  if (!slot) return fail('SLOT_NOT_FOUND', 'The selected time slot does not exist for this offer.')
  if (offer.mentorId === learner.id) return fail('OWN_OFFER', 'You cannot book your own skill offer.')
  if (isFullyBooked(s, offer, now)) return fail('FULLY_BOOKED', 'This offer is fully booked — no slots are left.')
  if (ms(slot.start) <= now.getTime())
    return fail('SLOT_IN_PAST', 'This time slot has already started or is in the past. Please pick a later slot.')
  if (isSlotTaken(s, slot.id)) return fail('SLOT_TAKEN', 'Someone has already booked this slot. Please pick another one.')

  if (activeBookings(s, learner.id).length >= MAX_ACTIVE_BOOKINGS)
    return fail(
      'BOOKING_LIMIT',
      `You already have ${MAX_ACTIVE_BOOKINGS} active bookings. Complete or cancel one before booking another.`,
    )

  const start = ms(slot.start)
  const end = start + offer.duration * 60_000
  const clash = s.bookings.find(
    (b) =>
      b.status === 'Booked' &&
      (b.learnerId === learner.id || b.mentorId === learner.id) &&
      overlaps(start, end, ms(b.start), ms(b.end)),
  )
  if (clash) {
    const role = clash.learnerId === learner.id ? 'learning' : 'teaching'
    return fail('TIME_CONFLICT', `This overlaps another session you are ${role}: "${clash.skillTitle}".`)
  }

  const balance = getBalance(s, learner.id)
  if (balance < offer.cost)
    return fail(
      'INSUFFICIENT_CREDITS',
      `Not enough credits: this session costs ${offer.cost} and your balance is ${balance}.`,
    )
  return null
}

export function bookSession(
  s: AppState,
  input: BookingInput,
  now: Date,
  ids: IdFactory = randomId,
): EngineResult<{ booking: Booking }> {
  const err = validateBooking(s, input, now)
  if (err) return err
  const offer = findOffer(s, input.offerId)!
  const slot = offer.slots.find((sl) => sl.id === input.slotId)!

  const bookingId = uniqueId(ids, 'BK', (id) => s.bookings.some((b) => b.id === id))
  const nowIso = now.toISOString()
  const booking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId: input.learnerId,
    mentorId: offer.mentorId,
    skillTitle: offer.title,
    category: offer.category,
    start: slot.start,
    end: slotEnd(slot.start, offer.duration),
    duration: offer.duration,
    cost: offer.cost,
    status: 'Booked',
    createdAt: nowIso,
  }
  const tx = makeTransaction(s, ids, {
    memberId: input.learnerId,
    type: 'Booking',
    amount: -offer.cost,
    createdAt: nowIso,
    bookingId,
    description: `Booked "${offer.title}"`,
  })
  if (!tx.ok) return tx
  return {
    ok: true,
    booking,
    state: { ...s, bookings: [...s.bookings, booking], transactions: [...s.transactions, tx.tx] },
  }
}

/** Creates a ledger entry. Refuses a second entry of the same type for the same booking. */
function makeTransaction(
  s: AppState,
  ids: IdFactory,
  t: Omit<Transaction, 'id'>,
): { ok: true; tx: Transaction } | EngineError {
  if (s.transactions.some((x) => x.bookingId === t.bookingId && x.type === t.type))
    return fail('DUPLICATE_TRANSACTION', `A ${t.type.toLowerCase()} for booking ${t.bookingId} has already been recorded.`)
  const id = uniqueId(ids, 'TX', (x) => s.transactions.some((tx) => tx.id === x))
  return { ok: true, tx: { id, ...t } }
}

const replaceBooking = (s: AppState, b: Booking) => s.bookings.map((x) => (x.id === b.id ? b : x))

// ---------------------------------------------------------------------------
// Cancellation
// ---------------------------------------------------------------------------

export function previewCancellation(booking: Booking, now: Date) {
  const refund = refundFor(booking.cost, booking.start, now)
  return { refund, full: refund === booking.cost }
}

export function cancelBooking(
  s: AppState,
  input: { bookingId: string; memberId: string },
  now: Date,
  ids: IdFactory = randomId,
): EngineResult<{ booking: Booking; refund: number }> {
  const booking = findBooking(s, input.bookingId)
  if (!booking) return fail('BOOKING_NOT_FOUND', 'This booking does not exist.')
  if (booking.learnerId !== input.memberId)
    return fail('NOT_LEARNER', 'Only the learner who booked this session can cancel it.')
  if (booking.status === 'Cancelled') return fail('ALREADY_CANCELLED', 'This session has already been cancelled.')
  if (booking.status === 'Completed') return fail('ALREADY_COMPLETED', 'Completed sessions cannot be cancelled.')
  if (ms(booking.end) <= now.getTime())
    return fail('SESSION_ENDED', 'This session has already ended, so it can no longer be cancelled.')

  const refund = refundFor(booking.cost, booking.start, now)
  const nowIso = now.toISOString()
  let transactions = s.transactions
  if (refund > 0) {
    const tx = makeTransaction(s, ids, {
      memberId: booking.learnerId,
      type: 'Refund',
      amount: refund,
      createdAt: nowIso,
      bookingId: booking.id,
      description:
        refund === booking.cost
          ? `Full refund for "${booking.skillTitle}"`
          : `50% refund for "${booking.skillTitle}" (cancelled within 2 hours)`,
    })
    if (!tx.ok) return fail('DUPLICATE_TRANSACTION', 'A refund for this booking has already been issued.')
    transactions = [...transactions, tx.tx]
  }
  const updated: Booking = { ...booking, status: 'Cancelled', cancelledAt: nowIso, refundAmount: refund }
  return { ok: true, booking: updated, refund, state: { ...s, bookings: replaceBooking(s, updated), transactions } }
}

// ---------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------

export function canComplete(booking: Booking, memberId: string, now: Date) {
  return booking.mentorId === memberId && booking.status === 'Booked' && ms(booking.start) <= now.getTime()
}

export function completeSession(
  s: AppState,
  input: { bookingId: string; memberId: string },
  now: Date,
  ids: IdFactory = randomId,
): EngineResult<{ booking: Booking; earned: number }> {
  const booking = findBooking(s, input.bookingId)
  if (!booking) return fail('BOOKING_NOT_FOUND', 'This booking does not exist.')
  if (booking.mentorId !== input.memberId)
    return fail('NOT_MENTOR', 'Only the mentor of this session can mark it as completed.')
  if (booking.status === 'Cancelled') return fail('ALREADY_CANCELLED', 'Cancelled sessions cannot be completed.')
  if (booking.status === 'Completed') return fail('ALREADY_COMPLETED', 'This session has already been completed.')
  if (ms(booking.start) > now.getTime())
    return fail('NOT_STARTED', 'This session has not started yet. You can complete it once its start time has passed.')

  const nowIso = now.toISOString()
  const tx = makeTransaction(s, ids, {
    memberId: booking.mentorId,
    type: 'Earning',
    amount: booking.cost,
    createdAt: nowIso,
    bookingId: booking.id,
    description: `Earned for teaching "${booking.skillTitle}"`,
  })
  if (!tx.ok) return fail('DUPLICATE_TRANSACTION', 'Earnings for this session have already been paid.')
  const updated: Booking = { ...booking, status: 'Completed', completedAt: nowIso }
  return {
    ok: true,
    booking: updated,
    earned: booking.cost,
    state: { ...s, bookings: replaceBooking(s, updated), transactions: [...s.transactions, tx.tx] },
  }
}

// ---------------------------------------------------------------------------
// Ratings
// ---------------------------------------------------------------------------

export function rateSession(
  s: AppState,
  input: { bookingId: string; memberId: string; stars: number; comment?: string },
  now: Date,
  ids: IdFactory = randomId,
): EngineResult<{ review: Review }> {
  const booking = findBooking(s, input.bookingId)
  if (!booking) return fail('BOOKING_NOT_FOUND', 'This booking does not exist.')
  if (booking.learnerId !== input.memberId) return fail('NOT_LEARNER', 'Only the learner of this session can rate it.')
  if (booking.status === 'Cancelled') return fail('ALREADY_CANCELLED', 'Cancelled sessions cannot be rated.')
  if (booking.status !== 'Completed')
    return fail('NOT_COMPLETED', 'You can rate this session after the mentor marks it as completed.')
  if (booking.reviewId || s.reviews.some((r) => r.bookingId === booking.id))
    return fail('ALREADY_RATED', 'You have already rated this session.')
  if (!Number.isInteger(input.stars) || input.stars < 1 || input.stars > 5)
    return fail('INVALID_RATING', 'Please choose a rating from 1 to 5 stars.')
  const comment = (input.comment ?? '').trim()
  if (comment.length > 500) return fail('INVALID_RATING', 'Reviews can be at most 500 characters.')

  const review: Review = {
    id: uniqueId(ids, 'RV', (x) => s.reviews.some((r) => r.id === x)),
    bookingId: booking.id,
    offerId: booking.offerId,
    mentorId: booking.mentorId,
    learnerId: booking.learnerId,
    stars: input.stars,
    comment,
    createdAt: now.toISOString(),
  }
  const updated: Booking = { ...booking, reviewId: review.id }
  return {
    ok: true,
    review,
    state: { ...s, bookings: replaceBooking(s, updated), reviews: [...s.reviews, review] },
  }
}

// ---------------------------------------------------------------------------
// Running notes
// ---------------------------------------------------------------------------

/** A member's own notes for one session, oldest first. Notes are private to their author. */
export const notesFor = (s: AppState, bookingId: string, memberId: string): SessionNote[] =>
  (s.notes ?? [])
    .filter((n) => n.bookingId === bookingId && n.memberId === memberId)
    .sort((a, b) => ms(a.createdAt) - ms(b.createdAt))

/** In progress: booked, started and not yet over. */
export const isLive = (b: Booking, now: Date) =>
  b.status === 'Booked' && ms(b.start) <= now.getTime() && now.getTime() < ms(b.end)

/** Why this member cannot write notes on this session right now, or null if they can. */
export function noteBlocker(s: AppState, booking: Booking | undefined, memberId: string, now: Date): EngineError | null {
  if (!booking) return fail('BOOKING_NOT_FOUND', 'This booking does not exist.')
  if (booking.learnerId !== memberId && booking.mentorId !== memberId)
    return fail('NOT_PARTICIPANT', 'Only the learner and mentor of this session can keep notes on it.')
  if (booking.status === 'Cancelled') return fail('ALREADY_CANCELLED', 'This session was cancelled, so it has no notes.')
  if (ms(booking.start) > now.getTime())
    return fail('NOT_STARTED', 'Notes open when the session starts.')
  if (notesFor(s, booking.id, memberId).length >= MAX_NOTES_PER_SESSION)
    return fail('INVALID_NOTE', `You can keep up to ${MAX_NOTES_PER_SESSION} notes per session.`)
  return null
}

export function addNote(
  s: AppState,
  input: { bookingId: string; memberId: string; text: string },
  now: Date,
  ids: IdFactory = randomId,
): EngineResult<{ note: SessionNote }> {
  const booking = findBooking(s, input.bookingId)
  const blocked = noteBlocker(s, booking, input.memberId, now)
  if (blocked) return blocked
  const text = input.text.trim()
  if (!text) return fail('INVALID_NOTE', 'Write something before adding a note.')
  if (text.length > NOTE_MAX_LENGTH) return fail('INVALID_NOTE', `Notes can be at most ${NOTE_MAX_LENGTH} characters.`)
  const notes = s.notes ?? []
  const note: SessionNote = {
    id: uniqueId(ids, 'NT', (x) => notes.some((n) => n.id === x)),
    bookingId: booking!.id,
    memberId: input.memberId,
    text,
    createdAt: now.toISOString(),
  }
  return { ok: true, note, state: { ...s, notes: [...notes, note] } }
}

export function deleteNote(s: AppState, input: { noteId: string; memberId: string }): EngineResult {
  const note = (s.notes ?? []).find((n) => n.id === input.noteId)
  if (!note) return fail('NOTE_NOT_FOUND', 'This note no longer exists.')
  if (note.memberId !== input.memberId) return fail('NOT_PARTICIPANT', 'You can only delete your own notes.')
  return { ok: true, state: { ...s, notes: (s.notes ?? []).filter((n) => n.id !== note.id) } }
}

// ---------------------------------------------------------------------------
// Offer creation
// ---------------------------------------------------------------------------

export interface SlotInput {
  date: string // YYYY-MM-DD (local)
  time: string // HH:mm (local, 24h)
}

export interface OfferInput {
  mentorId: string
  title: string
  description: string
  category: string
  level: string
  duration: number | string
  cost: number | string
  tags: string[] | string
  slots: SlotInput[]
}

export type OfferFieldErrors = Partial<
  Record<'title' | 'description' | 'category' | 'level' | 'duration' | 'cost' | 'tags' | 'slots', string>
>

/** Parses a local date + time. Returns null for malformed or impossible values (e.g. 2026-02-30). */
export function parseLocalSlot(date: string, time: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '')
  const tm = /^(\d{2}):(\d{2})$/.exec(time ?? '')
  if (!dm || !tm) return null
  const [y, mo, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])]
  const [h, mi] = [Number(tm[1]), Number(tm[2])]
  if (h > 23 || mi > 59) return null
  const dt = new Date(y, mo - 1, d, h, mi, 0, 0)
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null
  return dt
}

export function normalizeTags(tags: string[] | string): string[] {
  const list = Array.isArray(tags) ? tags : tags.split(',')
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of list) {
    const t = raw.trim().replace(/^#/, '').replace(/\s+/g, ' ')
    if (!t) continue
    const key = t.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(t)
  }
  return out
}

export function validateOffer(
  s: AppState,
  input: OfferInput,
  now: Date,
): { errors: OfferFieldErrors; slotStarts: Date[] } {
  const errors: OfferFieldErrors = {}
  const title = (input.title ?? '').trim()
  const description = (input.description ?? '').trim()
  if (!title) errors.title = 'Title is required.'
  else if (title.length < 4) errors.title = 'Title must be at least 4 characters.'
  else if (title.length > 80) errors.title = 'Title must be at most 80 characters.'

  if (!description) errors.description = 'Description is required.'
  else if (description.length < 20) errors.description = 'Description must be at least 20 characters.'
  else if (description.length > 600) errors.description = 'Description must be at most 600 characters.'

  if (!input.category) errors.category = 'Please choose a category.'
  else if (!(CATEGORIES as readonly string[]).includes(input.category)) errors.category = 'Invalid category.'

  if (!(LEVELS as readonly string[]).includes(input.level)) errors.level = 'Choose Beginner, Intermediate or Advanced.'

  const duration = Number(input.duration)
  if (!(DURATIONS as readonly number[]).includes(duration)) errors.duration = 'Duration must be 30 or 60 minutes.'

  const costRaw = input.cost
  const cost = typeof costRaw === 'string' && costRaw.trim() === '' ? NaN : Number(costRaw)
  if (!Number.isInteger(cost) || cost < MIN_COST || cost > MAX_COST)
    errors.cost = `Credit cost must be a whole number from ${MIN_COST} to ${MAX_COST}.`

  const tags = normalizeTags(input.tags ?? [])
  if (tags.length > MAX_TAGS) errors.tags = `Use at most ${MAX_TAGS} tags.`
  else if (tags.some((t) => t.length > 24)) errors.tags = 'Each tag must be at most 24 characters.'

  const slotStarts: Date[] = []
  const slots = input.slots ?? []
  if (slots.length === 0) errors.slots = 'Add at least one available time slot.'
  else if (slots.length > MAX_SLOTS_PER_OFFER) errors.slots = `Add at most ${MAX_SLOTS_PER_OFFER} time slots.`
  else {
    const dur = (DURATIONS as readonly number[]).includes(duration) ? duration : 60
    for (const sl of slots) {
      const dt = parseLocalSlot(sl.date, sl.time)
      if (!dt) {
        errors.slots = `Invalid date or time: ${sl.date || '(no date)'} ${sl.time || '(no time)'}.`
        break
      }
      if (dt.getTime() <= now.getTime()) {
        errors.slots = `The slot ${sl.date} ${sl.time} is in the past. Choose a future date and time.`
        break
      }
      if (slotStarts.some((x) => x.getTime() === dt.getTime())) {
        errors.slots = `Duplicate time slot: ${sl.date} ${sl.time}.`
        break
      }
      const clash = slotStarts.find((x) => overlaps(dt.getTime(), dt.getTime() + dur * 60_000, x.getTime(), x.getTime() + dur * 60_000))
      if (clash) {
        errors.slots = `The slot ${sl.date} ${sl.time} overlaps another slot in this offer.`
        break
      }
      // Overlap with the mentor's other slots and sessions.
      const sStart = dt.getTime()
      const sEnd = sStart + dur * 60_000
      const other = s.offers
        .filter((o) => o.mentorId === input.mentorId)
        .flatMap((o) => o.slots.map((x) => ({ o, x })))
        .find(({ o, x }) => {
          if (ms(x.start) <= now.getTime()) return false
          return overlaps(sStart, sEnd, ms(x.start), ms(x.start) + o.duration * 60_000)
        })
      if (other) {
        errors.slots = `The slot ${sl.date} ${sl.time} overlaps your existing slot for "${other.o.title}".`
        break
      }
      const learning = s.bookings.find(
        (b) => b.learnerId === input.mentorId && b.status === 'Booked' && overlaps(sStart, sEnd, ms(b.start), ms(b.end)),
      )
      if (learning) {
        errors.slots = `The slot ${sl.date} ${sl.time} overlaps a session you are attending: "${learning.skillTitle}".`
        break
      }
      slotStarts.push(dt)
    }
  }
  return { errors, slotStarts }
}

export function createOffer(
  s: AppState,
  input: OfferInput,
  now: Date,
  ids: IdFactory = randomId,
): EngineResult<{ offer: Offer }> {
  if (!findMember(s, input.mentorId)) return fail('MEMBER_NOT_FOUND', 'The selected member does not exist.')
  const { errors, slotStarts } = validateOffer(s, input, now)
  const keys = Object.keys(errors) as (keyof OfferFieldErrors)[]
  if (keys.length > 0) return fail('INVALID_OFFER', errors[keys[0]]!, { fieldErrors: errors })

  const offerId = uniqueId(ids, 'OF', (x) => s.offers.some((o) => o.id === x))
  const usedSlotIds = new Set(s.offers.flatMap((o) => o.slots.map((x) => x.id)))
  const slots: Slot[] = slotStarts
    .sort((a, b) => a.getTime() - b.getTime())
    .map((d) => {
      const id = uniqueId(ids, 'SL', (x) => usedSlotIds.has(x))
      usedSlotIds.add(id)
      return { id, start: d.toISOString() }
    })
  const offer: Offer = {
    id: offerId,
    mentorId: input.mentorId,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category as Category,
    level: input.level as Level,
    duration: Number(input.duration) as Duration,
    cost: Number(input.cost),
    tags: normalizeTags(input.tags),
    slots,
    createdAt: now.toISOString(),
  }
  return { ok: true, offer, state: { ...s, offers: [...s.offers, offer] } }
}

// ---------------------------------------------------------------------------
// Ledger audit — used by the wallet badge and the tests.
// ---------------------------------------------------------------------------

export function auditLedger(s: AppState): string[] {
  const issues: string[] = []
  const ids = new Set<string>()
  for (const t of s.transactions) {
    if (ids.has(t.id)) issues.push(`Duplicate transaction id ${t.id}`)
    ids.add(t.id)
  }
  for (const m of s.members) {
    const bal = getBalance(s, m.id)
    if (bal < 0) issues.push(`${m.name} has a negative balance (${bal})`)
  }
  for (const b of s.bookings) {
    const txs = s.transactions.filter((t) => t.bookingId === b.id)
    const of = (type: TransactionType) => txs.filter((t) => t.type === type)
    const bookingTx = of('Booking')
    if (bookingTx.length !== 1 || bookingTx[0].amount !== -b.cost || bookingTx[0].memberId !== b.learnerId)
      issues.push(`Booking ${b.id} must have exactly one booking debit of ${b.cost}`)
    const refunds = of('Refund')
    const earnings = of('Earning')
    if (refunds.length > 1) issues.push(`Booking ${b.id} was refunded more than once`)
    if (earnings.length > 1) issues.push(`Booking ${b.id} paid the mentor more than once`)
    if (b.status === 'Booked' && (refunds.length || earnings.length))
      issues.push(`Active booking ${b.id} has a refund or earning`)
    if (b.status === 'Completed') {
      if (refunds.length) issues.push(`Completed booking ${b.id} was refunded`)
      if (earnings.length !== 1 || earnings[0].amount !== b.cost || earnings[0].memberId !== b.mentorId)
        issues.push(`Completed booking ${b.id} must pay the mentor ${b.cost}`)
    }
    if (b.status === 'Cancelled') {
      if (earnings.length) issues.push(`Cancelled booking ${b.id} paid the mentor`)
      const expected = b.refundAmount ?? 0
      const got = refunds.reduce((n, t) => n + t.amount, 0)
      if (got !== expected) issues.push(`Cancelled booking ${b.id} refund mismatch (${got} vs ${expected})`)
      if (expected > b.cost) issues.push(`Cancelled booking ${b.id} refunded more than it cost`)
    }
  }
  const slotHolders = new Map<string, number>()
  for (const b of s.bookings)
    if (b.status !== 'Cancelled') slotHolders.set(b.slotId, (slotHolders.get(b.slotId) ?? 0) + 1)
  for (const [slot, n] of slotHolders) if (n > 1) issues.push(`Slot ${slot} is held by ${n} bookings`)
  return issues
}
