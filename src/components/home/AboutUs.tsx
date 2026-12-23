import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Leaf, ShieldCheck, Globe2, Heart, ArrowRight, ArrowDown, Bookmark } from 'lucide-react'
import './AboutUs.css'

/*
 * About Us — a smoked-glass panel (left) and a stepped card (right) on one
 * neon-edged underneath layer, laid out from the shape-lab design.
 *
 * Every outline is an SVG path computed from the real stage size: the big
 * proportions follow the width, while corners, slants and offsets stay in
 * px, so the composition holds its look at any screen size. (The previous
 * About Us, the 3D story book, is kept in StoryBook.tsx and switched off in
 * Home.tsx.)
 */

// ── geometry (px, in the stage's coordinates) ─────────────────────────
const PLUS = 48 // "+" button, top-left corner
const TAB = { x: 128, w: 236, h: 56 } // "About us" tab (phones)
const TAB_WIDE = { x: 149, y: 17, w: 252, h: 62 } // "About us" tab, as placed in the shape lab
const PILL = { w: 236, h: 56 } // scroll cue, bottom centre
const SLOT = { w: 220, h: 40 } // Logout / Accounting: flat tabs on the underneath layer
const ROUND = 48 // like / save buttons, bottom-right corner
const CARD_TOP = 36 // cards start this far below the stage top
const GAP = 12 // air between a notch and what sits in it
const STEP = 24 // the right card's raised top-right edge

type Size = { w: number; h: number }
/** Measures an element; a callback ref, so it also works for elements that mount later. */
function useSize<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null)
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  useEffect(() => {
    if (!el) return
    // the full box, padding included (the stage's padding holds the docked controls)
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, size] as const
}

const useWide = () => {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

/** SVG ids must not contain the colons React's useId produces. */
const useSvgId = () => useId().replace(/:/g, '')

// ── path pieces (all shapes are drawn clockwise) ──────────────────────
type Notch = { a: number; b: number; depth: number; r: number }
type Cut = { x: number; y: number; r1: number; r2: number } // corner cut out to point (x, y)

/** A notch cut DOWN into a top edge at height y, travelling left→right. */
const topNotch = (y: number, n: Notch) =>
  `L ${n.a - n.r} ${y} A ${n.r} ${n.r} 0 0 1 ${n.a} ${y + n.r} ` +
  `L ${n.a} ${y + n.depth - n.r} A ${n.r} ${n.r} 0 0 0 ${n.a + n.r} ${y + n.depth} ` +
  `L ${n.b - n.r} ${y + n.depth} A ${n.r} ${n.r} 0 0 0 ${n.b} ${y + n.depth - n.r} ` +
  `L ${n.b} ${y + n.r} A ${n.r} ${n.r} 0 0 1 ${n.b + n.r} ${y} `

/** Closes a shape whose top-left corner is cut out to (c.x, c.y): left edge up, round the cut. */
const topLeftCut = (x: number, y: number, c: Cut) =>
  `L ${x} ${c.y + c.r1} A ${c.r1} ${c.r1} 0 0 1 ${x + c.r1} ${c.y} ` +
  `L ${c.x - c.r2} ${c.y} A ${c.r2} ${c.r2} 0 0 0 ${c.x} ${c.y - c.r2} ` +
  `L ${c.x} ${y + c.r1} A ${c.r1} ${c.r1} 0 0 1 ${c.x + c.r1} ${y} Z`

/** Right card: rounded corners, a raised top-right edge and a bottom-right cut for the round buttons. */
function cardPath(w: number, h: number, r: number, stepAt: number, cw: number, ch: number) {
  const s = STEP
  const r1 = 12
  const r2 = 14
  return (
    `M ${r} ${s} L ${stepAt - 14} ${s} Q ${stepAt - 4} ${s} ${stepAt + 4} ${s - 8} ` +
    `L ${stepAt + s - 4} 4 Q ${stepAt + s + 4} 0 ${stepAt + s + 14} 0 ` +
    `L ${w - r} 0 A ${r} ${r} 0 0 1 ${w} ${r} ` +
    `L ${w} ${h - ch - r1} A ${r1} ${r1} 0 0 1 ${w - r1} ${h - ch} ` +
    `L ${w - cw + r2} ${h - ch} A ${r2} ${r2} 0 0 0 ${w - cw} ${h - ch + r2} ` +
    `L ${w - cw} ${h - r1} A ${r1} ${r1} 0 0 1 ${w - cw - r1} ${h} ` +
    `L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} L 0 ${s + r} A ${r} ${r} 0 0 1 ${r} ${s} Z`
  )
}

/**
 * The wide layout, measured from the shape-lab design (stage coordinates,
 * px). Horizontal splits are fractions of the stage width; everything that
 * should keep its size — corner radii, slants, the bottom band — is in px,
 * anchored to the top or the bottom of the stage.
 */
function design(W: number, H: number) {
  // on shorter screens the bottom band and the card's step shrink a little, so the content keeps its room
  const k = Math.min(1, Math.max(0.64, 1 - (770 - H) * 0.0016))
  const glass = { x: 0, y: 73, w: Math.round(W * 0.4565), h: Math.round(H - 128 * k - 6 - 73) }
  const cardX = Math.round(W * 0.4819)
  const card = { x: cardX, y: 0, w: W - cardX, h: Math.round(H - 140 * k) }
  const step = Math.round(80 * k) // top of the card's lower left part
  const layer = {
    x0: 66, // left edge (the glass reaches past it)
    x1: W - 43, // right edge (the card reaches past it)
    y0: 35, // top edge: runs from behind the tab into the card's step
    yLeft: H - 60 * k, // bottom under the glass
    yNotch: H - 110 * k, // the raised recess above the scroll cue
    yMid: H - 60 * k, // bottom under Accounting: the same depth as under Logout
    yRight: H - 96 * k, // the short ledge that carries like + save
    a: Math.round(W * 0.29), // recess, left side
    b: Math.round(W * 0.595), // recess, right side
    m: 0, // where the bottom rises to the ledge (set below, clear of the like button)
  }
  // like / save sit on the ledge's line; Logout and Accounting share one row and one width
  const saveX = layer.x1 - 50 - ROUND / 2
  const likeX = saveX - 94
  layer.m = Math.round(likeX - 14 - (layer.yMid - layer.yRight))
  const rowY = Math.round(H - 98 * k - SLOT.h / 2)
  const accountingX = layer.b + 36
  const slotW = Math.round(Math.max(140, Math.min(SLOT.w, layer.m - 18 - accountingX, layer.a - 24 - 115)))
  return {
    glass,
    card,
    step,
    layer,
    scrollX: Math.round((layer.a + layer.b) / 2 - PILL.w / 2),
    logoutX: 115,
    accountingX,
    slotW,
    rowY,
    likeX,
    saveX,
    roundY: layer.yRight - ROUND / 2,
  }
}

/**
 * A closed outline through corner points [x, y, radius], drawn clockwise.
 * Every edge is a straight line and every corner a true circular arc
 * tangent to both edges, so slants and joints stay perfectly clean.
 */
function roundedPoly(pts: [number, number, number][]) {
  const f = (n: number) => Math.round(n * 100) / 100
  const n = pts.length
  let d = ''
  for (let i = 0; i < n; i++) {
    const [px, py, r0] = pts[i]
    const [ax, ay] = pts[(i - 1 + n) % n]
    const [bx, by] = pts[(i + 1) % n]
    const la = Math.hypot(ax - px, ay - py)
    const lb = Math.hypot(bx - px, by - py)
    const ux = (ax - px) / la
    const uy = (ay - py) / la
    const vx = (bx - px) / lb
    const vy = (by - py) / lb
    const ang = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)))
    const t = Math.min(r0 / Math.tan(ang / 2), la / 2, lb / 2)
    const r = t * Math.tan(ang / 2)
    const sweep = (px - ax) * (by - py) - (py - ay) * (bx - px) > 0 ? 1 : 0
    d += `${i ? 'L' : 'M'} ${f(px + ux * t)} ${f(py + uy * t)} A ${f(r)} ${f(r)} 0 0 ${sweep} ${f(px + vx * t)} ${f(py + vy * t)} `
  }
  return d + 'Z'
}

