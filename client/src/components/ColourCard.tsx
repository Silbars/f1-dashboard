import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cardBackground, Headshot } from './PaddockCard';

export interface Face {
  src: string | null;
  code: string | null;
}

/** A driver or team in a wash of its colour: who it is on the left, their photo on the right. The whole card is the link. */
export function ColourCard({ label, name, note, colour, faces, to, action, className = '' }: {
  label: string;
  name: string;
  note: ReactNode;
  colour: string | null;
  faces: Face[];
  to: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`group relative isolate min-h-36 overflow-hidden rounded-xl p-5 ring-1 ring-white/10 transition duration-300 hover:ring-accent motion-safe:hover:-translate-y-0.5 ${className}`}
      style={{ background: cardBackground(colour) }}
    >
      <div aria-hidden className="absolute right-2 bottom-0 -z-10 flex h-[86%] origin-bottom transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:group-hover:scale-105">
        {faces.map((f, i) => (
          <Headshot key={i} src={f.src} code={f.code} className={`h-full w-28 ${i > 0 && f.src ? '-ml-10' : ''}`} />
        ))}
      </div>
      <div className="flex h-full max-w-[65%] flex-col">
        <h2 className="text-sm font-medium text-zinc-200">{label}</h2>
        <Link to={to} className="mt-auto truncate pt-4 text-2xl leading-tight font-black tracking-tight after:absolute after:inset-0">
          {name}
        </Link>
        <p className="text-sm text-zinc-200">{note}</p>
        {action && <p className="relative mt-1 text-xs">{action}</p>}
      </div>
    </section>
  );
}
