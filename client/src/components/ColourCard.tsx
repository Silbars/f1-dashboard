import type { TeamCard } from '@f1/shared';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { type F1Team, teamCar } from '../lib/f1Media';
import { DriverImage, type Pictured, Surface, TeamBadge, tint } from './F1Card';
import { Headshot } from './PaddockCard';

/** Who the card is about: one driver, or a team with its line-up. */
export type Subject = { driver: Pictured | null; code: string | null } | { drivers: TeamCard['drivers'] };

/** A driver or team in the style of formula1.com's cards: who it is on the left, the driver or the car beside it. The whole card is the link. */
export function ColourCard({ label, name, note, season, team, subject, to, action, className = '' }: {
  label: string;
  name: string;
  note: ReactNode;
  season: number;
  team: F1Team;
  subject: Subject;
  to: string;
  action?: ReactNode;
  className?: string;
}) {
  const car = 'drivers' in subject ? teamCar(season, team) : null;
  return (
    <section className={`group relative isolate min-h-48 overflow-hidden rounded-lg p-4 text-white ${className}`} style={tint(team)}>
      <Surface />
      <div aria-hidden className="absolute inset-0 -z-10">
        {'driver' in subject ? (
          <DriverImage season={season} driver={subject.driver} code={subject.code} className="absolute right-2 bottom-0 h-[92%] w-44" />
        ) : car ? (
          <>
            <span className="absolute top-4 right-4">
              <TeamBadge season={season} team={team} />
            </span>
            <img src={car} alt="" loading="lazy" className="absolute bottom-3 left-4 h-18 max-w-none" />
          </>
        ) : (
          <span className="absolute right-2 bottom-0 flex h-[80%]">
            {subject.drivers.slice(0, 2).map((d, i) => (
              <Headshot key={d.driverId} src={d.headshot} code={d.code} className={`h-full w-28 ${i > 0 && d.headshot ? '-ml-10' : ''}`} />
            ))}
          </span>
        )}
      </div>
      <div className={`font-f1-text text-sm leading-5 ${car ? 'mr-14' : 'max-w-[58%]'}`}>
        <h2>{label}</h2>
        <Link to={to} className="mt-1 block truncate font-f1 text-xl leading-7 font-medium group-hover:underline after:absolute after:inset-0">
          {name}
        </Link>
        <div className="font-semibold">{note}</div>
        {action && <p className="relative mt-1 w-fit text-xs">{action}</p>}
      </div>
    </section>
  );
}
