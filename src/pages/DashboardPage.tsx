import { useRef, useState } from 'react'
import { CategoryReel } from '@/components/marketplace/CategoryReel'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'framer-motion'
import {
  ArrowDown,
  ArrowRight,
  CalendarClock,
  CircleCheck,
  Coins,
  Crown,
  GraduationCap,
  HandCoins,
  Presentation,
  Star,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  AnimatedNumber,
  CategoryIcon,
  EmptyState,
  MemberAvatar,
  Reveal,
  SectionHeading,
  Stars,
} from '@/components/common'
import { BookingDialog } from '@/components/marketplace/BookingDialog'
import { OfferCard } from '@/components/marketplace/OfferCard'
import { BgVideo } from '@/components/media/Video'
import { Button } from '@/components/ui/button'
import { findMember, getWallet, leaderboard, memberStats, recommendations, sessionsFor } from '@/lib/engine'
import { firstName, fmtDate, fmtDateTime, fmtTime, relativeTime, signed } from '@/lib/format'
import { HERO_CLIP } from '@/lib/media'
import type { Offer } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

function Hero() {
  const { state, me } = useStore()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 0.6], [1, 0.9])
  const radius = useTransform(scrollYProgress, [0, 0.4], [0, 44])
  const textY = useTransform(scrollYProgress, [0, 0.6], [0, -80])
  const textOpacity = useTransform(scrollYProgress, [0, 0.45], [1, 0])
  const secondOpacity = useTransform(scrollYProgress, [0.3, 0.55], [0, 1])
  const secondY = useTransform(scrollYProgress, [0.3, 0.6], [40, 0])
  const balance = getWallet(state, me.id).balance

  return (
    <section ref={ref} className="relative h-[150svh]" aria-label="Welcome">
      <div className="sticky top-0 h-svh overflow-hidden">
        <motion.div
          style={{ scale, borderRadius: radius }}
          className="relative isolate h-full w-full origin-center overflow-hidden bg-ink text-white"
        >
          <BgVideo clip={HERO_CLIP} className="-z-10" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-black/25 to-black/75" aria-hidden="true" />
          <div
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_80%,rgba(255,138,31,0.35),transparent_55%)]"
            aria-hidden="true"
          />

          <motion.div
            style={{ y: textY, opacity: textOpacity }}
            className="mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pt-28 pb-28 sm:px-8 sm:pb-32"
          >
            <p className="eyebrow flex flex-wrap items-center gap-2 text-glow-soft">
              Mubahisa <span className="urdu normal-case tracking-normal">(مباحثہ)</span> · a circle of learning
            </p>
            <h1 className="mt-4 max-w-4xl text-5xl leading-[0.95] font-extrabold tracking-tighter text-balance sm:text-7xl lg:text-8xl">
              Teach what you know. <br className="hidden sm:block" />
              Learn what you <span className="glow-text">love</span>.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/85 sm:text-xl" data-testid="welcome-message">
              Welcome back, <strong className="font-bold text-white">{firstName(me.name)}</strong>. Trade skills for
              credits — no money, just knowledge passed from one person to the next.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 gap-2 rounded-full bg-glow px-6 text-base text-ink hover:bg-glow-soft">
                <Link to="/marketplace">
                  Explore the marketplace <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-full border-white/35 bg-white/5 px-6 text-base text-white backdrop-blur-sm hover:bg-white/15 hover:text-white"
              >
                <Link to="/mentor">Teach a skill</Link>
              </Button>
            </div>
          </motion.div>

          <motion.div
            style={{ opacity: secondOpacity, y: secondY }}
            className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center"
            aria-hidden="true"
          >
            <p className="max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">
              Every hour you <span className="glow-text">teach</span> earns an hour you can{' '}
              <span className="glow-text">learn</span>.
            </p>
          </motion.div>

          <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-7xl items-end justify-between gap-4 px-5 pb-6 sm:px-8">
            <Link
              to="/wallet"
              className="flex items-center gap-3 rounded-full border border-white/15 bg-black/30 py-1.5 pr-4 pl-1.5 backdrop-blur-md transition-colors hover:bg-black/45"
            >
              <MemberAvatar member={me} className="size-9 ring-0" />
              <span className="text-sm leading-tight">
                <span className="block text-white/70">Demo member</span>
                <span className="block font-semibold">
                  {me.name} · {balance} credits
                </span>
              </span>
            </Link>
            <span className="hidden items-center gap-2 text-xs text-white/60 sm:flex">
              <ArrowDown className="size-4 animate-bounce" /> Scroll · now playing: {HERO_CLIP.title.toLowerCase()}
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function StatTile({
  icon: Icon,
  label,
  value,
  decimals,
  suffix,
  tone,
  to,
}: {
  icon: typeof Wallet
  label: string
  value: number | null
  decimals?: number
  suffix?: string
  tone: string
  to?: string
}) {
  const body = (
    <>
      <span className={cn('grid size-10 place-items-center rounded-xl', tone)}>
        <Icon className="size-5" />
      </span>
      <p className="mt-4 text-4xl font-extrabold tracking-tight">
        {value === null ? '—' : <AnimatedNumber value={value} decimals={decimals} />}
        {suffix && value !== null && <span className="ml-1 text-lg font-bold text-muted-foreground">{suffix}</span>}
      </p>
      <p className="mt-1 text-sm font-medium text-muted-foreground">{label}</p>
    </>
  )
  const cls = 'block rounded-3xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-28px_rgba(27,35,39,0.5)]'
  return to ? (
    <Link to={to} className={cls} aria-label={`${label}: ${value ?? 'none'}`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export default function DashboardPage() {
  const { state, me, now } = useStore()
  const stats = memberStats(state, me.id)
  const wallet = getWallet(state, me.id)
  const upcoming = sessionsFor(state, me.id)
    .filter((b) => b.status === 'Booked')
    .slice(0, 4)
  const recent = wallet.transactions.slice(0, 5)
  const recs = recommendations(state, me.id, now, 3)
  const board = leaderboard(state)
  const [booking, setBooking] = useState<Offer | null>(null)
  const community = {
    members: state.members.length,
    sessions: state.bookings.filter((b) => b.status === 'Completed').length,
    reviews: state.reviews.length,
    offers: state.offers.length,
  }

  return (
    <>
      <Hero />

      {/* I — Your circle */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6" aria-labelledby="circle-title">
        <Reveal>
          <SectionHeading
            index={1}
            total={4}
            eyebrow="Your circle"
            title={
              <span id="circle-title">
                Salaam, {firstName(me.name)}. Here is your week.
              </span>
            }
          >
            {me.headline} from {me.location}. {me.bio}
          </SectionHeading>
        </Reveal>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="dashboard-stats">
          <div className="col-span-2 flex flex-col justify-between overflow-hidden rounded-3xl bg-ink p-6 text-[#f4efe6] lg:row-span-2">
            <div className="flex items-center justify-between">
              <p className="eyebrow text-glow-soft">Current balance</p>
              <Wallet className="size-5 text-glow-soft" />
            </div>
            <p className="mt-6 text-8xl leading-none font-extrabold tracking-tighter" data-testid="dashboard-balance">
              <AnimatedNumber value={stats.balance} />
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-white/65">credits · started with {wallet.startingBalance}</p>
              <Button asChild size="sm" className="rounded-full bg-glow text-ink hover:bg-glow-soft">
                <Link to="/wallet">Open wallet</Link>
              </Button>
            </div>
          </div>
          <StatTile icon={CalendarClock} label="Upcoming sessions" value={stats.upcomingAsLearner + stats.upcomingAsMentor} tone="bg-info-soft text-info" to="/sessions" />
          <StatTile
            icon={CircleCheck}
            label="Completed sessions"
            value={stats.completedAsLearner + stats.completedAsMentor}
            tone="bg-success-soft text-success"
            to="/sessions?status=completed"
          />
          <StatTile icon={TrendingUp} label="Credits earned" value={stats.earned} tone="bg-success-soft text-success" to="/wallet" />
          <StatTile icon={TrendingDown} label="Credits spent" value={stats.spent} tone="bg-danger-soft text-destructive" to="/wallet" />
          <StatTile icon={Presentation} label="Skill offers created" value={stats.offersCreated} tone="bg-accent text-accent-foreground" to="/mentor" />
          <StatTile
            icon={Star}
            label={`Mentor rating · ${stats.mentorRating.count} reviews`}
            value={stats.mentorRating.average}
            decimals={1}
            suffix="/ 5"
            tone="bg-warning-soft text-warning"
            to="/mentor"
          />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <Reveal className="min-w-0 rounded-3xl border bg-card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">Upcoming sessions</h3>
              <Link to="/sessions" className="text-sm font-semibold text-sanguigna hover:underline dark:text-glow-soft">
                View all
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No upcoming sessions" className="py-8" action={<Button asChild size="sm" className="rounded-full"><Link to="/marketplace">Find a skill</Link></Button>}>
                Book something new to learn this week.
              </EmptyState>
            ) : (
              <ul className="divide-y">
                {upcoming.map((b) => {
                  const teaching = b.mentorId === me.id
                  const other = findMember(state, teaching ? b.learnerId : b.mentorId)
                  return (
                    <li key={b.id} className="flex items-center gap-3 py-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
                        <CategoryIcon category={b.category} className="size-5 text-sanguigna dark:text-glow-soft" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{b.skillTitle}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {teaching ? 'Teaching' : 'Learning with'} {other?.name} · {fmtDate(b.start)}, {fmtTime(b.start)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">
                        {relativeTime(b.start, now)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Reveal>

          <Reveal className="min-w-0 rounded-3xl border bg-card p-5 sm:p-6" delay={0.08}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">Recent transactions</h3>
              <Link to="/wallet" className="text-sm font-semibold text-sanguigna hover:underline dark:text-glow-soft">
                Full ledger
              </Link>
            </div>
            {recent.length === 0 ? (
              <EmptyState icon={HandCoins} title="No transactions yet" className="py-8">
                Your credit movements will show up here.
              </EmptyState>
            ) : (
              <ul className="divide-y">
                {recent.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-3">
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-xl',
                        t.type === 'Earning' ? 'bg-success-soft text-success' : t.type === 'Refund' ? 'bg-info-soft text-info' : 'bg-danger-soft text-destructive',
                      )}
                    >
                      <Coins className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{t.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.type} · {fmtDateTime(t.createdAt)}
                      </p>
                    </div>
                    <span className={cn('shrink-0 font-bold tabular-nums', t.amount < 0 ? 'text-destructive' : 'text-success')}>
                      {signed(t.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
        </div>
      </section>

      {/* II — Recommended */}
      <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6" aria-label="Recommended skills">
        <Reveal>
          <SectionHeading
            index={2}
            total={4}
            eyebrow="Recommended for you"
            title="Picked from what you want to learn"
            action={
              <Button asChild variant="outline" className="gap-2 rounded-full">
                <Link to="/marketplace">
                  See all skills <ArrowRight className="size-4" />
                </Link>
              </Button>
            }
          >
            Based on your interests ({me.interests.join(', ')}), ratings, and skills you have not tried yet.
          </SectionHeading>
        </Reveal>
        {recs.length === 0 ? (
          <EmptyState icon={GraduationCap} title="No recommendations right now">
            Every open offer is either yours or already booked. Check back soon.
          </EmptyState>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recs.map((o) => (
              <OfferCard key={o.id} offer={o} onBook={setBooking} />
            ))}
          </div>
        )}
      </section>

      {/* III — Skills in motion */}
      <section className="pt-24" aria-label="Browse by category">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <SectionHeading index={3} total={4} eyebrow="Skills in motion" title="Twelve crafts, one circle">
              Hover a category to watch it come alive, then jump straight into the marketplace.
            </SectionHeading>
          </Reveal>
        </div>
        <CategoryReel />
      </section>

      {/* IV — Night of mentors */}
      <section className="mt-24 bg-notte text-white" aria-label="Mentor leaderboard" data-flush-bottom>
        <div className="starfield">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <Reveal>
              <SectionHeading index={4} total={4} eyebrow="Night of mentors" title="The circle’s brightest teachers" tone="night">
                Ranked by average rating, then sessions taught and credits earned.
              </SectionHeading>
            </Reveal>
            <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
              <ol className="space-y-2" data-testid="leaderboard">
                {board.map((row, i) => (
                  <Reveal
                    as="li"
                    key={row.member.id}
                    delay={i * 0.05}
                    className={cn(
                      'flex items-center gap-4 rounded-2xl border px-4 py-3',
                      i === 0 ? 'border-glow/50 bg-glow/10' : 'border-white/10 bg-white/[0.03]',
                      row.member.id === me.id && 'ring-1 ring-glow-soft/60',
                    )}
                  >
                      <span className={cn('w-6 text-center text-lg font-extrabold tabular-nums', i === 0 ? 'text-glow' : 'text-white/50')}>
                        {i === 0 ? <Crown className="mx-auto size-5" /> : i + 1}
                      </span>
                      <MemberAvatar member={row.member} className="size-10 ring-white/10" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">
                          {row.member.name} {row.member.id === me.id && <span className="text-xs text-glow-soft">(you)</span>}
                        </p>
                        <p className="truncate text-xs text-white/55">{row.member.headline}</p>
                      </div>
                      <div className="hidden text-right sm:block">
                        <p className="flex items-center justify-end gap-1.5 text-sm font-bold">
                          {row.rating.average !== null ? (
                            <>
                              <Stars value={row.rating.average} /> {row.rating.average.toFixed(1)}
                            </>
                          ) : (
                            <span className="text-white/50">No ratings</span>
                          )}
                        </p>
                        <p className="text-xs text-white/55">
                          {row.sessionsTaught} taught · {row.creditsEarned} credits earned
                        </p>
                      </div>
                  </Reveal>
                ))}
              </ol>
              <div className="grid grid-cols-2 gap-3 self-start">
                {[
                  { label: 'Members', value: community.members },
                  { label: 'Skill offers', value: community.offers },
                  { label: 'Sessions completed', value: community.sessions },
                  { label: 'Reviews written', value: community.reviews },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                    <p className="text-4xl font-extrabold tracking-tight text-glow-soft">
                      <AnimatedNumber value={s.value} />
                    </p>
                    <p className="mt-1 text-sm text-white/65">{s.label}</p>
                  </div>
                ))}
                <p className="col-span-2 text-xs text-white/45">Community statistics update live as members book, teach and review.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <BookingDialog offer={booking} onClose={() => setBooking(null)} />
    </>
  )
}
