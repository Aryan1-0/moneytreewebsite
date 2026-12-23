import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { DonateButton, Eyebrow, Headline, VolunteerButton, cutPath, useSize } from './shared'

/**
 * Design C+ — Wisp's garden. Wisp flies in beside a small floating island and
 * pours drops of light onto it. The seed sprouts on its own; hovering
 * Volunteer grows a sapling and makes Wisp happy, hovering Donate grows a full
 * oak with a burst of light while Wisp celebrates. Wisp's words type out in a
 * speech bubble, and the aura behind it takes the colour of its mood.
 */

type WispApi = { setMood: (m: string) => void; poke: () => void; start: () => void; stop: () => void; dispose: () => void }
type Say = 'hello' | 'grow' | 'volunteer' | 'donate'

const LINES: Record<Say, string> = {
  hello: 'Hi! I’m Wisp. Shall we plant something?',
  grow: 'Look, it’s sprouting! A little help goes a long way.',
  volunteer: 'Yes! Your hands make it grow. Let’s plant together!',
  donate: 'Wow, a whole tree! Every seed you give becomes this.',
}
const MOOD: Record<Say, string> = { hello: 'listening', grow: 'idle', volunteer: 'happy', donate: 'celebrating' }
const AURA: Record<Say, string> = {
  hello: 'rgba(127,255,208,0.22)',
  grow: 'rgba(143,108,255,0.22)',
  volunteer: 'rgba(185,162,255,0.3)',
  donate: 'rgba(142,230,90,0.32)',
}

/** seed → sprout → sapling → oak, the site's own painted art */
const PLANTS = [
  { img: '/market/seed.webp', h: 46 },
  { img: '/market/sprout.webp', h: 110 },
  { img: '/market/sapling.webp', h: 150 },
  { img: '/market/oak.webp', h: 196 },
]

// the scene is drawn on a fixed 540 × 460 stage and scaled to fit
const STAGE = { w: 540, h: 460 }
const WISP_BOX = { left: 6, top: 70, w: 210, h: 252 }
const ISLAND = { left: 250, top: 300, w: 260 }
// drops of light arc from Wisp's hands down to the plant
const DROP_PATH = "path('M 170 200 C 250 150, 330 170, 382 290')"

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

/** Types a line out letter by letter. */
function useTyped(text: string, active: boolean, instant: boolean) {
  const [n, setN] = useState(instant ? text.length : 0)
  useEffect(() => {
    if (instant) return setN(text.length)
    if (!active) return
    setN(0)
    let i = 0
    const t = setInterval(() => {
      i += 1
      setN(i)
      if (i >= text.length) clearInterval(t)
    }, 24)
    return () => clearInterval(t)
  }, [text, active, instant])
  return text.slice(0, n)
}

function Island() {
  return (
    <svg width={ISLAND.w} height="120" viewBox="0 0 260 120" className="overflow-visible" aria-hidden>
      <defs>
        <linearGradient id="wgRock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2a1a" />
          <stop offset="1" stopColor="#120c07" />
        </linearGradient>
        <linearGradient id="wgGrass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8EE65A" />
          <stop offset="1" stopColor="#2D7A3F" />
        </linearGradient>
        <radialGradient id="wgUnder" cx="0.5" cy="0" r="0.8">
          <stop offset="0" stopColor="#8EE65A" stopOpacity="0.35" />
          <stop offset="1" stopColor="#8EE65A" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* rock underside, tapering to a point */}
      <path d="M 14 26 C 40 60, 90 70, 112 112 C 118 92, 150 86, 160 100 C 170 70, 230 58, 246 26 Z" fill="url(#wgRock)" />
      <path d="M 60 44 L 74 64 M 182 46 L 170 66 M 128 58 L 131 84" stroke="#000" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
      {/* soil top and a rim of grass */}
      <ellipse cx="130" cy="26" rx="118" ry="20" fill="#2a1d10" />
      <ellipse cx="130" cy="22" rx="118" ry="16" fill="url(#wgGrass)" />
      <ellipse cx="130" cy="24" rx="96" ry="10" fill="#4a3320" opacity="0.55" />
      <ellipse cx="130" cy="22" rx="118" ry="16" fill="none" stroke="#B8FF86" strokeOpacity="0.8" strokeWidth="1.4" />
      {/* glow the island throws downward */}
      <ellipse cx="130" cy="70" rx="140" ry="60" fill="url(#wgUnder)" />
    </svg>
  )
}

