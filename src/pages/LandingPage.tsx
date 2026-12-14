import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'framer-motion'
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Coins,
  HandCoins,
  Layers,
  ShieldCheck,
  Star,
  Undo2,
  UserRound,
  Users,
} from 'lucide-react'
import { AnimatedNumber, MemberAvatar, Reveal, SectionHeading, Stars, Wordmark } from '@/components/common'
import { CategoryReel } from '@/components/marketplace/CategoryReel'
import { BgVideo } from '@/components/media/Video'
import { Button } from '@/components/ui/button'
import { getBalance, leaderboard, refundFor } from '@/lib/engine'
import { firstName } from '@/lib/format'
import { CATEGORIES, MAX_ACTIVE_BOOKINGS, MAX_COST, MIN_COST, STARTING_BALANCE } from '@/lib/types'
import { CATEGORY_CLIPS, clipPoster, HERO_CLIP, PAGE_CLIPS, type Clip } from '@/lib/media'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

/* ───────────────────────── Hero ───────────────────────── */

function Hero() {
  const { state } = useStore()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 0.6], [1, 0.9])
  const radius = useTransform(scrollYProgress, [0, 0.4], [0, 44])
  const textY = useTransform(scrollYProgress, [0, 0.6], [0, -80])
  const textOpacity = useTransform(scrollYProgress, [0, 0.45], [1, 0])
  const quoteOpacity = useTransform(scrollYProgress, [0.3, 0.55], [0, 1])
  const quoteY = useTransform(scrollYProgress, [0.3, 0.6], [40, 0])

  const figures = [
    { label: 'Members', value: state.members.length },
    { label: 'Skill offers', value: state.offers.length },
    { label: 'Categories', value: CATEGORIES.length },
    { label: 'Sessions completed', value: state.bookings.filter((b) => b.status === 'Completed').length },
  ]

  return (
    <section ref={ref} className="relative h-[150svh]" aria-label="Introduction">
      <div className="sticky top-0 h-svh overflow-hidden">
        <motion.div
          style={{ scale, borderRadius: radius }}
          className="relative isolate h-full w-full origin-center overflow-hidden bg-ink text-white"
        >
          <BgVideo clip={HERO_CLIP} className="-z-10" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/60 via-black/25 to-black/80" aria-hidden="true" />
          <div
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_20%,rgba(255,138,31,0.32),transparent_55%)]"
            aria-hidden="true"
          />

          <motion.div
            style={{ y: textY, opacity: textOpacity }}
            className="mx-auto flex h-full max-w-7xl flex-col justify-center px-5 pt-24 pb-40 sm:px-8"
          >
            <p className="eyebrow flex flex-wrap items-center gap-2 text-glow-soft">
              Mubahisa <span className="urdu normal-case tracking-normal">(مباحثہ)</span> · skill-sharing, credit by credit
            </p>
            <h1 className="mt-5 max-w-5xl text-5xl leading-[0.95] font-extrabold tracking-tighter text-balance sm:text-7xl lg:text-[6.5rem]">
              Knowledge is the only <span className="glow-text">currency</span> here.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/85 sm:text-xl">
              Teach a skill, earn credits. Spend them to learn from someone else. No money, no sign-up — just people
              passing on what they know.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 gap-2 rounded-full bg-glow px-6 text-base text-ink hover:bg-glow-soft">
                <Link to="/dashboard">
                  Enter the circle <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-full border-white/35 bg-white/5 px-6 text-base text-white backdrop-blur-sm hover:bg-white/15 hover:text-white"
              >
                <Link to="/marketplace">Browse skills</Link>
              </Button>
            </div>
          </motion.div>

          <motion.div
            style={{ opacity: quoteOpacity, y: quoteY }}
            className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center"
            aria-hidden="true"
          >
            <p className="max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">
              <span className="urdu mb-4 block text-2xl font-normal text-glow-soft sm:text-3xl">مباحثہ</span>
              A conversation where everyone is both <span className="glow-text">teacher</span> and{' '}
              <span className="glow-text">student</span>.
            </p>
          </motion.div>

          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-5 pb-6 sm:px-8">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md sm:grid-cols-4">
              {figures.map((f) => (
                <div key={f.label} className="bg-black/25 px-4 py-3">
                  <dt className="text-xs text-white/65">{f.label}</dt>
                  <dd className="text-2xl font-extrabold tracking-tight tabular-nums">
                    <AnimatedNumber value={f.value} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 hidden items-center gap-2 text-xs text-white/60 sm:flex">
              <ArrowDown className="size-4 animate-bounce" /> Scroll · now playing: {HERO_CLIP.title.toLowerCase()}
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

/* ───────────────────────── I — Manifesto ───────────────────────── */

const PILLARS = [
  {
    icon: HandCoins,
    title: 'Teach',
    body: 'Offer a 30 or 60 minute session in anything you are good at — code, chords, Canva or conversation.',
  },
  {
    icon: Coins,
    title: 'Earn',
    body: `Each session costs ${MIN_COST}–${MAX_COST} credits. When you complete one as a mentor, the full cost lands in your wallet.`,
  },
  {
    icon: Layers,
    title: 'Learn',
    body: `Everyone starts with ${STARTING_BALANCE} credits. Spend them on any of the ${CATEGORIES.length} categories in the marketplace.`,
  },
]

function Manifesto() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6" aria-labelledby="manifesto-title">
      <Reveal>
        <SectionHeading index={1} total={5} eyebrow="The idea" title={<span id="manifesto-title">An hour for an hour</span>}>
          <Wordmark className="text-base" /> means “discussion” in Urdu. It is a small circle where skills, not money,
          change hands.
        </SectionHeading>
      </Reveal>
      <div className="grid gap-4 md:grid-cols-3">
        {PILLARS.map((p, i) => (
          <Reveal key={p.title} delay={i * 0.08} className="rounded-3xl border bg-card p-6">
            <span className="grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
              <p.icon className="size-6" />
            </span>
            <h3 className="mt-6 text-2xl font-bold tracking-tight">{p.title}</h3>
            <p className="mt-2 text-muted-foreground">{p.body}</p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/* ───────────────────────── II — How it works ───────────────────────── */

const STEPS: { title: string; body: string; clip: Clip; to: string; cta: string }[] = [
  {
    title: 'Pick who you are',
    body: 'There is no login. Choose one of the demo members from the menu at the top right — each has their own wallet and sessions.',
    clip: PAGE_CLIPS.wallet,
    to: '/dashboard',
    cta: 'Open the dashboard',
  },
  {
    title: 'Book a skill',
    body: 'Search the marketplace, pick a free time slot and confirm. The cost leaves your wallet straight away.',
    clip: PAGE_CLIPS.marketplace,
    to: '/marketplace',
    cta: 'Go to the marketplace',
  },
  {
    title: 'Meet and learn',
    body: 'Your bookings live in My Sessions, as a list or a week calendar. Cancel early and you get everything back.',
    clip: PAGE_CLIPS.sessions,
    to: '/sessions',
    cta: 'See my sessions',
  },
  {
    title: 'Complete and rate',
    body: 'Once the session starts, the mentor marks it completed and earns the credits. The learner leaves a 1–5 star review.',
    clip: PAGE_CLIPS.mentor,
    to: '/mentor',
    cta: 'Open the mentor desk',
  },
]

function HowItWorks() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-28 sm:px-6" aria-labelledby="how-title">
      <Reveal>
        <SectionHeading index={2} total={5} eyebrow="How it works" title={<span id="how-title">Four steps around the circle</span>} />
      </Reveal>
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <Reveal as="li" key={s.title} delay={i * 0.08} className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card">
            <div className="relative aspect-[4/3] overflow-hidden bg-ink">
              <img
                src={clipPoster(s.clip, 360)}
                alt={s.clip.title}
                loading="lazy"
                className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <span className="absolute top-3 left-3 grid size-10 place-items-center rounded-full bg-glow text-lg font-extrabold text-ink">
                {i + 1}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h3 className="text-lg font-bold">{s.title}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{s.body}</p>
              <Link
                to={s.to}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sanguigna hover:underline dark:text-glow-soft"
              >
                {s.cta} <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  )
}

/* ───────────────────────── III — Fair rules + refund calculator ───────────────────────── */

const RULES = [
  { icon: Coins, title: `${STARTING_BALANCE} credits to start`, body: 'Every member begins with the same balance. Your balance is always worked out from your transaction history.' },
  { icon: CalendarCheck, title: `Up to ${MAX_ACTIVE_BOOKINGS} active bookings`, body: 'Keeps slots open for everyone. Overlapping sessions and booking your own offer are blocked.' },
  { icon: Undo2, title: 'Refunds that reward notice', body: 'Cancel 2 hours or more before the start for a full refund. Later than that, you get half back (rounded down).' },
  { icon: BadgeCheck, title: 'Mentors paid on completion', body: 'Credits reach the mentor only after the session has started and they mark it completed.' },
  { icon: Star, title: 'One honest review', body: 'Only the learner can rate, once per completed session, from 1 to 5 stars.' },
  { icon: ShieldCheck, title: 'Saved in your browser', body: 'Everything is stored locally and survives a reload. Reset the demo at any time from the footer.' },
]

function RefundCalculator() {
  const { now } = useStore()
  const [cost, setCost] = useState(3)
  const [hours, setHours] = useState(3)
  const start = new Date(now.getTime() + hours * 3_600_000).toISOString()
  const refund = refundFor(cost, start, now)
  const full = refund === cost

  return (
    <div className="rounded-3xl bg-ink p-6 text-[#f4efe6] sm:p-8" data-testid="refund-calculator">
      <p className="eyebrow text-glow-soft">Try it · refund calculator</p>
      <h3 className="mt-3 text-2xl font-bold tracking-tight">What do I get back if I cancel?</h3>

      <fieldset className="mt-6">
        <legend className="text-sm text-white/70">Session cost</legend>
        <div className="mt-2 flex gap-2">
          {Array.from({ length: MAX_COST - MIN_COST + 1 }, (_, i) => i + MIN_COST).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCost(c)}
              aria-pressed={cost === c}
              className={cn(
                'h-10 flex-1 rounded-xl border text-sm font-bold transition-colors',
                cost === c ? 'border-glow bg-glow text-ink' : 'border-white/15 hover:bg-white/10',
              )}
            >
              {c} cr
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-6 block text-sm text-white/70" htmlFor="refund-hours">
        Cancelling <strong className="text-white">{hours === 0 ? 'right at the start' : `${hours} hour${hours === 1 ? '' : 's'} before`}</strong>
      </label>
      <input
        id="refund-hours"
        type="range"
        min={0}
        max={6}
        step={0.5}
        value={hours}
        onChange={(e) => setHours(Number(e.target.value))}
        className="mt-3 w-full accent-[var(--glow)]"
      />
      <div className="mt-1 flex justify-between text-[11px] text-white/45">
        <span>0h</span>
        <span>2h · full-refund line</span>
        <span>6h</span>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5" aria-live="polite">
        <div>
          <p className="text-sm text-white/65">You get back</p>
          <p className="text-5xl font-extrabold tracking-tight text-glow-soft" data-testid="refund-amount">
            {refund}
            <span className="ml-1 text-lg text-white/60">of {cost} cr</span>
          </p>
        </div>
        <span className={cn('rounded-full px-3 py-1 text-xs font-bold', full ? 'bg-success text-white' : 'bg-glow text-ink')}>
          {full ? 'Full refund' : 'Half refund'}
        </span>
      </div>
    </div>
  )
}

function FairRules() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-28 sm:px-6" aria-labelledby="rules-title">
      <Reveal>
        <SectionHeading index={3} total={5} eyebrow="Fair by design" title={<span id="rules-title">Simple rules everyone can trust</span>}>
          The same rules run behind every button, so a balance can never drift from the ledger.
        </SectionHeading>
      </Reveal>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <ul className="grid gap-3 sm:grid-cols-2">
          {RULES.map((r, i) => (
            <Reveal as="li" key={r.title} delay={i * 0.05} className="min-w-0 rounded-2xl border bg-card p-5">
              <r.icon className="size-5 text-sanguigna dark:text-glow-soft" />
              <h3 className="mt-3 font-bold">{r.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{r.body}</p>
            </Reveal>
          ))}
        </ul>
        <Reveal delay={0.1}>
          <RefundCalculator />
        </Reveal>
      </div>
    </section>
  )
}

/* ───────────────────────── IV — Categories ───────────────────────── */

function Categories() {
  return (
    <section className="pt-28" aria-label="Skill categories">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal>
          <SectionHeading
            index={4}
            total={5}
            eyebrow="Skills in motion"
            title={`${CATEGORIES.length} crafts to learn and teach`}
            action={
              <Button asChild variant="outline" className="gap-2 rounded-full">
                <Link to="/marketplace">
                  All skills <ArrowRight className="size-4" />
                </Link>
              </Button>
            }
          >
            Hover a category to watch it come alive.
          </SectionHeading>
        </Reveal>
      </div>
      <CategoryReel />
    </section>
  )
}

/* ───────────────────────── V — Choose a member (night) ───────────────────────── */

function MeetMembers() {
  const { state, me, switchMember } = useStore()
  const navigate = useNavigate()
  const board = leaderboard(state)

  const enterAs = (id: string) => {
    switchMember(id)
    navigate('/dashboard')
  }

  return (
    <section className="mt-28 bg-notte text-white" aria-labelledby="members-title" data-flush-bottom>
      <div className="starfield">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <Reveal>
            <SectionHeading
              index={5}
              total={5}
              tone="night"
              eyebrow="No login needed"
              title={<span id="members-title">Step into the circle as…</span>}
            >
              Pick a demo member to explore the app as them. You can switch at any time from the top-right menu.
            </SectionHeading>
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="landing-members">
            {board.map((row, i) => {
              const m = row.member
              const current = m.id === me.id
              return (
                <Reveal
                  as="li"
                  key={m.id}
                  delay={i * 0.05}
                  className={cn(
                    'flex min-w-0 flex-col rounded-3xl border p-5',
                    current ? 'border-glow/60 bg-glow/10' : 'border-white/10 bg-white/[0.04]',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <MemberAvatar member={m} className="size-14 ring-white/10" />
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold">{m.name}</p>
                      <p className="truncate text-sm text-white/60">{m.headline}</p>
                    </div>
                  </div>
                  <p className="mt-4 line-clamp-2 flex-1 text-sm text-white/70">{m.bio}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60">
                    <span className="flex items-center gap-1.5">
                      <Coins className="size-3.5 text-glow-soft" /> {getBalance(state, m.id)} credits
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="size-3.5 text-glow-soft" /> {row.sessionsTaught} taught
                    </span>
                    {row.rating.average !== null && (
                      <span className="flex items-center gap-1.5">
                        <Stars value={row.rating.average} /> {row.rating.average.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <Button
                    onClick={() => enterAs(m.id)}
                    className={cn(
                      'mt-5 gap-2 rounded-full',
                      current ? 'bg-glow text-ink hover:bg-glow-soft' : 'bg-white/10 text-white hover:bg-white/20',
                    )}
                    aria-label={`Continue as ${m.name}`}
                  >
                    <UserRound className="size-4" />
                    {current ? `Continue as ${firstName(m.name)}` : `Be ${firstName(m.name)}`}
                  </Button>
                </Reveal>
              )
            })}
          </ul>

          <Reveal className="relative isolate mt-16 overflow-hidden rounded-[2rem] border border-white/10">
            <BgVideo clip={CATEGORY_CLIPS.Communication} quality={360} className="-z-10" />
            <div className="relative z-0 bg-gradient-to-r from-black/80 via-black/55 to-black/20 px-6 py-14 sm:px-12">
              <p className="eyebrow text-glow-soft">Ready?</p>
              <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">
                Your first {STARTING_BALANCE} credits are waiting.
              </h2>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 gap-2 rounded-full bg-glow px-6 text-base text-ink hover:bg-glow-soft">
                  <Link to="/marketplace">
                    Book your first session <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-white/35 bg-white/5 px-6 text-base text-white hover:bg-white/15 hover:text-white"
                >
                  <Link to="/mentor">Teach a skill</Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export default function LandingPage() {
  return (
    <>
      <Hero />
      <Manifesto />
      <HowItWorks />
      <FairRules />
      <Categories />
      <MeetMembers />
    </>
  )
}
