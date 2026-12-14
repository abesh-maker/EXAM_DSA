// Demo data. History is not hand-written into the ledger: it is replayed through
// the real engine with simulated clocks, so every seeded credit is backed by a
// validated transaction exactly as if a person had clicked through it.

import {
  addNote,
  bookSession,
  cancelBooking,
  completeSession,
  createOffer,
  overlaps,
  randomId,
  rateSession,
  type IdFactory,
} from './engine'
import {
  STARTING_BALANCE,
  STATE_VERSION,
  type AppState,
  type Category,
  type Duration,
  type Level,
  type Member,
} from './types'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const avatar = (p: string) => `https://randomuser.me/api/portraits/${p}.jpg`

export const DEFAULT_MEMBER_ID = 'm1'

function seedMembers(now: Date): Member[] {
  const joined = new Date(now.getTime() - 40 * DAY).toISOString()
  const base = { startingBalance: STARTING_BALANCE, joinedAt: joined }
  return [
    {
      id: 'm1',
      name: 'Ayesha Khan',
      avatar: avatar('women/44'),
      headline: 'Product designer',
      location: 'Lahore',
      bio: 'Designs calm, useful interfaces. Learning to code so her prototypes can walk on their own.',
      interests: ['Programming', 'Data Science', 'Photography', 'Business'],
      ...base,
    },
    {
      id: 'm2',
      name: 'Bilal Ahmed',
      avatar: avatar('men/32'),
      headline: 'Full-stack developer',
      location: 'Karachi',
      bio: 'Ships web apps by day and learns design and marketing in the evenings. Wants his products to look as good as they work.',
      interests: ['UI/UX Design', 'Marketing', 'Business'],
      ...base,
    },
    {
      id: 'm3',
      name: 'Sara Malik',
      avatar: avatar('women/68'),
      headline: 'Data scientist',
      location: 'Islamabad',
      bio: 'Turns messy spreadsheets into clear stories. Picking up the guitar, one chord at a time.',
      interests: ['Music', 'UI/UX Design', 'Communication'],
      ...base,
    },
    {
      id: 'm4',
      name: 'Omar Farooq',
      avatar: avatar('men/75'),
      headline: 'Guitarist',
      location: 'Peshawar',
      bio: 'Plays Spanish guitar and teaches beginners their first songs. Trying to finally get organised.',
      interests: ['Productivity', 'Language Learning', 'Data Science'],
      ...base,
    },
    {
      id: 'm5',
      name: 'Zainab Hussain',
      avatar: avatar('women/65'),
      headline: 'Brand strategist',
      location: 'Multan',
      bio: 'Builds brands people talk about. Coaches nervous speakers into confident ones.',
      interests: ['Data Science', 'Language Learning', 'Programming'],
      ...base,
    },
    {
      id: 'm6',
      name: 'Hamza Ali',
      avatar: avatar('men/46'),
      headline: 'Startup founder',
      location: 'Faisalabad',
      bio: 'Runs a small startup and guards his calendar fiercely. Teaches the focus system that keeps him sane.',
      interests: ['Graphic Design', 'Data Science', 'Music'],
      ...base,
    },
    {
      id: 'm7',
      name: 'Krishnapal Sir',
      avatar: avatar('men/52'),
      headline: 'Python lecturer',
      location: 'Lahore',
      bio: 'Has taught programming fundamentals for years. Believes every beginner can automate something useful in their first hour.',
      interests: ['Data Science', 'Productivity', 'Communication'],
      ...base,
    },
    {
      id: 'm8',
      name: 'Danis Sir',
      avatar: avatar('men/22'),
      headline: 'React & TypeScript lecturer',
      location: 'Karachi',
      bio: 'Teaches modern front-end development with a focus on clean, typed, accessible components.',
      interests: ['UI/UX Design', 'Business', 'Graphic Design'],
      ...base,
    },
    {
      id: 'm9',
      name: "Nitin Sir",
      avatar: avatar('men/62'),
      headline: 'Design lecturer',
      location: 'Delhi',
      bio: 'Teaches interface and brand design. Every class ends with something you can put in your portfolio.',
      interests: ['Business', 'Marketing', 'Photography'],
      ...base,
    },
    {
      id: 'm10',
      name: "Zabi Sir",
      avatar: avatar('men/85'),
      headline: 'Database lecturer',
      location: 'Hyderabad',
      bio: 'Makes SQL feel like asking questions in plain English. Fifteen years of working with real databases.',
      interests: ['Data Science', 'Productivity', 'Programming'],
      ...base,
    },
    {
      id: 'm11',
      name: "Sapna Ma'am",
      avatar: avatar('women/50'),
      headline: 'Marketing lecturer',
      location: 'Mumbai',
      bio: 'Has grown brand accounts from zero to thousands of followers and teaches the plan behind it.',
      interests: ['Photography', 'Graphic Design', 'Communication'],
      ...base,
    },
    {
      id: 'm12',
      name: "Prakash Sir",
      avatar: avatar('men/41'),
      headline: 'Business lecturer',
      location: 'Bengaluru',
      bio: 'Mentors early founders on fundraising. Turns crowded decks into clear stories.',
      interests: ['Marketing', 'Data Science', 'Communication'],
      ...base,
    },
    {
      id: 'm13',
      name: "Chandan Sir",
      avatar: avatar('men/18'),
      headline: 'Photography lecturer',
      location: 'Kolkata',
      bio: 'Street and travel photographer who proves a phone is all you need to start.',
      interests: ['Graphic Design', 'Music', 'Language Learning'],
      ...base,
    },
    {
      id: 'm14',
      name: "Anisha Ma'am",
      avatar: avatar('women/26'),
      headline: 'English lecturer',
      location: 'Pune',
      bio: 'Teaches spoken English through relaxed, real conversation and gentle corrections.',
      interests: ['Communication', 'Productivity', 'Music'],
      ...base,
    },
  ]
}

