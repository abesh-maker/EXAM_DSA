import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as engine from '@/lib/engine'
import type { EngineResult, OfferInput } from '@/lib/engine'
import { buildSeedState } from '@/lib/seed'
import { loadOrSeed, loadPrefs, loadState, saveState, savePrefs, STORAGE_KEY, type Prefs } from '@/lib/storage'
import type { AppState, Booking, Member, Offer, Review, SessionNote } from '@/lib/types'

interface StoreValue {
  state: AppState
  now: Date
  me: Member
  prefs: Prefs
  setTheme: (t: Prefs['theme']) => void
  setMotion: (m: Prefs['motion']) => void
  switchMember: (id: string) => void
  book: (offerId: string, slotId: string) => Promise<EngineResult<{ booking: Booking }>>
  cancel: (bookingId: string) => Promise<EngineResult<{ booking: Booking; refund: number }>>
  complete: (bookingId: string) => Promise<EngineResult<{ booking: Booking; earned: number }>>
  rate: (bookingId: string, stars: number, comment: string) => Promise<EngineResult<{ review: Review }>>
  createOffer: (input: Omit<OfferInput, 'mentorId'>) => Promise<EngineResult<{ offer: Offer }>>
  addNote: (bookingId: string, text: string) => Promise<EngineResult<{ note: SessionNote }>>
  deleteNote: (noteId: string) => Promise<EngineResult>
  resetDemo: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

interface ProviderProps {
  children: ReactNode
  /** For tests: start from a given state instead of localStorage. */
  initialState?: AppState
  /** For tests: a controllable clock. */
  clock?: () => Date
  /** Artificial latency so loading states are visible (0 in tests). */
  latencyMs?: number
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function AppStoreProvider({ children, initialState, clock = () => new Date(), latencyMs = 450 }: ProviderProps) {
  const [state, setState] = useState<AppState>(() => {
    if (initialState) {
      saveState(initialState)
      return initialState
    }
    return loadOrSeed(clock())
  })
  const stateRef = useRef(state)
  const clockRef = useRef(clock)
  clockRef.current = clock
  const [now, setNow] = useState(() => clock())
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs())

  // Keep "now" fresh so availability, refunds and completion buttons stay accurate.
  useEffect(() => {
    const id = setInterval(() => setNow(clockRef.current()), 15_000)
    return () => clearInterval(id)
  }, [])

  // Sync with other tabs: a booking made elsewhere must be visible here at once.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return
      const next = loadState()
      if (next) {
        stateRef.current = next
        setState(next)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', prefs.theme === 'dark')
    savePrefs(prefs)
  }, [prefs])

  const commit = useCallback((next: AppState) => {
    stateRef.current = next
    saveState(next)
    setState(next)
    setNow(clockRef.current())
  }, [])

  /** Runs an engine action against the freshest saved data, re-validating at the last moment. */
  const run = useCallback(
    async <T,>(fn: (s: AppState, at: Date) => EngineResult<T>, delay = latencyMs): Promise<EngineResult<T>> => {
      if (delay > 0) await sleep(delay)
      const latest = loadState() ?? stateRef.current
      const result = fn(latest, clockRef.current())
      if (result.ok) commit(result.state)
      else if (latest !== stateRef.current) commit(latest)
      return result
    },
    [commit, latencyMs],
  )

  const value = useMemo<StoreValue>(() => {
    const me = state.members.find((m) => m.id === state.currentMemberId) ?? state.members[0]
    return {
      state,
      now,
      me,
      prefs,
      setTheme: (theme) => setPrefs((p) => ({ ...p, theme })),
      setMotion: (motion) => setPrefs((p) => ({ ...p, motion })),
      switchMember: (id) => {
        const latest = loadState() ?? stateRef.current
        if (!latest.members.some((m) => m.id === id)) return
        commit({ ...latest, currentMemberId: id })
      },
      book: (offerId, slotId) =>
        run((s, at) => engine.bookSession(s, { learnerId: s.currentMemberId, offerId, slotId }, at)),
      cancel: (bookingId) => run((s, at) => engine.cancelBooking(s, { bookingId, memberId: s.currentMemberId }, at)),
      complete: (bookingId) =>
        run((s, at) => engine.completeSession(s, { bookingId, memberId: s.currentMemberId }, at)),
      rate: (bookingId, stars, comment) =>
        run((s, at) => engine.rateSession(s, { bookingId, memberId: s.currentMemberId, stars, comment }, at)),
      createOffer: (input) => run((s, at) => engine.createOffer(s, { ...input, mentorId: s.currentMemberId }, at)),
      // Notes are typed mid-session, so they save instantly.
      addNote: (bookingId, text) =>
        run((s, at) => engine.addNote(s, { bookingId, memberId: s.currentMemberId, text }, at), 0),
      deleteNote: (noteId) => run((s) => engine.deleteNote(s, { noteId, memberId: s.currentMemberId }), 0),
      resetDemo: () => {
        const fresh = buildSeedState(clockRef.current())
        commit(fresh)
      },
    }
  }, [state, now, prefs, run, commit])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <AppStoreProvider>')
  return ctx
}
