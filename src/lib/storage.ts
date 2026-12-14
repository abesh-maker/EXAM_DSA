import { buildSeedState } from './seed'
import { STATE_VERSION, type AppState } from './types'

export const STORAGE_KEY = 'mubahisa:state:v1'
export const PREFS_KEY = 'mubahisa:prefs:v1'

function isAppState(x: unknown): x is AppState {
  if (!x || typeof x !== 'object') return false
  const s = x as Record<string, unknown>
  return (
    s.version === STATE_VERSION &&
    typeof s.currentMemberId === 'string' &&
    ['members', 'offers', 'bookings', 'transactions', 'reviews'].every((k) => Array.isArray(s[k])) &&
    (s.members as unknown[]).length > 0
  )
}

/** Reads the saved state. Returns null when nothing (valid) is saved yet. */
export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isAppState(parsed)) return null
    if (!parsed.members.some((m) => m.id === parsed.currentMemberId)) parsed.currentMemberId = parsed.members[0].id
    return parsed
  } catch {
    return null
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage full or blocked (private mode). The app keeps working in memory.
  }
}

/** Loads saved data, or seeds and saves the demo data on the very first visit only. */
export function loadOrSeed(now = new Date()): AppState {
  const saved = loadState()
  if (saved) return saved
  const fresh = buildSeedState(now)
  saveState(fresh)
  return fresh
}

export interface Prefs {
  theme: 'light' | 'dark'
  motion: 'on' | 'off'
}

export function loadPrefs(): Prefs {
  const fallback: Prefs = {
    theme: typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    motion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on',
  }
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return fallback
    const p = JSON.parse(raw) as Partial<Prefs>
    return {
      theme: p.theme === 'dark' || p.theme === 'light' ? p.theme : fallback.theme,
      motion: p.motion === 'off' || p.motion === 'on' ? p.motion : fallback.motion,
    }
  } catch {
    return fallback
  }
}

export function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p))
  } catch {
    /* ignore */
  }
}
