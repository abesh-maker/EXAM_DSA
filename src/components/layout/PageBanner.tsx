import type { ReactNode } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { BgVideo } from '@/components/media/Video'
import type { Clip } from '@/lib/media'

/** Cinematic video header for inner pages: rounded frame, warm gradient, gentle parallax. */
export function PageBanner({
  clip,
  eyebrow,
  title,
  children,
  aside,
}: {
  clip: Clip
  eyebrow: string
  title: ReactNode
  children?: ReactNode
  aside?: ReactNode
}) {
  const { scrollY } = useScroll()
  const y = useTransform(scrollY, [0, 400], [0, 60])
  const scale = useTransform(scrollY, [0, 400], [1.04, 1.12])

  return (
    <section className="mx-auto max-w-7xl px-3 pt-20 sm:px-5 sm:pt-24">
      <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-ink text-white shadow-[0_30px_80px_-40px_rgba(27,35,39,0.7)] sm:rounded-[2.25rem]">
        <motion.div className="absolute inset-0 -z-10" style={{ y, scale }}>
          <BgVideo clip={clip} />
        </motion.div>
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0d0f12]/90 via-[#1b2327]/65 to-[#a35641]/25"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-black/40 to-transparent" aria-hidden="true" />
        <div className="flex min-h-[260px] flex-col justify-end gap-6 p-6 sm:min-h-[320px] sm:p-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow text-glow-soft">{eyebrow}</p>
            <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">{title}</h1>
            {children && <div className="mt-3 max-w-xl text-base text-white/80 sm:text-lg">{children}</div>}
          </div>
          {aside && <div className="shrink-0">{aside}</div>}
        </div>
      </div>
    </section>
  )
}
