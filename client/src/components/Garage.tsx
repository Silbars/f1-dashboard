import { ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import { LIVERIES, type Livery, liveryTeam } from '../lib/livery';

const dots = 'absolute aspect-[2.02845] h-[330px] bg-(--garage) mask-[url(/f1/pattern-driver.webp)] mask-contain mask-center mask-no-repeat';

/**
 * The sidebar's paint: the driver cards' dots on the team colour. From md up it fills the window, and the page's panel lies on top.
 * The dots are darkened and fade out towards the text: Haas and Mercedes, the palest, only just reach a contrast of 4.5 (WCAG AA).
 */
export function GaragePaint({ collapsed }: { collapsed: boolean }) {
  return (
    <span aria-hidden className="absolute inset-0 -z-10 overflow-clip bg-(--garage-dark) md:right-auto md:w-screen">
      <span className={`${dots} -top-17 max-md:-right-15 md:-left-88`} />
      <span className={`${dots} -bottom-15 -left-73 max-md:hidden`} />
      <span className="absolute inset-0 bg-black/35 md:bg-[linear-gradient(rgb(0_0_0/0.3),rgb(0_0_0/0.55)_20%_72%,transparent)]" />
      <span className="absolute inset-0 bg-[linear-gradient(90deg,var(--garage-dark)_40%,transparent)] md:bg-[linear-gradient(90deg,var(--garage-dark)_6.5rem,transparent_16rem)]" />
      {/* Closed, only the brightest strip of the paint shows, so it is darkened. */}
      <span className={`absolute inset-0 bg-black/60 max-md:hidden motion-safe:transition-opacity motion-safe:duration-450 ${collapsed ? '' : 'opacity-0'}`} />
    </span>
  );
}

/** A team's white logo. The F1 badge stands in for F1 red, and the team's initial for a logo that did not load. */
function LiveryMark({ livery }: { livery: Livery }) {
  const [failed, setFailed] = useState<string>();
  const { logo, dark } = liveryTeam(livery);
  if (!logo || logo === failed)
    return (
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-md text-sm font-black" style={{ background: livery.accent, color: livery.ink }}>
        {logo ? livery.name[0] : 'F1'}
      </span>
    );
  return (
    <span aria-hidden className="block size-8 shrink-0 rounded-full p-1" style={{ background: dark }}>
      <img src={logo} alt="" className="size-full object-contain" onError={() => setFailed(logo)} />
    </span>
  );
}

/** The team name at the top of the sidebar, and the menu of teams it opens. The browser handles Esc, clicks outside and focus. */
export function TeamMenu({ livery, collapsed, onChoose, textClass }: { livery: Livery; collapsed: boolean; onChoose: (id: string) => void; textClass: string }) {
  const title = livery.id === 'default' ? 'Dashboard' : livery.name;
  return (
    <>
      <button
        type="button"
        popoverTarget="team-menu"
        aria-label={`${title}, change team theme`}
        title={collapsed ? 'Change team theme' : undefined}
        className="flex min-w-0 flex-1 [anchor-name:--team-menu] items-center gap-2.5 overflow-hidden rounded-lg px-2.5 py-2 text-left text-white transition-colors hover:bg-white/15"
      >
        <LiveryMark livery={livery} />
        <span className={`min-w-0 flex-1 font-f1 text-lg font-medium ${textClass}`}>{title}</span>
        <ChevronsUpDown aria-hidden size={16} strokeWidth={1.75} className={`shrink-0 ${textClass}`} />
      </button>
      {/* Without anchor positioning (older browsers) the menu opens in the top left corner, over the button. */}
      <div
        id="team-menu"
        popover="auto"
        role="group"
        aria-label="Team theme"
        className={`inset-auto m-0 max-h-[calc(100dvh-6rem)] w-60 [position-anchor:--team-menu] grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-1.5 text-zinc-100 open:grid motion-safe:open:animate-rise ${
          collapsed ? 'top-[anchor(bottom)] left-[anchor(left)] mt-2 md:top-[anchor(top)] md:left-[anchor(right)] md:mt-0 md:ml-4' : 'top-[anchor(bottom)] left-[anchor(left)] mt-2'
        }`}
      >
        {LIVERIES.map((l) => (
          <button
            key={l.id}
            type="button"
            popoverTarget="team-menu"
            popoverTargetAction="hide"
            aria-pressed={l.id === livery.id}
            onClick={() => onChoose(l.id)}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-transparent p-1.5 text-left text-[13px] leading-4 transition-colors first:col-span-2 hover:bg-zinc-800 aria-pressed:border-white"
          >
            <LiveryMark livery={l} />
            {l.name}
          </button>
        ))}
      </div>
    </>
  );
}

/** The team's car, which drives in once it has loaded. Hidden on phones and on screens too short for it and the links. */
export function GarageCar({ livery }: { livery: Livery }) {
  const [loaded, setLoaded] = useState<string>();
  const { car } = liveryTeam(livery);
  if (!car) return null;
  return (
    <div aria-hidden className="hidden h-20 overflow-hidden md:[@media(min-height:44rem)]:block">
      <img key={car} src={car} alt="" onLoad={() => setLoaded(car)} className={`mt-3 ml-3 h-16 max-w-none ${loaded === car ? 'motion-safe:animate-drive-in' : 'invisible'}`} />
    </div>
  );
}
