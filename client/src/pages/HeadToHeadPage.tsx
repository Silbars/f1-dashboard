import type { Driver, DriverCard, H2HStats, HeadToHead, OverviewDriver, SeasonOverview, Standings } from '@f1/shared';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CountPanel } from '../components/CountPanel';
import { DriverImage, Surface, tint } from '../components/F1Card';
import { CountUp } from '../components/motion/CountUp';
import { inkOn, shortTeam } from '../components/PaddockCard';
import { SeasonSelect } from '../components/SeasonSelect';
import { PageHeader, QueryState } from '../components/States';
import { f1Team } from '../lib/f1Media';
import { type MatchUp, matchUps } from '../lib/seasonStats';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

const STATS: [label: string, key: keyof Omit<H2HStats, 'driver'>, lowerIsBetter?: boolean][] = [
  ['Wins', 'wins'],
  ['Podiums', 'podiums'],
  ['Finished ahead in races', 'raceAhead'],
  ['Ahead in qualifying', 'qualiAhead'],
  ['Did not finish', 'dnfs', true],
];

const short = (d: Driver) => d.code ?? d.familyName;
const classified = (positionText: string | null) => positionText !== null && /^\d+$/.test(positionText);

export default function HeadToHeadPage() {
  const [season] = useSeason();
  const [params, setParams] = useSearchParams();
  const drivers = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  const standings = useApi<Standings>(`/seasons/${season}/standings/drivers`);
  const overview = useApi<SeasonOverview>(`/seasons/${season}/overview`);
  const pairs = useMemo(() => (overview.data ? matchUps(overview.data.data) : []), [overview.data]);
  // Default to the top two of the championship until the visitor picks.
  const a = params.get('a') ?? standings.data?.data.entries[0]?.id ?? null;
  const b = params.get('b') ?? standings.data?.data.entries[1]?.id ?? null;
  const picked = a !== null && b !== null && a !== b;
  const comparison = useApi<HeadToHead>(`/analytics/${season}/head-to-head?a=${a}&b=${b}`, picked);

  const pick = (nextA: string | null, nextB: string | null) =>
    setParams((p) => {
      p.set('season', String(season)); // these drivers belong to this season
      p.set('a', nextA ?? '');
      p.set('b', nextB ?? '');
      return p;
    });
  const changeSeason = (s: number) =>
    setParams((p) => {
      p.set('season', String(s));
      p.delete('a'); // the other season may not have these drivers
      p.delete('b');
      return p;
    }, { replace: true });

  return (
    <section>
      <PageHeader title="Head-to-Head">
        <SeasonSelect value={season} onChange={changeSeason} />
      </PageHeader>
      <QueryState q={drivers}>
        {(list) =>
          list.length < 2 ? (
            <p className="text-zinc-400">Not enough drivers listed for {season} yet.</p>
          ) : (
            <div className="grid gap-4">
              {pairs.length > 0 && <MatchUpRow season={season} pairs={pairs} cards={list} a={a} b={b} onPick={pick} />}
              <div className="grid items-start gap-4 xl:grid-cols-[26rem_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">
                <section className="card min-w-0">
                  <h2 className="text-lg font-bold tracking-tight">Compare two drivers</h2>
                  <div className="mt-3 mb-4 grid grid-cols-2 gap-3">
                    {(['a', 'b'] as const).map((key) => (
                      <label key={key} className="grid min-w-0 gap-1 text-sm text-zinc-400">
                        {key === 'a' ? 'Driver A' : 'Driver B'}
                        <select
                          value={(key === 'a' ? a : b) ?? ''}
                          onChange={(e) => (key === 'a' ? pick(e.target.value, b) : pick(a, e.target.value))}
                          className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-white"
                        >
                          <option value="" disabled>
                            Choose a driver
                          </option>
                          {list.map((d) => (
                            <option key={d.driverId} value={d.driverId}>
                              {d.givenName} {d.familyName}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  {/* Holds its height while the next pair loads, so nothing below jumps. */}
                  <div className="min-h-88">
                    {picked ? (
                      <QueryState q={comparison}>{(h) => <Summary h={h} season={season} cards={list} />}</QueryState>
                    ) : (
                      <p className="text-zinc-400">Pick two different drivers to compare.</p>
                    )}
                  </div>
                </section>
                {pairs.length > 0 && (
                  <div className="grid min-w-0 items-start gap-4 md:max-xl:grid-cols-2 xl:row-span-2">
                    <Scores title="Qualifying between team-mates" session="qualifying" pairs={pairs} cards={list} />
                    <Scores title="Races between team-mates" session="race" pairs={pairs} cards={list} />
                  </div>
                )}
                {picked && comparison.data && <RaceByRace h={comparison.data.data} season={season} />}
              </div>
            </div>
          )
        }
      </QueryState>
    </section>
  );
}

const cardOf = (cards: DriverCard[], id: string) => cards.find((c) => c.driverId === id);
const surname = (cards: DriverCard[], d: OverviewDriver) => cardOf(cards, d.driverId)?.familyName ?? d.name;

function MatchUpRow({ season, pairs, cards, a, b, onPick }: { season: number; pairs: MatchUp[]; cards: DriverCard[]; a: string | null; b: string | null; onPick: (a: string, b: string) => void }) {
  return (
    <section className="min-w-0">
      <h2 className="text-lg font-bold tracking-tight">Team-mates</h2>
      <p className="mb-2 text-sm text-zinc-400">Pick a pair to compare them.</p>
      <ul className="stagger -mx-4 flex gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-color:var(--color-zinc-700)_transparent] [scrollbar-width:thin]">
        {pairs.map((p) => {
          const current = [p.a.driverId, p.b.driverId].every((id) => id === a || id === b);
          return (
            <li key={`${p.team.teamId}-${p.a.driverId}-${p.b.driverId}`} className="shrink-0">
              <button
                type="button"
                aria-pressed={current}
                onClick={() => onPick(p.a.driverId, p.b.driverId)}
                className={`group relative isolate flex h-44 w-72 flex-col overflow-hidden rounded-lg p-3 text-left text-white transition duration-300 ${current ? 'ring-2 ring-accent' : 'ring-1 ring-white/10 hover:ring-white/40'}`}
                style={tint(f1Team(season, p.team.teamId, p.team.name, p.team.colour))}
              >
                <Surface />
                <span className="flex justify-between gap-3 font-f1 text-sm leading-tight font-medium">
                  <span className="truncate">{surname(cards, p.a)}</span>
                  <span className="sr-only">against</span>
                  <span className="truncate">{surname(cards, p.b)}</span>
                </span>
                <span className="mt-0.5 font-f1-text text-xs font-semibold">{f1Team(season, p.team.teamId, shortTeam(p.team.name), null).name}</span>
                <span aria-hidden className="absolute inset-x-1 bottom-0 -z-10 flex items-end justify-between">
                  {[p.a, p.b].map((d, i) => (
                    <DriverImage
                      key={d.driverId}
                      season={season}
                      driver={cardOf(cards, d.driverId)}
                      teamId={p.team.teamId}
                      code={d.code}
                      className={`h-28 w-24 origin-bottom transition-transform duration-500 ease-glide ${i ? 'motion-safe:group-hover:-translate-x-1.5' : 'motion-safe:group-hover:translate-x-1.5'}`}
                    />
                  ))}
                </span>
                <span aria-hidden className="absolute inset-x-0 bottom-8 text-center font-f1 text-lg font-medium">
                  VS
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One bar per pairing, split by how often each was ahead: the full team colour on the left, a darker shade of it on the right. */
function Scores({ title, session, pairs, cards }: { title: string; session: 'race' | 'qualifying'; pairs: MatchUp[]; cards: DriverCard[] }) {
  const scored = pairs.filter((p) => p[session][0] + p[session][1] > 0);
  if (scored.length === 0) return null;
  return (
    <section className="card min-w-0">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <p className="text-sm text-zinc-400">How often each driver was ahead of the other.</p>
      <ul className="mt-3 grid gap-2">
        {scored.map((p, i) => {
          const colour = p.team.colour ?? '#52525b';
          const [x, y] = p[session];
          const name = (d: OverviewDriver, ahead: boolean, side: string) => (
            <span className={`truncate text-sm ${side} ${ahead ? 'font-semibold' : 'text-zinc-400'}`}>
              <span className="hidden sm:inline md:max-xl:hidden">{surname(cards, d)}</span>
              <span className="sm:hidden md:max-xl:inline">{d.code ?? surname(cards, d)}</span>
            </span>
          );
          return (
            <li
              key={`${p.team.teamId}-${p.a.driverId}-${p.b.driverId}`}
              title={`${shortTeam(p.team.name)}: ${p.a.name} ${x}, ${p.b.name} ${y}`}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 sm:grid-cols-[6rem_minmax(0,1fr)_6rem] md:max-xl:grid-cols-[2.5rem_minmax(0,1fr)_2.5rem]"
            >
              {name(p.a, x >= y, 'text-right')}
              <span className="flex h-8 gap-0.5 leading-8 font-black tabular-nums motion-safe:animate-chart-reveal" style={{ animationDelay: `${i * 50}ms` }}>
                <span className="min-w-9 basis-0 rounded-l-md px-2.5" style={{ flexGrow: x, background: colour, color: inkOn(colour) }}>
                  {x}
                </span>
                <span className="min-w-9 basis-0 rounded-r-md px-2.5 text-right" style={{ flexGrow: y, background: `color-mix(in oklab, ${colour} 40%, #0b0b0d)` }}>
                  {y}
                </span>
              </span>
              {name(p.b, y >= x, '')}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Summary({ h, season, cards }: { h: HeadToHead; season: number; cards: DriverCard[] }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {[h.a, h.b].map(({ driver: d, points }) => {
          const card = cardOf(cards, d.driverId);
          return (
            <CountPanel key={d.driverId} label="Points" count={points} to={`/drivers/${season}/${d.driverId}`} name={d.familyName} team={f1Team(season, card?.teamId ?? null, d.familyName, card?.colour ?? null)}>
              <DriverImage season={season} driver={card} code={d.code} className="size-full" />
            </CountPanel>
          );
        })}
      </div>
      <table className="mt-3 w-full text-left text-sm">
        <caption className="sr-only">
          {season} Season, {h.a.driver.givenName} {h.a.driver.familyName} against {h.b.driver.givenName} {h.b.driver.familyName}
        </caption>
        <thead>
          <tr>
            <th scope="col" className="py-2 pr-3">Season</th>
            {[h.a.driver, h.b.driver].map((d) => (
              <th key={d.driverId} scope="col" className="w-16 pr-3 text-right">
                {short(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {STATS.map(([label, key, lowerIsBetter]) => {
            const [va, vb] = [h.a[key], h.b[key]];
            const cell = (v: number, other: number) => (
              <td className={`pr-3 text-right ${(lowerIsBetter ? v < other : v > other) ? 'font-bold text-white' : 'text-zinc-400'}`}>
                <CountUp value={v} />
              </td>
            );
            return (
              <tr key={key}>
                <th scope="row" className="py-2 pr-3 font-normal text-zinc-300">
                  {label}
                </th>
                {cell(va, vb)}
                {cell(vb, va)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function RaceByRace({ h, season }: { h: HeadToHead; season: number }) {
  if (h.rounds.length === 0) return <p className="text-zinc-400">Neither driver has raced in {season} yet.</p>;
  return (
    <section className="card min-w-0">
      <h2 className="mb-2 text-lg font-bold tracking-tight">Race by race</h2>
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            <th scope="col" className="py-2 pr-3">Race</th>
            <th scope="col" className="pr-3 text-right">{short(h.a.driver)}</th>
            <th scope="col" className="pr-3 text-right">{short(h.b.driver)}</th>
            <th scope="col" className="pl-3">Ahead</th>
          </tr>
        </thead>
        <tbody>
          {h.rounds.map((r) => {
            const winner = r.gap ? short(r.gap > 0 ? h.a.driver : h.b.driver) : null;
            return (
              <tr key={r.round}>
                <td className="py-2 pr-3">
                  <Link to={`/results/${season}/${r.round}`} title={r.raceName} className="hover:underline">
                    {r.raceName.replace(/ Grand Prix$/, '')}
                  </Link>
                </td>
                <td className="pr-3 text-right font-semibold">{r.a ?? '-'}</td>
                <td className="pr-3 text-right font-semibold">{r.b ?? '-'}</td>
                <td className="pl-3 whitespace-nowrap text-zinc-300">
                  {winner ?? '-'}
                  {winner && classified(r.a) && classified(r.b) && ` by ${Math.abs(r.gap!)}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
