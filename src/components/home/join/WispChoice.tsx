import { useState } from 'react'
import WispInvites from './WispInvites'
import WispGarden from './WispGarden'

/**
 * "Be a Part of the Change" with a switch between its two Wisp versions, for
 * comparing them on the live site. The choice is remembered in this browser.
 * Once one is picked, render that component directly and delete this file.
 */

const KEY = 'join-version'
const VERSIONS = [
  { id: '1', label: 'Wisp invites you' },
  { id: '2', label: 'Wisp’s garden' },
] as const
type Id = (typeof VERSIONS)[number]['id']

function saved(): Id {
  try {
    return localStorage.getItem(KEY) === '2' ? '2' : '1'
  } catch {
    return '1'
  }
}

export default function WispChoice() {
  const [v, setV] = useState<Id>(saved)
  const pick = (id: Id) => {
    setV(id)
    try {
      localStorage.setItem(KEY, id)
    } catch {
      /* storage unavailable */
    }
  }

  return (
    <div className="relative">
      <div className="container-page relative z-10 flex justify-end pt-10 -mb-16">
        <div role="radiogroup" aria-label="Section version" className="inline-flex rounded-full bg-[#06160d] p-1 shadow-[0_0_0_1px_rgba(142,230,90,0.45)]">
          {VERSIONS.map((o, i) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={v === o.id}
              onClick={() => pick(o.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors duration-200 ${
                v === o.id ? 'bg-moss-400 text-night-950 shadow-[0_0_14px_-2px_rgba(142,230,90,0.8)]' : 'text-moss-200 hover:text-white'
              }`}
            >
              V{i + 1} · {o.label}
            </button>
          ))}
        </div>
      </div>
      {v === '1' ? <WispInvites /> : <WispGarden />}
    </div>
  )
}
