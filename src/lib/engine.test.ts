import { describe, expect, it } from 'vitest'
import {
  auditLedger,
  availableSlots,
  bookSession,
  cancelBooking,
  completeSession,
  createOffer,
  findOffer,
  getBalance,
  getWallet,
  isFullyBooked,
  mentorRating,
  offerRating,
  parseLocalSlot,
  addNote,
  deleteNote,
  isLive,
  notesFor,
  rateSession,
  refundFor,
  type OfferInput,
} from './engine'
import { buildSeedState } from './seed'
import { CATEGORIES, NOTE_MAX_LENGTH, STARTING_BALANCE, STATE_VERSION, type AppState, type Member } from './types'

const MIN = 60_000
const HOUR = 60 * MIN
const NOW = new Date(2026, 11, 14, 12, 0, 0, 0) // 14 Dec 2026, 12:00 local

const pad = (n: number) => String(n).padStart(2, '0')
const slotAt = (d: Date) => ({
  date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
})
const inMin = (m: number, from = NOW) => new Date(from.getTime() + m * MIN)

const member = (id: string, name: string): Member => ({
  id,
  name,
  avatar: '',
  headline: '',
  bio: '',
  location: '',
  interests: [],
  startingBalance: STARTING_BALANCE,
  joinedAt: NOW.toISOString(),
})

function emptyState(): AppState {
  return {
    version: STATE_VERSION,
    seededAt: NOW.toISOString(),
    currentMemberId: 'a',
    members: [member('a', 'Ana'), member('b', 'Ben'), member('c', 'Cai'), member('d', 'Dee')],
    offers: [],
    bookings: [],
    transactions: [],
    reviews: [],
  }
}

function offerInput(over: Partial<OfferInput> = {}): OfferInput {
  return {
    mentorId: 'a',
    title: 'Intro to Testing',
    description: 'A friendly hour on writing tests that actually catch bugs.',
    category: 'Programming',
    level: 'Beginner',
    duration: 60,
    cost: 3,
    tags: 'testing, vitest',
    slots: [slotAt(inMin(24 * 60))],
    ...over,
  }
}

function withOffer(s: AppState, over: Partial<OfferInput> = {}, now = NOW) {
  const r = createOffer(s, offerInput(over), now)
  if (!r.ok) throw new Error(r.error)
  return { state: r.state, offer: r.offer }
}

function ok<T extends { ok: boolean }>(r: T) {
  if (!r.ok) throw new Error((r as unknown as { error: string }).error)
  return r as Extract<T, { ok: true }>
}

const expectClean = (s: AppState) => {
  expect(auditLedger(s)).toEqual([])
  for (const m of s.members) {
    const w = getWallet(s, m.id)
    expect(w.verified).toBe(true)
    expect(w.balance).toBe(m.startingBalance + s.transactions.filter((t) => t.memberId === m.id).reduce((n, t) => n + t.amount, 0))
  }
}

// ---------------------------------------------------------------------------

