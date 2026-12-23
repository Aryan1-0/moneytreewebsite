import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, HandHeart, Heart, Leaf } from 'lucide-react'
import '../AboutUs.css'

/**
 * Pieces shared by the "Be a Part of the Change" designs, drawn in the same
 * language as About Us: the breathing neon pill, brushed-silver and shimmering
 * green headline, and capsule buttons with an icon disc.
 */

export function Eyebrow({ children = 'Be a part of the change' }: { children?: ReactNode }) {
  return (
    <div className="au-breathe inline-flex h-12 items-center gap-3.5 rounded-full bg-gradient-to-b from-[#0d2a17] to-[#06160d] pl-1.5 pr-7">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-moss-400/15 ring-1 ring-moss-400/50">
        <Leaf className="au-sway h-[18px] w-[18px] text-moss-300" />
      </span>
      <span className="text-[12.5px] font-semibold uppercase tracking-[0.34em] text-moss-200">{children}</span>
    </div>
  )
}

export function Headline({ className = '' }: { className?: string }) {
  return (
    <h2 className={`font-extrabold leading-[1.05] tracking-tight ${className}`}>
      <span className="au-silver">Your contribution can grow into a </span>
      <span className="au-green">forest.</span>
    </h2>
  )
}

type Hover = { onHover?: (on: boolean) => void }

export function VolunteerButton({ onHover }: Hover) {
  return (
    <Link
      to="/community"
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      className="au-shine group flex h-14 items-center gap-3 rounded-full bg-gradient-to-b from-moss-300 to-moss-500 pl-1.5 pr-7 font-bold text-night-950 shadow-[0_0_0_1px_rgba(184,255,134,0.7),0_10px_30px_-8px_rgba(142,230,90,0.7)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(233,255,214,1),0_14px_40px_-8px_rgba(142,230,90,0.95)]"
    >
      <span className="grid h-11 w-11 place-items-center rounded-full bg-night-950/90 text-moss-300 ring-1 ring-black/20">
        <HandHeart className="h-5 w-5" />
      </span>
      Volunteer With Us
    </Link>
  )
}

export function DonateButton({ onHover, onClick }: Hover & { onClick?: () => void }) {
  return (
    <Link
      to="/garden"
      onClick={onClick}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      className="au-shine group flex h-14 items-center gap-3 rounded-full bg-gradient-to-b from-[#0d2a17] to-[#06160d] pl-1.5 pr-6 font-bold text-moss-100 shadow-[0_0_0_1.5px_rgba(142,230,90,0.65),0_0_18px_-6px_rgba(142,230,90,0.7)] transition-[transform,box-shadow,color] duration-300 hover:-translate-y-0.5 hover:text-white hover:shadow-[0_0_0_1.5px_rgba(184,255,134,1),0_0_26px_-4px_rgba(142,230,90,0.9)]"
    >
      <span className="grid h-11 w-11 place-items-center rounded-full bg-moss-400/10 ring-1 ring-moss-400/50">
        <Heart className="h-5 w-5 fill-moss-400/25 text-moss-300 transition-transform duration-300 group-hover:scale-110" />
      </span>
      Donate Now
      <ArrowRight className="h-4 w-4 text-moss-300 transition-transform duration-300 group-hover:translate-x-1" />
    </Link>
  )
}

/** Size of an element, kept up to date. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

/** Outline with angled corners (small cut top-left / bottom-right, like the About Us glass). */
export function cutPath(w: number, h: number, c = 22, inset = 0.75) {
  const i = inset
  return `M ${c} ${i} L ${w - i} ${i} L ${w - i} ${h - c} L ${w - c} ${h - i} L ${i} ${h - i} L ${i} ${c} Z`
}