interface OfferSeed {
  key: string
  mentorId: string
  title: string
  description: string
  category: Category
  level: Level
  duration: Duration
  cost: number
  tags: string[]
  hour: number
  minute?: number
  days: number[]
  /** Extra slots relative to "now", in minutes (rounded up to 5). Used for live demos. */
  rel?: number[]
}

const OFFERS: OfferSeed[] = [
  {
    key: 'figma', mentorId: 'm9', title: 'Figma Fundamentals: Design Your First App Screen',
    description: 'Frames, auto-layout and components from scratch. We design a real login screen together and you leave with a reusable mini design system.',
    category: 'UI/UX Design', level: 'Beginner', duration: 60, cost: 3, tags: ['Figma', 'Auto-layout', 'Components'],
    hour: 10, days: [1, 3, 5], rel: [-15],
  },
  {
    key: 'logo', mentorId: 'm9', title: 'Logo Design with Grids and Golden Ratio',
    description: 'Sketch, construct and refine a logo mark using geometric grids. Bring a brand idea — we will shape it into a clean vector logo.',
    category: 'Graphic Design', level: 'Intermediate', duration: 30, cost: 2, tags: ['Branding', 'Illustrator', 'Geometry'],
    hour: 15, days: [2, 4, 6],
  },
  {
    key: 'python', mentorId: 'm7', title: 'Python Programming from Zero',
    description: 'Variables, loops and functions explained with tiny real-world scripts. By the end you will have automated one boring task of your own.',
    category: 'Programming', level: 'Beginner', duration: 60, cost: 3, tags: ['Python', 'Automation', 'Basics'],
    hour: 11, days: [1, 4],
  },
  {
    key: 'react', mentorId: 'm8', title: 'React + TypeScript: Build a Real Component',
    description: 'Props, state and types without the confusion. We build an accessible, typed search component and talk through how to test it.',
    category: 'Web Development', level: 'Intermediate', duration: 60, cost: 4, tags: ['React', 'TypeScript', 'Hooks'],
    hour: 18, days: [2, 3, 5],
  },
  {
    key: 'pandas', mentorId: 'm7', title: 'Data Analysis with Pandas',
    description: 'Load, clean and explore a real dataset. Learn groupby, merges and quick charts so you can answer business questions in minutes.',
    category: 'Data Science', level: 'Intermediate', duration: 60, cost: 4, tags: ['Pandas', 'Python', 'Analytics'],
    hour: 13, days: [2, 5],
  },
  {
    key: 'sql', mentorId: 'm10', title: 'SQL in 30 Minutes: Query Your First Database',
    description: 'SELECT, WHERE, JOIN and GROUP BY on a friendly sample database. Perfect if spreadsheets are starting to feel too small.',
    category: 'Data Science', level: 'Beginner', duration: 30, cost: 2, tags: ['SQL', 'Databases'],
    hour: 17, days: [1, 3, 6],
  },
  {
    key: 'ml', mentorId: 'm7', title: 'Machine Learning Intuition for Practitioners',
    description: 'Bias, variance, overfitting and evaluation explained with whiteboard sketches and one honest scikit-learn notebook.',
    category: 'Data Science', level: 'Advanced', duration: 60, cost: 5, tags: ['Machine Learning', 'scikit-learn', 'Statistics'],
    hour: 20, days: [4, 6],
  },
  {
    key: 'photo', mentorId: 'm13', title: 'Smartphone Photography Composition',
    description: 'Rule of thirds, leading lines and light. Walk around with your phone while I coach you live — no expensive camera needed.',
    category: 'Photography', level: 'Beginner', duration: 30, cost: 1, tags: ['Mobile', 'Composition', 'Light'],
    hour: 9, days: [1, 2, 4],
  },
  {
    key: 'guitar', mentorId: 'm4', title: 'Acoustic Guitar: Your First Five Chords',
    description: 'Hold the guitar comfortably, learn G, C, D, Em and Am, and strum your first full song before the session ends.',
    category: 'Music', level: 'Beginner', duration: 30, cost: 2, tags: ['Guitar', 'Chords', 'Rhythm'],
    hour: 19, days: [2, 3, 5, 6], rel: [45],
  },
  {
    key: 'insta', mentorId: 'm11', title: 'Instagram Content Strategy That Converts',
    description: 'Content pillars, hooks and a posting rhythm you can keep. We audit your profile together and plan your next two weeks of posts.',
    category: 'Marketing', level: 'Intermediate', duration: 60, cost: 3, tags: ['Social Media', 'Content', 'Growth'],
    hour: 12, days: [1, 4],
  },
  {
    key: 'speaking', mentorId: 'm5', title: 'Public Speaking Without Fear',
    description: 'Breathing, structure and one powerful story. Practise a two-minute talk and get kind, specific feedback you can use tomorrow.',
    category: 'Communication', level: 'Beginner', duration: 30, cost: 2, tags: ['Presentation', 'Confidence', 'Storytelling'],
    hour: 16, days: [3, 5], rel: [100],
  },
  {
    key: 'english', mentorId: 'm14', title: 'Conversational English Practice',
    description: 'Relaxed, real conversation about everyday topics. I note your common mistakes and send you a short list of phrases to practise.',
    category: 'Language Learning', level: 'Beginner', duration: 30, cost: 1, tags: ['English', 'Speaking', 'Fluency'],
    hour: 8, minute: 30, days: [2, 3, 5],
  },
  {
    key: 'pitch', mentorId: 'm12', title: 'Pitch Deck Storytelling for Startups',
    description: 'Problem, insight, traction, ask. We restructure your deck into a story investors remember, slide by slide.',
    category: 'Business', level: 'Advanced', duration: 60, cost: 5, tags: ['Startups', 'Fundraising', 'Storytelling'],
    hour: 14, days: [3, 6],
  },
  {
    key: 'deepwork', mentorId: 'm6', title: 'Deep Work and Time Blocking',
    description: 'Design a weekly schedule that protects your focus. We build your time-blocked calendar together and set up a shutdown ritual.',
    category: 'Productivity', level: 'Intermediate', duration: 30, cost: 2, tags: ['Focus', 'Planning', 'Habits'],
    hour: 21, days: [1, 4], rel: [110],
  },
]