describe('seed data', () => {
  it.each(Array.from({ length: 24 }, (_, h) => h))('builds a consistent demo at %i:17 local time', (hour) => {
    const now = new Date(2026, 11, 14, hour, 17)
    const s = buildSeedState(now)
    expectClean(s)
    expect(s.members.length).toBeGreaterThanOrEqual(5)
    expect(s.offers.length).toBeGreaterThanOrEqual(12)
  })

  it('covers every category and gives every member a full history', () => {
    const s = buildSeedState(NOW)
    expect(new Set(s.offers.map((o) => o.category))).toEqual(new Set(CATEGORIES))
    for (const m of s.members) {
      expect(m.startingBalance).toBe(10)
      expect(s.transactions.some((t) => t.memberId === m.id)).toBe(true)
      expect(s.bookings.some((b) => b.learnerId === m.id || b.mentorId === m.id)).toBe(true)
      // Everyone who teaches has been taught-and-reviewed at least once.
      if (s.offers.some((o) => o.mentorId === m.id)) {
        expect(s.bookings.some((b) => b.mentorId === m.id)).toBe(true)
        expect(s.reviews.some((r) => r.mentorId === m.id)).toBe(true)
      }
    }
    // Most members both learn and teach.
    expect(s.members.filter((m) => s.bookings.some((b) => b.learnerId === m.id)).length).toBeGreaterThanOrEqual(6)
    expect(s.members.filter((m) => s.offers.some((o) => o.mentorId === m.id)).length).toBeGreaterThanOrEqual(6)
    // The named lecturers teach their offers.
    const by = (title: string) => s.members.find((m) => m.id === s.offers.find((o) => o.title === title)!.mentorId)!.name
    expect(by('Python Programming from Zero')).toBe('Krishnapal Sir')
    expect(by('Data Analysis with Pandas')).toBe('Krishnapal Sir')
    expect(by('Machine Learning Intuition for Practitioners')).toBe('Krishnapal Sir')
    expect(by('React + TypeScript: Build a Real Component')).toBe('Danis Sir')
    expect(by('Figma Fundamentals: Design Your First App Screen')).toBe('Nitin Sir')
    expect(by('Logo Design with Grids and Golden Ratio')).toBe('Nitin Sir')
    expect(by('SQL in 30 Minutes: Query Your First Database')).toBe('Zabi Sir')
    expect(by('Instagram Content Strategy That Converts')).toBe("Sapna Ma'am")
    expect(by('Pitch Deck Storytelling for Startups')).toBe('Prakash Sir')
    expect(by('Smartphone Photography Composition')).toBe('Chandan Sir')
    expect(by('Conversational English Practice')).toBe("Anisha Ma'am")
    for (const o of s.offers) {
      expect(o.cost).toBeGreaterThanOrEqual(1)
      expect(o.cost).toBeLessThanOrEqual(5)
      expect([30, 60]).toContain(o.duration)
      const upcoming = o.slots.filter((sl) => new Date(sl.start) > NOW)
      expect(upcoming.length).toBeGreaterThan(0)
      for (const sl of upcoming) expect(new Date(sl.start).getTime()).toBeLessThanOrEqual(NOW.getTime() + 7 * 24 * HOUR)
    }
    expect(s.offers.some((o) => isFullyBooked(s, o, NOW))).toBe(true)
    expect(s.bookings.some((b) => b.status === 'Cancelled')).toBe(true)
    expect(s.bookings.some((b) => b.status === 'Completed')).toBe(true)
    expect(s.bookings.some((b) => b.status === 'Booked')).toBe(true)
  })
})

