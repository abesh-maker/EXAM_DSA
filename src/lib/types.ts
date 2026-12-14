// Domain model for Mubahisa (مباحثہ).
// Balances are never stored: a member's balance is always derived as
// startingBalance + sum(ledger transactions for that member).

export const CATEGORIES = [
  'Programming',
  'Web Development',
  'UI/UX Design',
  'Graphic Design',
  'Data Science',
  'Marketing',
  'Business',
  'Photography',
  'Language Learning',
  'Communication',
  'Music',
  'Productivity',
] as const
export type Category = (typeof CATEGORIES)[number]

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const
export type Level = (typeof LEVELS)[number]

export const DURATIONS = [30, 60] as const
export type Duration = (typeof DURATIONS)[number]

export const MIN_COST = 1
export const MAX_COST = 5
export const STARTING_BALANCE = 10
export const MAX_ACTIVE_BOOKINGS = 3
export const FULL_REFUND_WINDOW_MS = 2 * 60 * 60 * 1000
export const MAX_SLOTS_PER_OFFER = 12
export const MAX_TAGS = 6

export interface Member {
  id: string
  name: string
  avatar: string
  headline: string
  bio: string
  location: string
  interests: Category[]
  startingBalance: number
  joinedAt: string
}

export interface Slot {
  id: string
  /** ISO timestamp of the slot's start. The end is start + offer.duration. */
  start: string
}

export interface Offer {
  id: string
  mentorId: string
  title: string
  description: string
  category: Category
  level: Level
  duration: Duration
  cost: number
  tags: string[]
  slots: Slot[]
  createdAt: string
}

export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled'

export interface Booking {
  id: string
  offerId: string
  slotId: string
  learnerId: string
  mentorId: string
  /** Snapshot of the offer at booking time, so history stays readable. */
  skillTitle: string
  category: Category
  start: string
  end: string
  duration: Duration
  cost: number
  status: BookingStatus
  createdAt: string
  cancelledAt?: string
  completedAt?: string
  refundAmount?: number
  reviewId?: string
}

export type TransactionType = 'Booking' | 'Refund' | 'Earning'

export interface Transaction {
  id: string
  memberId: string
  type: TransactionType
  /** Signed: bookings are negative, refunds and earnings are positive. */
  amount: number
  createdAt: string
  bookingId: string
  description: string
}

export interface Review {
  id: string
  bookingId: string
  offerId: string
  mentorId: string
  learnerId: string
  stars: number
  comment: string
  createdAt: string
}

/** A short, private note a participant writes during (or after) a session. */
export interface SessionNote {
  id: string
  bookingId: string
  memberId: string
  text: string
  createdAt: string
}

export const NOTE_MAX_LENGTH = 280
export const MAX_NOTES_PER_SESSION = 50

export interface AppState {
  version: number
  seededAt: string
  currentMemberId: string
  members: Member[]
  offers: Offer[]
  bookings: Booking[]
  transactions: Transaction[]
  reviews: Review[]
  /** Optional so data saved before notes existed still loads. */
  notes?: SessionNote[]
}

export const STATE_VERSION = 4