export default function WispGarden() {
  const reduce = useReducedMotion() ?? false
  const [say, setSay] = useState<Say>('hello')
  const [stage, setStage] = useState(0)
  const [burst, setBurst] = useState(0)
  const back = useRef<number | undefined>(undefined)

  const [panelRef, panel] = useSize<HTMLDivElement>()
  const d = panel.w ? cutPath(panel.w, panel.h, 34) : ''
  const [sceneRef, scene] = useSize<HTMLDivElement>()
  const scale = scene.w ? Math.min(1, scene.w / STAGE.w) : 1
  const inView = useInView(panelRef, { once: true, margin: '-140px' })
  const typed = useTyped(LINES[say], inView, reduce)

  // after hello, Wisp waters the seed and it sprouts by itself
  useEffect(() => {
    if (!inView) return
    const t = setTimeout(() => {
      setStage((s) => Math.max(s, 1))
      setSay((s) => (s === 'hello' ? 'grow' : s))
    }, 3200)
    return () => clearTimeout(t)
  }, [inView])

  const hover = (which: 'volunteer' | 'donate') => (on: boolean) => {
    clearTimeout(back.current)
    if (on) {
      setSay(which)
      setStage(which === 'donate' ? 3 : 2)
      if (which === 'donate') setBurst((b) => b + 1)
    } else {
      // let the tree stand a moment before it settles back to a sprout
      back.current = window.setTimeout(() => {
        setSay('grow')
        setStage(1)
      }, 1600)
    }
  }
  useEffect(() => () => clearTimeout(back.current), [])

  const plant = PLANTS[stage]
  const pouring = stage > 0 || say === 'hello'

  return (
    <section className="container-page py-24">
      <style>{`
        .wg-bob { animation: wg-bob 5s ease-in-out infinite; }
        @keyframes wg-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-9px) } }
        .wg-drop { offset-path: ${DROP_PATH}; offset-rotate: 0deg; animation: wg-drop var(--t, 1.6s) linear var(--delay, 0s) infinite; opacity: 0; }
        @keyframes wg-drop { 0% { offset-distance: 0%; opacity: 0; transform: scale(.4) } 12% { opacity: 1 } 85% { opacity: 1; transform: scale(1) } 100% { offset-distance: 100%; opacity: 0; transform: scale(.6) } }
        @media (prefers-reduced-motion: reduce) { .wg-bob, .wg-drop { animation: none } .wg-drop { display: none } }
      `}</style>

      <div ref={panelRef} className="relative">
        {/* neon frame with a light running round it */}
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={panel.w} height={panel.h} aria-hidden>
          <defs>
            <linearGradient id="wgBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0c2a1a" />
              <stop offset="0.6" stopColor="#06170e" />
              <stop offset="1" stopColor="#040f09" />
            </linearGradient>
            <filter id="wgBlur" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <pattern id="wgStars" width="90" height="90" patternUnits="userSpaceOnUse">
              <circle cx="12" cy="18" r="0.9" fill="#e9ffd6" opacity="0.35" />
              <circle cx="61" cy="47" r="0.7" fill="#d9ccff" opacity="0.35" />
              <circle cx="35" cy="76" r="0.6" fill="#e9ffd6" opacity="0.25" />
            </pattern>
          </defs>
          {d && (
            <>
              <path d={d} fill="url(#wgBg)" />
              <path d={d} fill="url(#wgStars)" />
              <path d={d} fill="none" stroke="#8EE65A" strokeOpacity="0.5" strokeWidth="6" filter="url(#wgBlur)" />
              <path d={d} fill="none" stroke="#8EE65A" strokeOpacity="0.85" strokeWidth="1.5" />
              <path className="au-sweep" d={d} pathLength={100} fill="none" stroke="#e9ffd6" strokeWidth="2.5" strokeLinecap="round" />
            </>
          )}
        </svg>

        <div className="relative grid items-center gap-4 px-7 py-12 sm:px-12 md:grid-cols-[1.1fr_1fr] md:py-14 lg:px-16">
          <div className="text-center md:text-left">
            <Eyebrow />
            <Headline className="mt-7 text-[clamp(32px,4.2vw,56px)]" />
            <p className="mx-auto mt-5 max-w-md text-base text-slate-300 sm:text-lg md:mx-0">
              Plant a tree, give a weekend, or back a farmer. Wisp will look after every seed you give.
            </p>
            <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row md:items-start">
              <VolunteerButton onHover={hover('volunteer')} />
              <DonateButton onHover={hover('donate')} />
            </div>
          </div>

          {/* Wisp's garden, drawn on a fixed stage and scaled to fit */}
          <div ref={sceneRef} className="relative w-full" style={{ height: STAGE.h * scale }}>
            <div
              className="absolute left-1/2 top-0 origin-top"
              style={{ width: STAGE.w, height: STAGE.h, transform: `translateX(-50%) scale(${scale})` }}
            >
              {/* aura behind Wisp, coloured by mood */}
              <div
                className="absolute rounded-full blur-[50px] transition-[background-color] duration-700"
                style={{ left: -30, top: 40, width: 300, height: 300, backgroundColor: AURA[say] }}
                aria-hidden
              />

              {/* speech bubble */}
              <motion.div
                className="absolute z-10"
                style={{ left: 0, top: 0, width: 300 }}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={inView ? { opacity: 1, y: 0 } : undefined}
                transition={{ delay: 0.9, duration: 0.4 }}
              >
                <div className="relative min-h-[52px] rounded-2xl border border-[#b9a2ff]/40 bg-[#120f24]/85 px-4 py-3 text-[14px] font-medium leading-snug text-[#ece4ff] shadow-[0_0_24px_-6px_rgba(143,108,255,0.6)] backdrop-blur">
                  {typed}
                  <span className="ml-0.5 inline-block h-[14px] w-[2px] translate-y-[2px] animate-pulse bg-[#b9a2ff]" />
                  <span className="absolute -bottom-[7px] left-[96px] h-3 w-3 rotate-45 border-b border-r border-[#b9a2ff]/40 bg-[#120f24]" />
                </div>
              </motion.div>

              {/* Wisp flies in from the side */}
              <motion.div
                className="absolute"
                style={{ left: WISP_BOX.left, top: WISP_BOX.top }}
                initial={reduce ? false : { x: 160, y: -60, opacity: 0, rotate: 12 }}
                animate={inView ? { x: 0, y: 0, opacity: 1, rotate: 0 } : undefined}
                transition={{ type: 'spring', stiffness: 60, damping: 13, delay: 0.2 }}
              >
                <LiveWisp mood={MOOD[say]} w={WISP_BOX.w} h={WISP_BOX.h} canvas={[560, 560]} />
              </motion.div>

              {/* drops of light from Wisp to the plant */}
              {inView &&
                pouring &&
                Array.from({ length: stage >= 2 ? 9 : 5 }, (_, i) => (
                  <span
                    key={`${stage}-${i}`}
                    className="wg-drop absolute left-0 top-0 h-2 w-2 rounded-full"
                    style={{
                      background: i % 3 === 0 ? '#d9ccff' : '#B8FF86',
                      boxShadow: `0 0 10px 2px ${i % 3 === 0 ? 'rgba(185,162,255,0.8)' : 'rgba(142,230,90,0.85)'}`,
                      ['--t' as string]: `${1.5 + (i % 3) * 0.25}s`,
                      ['--delay' as string]: `${(i * 0.31).toFixed(2)}s`,
                    }}
                  />
                ))}

              {/* the floating island and what grows on it */}
              <div className="wg-bob absolute" style={{ left: ISLAND.left, top: ISLAND.top, width: ISLAND.w }}>
                <div className="absolute bottom-[96px] left-1/2 flex -translate-x-1/2 items-end justify-center" style={{ width: 240, height: 220 }}>
                  <AnimatePresence mode="popLayout">
                    <motion.img
                      key={plant.img}
                      src={plant.img}
                      alt=""
                      draggable={false}
                      className="pointer-events-none w-auto max-w-none origin-bottom object-contain drop-shadow-[0_0_18px_rgba(142,230,90,0.35)]"
                      style={{ height: plant.h }}
                      initial={reduce ? false : { scale: 0.3, opacity: 0, y: 10 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.2 } }}
                      transition={{ type: 'spring', stiffness: 220, damping: 14 }}
                    />
                  </AnimatePresence>
                  {/* burst of light when the oak appears */}
                  <AnimatePresence>
                    {stage === 3 && !reduce && (
                      <motion.span
                        key={burst}
                        className="pointer-events-none absolute bottom-6 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full border-2 border-moss-300"
                        initial={{ scale: 0.2, opacity: 0.9 }}
                        animate={{ scale: 2.2, opacity: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                      />
                    )}
                  </AnimatePresence>
                </div>
                <Island />
              </div>

              {/* growth meter: four little leaves under the island */}
              <div className="absolute flex items-center gap-2" style={{ left: ISLAND.left + 60, top: ISLAND.top + 128 }}>
                {PLANTS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-2 w-8 rounded-full transition-all duration-500 ${
                      i <= stage ? 'bg-moss-300 shadow-[0_0_10px_rgba(142,230,90,0.9)]' : 'bg-moss-400/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
