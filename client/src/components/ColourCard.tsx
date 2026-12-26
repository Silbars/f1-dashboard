import type { TeamCard } from '@f1/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { type F1Team, teamCar } from '../lib/f1Media';
import { DriverImage, type Pictured, Surface, TeamBadge, tint } from './F1Card';
import { Headshot } from './PaddockCard';

/** Who the card is about: one driver, or a team with its line-up. */
export type Subject = { driver: Pictured | null; code: string | null } | { drivers: TeamCard['drivers'] };

/** A driver or team in the style of formula1.com's cards: who it is on the left, the driver or the car beside it. The whole card is the link. `compact` is for grids of small cards: its contents grow by a fifth once the card has 14rem inside. */
export function ColourCard({ label, name, note, season, team, subject, to, action, compact, className = '' }: {
  label: string;
  name: string;
  note: ReactNode;
  season: number;
  team: F1Team;
  subject: Subject;
  to: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  const car = 'drivers' in subject ? teamCar(season, team) : null;
  return (
    <section className={`group relative isolate overflow-hidden rounded-lg text-white ${compact ? '@container min-h-32 p-3' : 'min-h-48 p-4'} ${className}`} style={tint(team)}>
      <Surface />
      <div aria-hidden className="absolute inset-0 -z-10">
        {'driver' in subject ? (
          <DriverImage season={season} driver={subject.driver} code={subject.code} className={`absolute bottom-0 ${compact ? 'right-0 size-16 @min-[11.5rem]:right-1 @min-[11.5rem]:h-[92%] @min-[11.5rem]:w-28 @min-[14rem]:w-[8.4rem]' : 'right-2 h-[92%] w-44'}`} />
        ) : car ? (
          <>
            {!compact && (
              <span className="absolute top-4 right-4">
                <TeamBadge season={season} team={team} />
              </span>
            )}
            <img src={car} alt="" loading="lazy" className={`absolute bottom-3 ${compact ? 'right-3 w-1/2' : 'left-4 h-18 max-w-none'}`} />
          </>
        ) : (
          <span className="absolute right-2 bottom-0 flex h-[80%]">
            {subject.drivers.slice(0, 2).map((d, i) => (
              <Headshot key={d.driverId} src={d.headshot} code={d.code} className={`h-full w-28 ${i > 0 && d.headshot ? '-ml-10' : ''}`} />
            ))}
          </span>
        )}
      </div>
      <div className={`font-f1-text text-sm leading-5 ${compact ? '@min-[11.5rem]:max-w-[65%] @min-[14rem]:min-h-[8.1rem]' : car ? 'mr-14' : 'max-w-[58%]'}`}>
        <h2 className={compact ? 'text-xs leading-4 @min-[14rem]:text-sm @min-[14rem]:leading-5' : undefined}>{label}</h2>
        <Link to={to} className={`block truncate font-f1 font-medium group-hover:underline after:absolute after:inset-0 ${compact ? 'text-[clamp(0.75rem,13cqi,1rem)] leading-6 tracking-tight @min-[14rem]:text-[1.2rem] @min-[14rem]:leading-7' : 'mt-1 text-xl leading-7'}`}>
          {name}
        </Link>
        <div className="font-semibold">{note}</div>
        {action && <p className="relative mt-1 w-fit text-xs">{action}</p>}
      </div>
    </section>
  );
}

/** Compact cards, four across or two on a narrow page. */
export function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="@container/grid mx-auto mt-4 max-w-351">
      <div className="stagger grid grid-cols-2 gap-2 @xl/grid:gap-3 @min-[45rem]/grid:grid-cols-4">{children}</div>
    </div>
  );
}

/** The small line under a compact card's number. */
export function CardDetail({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`block text-xs leading-4 @min-[14rem]:text-sm @min-[14rem]:leading-5 ${className}`}>{children}</span>;
}
