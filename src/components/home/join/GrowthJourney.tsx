import { useRef, useState } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { DonateButton, Eyebrow, Headline, VolunteerButton } from './shared'

/**
 * Design A — the growth journey. The site's own painted seed, sprout, sapling,
 * oak and guardian tree stand on a neon path. As the visitor scrolls, the path
 * fills and each stage wakes up in turn, ending on the guardian tree.
 */

const STAGES = [
  { img: '/market/seed.webp', h: 0.3, title: 'You give', text: 'A donation, a weekend, a share.' },
  { img: '/market/sprout.webp', h: 0.5, title: 'It takes root', text: 'Planted with local farmers.' },
  { img: '/market/sapling.webp', h: 0.66, title: 'It grows', text: 'Geo-tagged and cared for.' },
  { img: '/market/oak.webp', h: 0.83, title: 'It gives back', text: 'Clean air, healthy soil, real food.' },
  { img: '/market/guardian.webp', h: 1, title: 'A forest', text: 'Thousands of us, together.' },
]

export default function GrowthJourney() {
  const reduce = useReducedMotion()
  const rowRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: rowRef, offset: ['start 85%', 'end 55%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 22, mass: 0.4 })
  const [lit, setLit] = useState(reduce ? STAGES.length : 0)
  useMotionValueEvent(progress, 'change', (p) => {
    if (!reduce) setLit(Math.min(STAGES.length, Math.floor(p * (STAGES.length - 1) + 1.02)))
  })

  return (
    <section className="relative overflow-hidden py-24">
      {/* soft light behind the trees */}
      <div className="pointer-events-none absolute bottom-24 left-1/2 h-80 w-[70rem] max-w-[140%] -translate-x-1/2 rounded-full bg-moss-500/[0.08] blur-[120px]" aria-hidden />

      <div className="container-page relative">
        <div className="flex flex-col items-center text-center">
          <Eyebrow />
          <Headline className="mt-7 max-w-4xl text-[clamp(34px,5vw,62px)]" />
          <p className="mt-5 max-w-xl text-base text-slate-300/90 sm:text-lg">
            One small act is a seed. Follow it from your hands to a living forest.
          </p>
        </div>

        {/* the journey */}
        <div ref={rowRef} className="relative mx-auto mt-16 max-w-6xl">
          <div className="grid grid-cols-5 items-end gap-1 sm:gap-4">
            {STAGES.map((s, i) => {
              const on = i < lit
              return (
                <div key={s.img} className="flex flex-col items-center">
                  <motion.div
                    className="relative flex w-full items-end justify-center"
                    style={{ height: 'clamp(120px, 22vw, 280px)' }}
                    animate={{ y: on ? 0 : 10, scale: on ? 1 : 0.94 }}
                    transition={{ type: 'spring', stiffness: 170, damping: 16 }}
                  >
                    <div
                      className="absolute bottom-0 left-1/2 h-6 w-[70%] -translate-x-1/2 rounded-[50%] blur-md transition-colors duration-700"
                      style={{ background: on ? 'rgba(142,230,90,0.35)' : 'rgba(0,0,0,0.5)' }}
                      aria-hidden
                    />
                    <img
                      src={s.img}
                      alt=""
                      draggable={false}
                      className="relative w-auto max-w-full object-contain transition-[filter,opacity] duration-700"
                      style={{
                        height: `${s.h * 100}%`,
                        filter: on
                          ? 'drop-shadow(0 0 22px rgba(142,230,90,0.35)) saturate(1.05)'
                          : 'grayscale(0.9) brightness(0.35)',
                        opacity: on ? 1 : 0.7,
                      }}
                    />
                  </motion.div>
                </div>
              )
            })}
          </div>

          {/* neon path with a node under each stage */}
          <div className="relative mt-6 h-5">
            <div className="absolute left-[10%] right-[10%] top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-moss-400/15" />
            <motion.div
              className="absolute left-[10%] right-[10%] top-1/2 h-[2px] origin-left -translate-y-1/2 rounded-full bg-gradient-to-r from-moss-500 via-moss-300 to-moss-400 shadow-[0_0_12px_rgba(142,230,90,0.9)]"
              style={{ scaleX: reduce ? 1 : progress }}
            />
            <div className="absolute inset-0 grid grid-cols-5">
              {STAGES.map((s, i) => {
                const on = i < lit
                return (
                  <div key={s.img} className="flex items-center justify-center">
                    <span
                      className={`relative grid h-5 w-5 place-items-center rounded-full transition-all duration-500 ${
                        on ? 'bg-moss-300 shadow-[0_0_0_4px_rgba(142,230,90,0.2),0_0_18px_rgba(142,230,90,0.9)]' : 'bg-[#0b1f13] ring-1 ring-moss-400/40'
                      }`}
                    >
                      {on && i === lit - 1 && !reduce && (
                        <span className="absolute inset-0 animate-ping rounded-full bg-moss-300/60" />
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-5 gap-1 text-center sm:gap-4">
            {STAGES.map((s, i) => {
              const on = i < lit
              return (
                <div key={s.img} className="transition-opacity duration-500" style={{ opacity: on ? 1 : 0.4 }}>
                  <div className={`text-[11px] font-semibold uppercase tracking-[0.18em] sm:text-sm ${on ? 'text-moss-300' : 'text-slate-400'}`}>
                    {s.title}
                  </div>
                  <div className="mt-1.5 hidden text-sm text-slate-400 sm:block">{s.text}</div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-5">
          <VolunteerButton />
          <DonateButton />
        </div>
      </div>
    </section>
  )
}
