import type { DriverCard, ResultEntry } from '@f1/shared';
import { Link } from 'react-router';
import type { F1Team } from '../lib/f1Media';
import { fastestLap, podium } from '../lib/results';
import { DriverImage, Surface, tint } from './F1Card';

/** Purple is the fastest lap on F1's timing screens. */
const PURPLE = { colour: '#a82be0', dark: '#3d0a5c' };

/** Second stands left of the winner and third right, each lower than the one before. */
const STEPS = [
  'col-start-2 h-[clamp(14.75rem,25.5cqi,21.25rem)]',
  'col-start-1 h-[clamp(13.25rem,22cqi,18.4rem)]',
  'col-start-3 h-[clamp(11.9rem,19cqi,15.9rem)]',
];

const initials = (name: string) => name.split(' ').map((word) => word[0]).join('');

const started = (e: ResultEntry) => (e.grid === 0 ? 'Pit lane start' : e.grid && `Started P${e.grid}`);

/** The top three in gold, silver and bronze glass, and the fastest lap in purple below. */
export function Podium({ entries, season, drivers, teamOf }: { entries: ResultEntry[]; season: number; drivers: DriverCard[]; teamOf: (e: ResultEntry) => F1Team }) {
  const driverOf = (e: ResultEntry) => drivers.find((d) => d.driverId === e.driverId) ?? null;
  const name = (e: ResultEntry) => driverOf(e)?.familyName ?? e.driverName;
  const fastest = fastestLap(entries);
  return (
    <div className="@container mx-auto mt-4 max-w-351 font-f1 text-white">
      <ol className="stagger grid grid-cols-3 items-end gap-[clamp(0.375rem,0.9cqi,0.75rem)]">
        {podium(entries).map((place, i) => {
          const first = place[0];
          if (!first) return null;
          const alone = place.length === 1;
          // From 2024 the race suit says which team; before that a line of text does, and the number makes room for it.
          const { slug } = teamOf(first);
          return (
            <li key={i} data-place={i + 1} className={`medal group relative isolate row-start-1 overflow-hidden rounded-xl p-[clamp(0.625rem,1.6cqi,1.4rem)] ${STEPS[i]}`}>
              {/* Shared places are from the 1950s, which have no photos. */}
              {alone && (
                <DriverImage
                  season={season}
                  driver={driverOf(first)}
                  teamId={first.teamId}
                  code={first.driverCode ?? initials(first.driverName)}
                  className="absolute -right-2 bottom-0 -z-10 h-[calc(100%-5.5rem)] w-[clamp(6.25rem,24cqi,9.5rem)] @min-[38rem]:h-[92%] @min-[38rem]:right-[0.4cqi] @min-[38rem]:w-[clamp(7.5rem,18.5cqi,15.5rem)]"
                />
              )}
              <p className="sr-only">Position {i + 1}</p>
              {place.map((e) => (
                <Link key={e.driverId} to={`/drivers/${season}/${e.driverId}`} className={`block truncate text-[clamp(0.75rem,1.8cqi,1.56rem)] leading-[1.35] font-medium hover:underline ${alone ? 'group-hover:underline after:absolute after:inset-0' : ''}`}>
                  {name(e)}
                </Link>
              ))}
              <p className="text-[clamp(0.72rem,2cqi,1.75rem)] leading-[1.4] font-medium whitespace-nowrap tabular-nums">{first.time ?? first.status ?? '-'}</p>
              <p className="truncate font-f1-text text-[clamp(0.75rem,1.1cqi,0.94rem)] leading-[1.4] font-semibold">{started(first)}</p>
              {!slug && <p className="truncate font-f1-text text-[clamp(0.75rem,1.1cqi,0.94rem)] leading-[1.4]">{first.teamName}</p>}
              <span aria-hidden className={`medal-number absolute bottom-[clamp(0.5rem,1.2cqi,1rem)] leading-[0.85] font-medium ${slug ? 'text-[clamp(2.25rem,8.6cqi,7.4rem)]' : 'text-[clamp(2.25rem,6.5cqi,5.6rem)]'} ${alone ? '' : 'right-[clamp(0.625rem,1.6cqi,1.4rem)]'}`}>
                {i + 1}
              </span>
            </li>
          );
        })}
      </ol>
      {fastest && (
        <section className="group relative isolate mt-3 flex items-center gap-x-6 overflow-hidden rounded-lg px-[1.125rem] py-3" style={tint(PURPLE)}>
          <Surface />
          <h3 className="font-f1-text text-[clamp(0.75rem,1.05cqi,0.94rem)]">Fastest lap</h3>
          <Link to={`/drivers/${season}/${fastest.driverId}`} className="min-w-0 truncate text-[clamp(0.875rem,1.4cqi,1.2rem)] font-medium group-hover:underline after:absolute after:inset-0">
            {name(fastest)}
          </Link>
          <p className="ml-auto text-[clamp(0.94rem,1.7cqi,1.375rem)] font-medium tabular-nums">{fastest.fastestLap}</p>
        </section>
      )}
    </div>
  );
}
