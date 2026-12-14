import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fmtTime, isSameDay } from '@/lib/format'
import type { Booking } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

const STATUS_CHIP = {
  Booked: 'border-info/30 bg-info-soft text-info',
  Completed: 'border-success/30 bg-success-soft text-success',
  Cancelled: 'border-destructive/30 bg-danger-soft text-destructive line-through decoration-1',
} as const

function startOfWeek(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const day = (x.getDay() + 6) % 7 // Monday = 0
  x.setDate(x.getDate() - day)
  return x
}

/** Week calendar of the member's sessions. */
export function SessionsCalendar({ sessions }: { sessions: Booking[] }) {
  const { now, me } = useStore()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now))
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i)),
    [weekStart],
  )
  const shift = (n: number) =>
    setWeekStart((w) => new Date(w.getFullYear(), w.getMonth(), w.getDate() + n * 7))
  const label = `${days[0].toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`

  return (
    <div className="rounded-2xl border bg-card p-3 sm:p-5" data-testid="sessions-calendar">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="font-semibold">{label}</p>
        <div className="flex gap-1">
          <Button variant="outline" size="icon-sm" className="rounded-lg" onClick={() => shift(-1)} aria-label="Previous week">
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setWeekStart(startOfWeek(now))}>
            This week
          </Button>
          <Button variant="outline" size="icon-sm" className="rounded-lg" onClick={() => shift(1)} aria-label="Next week">
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      <div className="grid gap-2 md:grid-cols-7">
        {days.map((d) => {
          const today = isSameDay(d, now)
          const items = sessions
            .filter((s) => isSameDay(new Date(s.start), d))
            .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
          return (
            <div
              key={d.toISOString()}
              className={cn('min-h-28 rounded-xl border p-2', today ? 'border-glow bg-accent/30' : 'bg-background/50')}
            >
              <p className={cn('mb-2 flex items-baseline gap-1.5 text-xs font-semibold', today && 'text-sanguigna dark:text-glow-soft')}>
                <span className="uppercase">{d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span className="text-base font-extrabold tabular-nums">{d.getDate()}</span>
                {today && <span className="ml-auto rounded-full bg-glow px-1.5 text-[10px] text-ink">Today</span>}
              </p>
              <ul className="space-y-1.5">
                {items.map((s) => (
                  <li
                    key={s.id}
                    className={cn('rounded-lg border px-2 py-1.5 text-[11px] leading-tight', STATUS_CHIP[s.status])}
                    title={`${s.skillTitle} · ${s.status}`}
                  >
                    <span className="block font-bold tabular-nums">
                      {fmtTime(s.start)} · {s.mentorId === me.id ? 'Teach' : 'Learn'}
                    </span>
                    <span className="line-clamp-2">{s.skillTitle}</span>
                  </li>
                ))}
                {items.length === 0 && <li className="text-[11px] text-muted-foreground/60">—</li>}
              </ul>
            </div>
          )
        })}
      </div>
    </div>
  )
}
