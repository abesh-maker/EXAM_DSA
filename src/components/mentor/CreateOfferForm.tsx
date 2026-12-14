import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Loader2, Plus, Sparkles, X } from 'lucide-react'
import { toast } from 'sonner'
import { CategoryIcon } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { normalizeTags, parseLocalSlot, validateOffer, type OfferFieldErrors, type SlotInput } from '@/lib/engine'
import { fmtLongDate, fmtTime, toDateInput } from '@/lib/format'
import { CATEGORIES, DURATIONS, LEVELS, MAX_COST, MIN_COST } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

interface FormState {
  title: string
  description: string
  category: string
  level: string
  duration: string
  cost: string
  tags: string
  date: string
  time: string
  slots: SlotInput[]
}

const empty = (): FormState => ({
  title: '',
  description: '',
  category: '',
  level: 'Beginner',
  duration: '60',
  cost: '2',
  tags: '',
  date: '',
  time: '',
  slots: [],
})

function Segmented({
  label,
  name,
  value,
  options,
  onChange,
  error,
}: {
  label: string
  name: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  error?: string
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
              value === o.value ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-glow',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-destructive">{error}</p>}
    </fieldset>
  )
}

export function CreateOfferForm() {
  const { state, me, now, createOffer } = useStore()
  const [f, setF] = useState<FormState>(empty)
  const [errors, setErrors] = useState<OfferFieldErrors>({})
  const [slotError, setSlotError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<string | null>(null)

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((x) => ({ ...x, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const draft = (slots: SlotInput[]) => ({
    mentorId: me.id,
    title: f.title,
    description: f.description,
    category: f.category,
    level: f.level,
    duration: f.duration,
    cost: f.cost,
    tags: f.tags,
    slots,
  })

  function addSlot() {
    setSlotError(null)
    if (!f.date || !f.time) {
      setSlotError('Choose both a date and a start time.')
      return
    }
    if (!parseLocalSlot(f.date, f.time)) {
      setSlotError('That date or time is not valid.')
      return
    }
    // Validate the new slot together with the existing ones using the real rules.
    const { errors: e } = validateOffer(state, draft([...f.slots, { date: f.date, time: f.time }]), now)
    if (e.slots) {
      setSlotError(e.slots)
      return
    }
    setF((x) => ({
      ...x,
      slots: [...x.slots, { date: x.date, time: x.time }].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
      time: '',
    }))
    setErrors((e2) => ({ ...e2, slots: undefined }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setCreated(null)
    const local = validateOffer(state, draft(f.slots), now).errors
    if (Object.keys(local).length) {
      setErrors(local)
      toast.error('Please fix the highlighted fields', { description: Object.values(local)[0] })
      return
    }
    setBusy(true)
    const res = await createOffer({
      title: f.title,
      description: f.description,
      category: f.category,
      level: f.level,
      duration: f.duration,
      cost: f.cost,
      tags: f.tags,
      slots: f.slots,
    })
    setBusy(false)
    if (!res.ok) {
      setErrors(res.fieldErrors ?? {})
      toast.error('Offer not created', { description: res.error })
      return
    }
    toast.success('Your offer is live in the marketplace', { description: res.offer.title })
    setCreated(res.offer.title)
    setF(empty())
    setErrors({})
  }

  const tagsPreview = normalizeTags(f.tags)
  const today = toDateInput(now)

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-3xl border bg-card p-5 sm:p-7" aria-labelledby="create-offer-title">
      <div>
        <p className="eyebrow">Teach a skill</p>
        <h2 id="create-offer-title" className="mt-1 text-2xl font-bold tracking-tight">
          Create a skill offer
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">It appears in the marketplace the moment you publish it.</p>
      </div>

      {created && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="size-4" /> “{created}” is now live.
          </span>
          <Link to="/marketplace" className="font-semibold underline underline-offset-2">
            View in marketplace
          </Link>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="offer-title">Title</Label>
        <Input
          id="offer-title"
          value={f.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="e.g. Watercolour basics for absolute beginners"
          maxLength={100}
          aria-invalid={!!errors.title}
          className="h-11 rounded-xl"
        />
        {errors.title && <p className="text-xs font-medium text-destructive">{errors.title}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="offer-description">Description</Label>
        <Textarea
          id="offer-description"
          value={f.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="What will learners do and take away from the session?"
          maxLength={700}
          aria-invalid={!!errors.description}
          className="min-h-24 rounded-xl"
        />
        <div className="flex justify-between text-xs">
          <span className="font-medium text-destructive">{errors.description}</span>
          <span className="text-muted-foreground">{f.description.trim().length}/600</span>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="offer-category">Category</Label>
          <Select value={f.category} onValueChange={(v) => set('category', v)}>
            <SelectTrigger id="offer-category" className="h-11 w-full rounded-xl" aria-invalid={!!errors.category}>
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  <CategoryIcon category={c} className="size-4" /> {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.category && <p className="text-xs font-medium text-destructive">{errors.category}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="offer-tags">Tags</Label>
          <Input
            id="offer-tags"
            value={f.tags}
            onChange={(e) => set('tags', e.target.value)}
            placeholder="Comma separated, e.g. watercolour, art"
            aria-invalid={!!errors.tags}
            className="h-11 rounded-xl"
          />
          {errors.tags ? (
            <p className="text-xs font-medium text-destructive">{errors.tags}</p>
          ) : (
            tagsPreview.length > 0 && (
              <p className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                {tagsPreview.map((t) => (
                  <span key={t} className="rounded-full bg-secondary px-2 py-0.5">
                    #{t}
                  </span>
                ))}
              </p>
            )
          )}
        </div>
      </div>

      <Segmented
        label="Level"
        name="level"
        value={f.level}
        onChange={(v) => set('level', v)}
        options={LEVELS.map((l) => ({ value: l, label: l }))}
        error={errors.level}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Segmented
          label="Duration"
          name="duration"
          value={f.duration}
          onChange={(v) => set('duration', v)}
          options={DURATIONS.map((d) => ({ value: String(d), label: `${d} min` }))}
          error={errors.duration}
        />
        <Segmented
          label="Credit cost"
          name="cost"
          value={f.cost}
          onChange={(v) => set('cost', v)}
          options={Array.from({ length: MAX_COST - MIN_COST + 1 }, (_, i) => ({ value: String(i + MIN_COST), label: String(i + MIN_COST) }))}
          error={errors.cost}
        />
      </div>

      <fieldset className="rounded-2xl border border-dashed p-4">
        <legend className="px-1 text-sm font-semibold">Available time slots</legend>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="slot-date">Date</Label>
            <Input
              id="slot-date"
              type="date"
              min={today}
              value={f.date}
              onChange={(e) => {
                set('date', e.target.value)
                setSlotError(null)
              }}
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slot-time">Start time</Label>
            <Input
              id="slot-time"
              type="time"
              step={300}
              value={f.time}
              onChange={(e) => {
                set('time', e.target.value)
                setSlotError(null)
              }}
              className="h-11 rounded-xl"
            />
          </div>
          <Button type="button" variant="secondary" className="h-11 gap-1.5 rounded-xl" onClick={addSlot}>
            <Plus className="size-4" /> Add slot
          </Button>
        </div>
        {(slotError || errors.slots) && (
          <p role="alert" className="mt-2 text-xs font-medium text-destructive">
            {slotError ?? errors.slots}
          </p>
        )}
        {f.slots.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Added time slots">
            {f.slots.map((s, i) => {
              const d = parseLocalSlot(s.date, s.time)
              return (
                <li key={`${s.date}-${s.time}`} className="inline-flex items-center gap-1 rounded-full border bg-background py-1 pr-1 pl-3 text-xs font-semibold">
                  <CalendarPlus className="size-3.5 text-sanguigna dark:text-glow-soft" />
                  {d ? `${fmtLongDate(d)} · ${fmtTime(d)}` : `${s.date} ${s.time}`}
                  <button
                    type="button"
                    onClick={() => setF((x) => ({ ...x, slots: x.slots.filter((_, j) => j !== i) }))}
                    className="ml-1 grid size-5 place-items-center rounded-full hover:bg-muted"
                    aria-label={`Remove slot ${s.date} ${s.time}`}
                  >
                    <X className="size-3" />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">Add at least one future slot. Slots cannot overlap each other or your other offers.</p>
        )}
      </fieldset>

      <Button type="submit" className="h-12 w-full gap-2 rounded-xl text-base" disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {busy ? 'Publishing…' : 'Publish offer'}
      </Button>
    </form>
  )
}