describe('booking', () => {
  it('books a slot: deducts credits, records the ledger, takes the slot, pays the mentor nothing yet', () => {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(600)), slotAt(inMin(900))] })
    const r = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    expect(r.booking.id).toMatch(/^BK-/)
    expect(r.booking.status).toBe('Booked')
    expect(getBalance(r.state, 'b')).toBe(7)
    expect(getBalance(r.state, 'a')).toBe(10)
    const tx = r.state.transactions.filter((t) => t.bookingId === r.booking.id)
    expect(tx).toHaveLength(1)
    expect(tx[0]).toMatchObject({ memberId: 'b', type: 'Booking', amount: -3 })
    expect(availableSlots(r.state, findOffer(r.state, offer.id)!, NOW).map((x) => x.id)).toEqual([offer.slots[1].id])
    expectClean(r.state)
  })

  it('rejects booking your own offer', () => {
    const { state, offer } = withOffer(emptyState())
    const r = bookSession(state, { learnerId: 'a', offerId: offer.id, slotId: offer.slots[0].id }, NOW)
    expect(r).toMatchObject({ ok: false, code: 'OWN_OFFER' })
  })

  it('rejects insufficient credits', () => {
    let { state, offer } = withOffer(emptyState(), { cost: 5, slots: [slotAt(inMin(600)), slotAt(inMin(900)), slotAt(inMin(1200))] })
    state = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW)).state
    state = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[1].id }, NOW)).state
    expect(getBalance(state, 'b')).toBe(0)
    const r = bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[2].id }, NOW)
    expect(r).toMatchObject({ ok: false, code: 'INSUFFICIENT_CREDITS' })
    expect(getBalance(state, 'b')).toBe(0)
  })

  it('rejects a slot that is already booked', () => {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(600)), slotAt(inMin(900))] })
    const s2 = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW)).state
    const r = bookSession(s2, { learnerId: 'c', offerId: offer.id, slotId: offer.slots[0].id }, NOW)
    expect(r).toMatchObject({ ok: false, code: 'SLOT_TAKEN' })
  })

  it('rejects a past slot', () => {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(60)), slotAt(inMin(600))] })
    const later = inMin(61)
    const r = bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, later)
    expect(r).toMatchObject({ ok: false, code: 'SLOT_IN_PAST' })
  })

  it('rejects fully booked offers', () => {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(600))] })
    const s2 = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW)).state
    expect(isFullyBooked(s2, findOffer(s2, offer.id)!, NOW)).toBe(true)
    const r = bookSession(s2, { learnerId: 'c', offerId: offer.id, slotId: offer.slots[0].id }, NOW)
    expect(r).toMatchObject({ ok: false, code: 'FULLY_BOOKED' })
  })

  it('rejects unknown offers and slots', () => {
    const { state, offer } = withOffer(emptyState())
    expect(bookSession(state, { learnerId: 'b', offerId: 'nope', slotId: offer.slots[0].id }, NOW)).toMatchObject({ code: 'OFFER_NOT_FOUND' })
    expect(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: 'nope' }, NOW)).toMatchObject({ code: 'SLOT_NOT_FOUND' })
    expect(bookSession(state, { learnerId: 'zz', offerId: offer.id, slotId: offer.slots[0].id }, NOW)).toMatchObject({ code: 'MEMBER_NOT_FOUND' })
  })

  it('limits a learner to 3 active bookings', () => {
    const slots = [1, 2, 3, 4].map((d) => slotAt(inMin(d * 24 * 60)))
    const { state, offer } = withOffer(emptyState(), { cost: 1, slots })
    let s = state
    for (let i = 0; i < 3; i++) s = ok(bookSession(s, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[i].id }, NOW)).state
    const r = bookSession(s, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[3].id }, NOW)
    expect(r).toMatchObject({ ok: false, code: 'BOOKING_LIMIT' })
    // After cancelling one, booking is allowed again.
    const bk = s.bookings.find((b) => b.learnerId === 'b')!
    s = ok(cancelBooking(s, { bookingId: bk.id, memberId: 'b' }, NOW)).state
    expect(bookSession(s, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[3].id }, NOW).ok).toBe(true)
  })

  it('rejects overlapping sessions for the learner (as learner or as mentor)', () => {
    const t = inMin(600)
    let { state, offer: o1 } = withOffer(emptyState(), { mentorId: 'a', slots: [slotAt(t)] })
    const o2r = ok(createOffer(state, offerInput({ mentorId: 'c', title: 'Another one', slots: [slotAt(inMin(30, t))] }), NOW))
    state = o2r.state
    state = ok(bookSession(state, { learnerId: 'b', offerId: o1.id, slotId: o1.slots[0].id }, NOW)).state
    expect(bookSession(state, { learnerId: 'b', offerId: o2r.offer.id, slotId: o2r.offer.slots[0].id }, NOW)).toMatchObject({
      ok: false,
      code: 'TIME_CONFLICT',
    })
    // Mentor 'a' is teaching at t; 'a' cannot book c's overlapping session either.
    expect(bookSession(state, { learnerId: 'a', offerId: o2r.offer.id, slotId: o2r.offer.slots[0].id }, NOW)).toMatchObject({
      ok: false,
      code: 'TIME_CONFLICT',
    })
  })

  it('allows back-to-back sessions that only touch', () => {
    const t = inMin(600)
    let { state, offer: o1 } = withOffer(emptyState(), { mentorId: 'a', duration: 30, slots: [slotAt(t)] })
    const o2 = ok(createOffer(state, offerInput({ mentorId: 'c', title: 'Next', duration: 30, slots: [slotAt(inMin(30, t))] }), NOW))
    state = ok(bookSession(o2.state, { learnerId: 'b', offerId: o1.id, slotId: o1.slots[0].id }, NOW)).state
    expect(bookSession(state, { learnerId: 'b', offerId: o2.offer.id, slotId: o2.offer.slots[0].id }, NOW).ok).toBe(true)
  })
})

