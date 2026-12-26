import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { F1Team } from '../lib/f1Media';
import { Surface, tint } from './F1Card';
import { CountUp } from './motion/CountUp';

/** A big number in a team colour, whose it is, and their photo. */
export function CountPanel({ label, count, to, name, team, children }: { label: string; count: number; to: string; name: string; team: F1Team; children: ReactNode }) {
  return (
    <div className="group relative isolate flex h-40 flex-col overflow-hidden rounded-lg p-3 text-white" style={tint(team)}>
      <Surface />
      <div aria-hidden className="absolute right-0 bottom-0 -z-10 h-24 w-18 sm:h-32 sm:w-24">
        {children}
      </div>
      <p className="font-f1-text text-xs">{label}</p>
      <p className="font-f1 text-3xl leading-tight sm:text-4xl font-medium">
        <CountUp value={count} />
      </p>
      <p className="mt-auto max-w-[55%] font-f1 text-xs sm:text-sm leading-tight font-medium">
        <Link to={to} className="after:absolute after:inset-0 hover:underline">
          {name}
        </Link>
      </p>
    </div>
  );
}