/** The underneath layer, drawn clockwise. */
function layerPath(W: number, H: number) {
  const { x0, x1, y0, yLeft, yNotch, yMid, yRight, a, b, m } = design(W, H).layer
  const rc = 11 // recess corners
  return roundedPoly([
    [x0, y0, 16],
    [x1, y0, 28],
    [x1, yRight, 16],
    // a 45° step from the like / save ledge down to the bottom under Accounting
    [m + (yMid - yRight), yRight, 10],
    [m, yMid, 10],
    // the recess above the scroll cue
    [b, yMid, rc],
    [b, yNotch, rc],
    [a, yNotch, rc],
    [a, yLeft, rc],
    [x0, yLeft, 22],
  ])
}

/** The right card: left part lower, a 45° slant up to the raised right part; a 45° step at the bottom-right. */
function stepCardPath(w: number, h: number, s: number) {
  // s: top of the left part (the raised right part starts at 0)
  const sx = Math.round(w * 0.44) // where the top slants up
  const hr = h - 45 // bottom of the raised right part
  const bx = w - 166 // where the bottom slants down
  return roundedPoly([
    [0, s, 24],
    [sx, s, 12],
    [sx + s, 0, 12],
    [w, 0, 28],
    [w, hr, 14],
    [bx, hr, 10],
    [bx - (h - hr), h, 10],
    [0, h, 24],
  ])
}

// ── content ───────────────────────────────────────────────────────────
const FEATURES = [
  { icon: Leaf, label: 'Healthy Food' },
  { icon: ShieldCheck, label: 'Transparent Source' },
  { icon: Globe2, label: 'Green Environment' },
  { icon: Heart, label: 'Better Future' },
]

const LEAVES = [
  { left: '78%', top: '16%', d: '13s', delay: '0s', tx: '-140px', ty: '120px', rot: '260deg', s: 14 },
  { left: '92%', top: '34%', d: '16s', delay: '3s', tx: '-200px', ty: '150px', rot: '-200deg', s: 11 },
  { left: '66%', top: '8%', d: '14s', delay: '6s', tx: '-110px', ty: '180px', rot: '180deg', s: 12 },
  { left: '86%', top: '54%', d: '18s', delay: '9s', tx: '-170px', ty: '90px', rot: '240deg', s: 10 },
]

const ease = [0.21, 0.47, 0.32, 0.98] as const
const inView = { once: true, margin: '-80px' } as const

const scrollToNext = (e: MouseEvent) => {
  e.preventDefault()
  document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' })
}

/** A toggle remembered in this browser (like / save). */
function useRemembered(key: string) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    try {
      setOn(localStorage.getItem(key) === '1')
    } catch {
      /* storage unavailable */
    }
  }, [key])
  const toggle = () =>
    setOn((v) => {
      try {
        localStorage.setItem(key, v ? '0' : '1')
      } catch {
        /* storage unavailable */
      }
      return !v
    })
  return [on, toggle] as const
}

// ── controls ──────────────────────────────────────────────────────────
const ring =
  'shadow-[0_0_0_1.5px_rgba(142,230,90,0.65),0_0_18px_-6px_rgba(142,230,90,0.7)] hover:shadow-[0_0_0_1.5px_rgba(184,255,134,1),0_0_26px_-4px_rgba(142,230,90,0.9)]'