describe('cancellation and refunds', () => {
  it.each([
    [3, 1],
    [5, 2],
    [2, 1],
    [1, 0],
    [4, 2],
  ])('late cancellation of a %i-credit session refunds %i', (cost, refund) => {
    expect(refundFor(cost, inMin(119).toISOString(), NOW)).toBe(refund)
  })

  it('gives a full refund at exactly 2 hours or more', () => {
    expect(refundFor(5, inMin(120).toISOString(), NOW)).toBe(5)
    expect(refundFor(5, inMin(3000).toISOString(), NOW)).toBe(5)
  })

  it('full refund ≥ 2h before, reopens the slot, and blocks a second refund', () => {
    const { state, offer } = withOffer(emptyState(), { cost: 4, slots: [slotAt(inMin(600))] })
    const booked = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    expect(isFullyBooked(booked.state, findOffer(booked.state, offer.id)!, NOW)).toBe(true)
    const c = ok(cancelBooking(booked.state, { bookingId: booked.booking.id, memberId: 'b' }, NOW))
    expect(c.refund).toBe(4)
    expect(c.booking.status).toBe('Cancelled')
    expect(getBalance(c.state, 'b')).toBe(10)
    expect(availableSlots(c.state, findOffer(c.state, offer.id)!, NOW)).toHaveLength(1)
    expect(c.state.transactions.filter((t) => t.type === 'Refund')).toHaveLength(1)
    // Cancelling again fails and does not refund again.
    const again = cancelBooking(c.state, { bookingId: booked.booking.id, memberId: 'b' }, NOW)
    expect(again).toMatchObject({ ok: false, code: 'ALREADY_CANCELLED' })
    // The reopened slot can be booked by someone else.
    expect(bookSession(c.state, { learnerId: 'c', offerId: offer.id, slotId: offer.slots[0].id }, NOW).ok).toBe(true)
    expectClean(c.state)
  })

  it('50% refund (rounded down) inside 2 hours', () => {
    const { state, offer } = withOffer(emptyState(), { cost: 3, slots: [slotAt(inMin(90))] })
    const booked = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    const c = ok(cancelBooking(booked.state, { bookingId: booked.booking.id, memberId: 'b' }, NOW))
    expect(c.refund).toBe(1)
    expect(getBalance(c.state, 'b')).toBe(8)
    expectClean(c.state)
  })

  it('records no refund transaction when the refund is 0', () => {
    const { state, offer } = withOffer(emptyState(), { cost: 1, slots: [slotAt(inMin(60))] })
    const booked = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    const c = ok(cancelBooking(booked.state, { bookingId: booked.booking.id, memberId: 'b' }, NOW))
    expect(c.refund).toBe(0)
    expect(c.state.transactions.filter((t) => t.type === 'Refund')).toHaveLength(0)
    expect(getBalance(c.state, 'b')).toBe(9)
    expectClean(c.state)
  })

  it('only the learner can cancel, and completed sessions cannot be cancelled', () => {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(600))] })
    const booked = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    expect(cancelBooking(booked.state, { bookingId: booked.booking.id, memberId: 'a' }, NOW)).toMatchObject({ code: 'NOT_LEARNER' })
    const done = ok(completeSession(booked.state, { bookingId: booked.booking.id, memberId: 'a' }, inMin(601)))
    expect(cancelBooking(done.state, { bookingId: booked.booking.id, memberId: 'b' }, inMin(602))).toMatchObject({
      ok: false,
      code: 'ALREADY_COMPLETED',
    })
  })
})

