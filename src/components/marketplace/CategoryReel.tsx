import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { CategoryIcon } from '@/components/common'
import { HoverVideo } from '@/components/media/Video'
import { CATEGORY_CLIPS } from '@/lib/media'
import { CATEGORIES } from '@/lib/types'
import { useStore } from '@/store/AppStore'

/** Horizontal reel of the 12 categories; each card plays its clip on hover or focus. */
export function CategoryReel() {
  const { state } = useStore()
  const [active, setActive] = useState<string | null>(null)
  return (
    <div className="mx-auto max-w-7xl">
      <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 scrollbar-none sm:px-6">
        {CATEGORIES.map((c) => {
          const count = state.offers.filter((o) => o.category === c).length
          return (
            <li key={c} className="snap-start">
              <Link
                to={`/marketplace?category=${encodeURIComponent(c)}`}
                className="group relative block h-80 w-56 overflow-hidden rounded-3xl text-white sm:h-96 sm:w-64"
                onMouseEnter={() => setActive(c)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(c)}
                onBlur={() => setActive(null)}
                aria-label={`${c}: ${count} offer${count === 1 ? '' : 's'}`}
              >
                <HoverVideo clip={CATEGORY_CLIPS[c]} active={active === c} alt="" className="absolute inset-0 size-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" aria-hidden="true" />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <span className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur-md transition-colors group-hover:bg-glow group-hover:text-ink">
                    <CategoryIcon category={c} className="size-5" />
                  </span>
                  <p className="mt-3 text-xl font-bold tracking-tight">{c}</p>
                  <p className="text-sm text-white/70">
                    {count} offer{count === 1 ? '' : 's'}{' '}
                    <ArrowRight className="ml-1 inline size-3.5 transition-transform group-hover:translate-x-1" />
                  </p>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
