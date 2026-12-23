import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { DonateButton, Eyebrow, Headline, VolunteerButton, cutPath, useSize } from './shared'

/**
 * Design B — cinematic. The sunrise tree-on-the-hill painting fills a wide
 * panel and drifts with the scroll; the words sit on a smoked-glass plate with
 * angled corners and a light running round its neon edge, like About Us.
 */

const LEAVES = [
  { left: '78%', top: '8%', s: 16, d: '13s', delay: '0s', tx: '-260px', ty: '220px', rot: '260deg' },
  { left: '66%', top: '2%', s: 12, d: '15s', delay: '3s', tx: '-320px', ty: '260px', rot: '-200deg' },
  { left: '90%', top: '22%', s: 14, d: '12s', delay: '6s', tx: '-280px', ty: '200px', rot: '230deg' },
  { left: '72%', top: '30%', s: 10, d: '14s', delay: '8.5s', tx: '-220px', ty: '240px', rot: '-240deg' },
]

export default function CinematicHill() {
  const reduce = useReducedMotion()
  const panelRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: panelRef, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['-7%', '7%'])
  const [plateRef, plate] = useSize<HTMLDivElement>()
  const d = plate.w ? cutPath(plate.w, plate.h, 26) : ''

  return (
    <section className="container-page py-24">
      <div
        ref={panelRef}
        className="relative isolate overflow-hidden rounded-[30px] shadow-[0_0_0_1.5px_rgba(142,230,90,0.45),0_0_40px_-10px_rgba(142,230,90,0.5),0_40px_90px_-30px_rgba(0,0,0,0.9)]"
      >
        {/* the painting, drifting with the scroll */}
        <motion.div className="absolute -inset-y-[10%] inset-x-0 -z-10" style={{ y }}>
          <img
            src="/about/tree-hill.webp"
            alt=""
            className="au-kenburns h-full w-full object-cover object-[68%_55%]"
            draggable={false}
          />
        </motion.div>
        {/* dark on the words' side, the painting glows on the other */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#03100a] from-[18%] via-[#03100a]/75 via-[45%] to-transparent to-[75%]" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-[#03100a]/80 to-transparent" aria-hidden />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#03100a]/90 via-[#03100a]/60 to-[#03100a]/30 md:hidden" aria-hidden />

        {/* leaves blowing off the tree */}
        <div className="pointer-events-none absolute inset-0 -z-10 hidden md:block" aria-hidden>
          {LEAVES.map((l, i) => (
            <svg
              key={i}
              className="au-leaf absolute"
              width={l.s}
              height={l.s}
              viewBox="0 0 20 20"
              style={{
                left: l.left,
                top: l.top,
                ['--d' as string]: l.d,
                ['--delay' as string]: l.delay,
                ['--tx' as string]: l.tx,
                ['--ty' as string]: l.ty,
                ['--rot' as string]: l.rot,
              }}
            >
              <path d="M10 1 C 16 5, 17 13, 10 19 C 3 13, 4 5, 10 1 Z" fill="#8EE65A" opacity="0.9" />
              <path d="M10 3 L 10 17" stroke="#2D7A3F" strokeWidth="1" />
            </svg>
          ))}
        </div>

        <div className="flex min-h-[560px] items-center px-5 py-10 sm:px-10 md:px-14">
          {/* smoked-glass plate */}
          <motion.div
            ref={plateRef}
            initial={reduce ? false : { opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 0.8, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="relative w-full max-w-[580px]"
          >
            <svg className="pointer-events-none absolute inset-0 overflow-visible" width={plate.w} height={plate.h} aria-hidden>
              <defs>
                <linearGradient id="chGlass" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#123a31" stopOpacity="0.82" />
                  <stop offset="1" stopColor="#051510" stopOpacity="0.9" />
                </linearGradient>
                <pattern id="chGrain" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
                  <line x1="0" y1="0" x2="0" y2="4" stroke="#bff5e2" strokeOpacity="0.045" strokeWidth="1" />
                </pattern>
              </defs>
              {d && (
                <>
                  <path d={d} fill="url(#chGlass)" />
                  <path d={d} fill="url(#chGrain)" />
                  <path d={d} fill="none" stroke="#9fe6cf" strokeOpacity="0.45" strokeWidth="1.25" />
                  <path className="au-sweep slow" d={d} pathLength={100} fill="none" stroke="#B8FF86" strokeWidth="2" strokeLinecap="round" />
                </>
              )}
            </svg>
            <div className="relative px-7 py-10 backdrop-blur-[2px] sm:px-11 sm:py-12" style={{ clipPath: d ? `path('${d}')` : undefined }}>
              <Eyebrow />
              <Headline className="mt-7 text-[clamp(32px,4.2vw,54px)]" />
              <p className="mt-5 max-w-md text-base text-slate-300 sm:text-lg">
                Plant a tree, give a weekend, or back a farmer. What you give today is shade, food and clean air for years.
              </p>
              <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row">
                <VolunteerButton />
                <DonateButton />
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
