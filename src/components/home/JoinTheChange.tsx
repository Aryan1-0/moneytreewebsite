import { useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, HandHeart, Heart, Leaf, Sprout } from 'lucide-react'
import Fireflies from './Fireflies'

/**
 * "Be a Part of the Change" — the closing call to action.
 *
 * A glowing forest grows out of the ground when the section scrolls in,
 * spreading outward from one seed in the middle. Trees near the pointer lift
 * and light up, and tapping the ground plants a new sapling.
 */

const VB_W = 1200
const VB_H = 230

/** Height of the rolling ground at x (the trees stand on it). */
const groundY = (x: number) => 204 + 6 * Math.sin(x / 170) + 3 * Math.sin(x / 61 + 1.3)

/** Repeatable pseudo-random number in [0, 1). */
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

type Kind = 'round' | 'pine'
type Tree = { id: string; x: number; h: number; kind: Kind; back: boolean; delay: number; sway: number }

function makeForest(): Tree[] {
  const trees: Tree[] = []
  // back row: smaller, darker, fills the skyline
  for (let i = 0; i < 30; i++) {
    const x = (i + 0.2 + rnd(i) * 0.6) * (VB_W / 30)
    trees.push({
      id: `b${i}`,
      x,
      h: 62 + rnd(i + 50) * 58,
      kind: rnd(i + 90) > 0.5 ? 'pine' : 'round',
      back: true,
      delay: 0.25 + (Math.abs(x - VB_W / 2) / (VB_W / 2)) * 0.9,
      sway: rnd(i + 7) * 4,
    })
  }
  // front row: brighter, taller toward the edges, a hero tree in the middle
  for (let i = 0; i < 22; i++) {
    const x = (i + 0.15 + rnd(i + 200) * 0.7) * (VB_W / 22)
    const edge = Math.abs(x - VB_W / 2) / (VB_W / 2)
    if (edge < 0.07) continue // the hero tree stands here
    trees.push({
      id: `f${i}`,
      x,
      h: 58 + edge * 70 + rnd(i + 300) * 34,
      kind: rnd(i + 400) > 0.45 ? 'round' : 'pine',
      back: false,
      delay: 0.15 + edge * 0.9,
      sway: rnd(i + 17) * 4,
    })
  }
  trees.push({ id: 'hero', x: VB_W / 2, h: 150, kind: 'round', back: false, delay: 0, sway: 0 })
  return trees
}