function AboutTab({ className = '', w = TAB.w, h = TAB.h }: { className?: string; w?: number; h?: number }) {
  return (
    <div
      className={`au-breathe flex items-center justify-center gap-4 rounded-full bg-gradient-to-b from-[#0d2a17] to-[#06160d] pl-2 pr-8 ${className}`}
      style={{ width: w, height: h }}
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-moss-400/15 ring-1 ring-moss-400/50">
        <Leaf className="au-sway h-5 w-5 text-moss-300" />
      </span>
      <span className="text-sm font-semibold uppercase tracking-[0.42em] text-moss-200">About us</span>
    </div>
  )
}

/** Like / save on the underneath layer: dark discs with a pale ring. */
const disc =
  'border-2 border-[#d6ecd2]/80 bg-[#0a2a17] text-[#e9f6e6] shadow-[0_6px_14px_-4px_rgba(0,0,0,0.65)] hover:border-white hover:bg-[#0f3a1f]'

/** Set into the layer's surface rather than floating above it. */
const inset =
  'border border-moss-400/30 bg-[#04140b]/80 shadow-[inset_0_2px_6px_rgba(0,0,0,0.55),inset_0_-1px_0_rgba(184,255,134,0.08)] hover:border-moss-400/70 hover:bg-[#0a2414]'

/** Round icon button: "+" (docked in a notch, glowing) or like / save (set into the layer). */
function RoundButton({
  label,
  pressed,
  onClick,
  embedded = false,
  variant,
  children,
}: {
  label: string
  pressed?: boolean
  onClick?: () => void
  embedded?: boolean
  variant?: 'disc'
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`grid place-items-center rounded-full text-moss-200 transition-[box-shadow,color,transform,background-color,border-color] duration-300 hover:text-white active:scale-95 ${
        variant === 'disc' ? disc : embedded ? inset : `bg-gradient-to-b from-[#123a20] to-[#06160d] ${ring}`
      }`}
      style={{ width: ROUND, height: ROUND }}
    >
      {children}
    </button>
  )
}

/** Wisp's API, from ./wisp/wispScene (loaded on demand, so three's extras stay out of the main bundle). */
type WispApi = { poke: () => void; start: () => void; stop: () => void; dispose: () => void }

/**
 * Wisp, the flame-spirit mascot, floating at the top-left of the section (where the "+" was).
 * The w × h box is where the whole character sits; its transparent canvas (420 × 420 on wide screens) is
 * centred on that box and much larger, so the glow fades out on the page, and it never takes the pointer from what is underneath.
 * The 3D scene and its 4 MB model load only when the section comes near the screen and render only
 * while on screen with the tab visible. Clicking Wisp itself makes it happy; its eyes follow the cursor.
 */
function Wisp({ w, h, canvas, className = '' }: { w: number; h: number; canvas: [number, number]; className?: string }) {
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
          import('./wisp/wispScene').then(({ createWisp }) => {
            if (cancelled || api.current) return
            api.current = createWisp(el, { canvas, onReady: () => !cancelled && setReady(true) }) as WispApi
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
  }, [])

  return (
    <div
      ref={holder}
      role="img"
      aria-label="Wisp, the Green World spirit"
      className={`pointer-events-none relative transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
      style={{ width: w, height: h }}
    />
  )
}

/**
 * Logout / Accounting: an identical pair of light, raised plates on the
 * underneath layer — one component, so they always match.
 * Placeholders for now — wire their onClick when the features exist.
 */
function SlotButton({ label, width = SLOT.w }: { label: string; width?: number }) {
  return (
    <button
      type="button"
      className="rounded-[10px] bg-gradient-to-b from-[#eef8ea] to-[#b7cdb3] text-[12.5px] font-bold uppercase tracking-[0.22em] text-[#0b2a17] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-2px_0_rgba(0,0,0,0.12),0_6px_14px_-4px_rgba(0,0,0,0.65)] transition-[filter,transform] duration-200 hover:brightness-110 active:translate-y-px"
      style={{ width, height: SLOT.h }}
    >
      {label}
    </button>
  )
}

function ScrollCue() {
  return (
    <a
      href="#explore"
      onClick={scrollToNext}
      className={`flex items-center gap-3 rounded-full bg-gradient-to-b from-[#0d2a17] to-[#06160d] pl-1.5 pr-6 transition-shadow ${ring}`}
      style={{ width: PILL.w, height: PILL.h }}
    >
      <span className="grid h-11 w-11 place-items-center rounded-full bg-moss-400/10 ring-1 ring-moss-400/50">
        <svg width="18" height="26" viewBox="0 0 18 26" aria-hidden>
          <rect x="1.5" y="1.5" width="15" height="23" rx="7.5" fill="none" stroke="#e6f2df" strokeWidth="2" />
          <rect className="au-wheel" x="8" y="6" width="2" height="5" rx="1" fill="#b8ff86" />
        </svg>
      </span>
      <span className="text-sm font-medium text-slate-200">Scroll Down</span>
      <ArrowDown className="au-nod ml-auto h-4 w-4 text-moss-300" />
    </a>
  )
}

function LikeButton({ variant }: { variant?: 'disc' }) {
  const [liked, toggle] = useRemembered('gw-about-liked')
  return (
    <RoundButton label="Like" pressed={liked} onClick={toggle} embedded variant={variant}>
      <Heart className={`h-5 w-5 transition-colors ${liked ? 'fill-moss-400 text-moss-300' : ''}`} />
    </RoundButton>
  )
}

function SaveButton({ variant }: { variant?: 'disc' }) {
  const [saved, toggle] = useRemembered('gw-about-saved')
  return (
    <RoundButton label="Save" pressed={saved} onClick={toggle} embedded variant={variant}>
      <Bookmark className={`h-5 w-5 transition-colors ${saved ? 'fill-moss-400 text-moss-300' : ''}`} />
    </RoundButton>
  )
}

