import { findMember, isFullyBooked, offerRating } from './engine'
import { CATEGORIES, LEVELS, type AppState, type Category, type Level, type Offer } from './types'

export const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'cost-asc', label: 'Lowest credit cost' },
  { value: 'cost-desc', label: 'Highest credit cost' },
  { value: 'rating-desc', label: 'Highest rating' },
  { value: 'rating-asc', label: 'Lowest rating' },
] as const
export type SortKey = (typeof SORTS)[number]['value']

export const SCOPES = [
  { value: 'all', label: 'Title or mentor' },
  { value: 'title', label: 'Skill title' },
  { value: 'mentor', label: 'Mentor name' },
] as const
export type SearchScope = (typeof SCOPES)[number]['value']

export interface OfferFilters {
  query: string
  scope: SearchScope
  category: Category | 'all'
  level: Level | 'all'
  sort: SortKey
}

export const DEFAULT_FILTERS: OfferFilters = { query: '', scope: 'all', category: 'all', level: 'all', sort: 'featured' }

export function parseFilters(params: URLSearchParams): OfferFilters {
  const pick = <T extends string>(v: string | null, allowed: readonly string[], fallback: T): T =>
    v && allowed.includes(v) ? (v as T) : fallback
  return {
    query: params.get('q') ?? '',
    scope: pick(params.get('in'), SCOPES.map((s) => s.value), 'all'),
    category: pick(params.get('category'), CATEGORIES, 'all'),
    level: pick(params.get('level'), LEVELS, 'all'),
    sort: pick(params.get('sort'), SORTS.map((s) => s.value), 'featured'),
  }
}

export function filtersToParams(f: OfferFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.query) p.set('q', f.query)
  if (f.scope !== 'all') p.set('in', f.scope)
  if (f.category !== 'all') p.set('category', f.category)
  if (f.level !== 'all') p.set('level', f.level)
  if (f.sort !== 'featured') p.set('sort', f.sort)
  return p
}

export const isFiltered = (f: OfferFilters) =>
  f.query.trim() !== '' || f.scope !== 'all' || f.category !== 'all' || f.level !== 'all' || f.sort !== 'featured'

/** Search, filters and sorting, applied together. Unrated offers always sort last for rating sorts. */
export function applyFilters(s: AppState, f: OfferFilters, now: Date): Offer[] {
  const q = f.query.trim().toLowerCase()
  const rows = s.offers
    .filter((o) => {
      if (f.category !== 'all' && o.category !== f.category) return false
      if (f.level !== 'all' && o.level !== f.level) return false
      if (!q) return true
      const title = o.title.toLowerCase()
      const mentor = (findMember(s, o.mentorId)?.name ?? '').toLowerCase()
      if (f.scope === 'title') return title.includes(q)
      if (f.scope === 'mentor') return mentor.includes(q)
      return title.includes(q) || mentor.includes(q)
    })
    .map((o) => ({ o, r: offerRating(s, o.id).average, full: isFullyBooked(s, o, now) }))

  const byTitle = (a: Offer, b: Offer) => a.title.localeCompare(b.title)
  const rated = (asc: boolean) => (a: (typeof rows)[number], b: (typeof rows)[number]) => {
    if (a.r === null && b.r === null) return byTitle(a.o, b.o)
    if (a.r === null) return 1
    if (b.r === null) return -1
    return (asc ? a.r - b.r : b.r - a.r) || byTitle(a.o, b.o)
  }
  switch (f.sort) {
    case 'cost-asc':
      rows.sort((a, b) => a.o.cost - b.o.cost || byTitle(a.o, b.o))
      break
    case 'cost-desc':
      rows.sort((a, b) => b.o.cost - a.o.cost || byTitle(a.o, b.o))
      break
    case 'rating-desc':
      rows.sort(rated(false))
      break
    case 'rating-asc':
      rows.sort(rated(true))
      break
    default:
      rows.sort(
        (a, b) =>
          Number(a.full) - Number(b.full) ||
          (b.r ?? 0) - (a.r ?? 0) ||
          new Date(b.o.createdAt).getTime() - new Date(a.o.createdAt).getTime() ||
          byTitle(a.o, b.o),
      )
  }
  return rows.map((x) => x.o)
}