function TreeShape({ h, kind, fill, stroke }: { h: number; kind: Kind; fill: string; stroke: string }) {
  const tw = Math.max(3, h * 0.07)
  if (kind === 'pine') {
    const tiers: [number, number, number][] = [
      [-h, -h * 0.56, h * 0.2],
      [-h * 0.8, -h * 0.36, h * 0.27],
      [-h * 0.6, -h * 0.16, h * 0.34],
    ]
    return (
      <>
        <path d={`M ${-tw / 2} 0 L ${-tw * 0.35} ${-h * 0.25} L ${tw * 0.35} ${-h * 0.25} L ${tw / 2} 0 Z`} fill="#2a1d10" />
        {tiers.map(([top, bottom, half], i) => (
          <path
            key={i}
            d={`M 0 ${top} L ${half} ${bottom} Q 0 ${bottom + h * 0.05} ${-half} ${bottom} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        ))}
      </>
    )
  }
  const r = h * 0.3
  return (
    <>
      <path d={`M ${-tw / 2} 0 L ${-tw * 0.3} ${-h * 0.5} L ${tw * 0.3} ${-h * 0.5} L ${tw / 2} 0 Z`} fill="#2a1d10" />
      <g fill={fill} stroke={stroke} strokeWidth="1.2">
        <circle cx={-r * 0.72} cy={-h + r * 1.6} r={r * 0.78} />
        <circle cx={r * 0.72} cy={-h + r * 1.6} r={r * 0.78} />
        <circle cx={0} cy={-h + r} r={r} />
      </g>
    </>
  )
}

export default function JoinTheChange() {
  const reduce = useReducedMotion()
  const cardRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const inView = useInView(cardRef, { once: true, margin: '-120px' })
  const forest = useMemo(makeForest, [])
  const [pointerX, setPointerX] = useState<number | null>(null)
  const [planted, setPlanted] = useState<Tree[]>([])
  const [boost, setBoost] = useState(false)
  const frame = useRef(0)
  const seedCount = useRef(0)

  const toSvgX = (clientX: number, clientY: number) => {
    const svg = svgRef.current
    const m = svg?.getScreenCTM()
    if (!svg || !m) return null
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse())
    return { x: p.x, y: p.y }
  }

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const card = cardRef.current
    if (!card) return
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - r.left}px`)
    card.style.setProperty('--my', `${e.clientY - r.top}px`)
    const { clientX, clientY } = e
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const p = toSvgX(clientX, clientY)
      // only light the trees when the pointer is down near the forest
      setPointerX(p && p.y > -90 ? p.x : null)
    })
  }

  const plant = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toSvgX(e.clientX, e.clientY)
    if (!p) return
    const seed = ++seedCount.current
    const n = seed * 7919 + (Date.now() % 7919)
    setPlanted((list) =>
      [
        ...list,
        {
          id: `p${seed}`,
          x: Math.min(VB_W - 20, Math.max(20, p.x)),
          h: 46 + rnd(n % 997) * 40,
          kind: (rnd(n % 991) > 0.5 ? 'round' : 'pine') as Kind,
          back: false,
          delay: 0,
          sway: rnd(n % 983) * 4,
        },
      ].slice(-14),
    )
  }

  const ground = useMemo(() => {
    let d = `M 0 ${groundY(0).toFixed(1)}`
    for (let x = 20; x <= VB_W; x += 20) d += ` L ${x} ${groundY(x).toFixed(1)}`
    return d
  }, [])

  const renderTree = (t: Tree, isNew = false) => {
    const near = pointerX === null || t.back ? 0 : Math.max(0, 1 - Math.abs(t.x - pointerX) / 150)
    const grow = boost && !t.back ? 1.06 : 1
    return (
      <g key={t.id} transform={`translate(${t.x.toFixed(1)} ${(groundY(t.x) + (t.back ? -4 : 3)).toFixed(1)})`}>
        <motion.g
          style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
          initial={reduce ? false : { scaleY: 0, scaleX: 0.4, opacity: 0 }}
          animate={inView || isNew ? { scaleY: 1, scaleX: 1, opacity: t.back ? 0.55 : 1 } : undefined}
          transition={
            isNew
              ? { type: 'spring', stiffness: 160, damping: 11 }
              : { duration: 0.9, delay: t.delay, ease: [0.22, 1.2, 0.36, 1] }
          }
        >
          <g
            className="jc-lift"
            style={{ transform: `translateY(${(-near * 9).toFixed(2)}px) scale(${(grow + near * 0.07).toFixed(3)})` }}
          >
            <g className="jc-sway" style={{ animationDelay: `-${t.sway.toFixed(2)}s` }}>
              <TreeShape
                h={t.h}
                kind={t.kind}
                fill={t.back ? 'url(#jcBack)' : t.id === 'hero' ? 'url(#jcHero)' : 'url(#jcFront)'}
                stroke={t.back ? 'none' : `rgba(184,255,134,${(0.4 + near * 0.6).toFixed(2)})`}
              />
            </g>
          </g>
        </motion.g>
        {isNew && !reduce && (
          <motion.circle
            r="6"
            fill="none"
            stroke="#B8FF86"
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: 5, opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          />
        )}
      </g>
    )
  }

  return (
    <section id="join" className="container-page py-20 sm:py-24">
      <style>{`
        .jc-lift { transform-box: fill-box; transform-origin: 50% 100%; transition: transform .35s cubic-bezier(.2,.9,.3,1.2); }
        .jc-sway { transform-box: fill-box; transform-origin: 50% 100%; animation: jc-sway 4.5s ease-in-out infinite; }
        @keyframes jc-sway { 0%,100% { transform: rotate(-1.6deg) } 50% { transform: rotate(1.6deg) } }
        .jc-shine::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.55) 50%, transparent 70%); transform: translateX(-120%); transition: transform .7s ease; }
        .jc-shine:hover::after { transform: translateX(120%); }
        @keyframes jc-beat { 0%,100% { transform: scale(1) } 15% { transform: scale(1.25) } 30% { transform: scale(1) } 45% { transform: scale(1.18) } }
        .jc-beat { animation: jc-beat 1.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .jc-sway, .jc-beat { animation: none } .jc-lift { transition: none } }
      `}</style>

      <div
        ref={cardRef}
        onPointerMove={onMove}
        onPointerLeave={() => setPointerX(null)}
        className="group/jc relative overflow-hidden rounded-[28px] border border-moss-400/20 bg-gradient-to-b from-[#07180f] via-[#05120c] to-[#03100a] shadow-[0_0_0_1px_rgba(184,255,134,0.04),0_30px_80px_-30px_rgba(0,0,0,0.8)]"
        style={{ ['--mx' as string]: '50%', ['--my' as string]: '30%' }}
      >
        {/* faint grid, a glow that follows the pointer, and drifting fireflies */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,#000,transparent)]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(142,230,90,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(142,230,90,.08) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/jc:opacity-100"
          style={{ background: 'radial-gradient(520px circle at var(--mx) var(--my), rgba(142,230,90,0.12), transparent 45%)' }}
          aria-hidden
        />
        <div className="pointer-events-none absolute left-1/2 top-[38%] h-72 w-[42rem] max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full bg-moss-500/10 blur-[110px]" aria-hidden />
        <Fireflies count={22} />

        {/* words and buttons */}
        <div className="relative px-6 pt-14 text-center sm:px-12 sm:pt-16">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={inView ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.6 }}
            className="relative mx-auto inline-flex items-center gap-2 overflow-hidden rounded-full border border-moss-400/35 bg-moss-400/[0.07] px-4 py-1.5 text-sm font-semibold tracking-wide text-moss-200 shadow-[0_0_24px_-6px_rgba(142,230,90,0.5)]"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-moss-300 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-moss-300" />
            </span>
            Be a Part of the Change
            <Leaf className="h-4 w-4 text-moss-300" />
          </motion.div>

          <motion.h2
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={inView ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="mx-auto mt-6 max-w-3xl text-[clamp(32px,5.2vw,60px)] font-bold leading-[1.08] tracking-tight text-white"
          >
            Your contribution can grow into a{' '}
            <span className="relative inline-block whitespace-nowrap">
              <span className="bg-gradient-to-r from-moss-300 via-moss-400 to-moss-500 bg-clip-text text-transparent drop-shadow-[0_0_22px_rgba(142,230,90,0.35)]">
                forest.
              </span>
              {/* a vine that draws itself under the word */}
              <svg className="absolute -bottom-3 left-0 h-4 w-full overflow-visible" viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden>
                <motion.path
                  d="M 2 10 C 40 2, 70 15, 100 8 S 160 2, 198 9"
                  fill="none"
                  stroke="#8EE65A"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={inView ? { pathLength: 1 } : undefined}
                  transition={{ duration: 1.1, delay: 0.6, ease: 'easeInOut' }}
                />
                {[46, 104, 158].map((x, i) => (
                  <motion.ellipse
                    key={x}
                    cx={x}
                    cy={i === 1 ? 3 : 2}
                    rx="5"
                    ry="2.4"
                    fill="#B8FF86"
                    transform={`rotate(${i % 2 ? 25 : -25} ${x} 3)`}
                    initial={reduce ? false : { opacity: 0, scale: 0 }}
                    animate={inView ? { opacity: 1, scale: 1 } : undefined}
                    transition={{ delay: 1.1 + i * 0.18, type: 'spring', stiffness: 260, damping: 12 }}
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  />
                ))}
              </svg>
            </span>
          </motion.h2>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={inView ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="mx-auto mt-6 max-w-xl text-base text-slate-300 sm:text-lg"
          >
            Plant a tree, give a weekend, or back a farmer. Every bit you give takes root and keeps growing.
          </motion.p>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={inView ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.6, delay: 0.35 }}
            className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row"
            onPointerEnter={() => setBoost(true)}
            onPointerLeave={() => setBoost(false)}
          >
            {/* solid neon, angled corners like the About Us panels */}
            <Link to="/community" className="group/v drop-shadow-[0_0_18px_rgba(142,230,90,0.35)] transition-[filter,transform] duration-300 hover:-translate-y-0.5 hover:drop-shadow-[0_0_28px_rgba(142,230,90,0.6)]">
              <span
                className="jc-shine relative flex items-center gap-2.5 overflow-hidden bg-gradient-to-b from-moss-300 to-moss-500 px-7 py-3.5 text-base font-bold text-night-950"
                style={{ clipPath: 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)' }}
              >
                <HandHeart className="h-5 w-5" />
                Volunteer With Us
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover/v:-translate-y-0.5 group-hover/v:translate-x-0.5" />
              </span>
            </Link>

            {/* glass with a neon edge */}
            <Link to="/garden" className="group/d transition-transform duration-300 hover:-translate-y-0.5">
              <span
                className="block bg-gradient-to-br from-moss-300/80 via-moss-600/50 to-moss-300/70 p-px transition-[filter] duration-300 group-hover/d:brightness-125"
                style={{ clipPath: 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)' }}
              >
                <span
                  className="flex items-center gap-2.5 bg-[#06150d]/95 px-7 py-[13px] text-base font-bold text-moss-200 transition-colors duration-300 group-hover/d:bg-[#0b2214] group-hover/d:text-white"
                  style={{ clipPath: 'polygon(13.5px 0, 100% 0, 100% calc(100% - 13.5px), calc(100% - 13.5px) 100%, 0 100%, 0 13.5px)' }}
                >
                  <Heart className="jc-beat h-5 w-5 fill-moss-400/30 text-moss-300" />
                  Donate Now
                </span>
              </span>
            </Link>
          </motion.div>
        </div>

        {/* the forest */}
        <div className="relative mt-8 sm:mt-10">
          <svg
            ref={svgRef}
            className="block h-[190px] w-full cursor-pointer sm:h-[230px]"
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="xMidYMax slice"
            onPointerDown={plant}
            role="img"
            aria-label="A forest growing from a single seed"
          >
            <defs>
              <linearGradient id="jcFront" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#5fae45" />
                <stop offset="0.5" stopColor="#245f32" />
                <stop offset="1" stopColor="#0c2a16" />
              </linearGradient>
              <linearGradient id="jcHero" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#e9ffd6" />
                <stop offset="0.35" stopColor="#B8FF86" />
                <stop offset="1" stopColor="#3f8f3c" />
              </linearGradient>
              <linearGradient id="jcBack" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#2f6e35" />
                <stop offset="1" stopColor="#0b2414" />
              </linearGradient>
              <linearGradient id="jcGround" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#0d2a17" />
                <stop offset="1" stopColor="#03100a" />
              </linearGradient>
              <radialGradient id="jcSeed">
                <stop offset="0" stopColor="#e9ffd6" stopOpacity="0.9" />
                <stop offset="0.4" stopColor="#8EE65A" stopOpacity="0.35" />
                <stop offset="1" stopColor="#8EE65A" stopOpacity="0" />
              </radialGradient>
              <filter id="jcGlow" x="-20%" y="-200%" width="140%" height="500%">
                <feGaussianBlur stdDeviation="3" />
              </filter>
            </defs>

            {/* the light the forest grows out of */}
            <motion.ellipse
              cx={VB_W / 2}
              cy={groundY(VB_W / 2)}
              rx="190"
              ry="70"
              fill="url(#jcSeed)"
              initial={reduce ? false : { opacity: 0, scale: 0.2 }}
              animate={inView ? { opacity: 1, scale: 1 } : undefined}
              transition={{ duration: 1.4, ease: 'easeOut' }}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            />

            {forest.filter((t) => t.back).map((t) => renderTree(t))}
            {forest.filter((t) => !t.back).map((t) => renderTree(t))}
            {planted.map((t) => renderTree(t, true))}

            {/* ground with a glowing rim */}
            <path d={`${ground} L ${VB_W} ${VB_H} L 0 ${VB_H} Z`} fill="url(#jcGround)" />
            <path d={ground} fill="none" stroke="#8EE65A" strokeOpacity="0.55" strokeWidth="4" filter="url(#jcGlow)" />
            <path d={ground} fill="none" stroke="#B8FF86" strokeOpacity="0.7" strokeWidth="1.2" />
          </svg>

          <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap text-xs font-medium tracking-wide text-moss-200/70">
            <Sprout className="h-3.5 w-3.5" />
            Tap the ground to plant a seed
          </div>
        </div>
      </div>
    </section>
  )
}
