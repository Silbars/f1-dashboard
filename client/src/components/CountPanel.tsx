import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CountUp } from './motion/CountUp';
import { cardBackground } from './PaddockCard';

/** A big number in a team colour, whose it is, and their photo. */
export function CountPanel({ label, count, to, name, colour, children }: { label: string; count: number; to: string; name: string; colour: string | null; children: ReactNode }) {
  return (
    <div className="group relative isolate flex h-36 flex-col overflow-hidden rounded-lg p-3" style={{ background: cardBackground(colour) }}>
      <div aria-hidden className="absolute right-0 bottom-0 -z-10 h-24 w-20 origin-bottom transition-transform duration-500 ease-glide motion-safe:group-hover:scale-105 sm:w-24">
        {children}
      </div>
      <p className="text-xs text-zinc-200">{label}</p>
      <p className="text-5xl leading-none font-black tracking-tight tabular-nums">
        <CountUp value={count} />
      </p>
      <p className="mt-auto max-w-[55%] text-sm leading-tight font-bold">
        <Link to={to} className="after:absolute after:inset-0 hover:underline">
          {name}
        </Link>
      </p>
    </div>
  );
}