interface HistorySeed {
  learner: string
  offer: string
  day: number
  stars?: number
  comment?: string
  /** If set, the learner cancels this many minutes before the start instead of attending. */
  cancelBefore?: number
}

const HISTORY: HistorySeed[] = [
  { learner: 'm2', offer: 'figma', day: -18, stars: 5, comment: 'Nitin Sir explains auto-layout better than any course I have paid for.' },
  { learner: 'm1', offer: 'python', day: -17, stars: 5, comment: 'Patient and practical — I automated my weekly report the same evening.' },
  { learner: 'm5', offer: 'pandas', day: -16, stars: 5, comment: 'Finally understand groupby. Krishnapal Sir is brilliant.' },
  { learner: 'm1', offer: 'photo', day: -15, stars: 5, comment: 'Chandan Sir changed how I see light. Worth every credit.' },
  { learner: 'm3', offer: 'guitar', day: -14, stars: 3, comment: 'Good intro, though a little fast for a total beginner.' },
  { learner: 'm4', offer: 'react', day: -13, stars: 4, comment: 'Clear explanation of hooks and types.' },
  { learner: 'm6', offer: 'sql', day: -12, stars: 4, comment: 'Short and to the point. Joins make sense now.' },
  { learner: 'm2', offer: 'insta', day: -11, stars: 4, comment: 'Actionable plan for our product page.' },
  { learner: 'm4', offer: 'speaking', day: -10, stars: 5, comment: 'I gave my talk the next day without shaking!' },
  { learner: 'm5', offer: 'english', day: -9, stars: 4, comment: 'Friendly and encouraging conversation practice.' },
  { learner: 'm3', offer: 'figma', day: -8, stars: 4, comment: 'Loved the component tips.' },
  { learner: 'm9', offer: 'pitch', day: -7, stars: 5, comment: 'Prakash Sir rebuilt our story in an hour. Incredible.' },
  { learner: 'm6', offer: 'guitar', day: -6, stars: 5, comment: 'Played my first song. Omar is a natural teacher.' },
  { learner: 'm4', offer: 'deepwork', day: -5, stars: 4, comment: 'My calendar finally works for me.' },
  { learner: 'm6', offer: 'logo', day: -4, stars: 3, comment: 'Nice technique, wanted more time on refinement.' },
  { learner: 'm5', offer: 'ml', day: -3, stars: 5, comment: 'The best explanation of overfitting I have heard.' },
  { learner: 'm10', offer: 'pitch', day: -2, cancelBefore: 26 * 60 },
  { learner: 'm4', offer: 'python', day: -2, cancelBefore: 60 },
  { learner: 'm3', offer: 'guitar', day: -1, stars: 5, comment: 'Second lesson — huge progress this time.' },
]

