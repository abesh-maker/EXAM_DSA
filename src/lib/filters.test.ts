import { describe, expect, it } from 'vitest'
import { createOffer, getWallet, offerRating } from './engine'
import { applyFilters, DEFAULT_FILTERS, filtersToParams, parseFilters } from './filters'
import { ledgerToCsv } from './format'
import { buildSeedState } from './seed'

const NOW = new Date(2026, 11, 14, 12, 0)

describe('marketplace filters', () => {
  const s = buildSeedState(NOW)

  it('returns everything by default', () => {
    expect(applyFilters(s, DEFAULT_FILTERS, NOW)).toHaveLength(s.offers.length)
  })

  it('search scopes: title only, mentor only, or both', () => {
    const f = { ...DEFAULT_FILTERS, query: 'krishnapal' }
    expect(applyFilters(s, { ...f, scope: 'mentor' }, NOW).map((o) => o.mentorId)).toEqual(['m7', 'm7', 'm7'])
    expect(applyFilters(s, { ...f, scope: 'title' }, NOW)).toHaveLength(0)
    expect(applyFilters(s, { ...DEFAULT_FILTERS, query: 'PYTHON', scope: 'title' }, NOW).map((o) => o.title)).toEqual([
      'Python Programming from Zero',
    ])
  })

  it('combines category + level + sort', () => {
    const r = applyFilters(s, { ...DEFAULT_FILTERS, category: 'Data Science', sort: 'cost-desc' }, NOW)
    expect(r.map((o) => o.cost)).toEqual([5, 4, 2])
    expect(applyFilters(s, { ...DEFAULT_FILTERS, category: 'Data Science', level: 'Advanced' }, NOW)).toHaveLength(1)
  })

  it('rating sorts put unrated offers last in both directions', () => {
    const r = createOffer(
      s,
      {
        mentorId: 'm1',
        title: 'Brand New Offer',
        description: 'Nobody has rated this one yet, it just launched.',
        category: 'Music',
        level: 'Beginner',
        duration: 30,
        cost: 1,
        tags: '',
        slots: [{ date: '2026-12-20', time: '06:05' }],
      },
      NOW,
    )
    if (!r.ok) throw new Error(r.error)
    for (const sort of ['rating-desc', 'rating-asc'] as const) {
      const list = applyFilters(r.state, { ...DEFAULT_FILTERS, sort }, NOW)
      expect(list.at(-1)!.title).toBe('Brand New Offer')
      const ratings = list.slice(0, -1).map((o) => offerRating(r.state, o.id).average!)
      expect(ratings).toEqual([...ratings].sort((a, b) => (sort === 'rating-asc' ? a - b : b - a)))
    }
  })

  it('round-trips through URL params and ignores junk values', () => {
    const f = { query: 'x', scope: 'mentor', category: 'Music', level: 'Advanced', sort: 'rating-asc' } as const
    expect(parseFilters(filtersToParams(f))).toEqual(f)
    expect(parseFilters(new URLSearchParams('category=Cooking&sort=random&level=Guru'))).toEqual(DEFAULT_FILTERS)
  })
})

describe('ledger CSV export', () => {
  it('includes every transaction and ends at the current balance', () => {
    const s = buildSeedState(NOW)
    const w = getWallet(s, 'm1')
    const csv = ledgerToCsv(w.transactions, w.startingBalance).split('\n')
    expect(csv[0]).toContain('Transaction ID')
    expect(csv).toHaveLength(w.transactions.length + 2)
    expect(Number(csv.at(-1)!.split(',')[4])).toBe(w.balance)
  })
})