function LikeSave() {
  const [liked, toggleLike] = useRemembered('gw-about-liked')
  const [saved, toggleSave] = useRemembered('gw-about-saved')
  return (
    <div className="flex gap-2.5">
      <RoundButton label="Like" pressed={liked} onClick={toggleLike} embedded>
        <Heart className={`h-5 w-5 transition-colors ${liked ? 'fill-moss-400 text-moss-300' : ''}`} />
      </RoundButton>
      <RoundButton label="Save" pressed={saved} onClick={toggleSave} embedded>
        <Bookmark className={`h-5 w-5 transition-colors ${saved ? 'fill-moss-400 text-moss-300' : ''}`} />
      </RoundButton>
    </div>
  )
}

// ── plates ────────────────────────────────────────────────────────────
function GlowFilter({ id, blur = 5 }: { id: string; blur?: number }) {
  return (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation={blur} result="bl" />
      <feMerge>
        <feMergeNode in="bl" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  )
}

/** Back layer of the left card: a neon frame, open toward the right, whose bottom edge steps down. */
function framePath(w: number, h: number, docked: boolean) {
  const r = 28
  const xr = w - 30 // right side tucks behind the glass
  const yb = h - GLASS.bottom // left part of the bottom edge, level with the glass
  const sx = Math.round(w * 0.42) // where the bottom edge steps down
  const cut: Cut | undefined = docked ? { x: PLUS + GAP, y: PLUS + GAP - CARD_TOP, r1: 10, r2: 12 } : undefined
  const notch: Notch | undefined = docked
    ? { a: TAB.x - GAP, b: TAB.x + TAB.w + GAP, depth: TAB.h + GAP - CARD_TOP, r: 12 }
    : undefined
  return (
    (cut ? `M ${cut.x + cut.r1} 0 ` : `M ${r} 0 `) +
    (notch ? topNotch(0, notch) : '') +
    `L ${xr - r} 0 A ${r} ${r} 0 0 1 ${xr} ${r} L ${xr} ${h - r} A ${r} ${r} 0 0 1 ${xr - r} ${h} ` +
    `L ${sx + 30} ${h} Q ${sx + 20} ${h} ${sx + 14} ${h - 5} L ${sx + 6} ${yb + 5} Q ${sx} ${yb} ${sx - 10} ${yb} ` +
    `L ${r} ${yb} A ${r} ${r} 0 0 1 0 ${yb - r} ` +
    (cut ? topLeftCut(0, 0, cut) : `L 0 ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`)
  )
}

/** Where the glass panel sits inside the left card's box. */
const GLASS = { left: 16, top: 30, bottom: 22, cTL: 16, cTR: 46, cBR: 46, cBL: 16 }

/** Front layer: smoked glass with angled corners. */
function glassPath(w: number, h: number) {
  const x0 = GLASS.left
  const y0 = GLASS.top
  const x1 = w
  const y1 = h - GLASS.bottom
  const { cTL, cTR, cBR, cBL } = GLASS
  return (
    `M ${x0 + cTL} ${y0} L ${x1 - cTR} ${y0} L ${x1} ${y0 + cTR} L ${x1} ${y1 - cBR} L ${x1 - cBR} ${y1} ` +
    `L ${x0 + cBL} ${y1} L ${x0} ${y1 - cBL} L ${x0} ${y0 + cTL} Z`
  )
}

/**
 * The left card: a glowing neon frame behind a pane of dark smoked glass.
 * The glass has pale-teal edges, a fine diagonal grain, and stepped
 * bracket pieces machined into its top-right and bottom-right corners.
 */
