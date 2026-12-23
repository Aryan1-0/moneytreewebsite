import Navbar from '../components/layout/Navbar'
import GrowthJourney from '../components/home/join/GrowthJourney'
import CinematicHill from '../components/home/join/CinematicHill'
import WispInvites from '../components/home/join/WispInvites'
import WispGarden from '../components/home/join/WispGarden'

/** Preview page (dev only): the three "Be a Part of the Change" designs, one under another. */
const DESIGNS = [
  { key: 'A', name: 'Growth journey', note: 'Your painted seed → guardian tree light up one by one as you scroll.', el: <GrowthJourney /> },
  { key: 'B', name: 'Cinematic tree-hill', note: 'The sunrise painting drifts as you scroll; words on a neon glass plate.', el: <CinematicHill /> },
  { key: 'C+', name: 'Wisp’s garden (new, cooler C)', note: 'Wisp flies in and waters a seed on a floating island. Hover Volunteer → sapling, Donate → full oak.', el: <WispGarden /> },
  { key: 'C', name: 'Wisp invites you', note: 'Hover the buttons: Wisp gets happy, celebrates, and talks.', el: <WispInvites /> },
]

export default function JoinExamples() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="pt-28">
        <div className="container-page">
          <h1 className="text-3xl font-bold text-white">“Be a Part of the Change” — pick a design</h1>
          <p className="mt-2 text-slate-400">Three versions. Scroll through, try hovering the buttons, then tell me A, B or C.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {DESIGNS.map((d) => (
              <a key={d.key} href={`#design-${d.key.replace('+', 'plus')}`} className="rounded-full border border-moss-400/40 px-4 py-1.5 text-sm text-moss-200 hover:bg-moss-400/10">
                {d.key} · {d.name}
              </a>
            ))}
          </div>
        </div>

        {DESIGNS.map((d) => (
          <div key={d.key} id={`design-${d.key.replace('+', 'plus')}`} className="scroll-mt-24 border-t border-white/5 pt-14">
            <div className="container-page flex items-baseline gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-moss-400 text-xl font-extrabold text-night-950">{d.key}</span>
              <div>
                <div className="text-xl font-bold text-white">{d.name}</div>
                <div className="text-sm text-slate-400">{d.note}</div>
              </div>
            </div>
            {d.el}
          </div>
        ))}
        <div className="h-40" />
      </main>
    </div>
  )
}
