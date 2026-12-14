import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Wordmark } from '@/components/common'
import { useStore } from '@/store/AppStore'

const SEEN_KEY = 'mubahisa:intro-seen'

/**
 * A short opening curtain with a counter, echoing the reference site's intro.
 * Shown once per browser session, skippable, and skipped entirely when motion is off.
 */
export function IntroCurtain() {
  const { prefs } = useStore()
  const [show, setShow] = useState(() => {
    try {
      return prefs.motion === 'on' && !sessionStorage.getItem(SEEN_KEY)
    } catch {
      return false
    }
  })
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!show) return
    try {
      sessionStorage.setItem(SEEN_KEY, '1')
    } catch {
      /* ignore */
    }
    const started = performance.now()
    const total = 1300
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - started) / total)
      setCount(Math.round(100 * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
      else setTimeout(() => setShow(false), 250)
    }
    raf = requestAnimationFrame(tick)
    const skip = (e: KeyboardEvent) => e.key === 'Escape' && setShow(false)
    window.addEventListener('keydown', skip)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', skip)
    }
  }, [show])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="curtain"
          className="paper-grain fixed inset-0 z-[100] flex cursor-pointer flex-col justify-between bg-carta p-6 text-ink sm:p-10"
          initial={{ y: 0 }}
          exit={{ y: '-100%' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          onClick={() => setShow(false)}
          role="presentation"
          aria-hidden="true"
        >
          <div className="flex items-center justify-between text-sm">
            <Wordmark className="text-lg" />
            <span className="eyebrow">A circle of learning</span>
          </div>
          <div className="flex items-end justify-between gap-6">
            <p className="max-w-sm text-sm text-ink/70">
              Teach what you know. Learn what you love. <br />
              No money — only credits, trust and time.
            </p>
            <p className="text-[22vw] leading-[0.8] font-extrabold tracking-tighter tabular-nums sm:text-[15vw]">
              {count}
              <span className="glow-text text-[0.45em]">%</span>
            </p>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-gradient-to-r from-glow to-sanguigna" style={{ width: `${count}%` }} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
