import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useInView } from 'framer-motion'
import {
  BarChart3,
  Briefcase,
  Camera,
  Code2,
  Globe,
  Languages,
  Megaphone,
  MessagesSquare,
  Music,
  Palette,
  PenTool,
  Star,
  Timer,
  type LucideIcon,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { initials } from '@/lib/format'
import type { BookingStatus, Category, Member } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  Programming: Code2,
  'Web Development': Globe,
  'UI/UX Design': PenTool,
  'Graphic Design': Palette,
  'Data Science': BarChart3,
  Marketing: Megaphone,
  Business: Briefcase,
  Photography: Camera,
  'Language Learning': Languages,
  Communication: MessagesSquare,
  Music: Music,
  Productivity: Timer,
}

export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const Icon = CATEGORY_ICON[category]
  return <Icon className={className} aria-hidden="true" />
}

export function MemberAvatar({ member, className }: { member: Pick<Member, 'name' | 'avatar'>; className?: string }) {
  return (
    <Avatar className={cn('size-8 ring-2 ring-background', className)}>
      <AvatarImage src={member.avatar} alt="" />
      <AvatarFallback className="bg-accent text-accent-foreground text-xs font-semibold">{initials(member.name)}</AvatarFallback>
    </Avatar>
  )
}

export function Stars({ value, className, size = 'size-3.5' }: { value: number; className?: string; size?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)))
        return (
          <span key={i} className={cn('relative inline-block', size)}>
            <Star className={cn('absolute inset-0 text-muted-foreground/35', size)} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn('fill-glow text-glow', size)} />
            </span>
          </span>
        )
      })}
    </span>
  )
}

export function RatingLabel({ average, count, className }: { average: number | null; count: number; className?: string }) {
  if (average === null)
    return (
      <span className={cn('inline-flex items-center gap-1 text-xs font-medium text-muted-foreground', className)}>
        <Star className="size-3.5" aria-hidden="true" /> New · no ratings yet
      </span>
    )
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-xs font-medium', className)}
      aria-label={`Rated ${average.toFixed(1)} out of 5 from ${count} review${count === 1 ? '' : 's'}`}
    >
      <Stars value={average} />
      <span className="font-semibold text-foreground">{average.toFixed(1)}</span>
      <span className="text-muted-foreground">({count})</span>
    </span>
  )
}

const STATUS_STYLE: Record<BookingStatus, string> = {
  Booked: 'bg-info-soft text-info border-info/20',
  Completed: 'bg-success-soft text-success border-success/20',
  Cancelled: 'bg-danger-soft text-destructive border-destructive/20',
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <Badge variant="outline" className={cn('rounded-full font-semibold', STATUS_STYLE[status])}>
      {status}
    </Badge>
  )
}

export function CreditChip({ amount, className }: { amount: number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground tabular-nums',
        className,
      )}
    >
      <span className="size-2 rounded-full bg-glow shadow-[0_0_8px_var(--glow)]" aria-hidden="true" />
      {amount} {amount === 1 ? 'credit' : 'credits'}
    </span>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
  titleAs: Title = 'h3',
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
  titleAs?: 'h1' | 'h2' | 'h3'
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/60 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <Title className="text-base font-semibold">{title}</Title>
      {children && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Counts up to a number when it scrolls into view (instant when motion is off). */
export function AnimatedNumber({ value, decimals = 0, className }: { value: number; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const { prefs } = useStore()
  const [shown, setShown] = useState(prefs.motion === 'off' ? value : 0)
  const prev = useRef(0)

  useEffect(() => {
    if (!inView) return
    if (prefs.motion === 'off') {
      setShown(value)
      prev.current = value
      return
    }
    const controls = animate(prev.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(v),
    })
    prev.current = value
    return () => controls.stop()
  }, [inView, value, prefs.motion])

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {shown.toFixed(decimals)}
    </span>
  )
}

/** Fade-and-rise on scroll, like the reference site's section reveals. */
export function Reveal({
  children,
  className,
  delay = 0,
  as = 'div',
}: {
  children: ReactNode
  className?: string
  delay?: number
  as?: 'div' | 'li'
}) {
  const Comp = as === 'li' ? motion.li : motion.div
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Comp>
  )
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

/** Numbered section heading: "I / IV — Title". */
export function SectionHeading({
  index,
  total,
  eyebrow,
  title,
  children,
  action,
  className,
  tone = 'default',
}: {
  index: number
  total: number
  eyebrow: string
  title: ReactNode
  children?: ReactNode
  action?: ReactNode
  className?: string
  tone?: 'default' | 'night'
}) {
  return (
    <div className={cn('mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-2xl">
        <p className={cn('eyebrow flex items-center gap-3', tone === 'night' && 'text-glow-soft')}>
          <span className="tabular-nums">
            {ROMAN[index - 1]} / {ROMAN[total - 1]}
          </span>
          <span className="h-px w-8 bg-current opacity-50" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance md:text-4xl">{title}</h2>
        {children && (
          <p className={cn('mt-3 text-base text-muted-foreground', tone === 'night' && 'text-white/70')}>{children}</p>
        )}
      </div>
      {action}
    </div>
  )
}

/** The brand name, always shown as "Mubahisa (مباحثہ)". */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-extrabold tracking-tight whitespace-nowrap', className)}>
      <span>Mubahisa</span>
      <span className="urdu text-[0.78em] font-semibold leading-none text-sanguigna dark:text-glow-soft">
        (<span lang="ur">مباحثہ</span>)
      </span>
    </span>
  )
}
