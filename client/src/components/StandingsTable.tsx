import type { StandingsKind } from '@f1/shared';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { pts, type StandingRow } from '../lib/standings';
import { CountUp } from './motion/CountUp';
import { cardBackground, Headshot } from './PaddockCard';

const FALLBACK = '#52525b';

function Change({ places }: { places: number | null }) {
  if (!places) return <span className="text-zinc-600">-</span>;
  const Icon = places > 0 ? ChevronUp : ChevronDown;
  return (
    <span className={`inline-flex items-center gap-0.5 ${places > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
      <Icon aria-hidden size={14} strokeWidth={2.5} className="motion-safe:animate-pop" />
      <span className="sr-only">{places > 0 ? 'Up' : 'Down'}</span>
      {Math.abs(places)}
    </span>
  );
}

/** order is the round shown: when it changes, rows glide to their new places. */
export function StandingsTable({ caption, kind, season, rows, order, hover, onHover }: {
  caption: string;
  kind: StandingsKind;
  season: number;
  rows: StandingRow[];
  order?: number;
  hover?: string | null;
  onHover?: (id: string | null) => void;
}) {
  const leader = rows[0]?.points ?? 0;
  const base = kind === 'driver' ? 'drivers' : 'teams';
  return (
    <table className="w-full table-fixed text-left text-sm" onPointerLeave={() => onHover?.(null)}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th className="w-11 py-2 text-center">Pos</th>
          <th className="pr-2">{kind === 'driver' ? 'Driver' : 'Team'}</th>
          <th className="w-14 text-right">Points</th>
          <th className="w-12 text-right">Gap</th>
          <th className="w-12 pr-4 text-right">
            <abbr title="Places gained or lost since the last round" className="no-underline">
              +/-
            </abbr>
          </th>
        </tr>
      </thead>
      <tbody data-reorder>
        {rows.map((r, i) => (
          <motion.tr
            key={r.id}
            layout="position"
            layoutDependency={order}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ opacity: { duration: 0.4, delay: Math.min(i * 0.03, 0.6) }, layout: { duration: 0.35, ease: [0.32, 0.72, 0, 1] } }}
            onPointerEnter={() => onHover?.(r.id)}
            className={hover === r.id ? 'bg-zinc-800/70' : ''}
          >
            <td className="text-center font-semibold">{r.position ?? '-'}</td>
            <td className="py-1 pr-2">
              <Link
                to={`/${base}/${season}/${r.id}`}
                onFocus={() => onHover?.(r.id)}
                onBlur={() => onHover?.(null)}
                className="group flex min-h-9 items-center gap-3"
              >
                {r.photo || r.code ? (
                  <span className="relative size-9 shrink-0 overflow-hidden rounded-lg" style={{ background: cardBackground(r.colour ?? FALLBACK) }}>
                    <Headshot src={r.photo} code={r.code} className="absolute inset-0 size-full [&]:place-items-center [&]:pb-0 [&]:text-[10px]" />
                  </span>
                ) : (
                  <span aria-hidden className="h-6 w-1 shrink-0 rounded-full" style={{ background: r.colour ?? FALLBACK }} />
                )}
                <span className="min-w-0">
                  <span className="block truncate font-semibold group-hover:underline">{r.name}</span>
                  {r.detail && <span className="block truncate text-xs text-zinc-400">{r.detail}</span>}
                </span>
              </Link>
            </td>
            <td className="text-right font-bold">
              <CountUp value={r.points} />
            </td>
            <td className="text-right text-xs text-zinc-400">{i === 0 ? '' : r.points === leader ? '0' : `-${pts(leader - r.points)}`}</td>
            <td className="pr-4 text-right text-xs">
              <Change places={r.change} />
            </td>
          </motion.tr>
        ))}
      </tbody>
    </table>
  );
}
