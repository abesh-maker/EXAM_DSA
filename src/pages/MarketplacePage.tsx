import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Search, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { CategoryIcon } from '@/components/common'
import { PageBanner } from '@/components/layout/PageBanner'
import { BookingDialog } from '@/components/marketplace/BookingDialog'
import { OfferCard } from '@/components/marketplace/OfferCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EmptyState } from '@/components/common'
import { availableSlots } from '@/lib/engine'
import {
  applyFilters,
  DEFAULT_FILTERS,
  filtersToParams,
  isFiltered,
  parseFilters,
  SCOPES,
  SORTS,
  type OfferFilters,
} from '@/lib/filters'
import { PAGE_CLIPS } from '@/lib/media'
import { CATEGORIES, LEVELS, type Offer } from '@/lib/types'
import { useStore } from '@/store/AppStore'

export default function MarketplacePage() {
  const { state, now } = useStore()
  const [params, setParams] = useSearchParams()
  const filters = parseFilters(params)
  const [booking, setBooking] = useState<Offer | null>(null)

  const update = (patch: Partial<OfferFilters>) =>
    setParams(filtersToParams({ ...filters, ...patch }), { replace: true })

  const results = useMemo(() => applyFilters(state, filters, now), [state, filters, now])
  const openSlots = state.offers.reduce((n, o) => n + availableSlots(state, o, now).length, 0)

  return (
    <>
      <PageBanner
        clip={PAGE_CLIPS.marketplace}
        eyebrow="Marketplace"
        title={
          <>
            Find your next <span className="glow-text">skill</span>
          </>
        }
        aside={
          <div className="flex gap-6 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-md">
            <div>
              <p className="text-3xl font-extrabold tabular-nums">{state.offers.length}</p>
              <p className="text-xs text-white/70">skill offers</p>
            </div>
            <div>
              <p className="text-3xl font-extrabold tabular-nums">{openSlots}</p>
              <p className="text-xs text-white/70">open slots this week</p>
            </div>
          </div>
        }
      >
        Real people teaching what they love. Book a 30 or 60 minute session for 1–5 credits.
      </PageBanner>

      <section className="mx-auto max-w-7xl px-3 sm:px-5">
        <div
          className="relative z-30 -mt-8 rounded-2xl md:sticky md:top-[4.5rem] border bg-card/90 p-3 shadow-[0_20px_50px_-30px_rgba(27,35,39,0.5)] backdrop-blur-xl sm:p-4"
          role="search"
        >
          <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))_auto] md:items-end">
            <div className="col-span-2 md:col-span-1">
              <div className="relative">
                <Label htmlFor="offer-search" className="sr-only">
                  Search skills
                </Label>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="offer-search"
                  type="search"
                  placeholder={
                    filters.scope === 'mentor'
                      ? 'Search by mentor name…'
                      : filters.scope === 'title'
                        ? 'Search by skill title…'
                        : 'Search skills or mentors…'
                  }
                  value={filters.query}
                  onChange={(e) => update({ query: e.target.value })}
                  className="h-11 rounded-xl pl-9"
                />
              </div>
            </div>
            <FilterSelect
              label="Search in"
              value={filters.scope}
              onChange={(v) => update({ scope: v as OfferFilters['scope'] })}
              options={SCOPES.map((s) => ({ value: s.value, label: s.label }))}
            />
            <FilterSelect
              label="Category"
              value={filters.category}
              onChange={(v) => update({ category: v as OfferFilters['category'] })}
              options={[{ value: 'all', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
            />
            <FilterSelect
              label="Level"
              value={filters.level}
              onChange={(v) => update({ level: v as OfferFilters['level'] })}
              options={[{ value: 'all', label: 'All levels' }, ...LEVELS.map((l) => ({ value: l, label: l }))]}
            />
            <FilterSelect
              label="Sort by"
              value={filters.sort}
              onChange={(v) => update({ sort: v as OfferFilters['sort'] })}
              options={SORTS.map((s) => ({ value: s.value, label: s.label }))}
            />
            <Button
              variant="ghost"
              className="col-span-2 h-11 gap-1.5 rounded-xl md:col-span-1"
              onClick={() => setParams(filtersToParams(DEFAULT_FILTERS), { replace: true })}
              disabled={!isFiltered(filters)}
            >
              <X className="size-4" /> Clear
            </Button>
          </div>
        </div>

        <div className="mt-6 flex gap-2 overflow-x-auto pb-2 scrollbar-none" aria-label="Quick category filters">
          {CATEGORIES.map((c) => {
            const active = filters.category === c
            return (
              <button
                key={c}
                type="button"
                onClick={() => update({ category: active ? 'all' : c })}
                aria-pressed={active}
                className={
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ' +
                  (active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-glow hover:bg-accent/40')
                }
              >
                <CategoryIcon category={c} className="size-3.5" /> {c}
              </button>
            )
          })}
        </div>

        <div className="mt-6 mb-4 flex items-center justify-between text-sm">
          <p className="text-muted-foreground" aria-live="polite" data-testid="result-count">
            <SlidersHorizontal className="mr-1.5 inline size-4" />
            Showing <strong className="text-foreground">{results.length}</strong> of {state.offers.length} offers
          </p>
        </div>

        {results.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No skills match your search"
            action={
              <Button variant="outline" className="rounded-xl" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                Clear search and filters
              </Button>
            }
          >
            Try another word, choose a different category or level, or clear everything to see all offers.
          </EmptyState>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" data-testid="offer-grid">
            <AnimatePresence mode="popLayout">
              {results.map((o) => (
                <OfferCard key={o.id} offer={o} onBook={setBooking} />
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>

      <BookingDialog offer={booking} onClose={() => setBooking(null)} />
    </>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  const id = `filter-${label.toLowerCase().replace(/\s+/g, '-')}`
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1.5 block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-11 w-full rounded-xl" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="rounded-xl">
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