describe('completion and earnings', () => {
  function bookedState() {
    const { state, offer } = withOffer(emptyState(), { cost: 4, slots: [slotAt(inMin(600))] })
    const r = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    return { state: r.state, booking: r.booking }
  }

  it('rejects completion before the session starts', () => {
    const { state, booking } = bookedState()
    expect(completeSession(state, { bookingId: booking.id, memberId: 'a' }, inMin(599))).toMatchObject({
      ok: false,
      code: 'NOT_STARTED',
    })
  })

  it('completes after start and pays the mentor the full cost exactly once', () => {
    const { state, booking } = bookedState()
    const r = ok(completeSession(state, { bookingId: booking.id, memberId: 'a' }, inMin(600)))
    expect(r.booking.status).toBe('Completed')
    expect(getBalance(r.state, 'a')).toBe(14)
    expect(getBalance(r.state, 'b')).toBe(6)
    expect(r.state.transactions.filter((t) => t.type === 'Earning')).toEqual([
      expect.objectContaining({ memberId: 'a', amount: 4, bookingId: booking.id }),
    ])
    expect(completeSession(r.state, { bookingId: booking.id, memberId: 'a' }, inMin(700))).toMatchObject({
      ok: false,
      code: 'ALREADY_COMPLETED',
    })
    expect(getBalance(r.state, 'a')).toBe(14)
    expectClean(r.state)
  })

  it('only the mentor can complete; cancelled sessions cannot be completed', () => {
    const { state, booking } = bookedState()
    expect(completeSession(state, { bookingId: booking.id, memberId: 'b' }, inMin(610))).toMatchObject({ code: 'NOT_MENTOR' })
    const c = ok(cancelBooking(state, { bookingId: booking.id, memberId: 'b' }, NOW))
    expect(completeSession(c.state, { bookingId: booking.id, memberId: 'a' }, inMin(610))).toMatchObject({
      ok: false,
      code: 'ALREADY_CANCELLED',
    })
  })

  it('refuses a duplicate earning even if the status was tampered with', () => {
    const { state, booking } = bookedState()
    const done = ok(completeSession(state, { bookingId: booking.id, memberId: 'a' }, inMin(600)))
    const tampered: AppState = { ...done.state, bookings: done.state.bookings.map((b) => ({ ...b, status: 'Booked' as const })) }
    expect(completeSession(tampered, { bookingId: booking.id, memberId: 'a' }, inMin(650))).toMatchObject({
      ok: false,
      code: 'DUPLICATE_TRANSACTION',
    })
  })
})

describe('ratings', () => {
  function completed() {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(600)), slotAt(inMin(2000))] })
    const b = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    const c = ok(completeSession(b.state, { bookingId: b.booking.id, memberId: 'a' }, inMin(660)))
    return { state: c.state, booking: b.booking, offer }
  }

  it('lets the learner rate once and updates averages', () => {
    const { state, booking, offer } = completed()
    expect(offerRating(state, offer.id)).toEqual({ average: null, count: 0 })
    const r = ok(rateSession(state, { bookingId: booking.id, memberId: 'b', stars: 4, comment: 'Great' }, inMin(700)))
    expect(offerRating(r.state, offer.id)).toEqual({ average: 4, count: 1 })
    expect(mentorRating(r.state, 'a')).toEqual({ average: 4, count: 1 })
    expect(rateSession(r.state, { bookingId: booking.id, memberId: 'b', stars: 5 }, inMin(701))).toMatchObject({
      ok: false,
      code: 'ALREADY_RATED',
    })
  })

  it('validates who, when and how many stars', () => {
    const { state, booking } = completed()
    expect(rateSession(state, { bookingId: booking.id, memberId: 'a', stars: 5 }, inMin(700))).toMatchObject({ code: 'NOT_LEARNER' })
    for (const stars of [0, 6, 2.5, NaN])
      expect(rateSession(state, { bookingId: booking.id, memberId: 'b', stars }, inMin(700))).toMatchObject({ code: 'INVALID_RATING' })
  })

  it('rejects rating booked or cancelled sessions', () => {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(600))] })
    const b = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    expect(rateSession(b.state, { bookingId: b.booking.id, memberId: 'b', stars: 5 }, NOW)).toMatchObject({ code: 'NOT_COMPLETED' })
    const c = ok(cancelBooking(b.state, { bookingId: b.booking.id, memberId: 'b' }, NOW))
    expect(rateSession(c.state, { bookingId: b.booking.id, memberId: 'b', stars: 5 }, NOW)).toMatchObject({ code: 'ALREADY_CANCELLED' })
  })
})

