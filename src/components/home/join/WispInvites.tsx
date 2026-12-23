import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { DonateButton, Eyebrow, Headline, VolunteerButton, cutPath, useSize } from './shared'

/**
 * Design C — Wisp invites you. A dark neon panel; Wisp floats beside the words
 * and talks. Hovering Volunteer makes Wisp happy, hovering Donate makes it
 * celebrate, and its speech bubble changes with each.
 */

type WispApi = { setMood: (m: string) => void; poke: () => void; start: () => void; stop: () => void; dispose: () => void }

const LINES = {
  idle: 'Hi! Want to grow something with me?',
  volunteer: 'Yes! Let’s get our hands in the soil.',
  donate: 'Every seed you give becomes a tree.',
}

function LiveWisp({ mood, w, h, canvas }: { mood: string; w: number; h: number; canvas: [number, number] }) {
  const holder = useRef<HTMLDivElement>(null)
  const api = useRef<WispApi | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = holder.current
    if (!el) return
    let cancelled = false
    let visible = false
    const sync = () => {
      if (!api.current) return
      if (visible && !document.hidden) api.current.start()
      else api.current.stop()
    }
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting
        if (visible && !api.current) {
          import('../wisp/wispScene').then(({ createWisp }) => {
            if (cancelled || api.current) return
            api.current = createWisp(el, { canvas, onReady: () => !cancelled && setReady(true) }) as unknown as WispApi
            sync()
          })
        }
        sync()
      },
      { rootMargin: '200px' },
    )
    io.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelled = true
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      api.current?.dispose()
      api.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (ready) api.current?.setMood(mood)
  }, [mood, ready])

  return (
    <div
      ref={holder}
      className={`pointer-events-none relative transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
      style={{ width: w, height: h }}
      role="img"
      aria-label="Wisp, the Green World spirit"
    />
  )
}

export default function WispInvites() {
  const reduce = useReducedMotion()
  const [say, setSay] = useState<keyof typeof LINES>('idle')
  const mood = say === 'volunteer' ? 'happy' : say === 'donate' ? 'celebrating' : 'idle'
  const [panelRef, panel] = useSize<HTMLDivElement>()
  const d = panel.w ? cutPath(panel.w, panel.h, 34) : ''

  return (
    <section className="container-page py-24">
      <div ref={panelRef} className="relative">
        {/* neon frame with a light running round it */}
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={panel.w} height={panel.h} aria-hidden>
          <defs>
            <linearGradient id="wiBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0c2a1a" />
              <stop offset="0.6" stopColor="#06170e" />
              <stop offset="1" stopColor="#040f09" />
            </linearGradient>
            <radialGradient id="wiGlow" cx="0.76" cy="0.45" r="0.45">
              <stop offset="0" stopColor="#8f6cff" stopOpacity="0.22" />
              <stop offset="1" stopColor="#8f6cff" stopOpacity="0" />
            </radialGradient>
            <filter id="wiBlur" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>
          {d && (
            <>
              <path d={d} fill="url(#wiBg)" />
              <path d={d} fill="url(#wiGlow)" />
              <path d={d} fill="none" stroke="#8EE65A" strokeOpacity="0.5" strokeWidth="6" filter="url(#wiBlur)" />
              <path d={d} fill="none" stroke="#8EE65A" strokeOpacity="0.85" strokeWidth="1.5" />
              <path className="au-sweep" d={d} pathLength={100} fill="none" stroke="#e9ffd6" strokeWidth="2.5" strokeLinecap="round" />
            </>
          )}
        </svg>

        <div className="relative grid items-center gap-6 px-7 py-12 sm:px-12 md:grid-cols-[1.25fr_1fr] md:py-16 lg:px-16">
          <div className="text-center md:text-left">
            <Eyebrow />
            <Headline className="mt-7 text-[clamp(32px,4.4vw,56px)]" />
            <p className="mx-auto mt-5 max-w-md text-base text-slate-300 sm:text-lg md:mx-0">
              Plant a tree, give a weekend, or back a farmer. Wisp will keep an eye on every seed.
            </p>
            <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row md:items-start">
              <VolunteerButton onHover={(on) => setSay(on ? 'volunteer' : 'idle')} />
              <DonateButton onHover={(on) => setSay(on ? 'donate' : 'idle')} />
            </div>
          </div>

          <div className="relative flex flex-col items-center">
            {/* speech bubble */}
            <div className="relative z-10 h-14">
              <AnimatePresence mode="wait">
                <motion.div
                  key={say}
                  initial={reduce ? false : { opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.25 }}
                  className="relative rounded-2xl border border-[#b9a2ff]/40 bg-[#120f24]/80 px-5 py-3 text-sm font-medium text-[#e6dcff] shadow-[0_0_24px_-6px_rgba(143,108,255,0.6)] backdrop-blur"
                >
                  {LINES[say]}
                  <span className="absolute -bottom-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#b9a2ff]/40 bg-[#120f24]" />
                </motion.div>
              </AnimatePresence>
            </div>
            <LiveWisp mood={mood} w={290} h={348} canvas={[640, 640]} />
          </div>
        </div>
      </div>
    </section>
  )
}