function LeftPlate({ docked, children }: { docked: boolean; children: ReactNode }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>()
  const id = useSvgId()
  const frame = w ? framePath(w, h, docked) : ''
  const glass = w ? glassPath(w, h) : ''

  // bracket facets in the glass corners
  const x0 = GLASS.left
  const y0 = GLASS.top
  const x1 = w
  const y1 = h - GLASS.bottom
  const c = GLASS.cTR
  const t = 10 // facet thickness
  const trFacet = `M ${x1 - c - 118} ${y0} L ${x1 - c - 106} ${y0 + t} L ${x1 - c - 4} ${y0 + t} L ${x1 - t} ${y0 + c + 4} L ${x1 - t} ${y0 + c + 74} L ${x1} ${y0 + c + 86} L ${x1} ${y0 + c} L ${x1 - c} ${y0} Z`
  const brFacet = `M ${x1 - c - 118} ${y1} L ${x1 - c - 106} ${y1 - t} L ${x1 - c - 4} ${y1 - t} L ${x1 - t} ${y1 - c - 4} L ${x1 - t} ${y1 - c - 74} L ${x1} ${y1 - c - 86} L ${x1} ${y1 - c} L ${x1 - c} ${y1} Z`
  // a second, finer step just inside each bracket
  const trLine = `M ${x1 - c - 60} ${y0 + t + 8} L ${x1 - c + 2} ${y0 + t + 8} L ${x1 - t - 8} ${y0 + c + 2} L ${x1 - t - 8} ${y0 + c + 40}`
  const brLine = `M ${x1 - c - 60} ${y1 - t - 8} L ${x1 - c + 2} ${y1 - t - 8} L ${x1 - t - 8} ${y1 - c - 2} L ${x1 - t - 8} ${y1 - c - 40}`
  const tlLine = `M ${x0 + 9} ${y0 + 70} L ${x0 + 9} ${y0 + GLASS.cTL + 6} L ${x0 + GLASS.cTL + 6} ${y0 + 9} L ${x0 + 90} ${y0 + 9}`

  return (
    <div ref={ref} className="relative h-full">
      {w > 0 && (
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h} aria-hidden>
          <defs>
            <linearGradient id={`${id}ff`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0f3a1b" />
              <stop offset="1" stopColor="#04120a" />
            </linearGradient>
            <linearGradient id={`${id}fe`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#c6ff9c" />
              <stop offset="0.5" stopColor="#8ee65a" />
              <stop offset="0.92" stopColor="#69c248" stopOpacity="0.15" />
              <stop offset="1" stopColor="#69c248" stopOpacity="0" />
            </linearGradient>
            <clipPath id={`${id}fc`}>
              <path d={frame} />
            </clipPath>
            <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#123a31" stopOpacity="0.96" />
              <stop offset="0.55" stopColor="#0a241c" stopOpacity="0.96" />
              <stop offset="1" stopColor="#051510" stopOpacity="0.97" />
            </linearGradient>
            <pattern id={`${id}gr`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
              <line x1="0" y1="0" x2="0" y2="4" stroke="#bff5e2" strokeOpacity="0.045" strokeWidth="1" />
            </pattern>
            <linearGradient id={`${id}ge`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#9fe6cf" stopOpacity="0.75" />
              <stop offset="0.5" stopColor="#5fa58f" stopOpacity="0.45" />
              <stop offset="1" stopColor="#9fe6cf" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id={`${id}fa`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#3c7a69" stopOpacity="0.55" />
              <stop offset="1" stopColor="#1b4a3e" stopOpacity="0.75" />
            </linearGradient>
            <GlowFilter id={`${id}f`} />
            <filter id={`${id}ib`} x="-5%" y="-5%" width="110%" height="110%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
          </defs>

          {/* back: the neon frame (phones only; on wide screens the shared underneath layer plays this part) */}
          {!docked && (
            <>
              <path d={frame} fill={`url(#${id}ff)`} />
              <g clipPath={`url(#${id}fc)`}>
                <path d={frame} fill="none" stroke="#8ee65a" strokeOpacity="0.45" strokeWidth="26" filter={`url(#${id}ib)`} />
              </g>
              <path d={frame} fill="none" stroke={`url(#${id}fe)`} strokeWidth="2.5" filter={`url(#${id}f)`} />
              <path className="au-sweep" pathLength={100} d={frame} fill="none" stroke="#efffe0" strokeWidth="2.5" strokeLinecap="round" filter={`url(#${id}f)`} />
            </>
          )}

          {/* front: smoked glass */}
          <path d={glass} fill={`url(#${id}g)`} />
          <path d={glass} fill={`url(#${id}gr)`} />
          {/* brackets machined into the corners */}
          <path d={trFacet} fill={`url(#${id}fa)`} stroke="#8fd9c2" strokeOpacity="0.55" strokeWidth="1" strokeLinejoin="round" />
          <path d={brFacet} fill={`url(#${id}fa)`} stroke="#8fd9c2" strokeOpacity="0.55" strokeWidth="1" strokeLinejoin="round" />
          <g fill="none" stroke="#8fd9c2" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
            <path d={trLine} />
            <path d={brLine} />
            <path d={tlLine} />
          </g>
          {/* glass edge, with a brighter catch-light along the top */}
          <path d={glass} fill="none" stroke={`url(#${id}ge)`} strokeWidth="1.5" strokeLinejoin="round" />
          <path d={`M ${x0 + GLASS.cTL + 4} ${y0 + 1} L ${x1 - c - 130} ${y0 + 1}`} stroke="#d9fff1" strokeOpacity="0.35" strokeWidth="1" />
        </svg>
      )}
      <div className="relative flex h-full flex-col">{children}</div>
    </div>
  )
}

/** Smoked glass for the wide layout: small cuts top-left / bottom-left, big ones on the right. */
function glassPanelPath(w: number, h: number) {
  const s = 17
  const c = 52
  return `M ${s} 0 L ${w - c} 0 L ${w} ${c} L ${w} ${h - c} L ${w - c} ${h} L ${s} ${h} L 0 ${h - s} L 0 ${s} Z`
}

function GlassPanel({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  const id = useSvgId()
  const glass = glassPanelPath(w, h)
  const c = 52
  const t = 10 // facet thickness
  const li = 18 // inner line: this far inside the glass edge, on the straight parts and the slants alike
  // A line `d` inside a 45° cut meets the straight edges `d·(√2 − 1)` before the cut's own corner,
  // so every inner line stays parallel to the edge, the same distance in, all the way round.
  const q = (d: number) => +(d * (Math.SQRT2 - 1)).toFixed(2)
  const trFacet = `M ${w - c - 118} 0 L ${w - c - 106} ${t} L ${w - c - q(t)} ${t} L ${w - t} ${c + q(t)} L ${w - t} ${c + 74} L ${w} ${c + 86} L ${w} ${c} L ${w - c} 0 Z`
  const brFacet = `M ${w - c - 118} ${h} L ${w - c - 106} ${h - t} L ${w - c - q(t)} ${h - t} L ${w - t} ${h - c - q(t)} L ${w - t} ${h - c - 74} L ${w} ${h - c - 86} L ${w} ${h - c} L ${w - c} ${h} Z`
  const trLine = `M ${w - c - 60} ${li} L ${w - c - q(li)} ${li} L ${w - li} ${c + q(li)} L ${w - li} ${c + 40}`
  const brLine = `M ${w - c - 60} ${h - li} L ${w - c - q(li)} ${h - li} L ${w - li} ${h - c - q(li)} L ${w - li} ${h - c - 40}`
  // top-left: 9 px inside the small 17 px cut; both ends turn out at 45° and meet the border
  const tlLine = `M 0 79 L 9 70 L 9 ${17 + q(9)} L ${17 + q(9)} 9 L 90 9 L 99 0`
  return (
    <div className="relative h-full w-full">
      <svg className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h} aria-hidden>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#123a31" stopOpacity="0.96" />
            <stop offset="0.55" stopColor="#0a241c" stopOpacity="0.96" />
            <stop offset="1" stopColor="#051510" stopOpacity="0.97" />
          </linearGradient>
          <pattern id={`${id}gr`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
            <line x1="0" y1="0" x2="0" y2="4" stroke="#bff5e2" strokeOpacity="0.045" strokeWidth="1" />
          </pattern>
          <linearGradient id={`${id}ge`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9fe6cf" stopOpacity="0.75" />
            <stop offset="0.5" stopColor="#5fa58f" stopOpacity="0.45" />
            <stop offset="1" stopColor="#9fe6cf" stopOpacity="0.7" />
          </linearGradient>
          <linearGradient id={`${id}fa`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3c7a69" stopOpacity="0.55" />
            <stop offset="1" stopColor="#1b4a3e" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <path d={glass} fill={`url(#${id}g)`} />
        <path d={glass} fill={`url(#${id}gr)`} />
        <path d={trFacet} fill={`url(#${id}fa)`} stroke="#8fd9c2" strokeOpacity="0.55" strokeWidth="1" strokeLinejoin="round" />
        <path d={brFacet} fill={`url(#${id}fa)`} stroke="#8fd9c2" strokeOpacity="0.55" strokeWidth="1" strokeLinejoin="round" />
        <g fill="none" stroke="#8fd9c2" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
          <path d={trLine} />
          <path d={brLine} />
          <path d={tlLine} />
        </g>
        <path d={glass} fill="none" stroke={`url(#${id}ge)`} strokeWidth="1.5" strokeLinejoin="round" />
        {/* catch-light: sits on the border itself, round the top-left cut to where the facet starts */}
        <path d={`M 0 17 L 17 0 L ${w - c - 118} 0`} fill="none" stroke="#d9fff1" strokeOpacity="0.35" strokeWidth="1" strokeLinejoin="round" />
      </svg>
      <div className="relative flex h-full flex-col">{children}</div>
    </div>
  )
}

/** The right card: neon frame, raised top-right edge, the tree photo clipped to its shape. */
function RightCard({ children, stepped }: { children: ReactNode; stepped?: number }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>()
  const id = useSvgId()
  const cw = ROUND * 2 + 10 + GAP // room for like + save (phones)
  const ch = ROUND + GAP
  const d = !w ? '' : stepped ? stepCardPath(w, h, stepped) : cardPath(w, h, 28, Math.round(w * 0.6), cw, ch)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const reduce = useReducedMotion()

  return (
    <div
      ref={ref}
      className="relative h-full"
      onMouseMove={(e) => {
        if (reduce) return
        const b = e.currentTarget.getBoundingClientRect()
        setTilt({ x: (e.clientX - b.left) / b.width - 0.5, y: (e.clientY - b.top) / b.height - 0.5 })
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
    >
      {w > 0 && (
        <>
          {/* photo, clipped to the card's outline */}
          <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `path('${d}')` }} aria-hidden>
            <div
              className="absolute -inset-4 transition-transform duration-700 ease-out"
              style={{ transform: `translate(${tilt.x * -14}px, ${tilt.y * -10}px)` }}
            >
              <img
                src="/about/tree-hill.webp"
                alt=""
                className="au-kenburns h-full w-full object-cover"
                style={{ objectPosition: '72% 55%' }}
                draggable={false}
              />
            </div>
            {/* the text side melts into dark glass (beside the text on wide screens, behind it on phones) */}
            <div className="absolute inset-0 hidden bg-gradient-to-r from-[#04130c] from-[30%] via-[#04130c]/80 via-[52%] to-transparent to-[78%] lg:block" />
            <div className="absolute inset-x-0 bottom-0 hidden h-1/4 bg-gradient-to-t from-[#04130c]/70 to-transparent lg:block" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#04130c]/95 via-[#04130c]/85 via-[62%] to-[#04130c]/25 lg:hidden" />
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
                <path d="M3 17 C3 8 9 3 17 3 C17 11 12 17 3 17Z" fill="#8ee65a" />
                <path d="M4 16 L15 5" stroke="#2d7a3f" strokeWidth="1" />
              </svg>
            ))}
          </div>
          <svg className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h} aria-hidden>
            <defs>
              <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#8ee65a" stopOpacity="0.85" />
                <stop offset="0.5" stopColor="#69c248" stopOpacity="0.55" />
                <stop offset="1" stopColor="#b8ff86" />
              </linearGradient>
              <GlowFilter id={`${id}f`} />
            </defs>
            <path d={d} fill="none" stroke={`url(#${id}e)`} strokeWidth="2" filter={`url(#${id}f)`} />
            <path className="au-sweep slow rev" pathLength={100} d={d} fill="none" stroke="#e8ffd6" strokeWidth="2.5" strokeLinecap="round" filter={`url(#${id}f)`} />
          </svg>
        </>
      )}
      <div className="relative h-full">{children}</div>
      {/* phones: like + save sit in the card's bottom-right cut (wide screens put them on the layer) */}
      {!stepped && (
        <div className="absolute bottom-0 right-0 z-10">
          <LikeSave />
        </div>
      )}
    </div>
  )
}

// ── section ───────────────────────────────────────────────────────────
export default function AboutUs() {
  const wide = useWide()
  const [stageRef, stage] = useSize<HTMLDivElement>()
  const baseId = useSvgId()

  const leftContent = (
    <div
      className={`flex h-full flex-col ${wide ? 'pb-[clamp(20px,3vh,32px)] pl-[clamp(32px,3.4vw,52px)] pr-[clamp(28px,3vw,48px)] pt-[clamp(40px,6vh,60px)]' : 'pb-14 pl-[52px] pr-10 pt-14 sm:pl-[60px] sm:pr-12'}`}
    >
      <div className="flex flex-1 flex-col justify-center">
        <motion.h2
          className="text-[clamp(30px,min(5.4vh,3.3vw),54px)] font-extrabold leading-[1.06] tracking-tight"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={inView}
          transition={{ duration: 0.7, delay: 0.35, ease }}
        >
          <span className="au-silver">Grow a </span>
          <span className="au-green">Healthier</span>
          <br />
          <span className="au-green">Greener </span>
          <span className="au-silver">Tomorrow</span>
        </motion.h2>

        <div className="my-[clamp(16px,2.8vh,28px)] flex items-center gap-4" aria-hidden>
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-moss-400/70 to-moss-400/80" />
          <Leaf className="h-5 w-5 text-moss-400" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent via-moss-400/70 to-moss-400/80" />
        </div>

        <motion.p
          className="max-w-xl text-[clamp(13px,min(1.95vh,1.15vw),18px)] leading-[1.65] text-slate-300"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={inView}
          transition={{ duration: 0.7, delay: 0.5, ease }}
        >
          Green World is a next-generation ecosystem that combines technology, sustainable agriculture and
          community participation to build a healthier, greener and more transparent food future.
        </motion.p>
      </div>

      <div className="pt-[clamp(16px,2.6vh,28px)]">
        <div className="mx-auto flex w-fit max-w-full items-center gap-3 rounded-full border border-moss-400/50 bg-[#06160d]/80 py-[clamp(6px,1vh,10px)] pl-2.5 pr-5 sm:gap-4 sm:pr-7 shadow-[0_0_24px_-8px_rgba(142,230,90,0.6)]">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-moss-400/15">
            <Leaf className="h-[18px] w-[18px] text-moss-300" />
          </span>
          <span className="whitespace-nowrap text-[clamp(11px,0.85vw,14px)] font-semibold uppercase tracking-[0.18em] text-moss-300 sm:tracking-[0.3em]">
            Plant <span className="mx-1.5 text-moss-500">•</span> Grow <span className="mx-1.5 text-moss-500">•</span> Thrive
          </span>
        </div>
      </div>
    </div>
  )

  const rightContent = (
    <div className="flex h-full flex-col px-7 pb-[84px] pt-[58px] sm:px-10 lg:w-[58%] lg:pb-[clamp(10px,2.4vh,26px)] lg:pl-9 lg:pr-0 lg:pt-[calc(var(--au-step,80px)+clamp(10px,2.6vh,28px))]">
      <div className="flex items-center gap-4">
        <span className="grid h-[clamp(36px,5.6vh,54px)] w-[clamp(36px,5.6vh,54px)] shrink-0 place-items-center rounded-full bg-[#06160d] shadow-[0_0_0_1.5px_rgba(142,230,90,0.75),0_0_20px_-4px_rgba(142,230,90,0.7)]">
          <Leaf className="h-6 w-6 text-moss-300" />
        </span>
        <h3 className="whitespace-nowrap text-[clamp(22px,min(3.4vh,2.1vw),32px)] font-bold tracking-tight text-white">
          About <span className="text-gradient">Green World</span>
        </h3>
      </div>
      <span className="mt-[clamp(8px,2vh,20px)] h-px w-full bg-gradient-to-r from-moss-400/80 via-moss-400/30 to-transparent" aria-hidden />

      <div className="mt-[clamp(8px,2.2vh,22px)] space-y-[1.2vh] text-[clamp(12px,min(1.75vh,1.02vw),16px)] leading-[1.55] text-slate-300">
        <p>We are on a mission to fight food adulteration, reduce industrial pollution and restore nature.</p>
        <p>
          Through our Web3-powered platform, we enable people to grow virtual and real trees, support organic
          farming, and enjoy transparent, safe and healthy food, for a better tomorrow.
        </p>
      </div>

      <ul className="relative mt-[clamp(8px,2vh,26px)] space-y-[clamp(5px,0.9vh,10px)]">
        {/* the rail joining the badges */}
        <span className="absolute bottom-5 left-[calc(clamp(28px,4.6vh,44px)/2)] top-5 w-px bg-gradient-to-b from-moss-400/60 via-moss-400/30 to-moss-400/60" aria-hidden />
        {FEATURES.map((f, i) => (
          <motion.li
            key={f.label}
            className="group relative flex items-center gap-3"
            initial={{ opacity: 0, x: -14 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, delay: 0.55 + i * 0.1, ease }}
          >
            <span className="grid h-[clamp(28px,4.6vh,44px)] w-[clamp(28px,4.6vh,44px)] shrink-0 place-items-center rounded-full bg-[#06160d] shadow-[0_0_0_1.5px_rgba(142,230,90,0.7)] transition-shadow duration-300 group-hover:shadow-[0_0_0_1.5px_rgba(184,255,134,1),0_0_18px_-2px_rgba(142,230,90,0.8)]">
              <f.icon className="h-5 w-5 text-moss-300" />
            </span>
            <span className="h-px w-4 bg-moss-400/50" aria-hidden />
            <span className="text-[clamp(13px,min(1.9vh,1.1vw),16px)] font-medium text-slate-100">{f.label}</span>
          </motion.li>
        ))}
      </ul>

      <div className="mt-auto pt-[clamp(8px,1.8vh,26px)]">
        <a
          href="#explore"
          onClick={scrollToNext}
          className="au-shine group inline-flex items-center gap-6 rounded-full border border-moss-400/80 bg-gradient-to-b from-[#123a20] to-[#07190e] py-[clamp(4px,0.7vh,8px)] pl-6 pr-1.5 text-[clamp(15px,2vh,18px)] font-semibold text-moss-200 shadow-[0_0_26px_-8px_rgba(142,230,90,0.8)] transition-colors hover:border-moss-300 hover:text-white"
        >
          Our Mission
          <span className="grid h-[clamp(30px,4.4vh,40px)] w-[clamp(30px,4.4vh,40px)] place-items-center rounded-full bg-black/40 ring-1 ring-moss-400/60">
            <ArrowRight className="h-[18px] w-[18px] transition-transform duration-300 group-hover:translate-x-0.5" />
          </span>
        </a>
      </div>
    </div>
  )

  const left = (
    <motion.div
      className="h-full"
      initial={{ opacity: 0, x: -40 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={inView}
      transition={{ duration: 0.8, ease }}
    >
      <LeftPlate docked={wide}>{leftContent}</LeftPlate>
    </motion.div>
  )
  const right = (
    <motion.div
      className="h-full"
      initial={{ opacity: 0, x: 40 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={inView}
      transition={{ duration: 0.8, delay: 0.12, ease }}
    >
      <RightCard>{rightContent}</RightCard>
    </motion.div>
  )

  /** Fades a docked control in; positioning lives on a plain wrapper so the animation can't move it. */
  const dock = (style: CSSProperties, delay: number, from: number, node: ReactNode, key?: string) => (
    <div key={key} className="absolute z-20" style={style}>
      <motion.div
        initial={{ opacity: 0, y: from }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, delay, ease }}
      >
        {node}
      </motion.div>
    </div>
  )

  return (
    <section
      id="about"
      aria-label="About us"
      className={wide ? 'relative flex min-h-[100svh] items-center pb-4 pt-[84px]' : 'relative py-16'}
    >
      <div className={wide ? 'mx-auto w-full max-w-[1420px] px-5 sm:px-10' : 'container-page'}>
        {wide ? (
          <div
            ref={stageRef}
            className="relative"
            // one screen: the viewport minus the header and a little air, within sane limits
            style={{ height: 'clamp(540px, calc(100svh - 100px), 860px)' }}
          >
            {stage.w > 0 &&
              (() => {
                const g = design(stage.w, stage.h)
                const d = layerPath(stage.w, stage.h)
                return (
                  <>
                    {/* the underneath layer: one neon-edged plate under both panels */}
                    <svg className="pointer-events-none absolute inset-0 overflow-visible" width={stage.w} height={stage.h} aria-hidden>
                      <defs>
                        <linearGradient id={`${baseId}fill`} x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0" stopColor="#0f3a1b" />
                          <stop offset="0.5" stopColor="#061a0e" />
                          <stop offset="1" stopColor="#0d3418" />
                        </linearGradient>
                        <linearGradient id={`${baseId}edge`} x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0" stopColor="#c6ff9c" />
                          <stop offset="0.3" stopColor="#8ee65a" stopOpacity="0.85" />
                          <stop offset="0.6" stopColor="#69c248" stopOpacity="0.55" />
                          <stop offset="1" stopColor="#c6ff9c" />
                        </linearGradient>
                        <pattern id={`${baseId}gr`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
                          <line x1="0" y1="0" x2="0" y2="4" stroke="#bff5e2" strokeOpacity="0.03" strokeWidth="1" />
                        </pattern>
                        <clipPath id={`${baseId}clip`}>
                          <path d={d} />
                        </clipPath>
                        <filter id={`${baseId}blur`} x="-5%" y="-5%" width="110%" height="110%">
                          <feGaussianBlur stdDeviation="10" />
                        </filter>
                        <GlowFilter id={`${baseId}f`} />
                      </defs>
                      <motion.g
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={inView}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                      >
                        <path d={d} fill={`url(#${baseId}fill)`} />
                        <path d={d} fill={`url(#${baseId}gr)`} />
                        {/* glow bleeding inward from the edge */}
                        <g clipPath={`url(#${baseId}clip)`}>
                          <path d={d} fill="none" stroke="#8ee65a" strokeOpacity="0.42" strokeWidth="28" filter={`url(#${baseId}blur)`} />
                        </g>
                      </motion.g>
                      <motion.path
                        d={d}
                        fill="none"
                        stroke={`url(#${baseId}edge)`}
                        strokeWidth="2.5"
                        filter={`url(#${baseId}f)`}
                        initial={{ pathLength: 0 }}
                        whileInView={{ pathLength: 1 }}
                        viewport={inView}
                        transition={{ duration: 1.8, ease: 'easeInOut' }}
                      />
                      <path className="au-sweep" pathLength={100} d={d} fill="none" stroke="#efffe0" strokeWidth="2.5" strokeLinecap="round" filter={`url(#${baseId}f)`} />
                    </svg>

                    {/* left: smoked glass */}
                    <motion.div
                      className="absolute z-10"
                      style={{ left: g.glass.x, top: g.glass.y, width: g.glass.w, height: g.glass.h }}
                      initial={{ opacity: 0, x: -40 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={inView}
                      transition={{ duration: 0.8, ease }}
                    >
                      <GlassPanel w={g.glass.w} h={g.glass.h}>
                        {leftContent}
                      </GlassPanel>
                    </motion.div>

                    {/* right: the stepped card */}
                    <motion.div
                      className="absolute z-10"
                      style={{ left: g.card.x, top: g.card.y, width: g.card.w, height: g.card.h, ['--au-step' as string]: `${g.step}px` }}
                      initial={{ opacity: 0, x: 40 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={inView}
                      transition={{ duration: 0.8, delay: 0.12, ease }}
                    >
                      <RightCard stepped={g.step}>{rightContent}</RightCard>
                    </motion.div>

                    {dock({ left: -86, top: -12 }, 0.2, -12, <Wisp w={180} h={216} canvas={[420, 420]} />, 'wisp')}
                    {dock({ left: TAB_WIDE.x, top: TAB_WIDE.y }, 0.25, -16, <AboutTab w={TAB_WIDE.w} h={TAB_WIDE.h} />, 'tab')}
                    {dock({ left: g.logoutX, top: g.rowY }, 0.8, 10, <SlotButton label="Logout" width={g.slotW} />, 'logout')}
                    {dock({ left: g.accountingX, top: g.rowY }, 0.9, 10, <SlotButton label="Accounting" width={g.slotW} />, 'accounting')}
                    {dock({ left: g.likeX, top: g.roundY }, 1, 10, <LikeButton variant="disc" />, 'like')}
                    {dock({ left: g.saveX, top: g.roundY }, 1.05, 10, <SaveButton variant="disc" />, 'save')}
                    {dock({ left: g.scrollX, bottom: 0 }, 1.1, 14, <ScrollCue />, 'scroll')}
                  </>
                )
              })()}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <Wisp w={84} h={100} canvas={[240, 240]} className="-my-4 shrink-0" />
              <AboutTab />
            </div>
            {left}
            {right}
            <div className="flex flex-wrap justify-center gap-3">
              <SlotButton label="Logout" />
              <SlotButton label="Accounting" />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
