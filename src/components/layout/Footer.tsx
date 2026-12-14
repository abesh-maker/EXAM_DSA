import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { Wordmark } from '@/components/common'
import { NAV_LINKS } from '@/components/layout/Navbar'
import { ResetDemoDialog } from '@/components/layout/MemberSwitcher'
import { Button } from '@/components/ui/button'

export function Footer() {
  const [resetOpen, setResetOpen] = useState(false)
  return (
    <footer className="bg-ink text-[#f4efe6]">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Wordmark className="text-2xl [&_.urdu]:text-glow-soft" />
          <p className="mt-3 max-w-sm text-sm text-white/65">
            A skill-sharing circle where an hour of what you know buys an hour of what you want to learn. No money —
            just credits, trust and time.
          </p>
          <Button
            variant="outline"
            className="mt-6 gap-2 rounded-full border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
            onClick={() => setResetOpen(true)}
          >
            <RotateCcw className="size-4" /> Reset demo data
          </Button>
        </div>
        <nav aria-label="Footer">
          <p className="eyebrow text-glow-soft">Explore</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link to="/" className="text-white/75 transition-colors hover:text-glow-soft">
                Home
              </Link>
            </li>
            {NAV_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="text-white/75 transition-colors hover:text-glow-soft">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="eyebrow text-glow-soft">How credits work</p>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            <li>Everyone starts with 10 credits.</li>
            <li>Booking a session spends its cost.</li>
            <li>Mentors earn it when the session is completed.</li>
            <li>Cancel 2+ hours ahead for a full refund, otherwise 50%.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs text-white/50 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Mubahisa (مباحثہ) · Demo data is stored only in this browser.</p>
          <p>
            Videos and stills:{' '}
            <a href="https://mixkit.co" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
              Mixkit
            </a>{' '}
            (free licence) · Portraits: randomuser.me
          </p>
        </div>
      </div>
      <ResetDemoDialog open={resetOpen} onOpenChange={setResetOpen} />
    </footer>
  )
}