interface CurrentSeed {
  learner: string
  offer: string
  day?: number
  rel?: number
}

/** Bookings that are live right now, so every member has upcoming sessions to try. */
const CURRENT: CurrentSeed[] = [
  { learner: 'm1', offer: 'figma', rel: -15 }, // live now: Ayesha takes running notes; Nitin Sir can complete it
  { learner: 'm1', offer: 'speaking', rel: 100 }, // < 2h away: cancelling gives a 50% refund
  { learner: 'm6', offer: 'react', day: 3 },
  { learner: 'm5', offer: 'photo', day: 1 },
  { learner: 'm4', offer: 'english', day: 2 },
  { learner: 'm4', offer: 'sql', day: 3 },
  { learner: 'm4', offer: 'deepwork', day: 4 }, // Omar is at the 3-booking limit
  { learner: 'm7', offer: 'pitch', day: 3 },
  { learner: 'm8', offer: 'pitch', day: 6 }, // both pitch slots taken → Fully Booked
  { learner: 'm3', offer: 'english', day: 3 },
]

export function buildSeedState(now: Date = new Date(), ids: IdFactory = randomId): AppState {
  const at = (day: number, hour: number, minute = 0) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hour, minute, 0, 0)
  const rel = (minutes: number) => {
    const t = now.getTime() + minutes * MIN
    return new Date(Math.ceil(t / (5 * MIN)) * 5 * MIN)
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  const toInput = (d: Date) => ({
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  })

  const createdAt = new Date(now.getTime() - 25 * DAY)
  let state: AppState = {
    version: STATE_VERSION,
    seededAt: now.toISOString(),
    currentMemberId: DEFAULT_MEMBER_ID,
    members: seedMembers(now),
    offers: [],
    bookings: [],
    transactions: [],
    reviews: [],
    notes: [],
  }

  // 1) Offers, with history slots (past) plus upcoming slots in the next 7 days.
  const busy = new Map<string, { start: number; end: number }[]>()
  const offerIdByKey = new Map<string, string>()
  const slotTimeFor = (o: OfferSeed, day: number) => at(day, o.hour, o.minute ?? 0)

  for (const o of OFFERS) {
    const mentorBusy = busy.get(o.mentorId) ?? []
    busy.set(o.mentorId, mentorBusy)
    const historyTimes = HISTORY.filter((h) => h.offer === o.key).map((h) => slotTimeFor(o, h.day))
    const futureTimes = [
      ...(o.rel ?? []).map(rel),
      ...o.days.map((d) => slotTimeFor(o, d)),
    ]
    const chosen: Date[] = []
    const tryAdd = (d: Date, required: boolean) => {
      const start = d.getTime()
      const end = start + o.duration * MIN
      const clash = mentorBusy.some((b) => overlaps(start, end, b.start, b.end))
      // Upcoming slots must still be in the future at seed time (except the live "started" demo slot).
      if (clash || chosen.some((c) => c.getTime() === start)) {
        if (required) throw new Error(`Seed history slot clash for ${o.key}`)
        return
      }
      mentorBusy.push({ start, end })
      chosen.push(d)
    }
    historyTimes.forEach((d) => tryAdd(d, true))
    futureTimes.forEach((d) => tryAdd(d, false))

    const res = createOffer(
      state,
      {
        mentorId: o.mentorId,
        title: o.title,
        description: o.description,
        category: o.category,
        level: o.level,
        duration: o.duration,
        cost: o.cost,
        tags: o.tags,
        slots: chosen.map(toInput),
      },
      createdAt,
      ids,
    )
    if (!res.ok) throw new Error(`Seed offer ${o.key} failed: ${res.error}`)
    state = res.state
    offerIdByKey.set(o.key, res.offer.id)
  }

  const slotIdAt = (offerKey: string, when: Date) => {
    const offer = state.offers.find((x) => x.id === offerIdByKey.get(offerKey))
    return offer?.slots.find((s) => new Date(s.start).getTime() === when.getTime())?.id
  }
  const offerSeed = (key: string) => OFFERS.find((o) => o.key === key)!

  // 2) Build a chronological list of events and replay them through the engine.
  type Event = { t: number; order: number; run: (s: AppState) => AppState | null }
  const events: Event[] = []
  const bookingByRef = new Map<string, string>()

  const mustOk = <T extends { ok: boolean }>(res: T, label: string): T & { ok: true } => {
    if (!res.ok) throw new Error(`Seed step "${label}" failed: ${(res as unknown as { error: string }).error}`)
    return res as T & { ok: true }
  }

  HISTORY.forEach((h, i) => {
    const o = offerSeed(h.offer)
    const start = slotTimeFor(o, h.day)
    const end = start.getTime() + o.duration * MIN
    const ref = `h${i}`
    events.push({
      t: start.getTime() - 3 * DAY,
      order: 0,
      run: (s) => {
        const slotId = slotIdAt(h.offer, start)!
        const r = mustOk(bookSession(s, { learnerId: h.learner, offerId: offerIdByKey.get(h.offer)!, slotId }, new Date(start.getTime() - 3 * DAY), ids), `book ${ref}`)
        bookingByRef.set(ref, r.booking.id)
        return r.state
      },
    })
    if (h.cancelBefore !== undefined) {
      const t = start.getTime() - h.cancelBefore * MIN
      events.push({
        t,
        order: 1,
        run: (s) => mustOk(cancelBooking(s, { bookingId: bookingByRef.get(ref)!, memberId: h.learner }, new Date(t), ids), `cancel ${ref}`).state,
      })
      return
    }
    events.push({
      t: end + 15 * MIN,
      order: 1,
      run: (s) => mustOk(completeSession(s, { bookingId: bookingByRef.get(ref)!, memberId: o.mentorId }, new Date(end + 15 * MIN), ids), `complete ${ref}`).state,
    })
    if (h.stars) {
      events.push({
        t: end + 3 * HOUR,
        order: 2,
        run: (s) =>
          mustOk(
            rateSession(s, { bookingId: bookingByRef.get(ref)!, memberId: h.learner, stars: h.stars!, comment: h.comment }, new Date(end + 3 * HOUR), ids),
            `rate ${ref}`,
          ).state,
      })
    }
  })

  CURRENT.forEach((c, i) => {
    const o = offerSeed(c.offer)
    const start = c.rel !== undefined ? rel(c.rel) : slotTimeFor(o, c.day!)
    const bookedAt = Math.min(now.getTime() - (2 + i) * HOUR, start.getTime() - HOUR)
    events.push({
      t: bookedAt,
      order: 0,
      run: (s) => {
        const slotId = slotIdAt(c.offer, start)
        if (!slotId) return null // slot was skipped (e.g. clock edge case) — leave this demo booking out
        const r = bookSession(s, { learnerId: c.learner, offerId: offerIdByKey.get(c.offer)!, slotId }, new Date(bookedAt), ids)
        return r.ok ? r.state : null
      },
    })
  })

  events.sort((a, b) => a.t - b.t || a.order - b.order)
  for (const e of events) {
    const next = e.run(state)
    if (next) state = next
  }

  // 3) A few running notes, so the notes panel has something to show.
  const note = (learner: string, offerKey: string, start: Date, minutesIn: number, text: string) => {
    const b = state.bookings.find(
      (x) => x.learnerId === learner && x.offerId === offerIdByKey.get(offerKey) && new Date(x.start).getTime() === start.getTime(),
    )
    const at = new Date(start.getTime() + minutesIn * MIN)
    if (!b || at.getTime() > now.getTime()) return
    const r = addNote(state, { bookingId: b.id, memberId: learner, text }, at, ids)
    if (r.ok) state = r.state
  }
  const live = rel(-15)
  note('m1', 'figma', live, 3, 'Frames are artboards that can nest. Use them for every screen and every component.')
  note('m1', 'figma', live, 9, 'Auto-layout = flexbox for designers. Shift+A wraps the selection.')
  const py = slotTimeFor(offerSeed('python'), -17)
  note('m1', 'python', py, 10, 'A for-loop over Path("reports").glob("*.csv") handles every file in a folder.')
  note('m1', 'python', py, 35, 'Wrap the script in a function and call it under if __name__ == "__main__".')
  note('m1', 'python', py, 52, 'Homework: automate my weekly report merge.')
  return state
}