describe('running notes', () => {
  // Ben books Ana's session that starts in 30 minutes.
  function booked() {
    const { state, offer } = withOffer(emptyState(), { slots: [slotAt(inMin(30))] })
    const r = ok(bookSession(state, { learnerId: 'b', offerId: offer.id, slotId: offer.slots[0].id }, NOW))
    return { state: r.state, booking: r.booking }
  }

  it('opens only once the session has started', () => {
    const { state, booking } = booked()
    const early = addNote(state, { bookingId: booking.id, memberId: 'b', text: 'Too soon' }, inMin(29))
    expect(early.ok).toBe(false)
    expect(!early.ok && early.code).toBe('NOT_STARTED')
    expect(isLive(booking, inMin(45))).toBe(true)
    expect(ok(addNote(state, { bookingId: booking.id, memberId: 'b', text: 'Live!' }, inMin(31))).note.text).toBe('Live!')
  })

  it('keeps each participant\'s notes private and in time order', () => {
    let { state, booking } = booked()
    state = ok(addNote(state, { bookingId: booking.id, memberId: 'b', text: 'second' }, inMin(50))).state
    state = ok(addNote(state, { bookingId: booking.id, memberId: 'b', text: '  first  ' }, inMin(40))).state
    state = ok(addNote(state, { bookingId: booking.id, memberId: 'a', text: 'mentor note' }, inMin(45))).state
    expect(notesFor(state, booking.id, 'b').map((n) => n.text)).toEqual(['first', 'second'])
    expect(notesFor(state, booking.id, 'a').map((n) => n.text)).toEqual(['mentor note'])
    const stranger = addNote(state, { bookingId: booking.id, memberId: 'c', text: 'hi' }, inMin(45))
    expect(!stranger.ok && stranger.code).toBe('NOT_PARTICIPANT')
  })

  it('validates the text and allows notes after the session ends, but not on cancelled sessions', () => {
    const { state, booking } = booked()
    const at = inMin(40)
    expect(addNote(state, { bookingId: booking.id, memberId: 'b', text: '   ' }, at).ok).toBe(false)
    expect(addNote(state, { bookingId: booking.id, memberId: 'b', text: 'x'.repeat(NOTE_MAX_LENGTH + 1) }, at).ok).toBe(false)
    expect(addNote(state, { bookingId: booking.id, memberId: 'b', text: 'x'.repeat(NOTE_MAX_LENGTH) }, at).ok).toBe(true)
    expect(addNote(state, { bookingId: booking.id, memberId: 'b', text: 'recap' }, inMin(24 * 60)).ok).toBe(true)
    expect(addNote(state, { bookingId: 'BK-NOPE', memberId: 'b', text: 'x' }, at).ok).toBe(false)

    const cancelled = ok(cancelBooking(state, { bookingId: booking.id, memberId: 'b' }, NOW)).state
    const r = addNote(cancelled, { bookingId: booking.id, memberId: 'b', text: 'x' }, at)
    expect(!r.ok && r.code).toBe('ALREADY_CANCELLED')
  })

  it('only the author can delete a note, and notes never touch credits', () => {
    const { state, booking } = booked()
    const added = ok(addNote(state, { bookingId: booking.id, memberId: 'b', text: 'keep me' }, inMin(40)))
    expect(deleteNote(added.state, { noteId: added.note.id, memberId: 'a' }).ok).toBe(false)
    const gone = ok(deleteNote(added.state, { noteId: added.note.id, memberId: 'b' }))
    expect(notesFor(gone.state, booking.id, 'b')).toEqual([])
    expect(deleteNote(gone.state, { noteId: added.note.id, memberId: 'b' }).ok).toBe(false)
    expect(added.state.transactions).toEqual(state.transactions)
    expectClean(added.state)
  })

  it('accepts saved data from before notes existed', () => {
    const { state, booking } = booked()
    const legacy = { ...state }
    delete legacy.notes
    expect(notesFor(legacy, booking.id, 'b')).toEqual([])
    expect(ok(addNote(legacy, { bookingId: booking.id, memberId: 'b', text: 'works' }, inMin(40))).state.notes).toHaveLength(1)
  })
})

