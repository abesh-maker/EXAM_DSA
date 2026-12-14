import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/store/AppStore'
import { clipPoster, clipVideo, type Clip } from '@/lib/media'
import { cn } from '@/lib/utils'

/**
 * Full-bleed background video: autoplay, muted, looping, inline.
 * Pauses when off-screen or when the visitor turns motion off.
 */
export function BgVideo({
  clip,
  className,
  quality = 720,
}: {
  clip: Clip
  className?: string
  quality?: 360 | 720
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const { prefs } = useStore()
  const [visible, setVisible] = useState(true)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefs.motion === 'on' && visible) el.play().catch(() => {})
    else el.pause()
  }, [prefs.motion, visible])

  return (
    <div className={cn('absolute inset-0 overflow-hidden bg-ink', className)} aria-hidden="true">
      <img
        src={clipPoster(clip)}
        alt=""
        className={cn('absolute inset-0 size-full object-cover transition-opacity duration-700', ready ? 'opacity-0' : 'opacity-100')}
      />
      <video
        ref={ref}
        className={cn('absolute inset-0 size-full object-cover transition-opacity duration-700', ready ? 'opacity-100' : 'opacity-0')}
        src={clipVideo(clip, quality)}
        poster={clipPoster(clip)}
        muted
        loop
        playsInline
        autoPlay={prefs.motion === 'on'}
        preload="metadata"
        onPlaying={() => setReady(true)}
      />
    </div>
  )
}

/** Still image that comes alive (plays its clip) on hover or keyboard focus. */
export function HoverVideo({
  clip,
  active,
  className,
  alt,
}: {
  clip: Clip
  active: boolean
  className?: string
  alt: string
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const { prefs } = useStore()
  const [loaded, setLoaded] = useState(false)
  const [playing, setPlaying] = useState(false)
  const shouldPlay = active && prefs.motion === 'on'

  useEffect(() => {
    if (shouldPlay) setLoaded(true)
  }, [shouldPlay])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (shouldPlay) el.play().catch(() => {})
    else {
      el.pause()
      setPlaying(false)
    }
  }, [shouldPlay, loaded])

  return (
    <div className={cn('relative overflow-hidden bg-muted', className)}>
      <img
        src={clipPoster(clip, 360)}
        alt={alt}
        loading="lazy"
        className={cn('absolute inset-0 size-full object-cover transition duration-700', active && 'scale-105')}
      />
      {loaded && (
        <video
          ref={ref}
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-500',
            playing && shouldPlay ? 'opacity-100' : 'opacity-0',
          )}
          src={clipVideo(clip, 360)}
          muted
          loop
          playsInline
          preload="none"
          onPlaying={() => setPlaying(true)}
          aria-hidden="true"
        />
      )}
    </div>
  )
}