describe('offer creation', () => {
  const s = emptyState()
  const cases: [string, Partial<OfferInput>, string][] = [
    ['empty title', { title: '   ' }, 'title'],
    ['empty description', { description: '' }, 'description'],
    ['missing category', { category: '' }, 'category'],
    ['unknown category', { category: 'Cooking' }, 'category'],
    ['invalid level', { level: 'Expert' }, 'level'],
    ['invalid duration', { duration: 45 }, 'duration'],
    ['cost below 1', { cost: 0 }, 'cost'],
    ['cost above 5', { cost: 6 }, 'cost'],
    ['fractional cost', { cost: 2.5 }, 'cost'],
    ['no slots', { slots: [] }, 'slots'],
    ['past slot', { slots: [slotAt(inMin(-60))] }, 'slots'],
    ['duplicate slot', { slots: [slotAt(inMin(600)), slotAt(inMin(600))] }, 'slots'],
    ['overlapping slots', { slots: [slotAt(inMin(600)), slotAt(inMin(630))] }, 'slots'],
    ['impossible date', { slots: [{ date: '2027-02-30', time: '10:00' }] }, 'slots'],
    ['malformed time', { slots: [{ date: '2027-01-10', time: '25:00' }] }, 'slots'],
    ['missing date', { slots: [{ date: '', time: '10:00' }] }, 'slots'],
  ]
  it.each(cases)('rejects %s', (_label, over, field) => {
    const r = createOffer(s, offerInput(over), NOW)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.fieldErrors?.[field as keyof typeof r.fieldErrors]).toBeTruthy()
  })

  it("rejects slots that overlap the mentor's existing slots", () => {
    const { state } = withOffer(s, { slots: [slotAt(inMin(600))] })
    const r = createOffer(state, offerInput({ title: 'Second offer', slots: [slotAt(inMin(630))] }), NOW)
    expect(r).toMatchObject({ ok: false, code: 'INVALID_OFFER' })
  })

  it('creates a valid offer that is immediately bookable', () => {
    const r = ok(createOffer(s, offerInput({ tags: ' #Testing, vitest, testing ', slots: [slotAt(inMin(900)), slotAt(inMin(600))] }), NOW))
    expect(r.offer.tags).toEqual(['Testing', 'vitest'])
    expect(r.offer.slots.map((x) => x.start)).toEqual([inMin(600).toISOString(), inMin(900).toISOString()])
    expect(availableSlots(r.state, r.offer, NOW)).toHaveLength(2)
    expect(bookSession(r.state, { learnerId: 'b', offerId: r.offer.id, slotId: r.offer.slots[0].id }, NOW).ok).toBe(true)
  })

  it('parses only real local dates', () => {
    expect(parseLocalSlot('2027-02-28', '09:30')).not.toBeNull()
    expect(parseLocalSlot('2027-02-29', '09:30')).toBeNull()
    expect(parseLocalSlot('2027-13-01', '09:30')).toBeNull()
    expect(parseLocalSlot('27-01-01', '09:30')).toBeNull()
  })
})

describe('ledger integrity under random use', () => {
  it('never breaks the invariants across 600 random operations', () => {
    let seed = 42
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
    const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
    let s = buildSeedState(NOW)
    let clock = NOW.getTime()
    let okCount = 0
    for (let i = 0; i < 600; i++) {
      clock += Math.floor(rand() * 90) * MIN
      const now = new Date(clock)
      const m = pick(s.members).id
      const op = rand()
      let r
      if (op < 0.45) {
        const o = pick(s.offers)
        r = bookSession(s, { learnerId: m, offerId: o.id, slotId: pick(o.slots).id }, now)
      } else if (op < 0.65 && s.bookings.length) {
        r = cancelBooking(s, { bookingId: pick(s.bookings).id, memberId: m }, now)
      } else if (op < 0.85 && s.bookings.length) {
        const b = pick(s.bookings)
        r = completeSession(s, { bookingId: b.id, memberId: rand() < 0.7 ? b.mentorId : m }, now)
      } else if (s.bookings.length) {
        const b = pick(s.bookings)
        r = rateSession(s, { bookingId: b.id, memberId: b.learnerId, stars: 1 + Math.floor(rand() * 5) }, now)
      }
      if (r?.ok) {
        s = r.state
        okCount++
      }
      expectClean(s)
    }
    expect(okCount).toBeGreaterThan(20)
  })
})
