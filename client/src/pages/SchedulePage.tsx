import type { DriverCard, OverviewPerson, Race, SeasonOverview } from '@f1/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CircuitThumb } from '../components/CircuitThumb';
import { ACCENT, Avatar, NEUTRAL, Surface, tint } from '../components/F1Card';
import { Flag } from '../components/Flag';
import { Reveal } from '../components/motion/Reveal';
import { SeasonSelect } from '../components/SeasonSelect';
import { PageHeader, QueryState } from '../components/States';
import { dayRange, SESSION_LABEL, sessionWhen } from '../lib/format';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

// Mapbox GL is large, so it loads only on this page, and only when a public token is configured (VITE_MAPBOX_TOKEN in the root .env).
const ScheduleMap = lazy(() => import('../components/ScheduleMap'));
const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

type Status = 'Next' | 'Completed' | 'Upcoming';

const pillClass: Record<Status, string> = {
  Next: 'bg-accent text-accent-ink',
  Completed: 'bg-zinc-800 text-zinc-300',
  Upcoming: 'ring-1 ring-inset ring-zinc-600 text-zinc-200',
};

function Tags({ race, status }: { race: Race; status: Status }) {
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
      <span className="tabular-nums text-zinc-300">Round {race.round}</span>
      <span className={`rounded-full px-2 py-0.5 ${pillClass[status]}`}>{status}</span>
      {race.sessions.some((s) => s.type === 'sprint') && <span className="rounded-full bg-accent-2/15 px-2 py-0.5 text-accent-2">Sprint</span>}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-400">{label}</dt>
      <dd className="text-sm leading-tight font-semibold">{children}</dd>
    </div>
  );
}

function RaceDetails({ race, status, season }: { race: Race; status: Status; season: number }) {
  const overview = useApi<SeasonOverview>(`/seasons/${season}/overview`);
  const cards = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  const person = (p: OverviewPerson) => (
    <span className="flex items-center gap-2">
      <Avatar season={season} driver={cards.data?.data.find((c) => c.driverId === p.driverId)} code={p.code} colour={p.colour} />
      {p.name}
    </span>
  );
  const result = overview.data?.data.rounds.find((r) => r.round === race.round);
  const begun = race.sessions[0] !== undefined && Date.parse(race.sessions[0].startsAt) < Date.now();
  return (
    <section
      aria-label="Race details"
      className="rounded-xl bg-zinc-950 ring-1 ring-white/10 xl:absolute xl:top-4 xl:left-4 xl:max-h-[calc(100%-15rem)] xl:w-80 xl:overflow-y-auto xl:bg-zinc-950/90 xl:backdrop-blur"
    >
      <div key={race.round} className="grid gap-x-8 gap-y-4 p-4 motion-safe:animate-rise md:grid-cols-2 xl:grid-cols-1">
        <div>
          <Tags race={race} status={status} />
          <h2 className="mt-3 flex items-center gap-3 text-xl leading-tight font-black tracking-tight">
            <Flag country={race.circuit.country} className="h-6 w-9" />
            {race.name}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">{race.circuit.name}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-zinc-900 p-3">
            <Fact label="Weekend">{dayRange(race)}</Fact>
            <Fact label="Location">{race.circuit.locality}</Fact>
            {result?.winner && <Fact label="Winner">{person(result.winner)}</Fact>}
            {result?.poleman && <Fact label="Pole">{person(result.poleman)}</Fact>}
          </dl>
          {begun && (
            <Link
              to={`/results/${season}/${race.round}`}
              className="mt-3 block rounded-lg bg-accent px-3 py-2 text-center text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hi"
            >
              Full results
            </Link>
          )}
        </div>
        <div>
          <h3 className="text-sm font-bold">
            Sessions <span className="font-normal text-zinc-400">in your time</span>
          </h3>
          <ul className="mt-2 text-sm">
            {race.sessions.map((s) => {
              const { day, time } = sessionWhen(s.startsAt);
              return (
                <li key={s.type} className={`flex gap-3 rounded-md px-2 py-1 ${s.type === 'race' ? 'bg-accent/20 font-semibold' : 'text-zinc-300'}`}>
                  <span className="flex-1">{SESSION_LABEL[s.type]}</span>
                  <time dateTime={s.startsAt} className="flex gap-3 tabular-nums">
                    {day}
                    {time && <span className="w-16 text-right">{time}</span>}
                  </time>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

const arrow = 'grid size-9 place-items-center rounded-full bg-zinc-900 ring-1 ring-white/15 transition-colors hover:bg-zinc-800 disabled:opacity-40';

function Calendar({ races, season }: { races: Race[]; season: number }) {
  // null until the viewer picks a race; the map shows the whole calendar until then.
  const [picked, setPicked] = useState<number | null>(null);
  const row = useRef<HTMLOListElement>(null);

  const isPast = (r: Race) => {
    const start = r.sessions.find((s) => s.type === 'race')?.startsAt;
    return start !== undefined && Date.parse(start) < Date.now();
  };
  const nextRound = races.find((r) => !isPast(r))?.round;
  const statusOf = (r: Race): Status => (isPast(r) ? 'Completed' : r.round === nextRound ? 'Next' : 'Upcoming');
  const at = Math.max(0, races.findIndex((r) => r.round === (picked ?? nextRound)));
  const race = races[at]!;

  // Slides the chosen card to the middle of the row, without moving the page.
  useEffect(() => {
    const list = row.current!;
    const card = list.children[at] as HTMLElement;
    list.scrollTo({ left: card.offsetLeft - (list.clientWidth - card.clientWidth) / 2 });
  }, [at]);

  return (
    <div className="relative isolate grid gap-4 xl:h-[calc(100dvh-5.5rem)] xl:min-h-[40rem]">
      <div className="h-72 overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-white/10 sm:h-[26rem] xl:absolute xl:inset-0 xl:h-auto">
        {MAPBOX_TOKEN ? (
          <Suspense fallback={<div className="h-full animate-pulse bg-zinc-900" />}>
            <ScheduleMap races={races} nextRound={nextRound} current={race.round} zoomed={picked !== null} onPick={setPicked} token={MAPBOX_TOKEN} />
          </Suspense>
        ) : (
          race.circuit.outline && (
            <motion.div key={race.round} initial="hidden" animate="shown" className="grid h-full place-items-center p-8 xl:pb-56 xl:pl-96">
              <CircuitThumb outline={race.circuit.outline} next className="h-full max-h-96 w-full text-zinc-200" />
            </motion.div>
          )
        )}
      </div>

      <div className="min-w-0 xl:absolute xl:inset-x-0 xl:bottom-9">
        <div className="mb-2 flex items-center gap-2 xl:px-4">
          <button type="button" aria-label="Previous race" disabled={at === 0} onClick={() => setPicked(races[at - 1]!.round)} className={arrow}>
            <ChevronLeft size={18} strokeWidth={1.75} aria-hidden />
          </button>
          <button type="button" aria-label="Next race" disabled={at === races.length - 1} onClick={() => setPicked(races[at + 1]!.round)} className={arrow}>
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden />
          </button>
          {MAPBOX_TOKEN && picked !== null && (
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="h-9 rounded-full bg-zinc-900 px-4 text-sm font-medium ring-1 ring-white/15 transition-colors hover:bg-zinc-800 motion-safe:animate-pop"
            >
              Whole calendar
            </button>
          )}
        </div>
        {/* relative: the cards' offsetLeft is measured from this list. */}
        <ol ref={row} className="relative -mx-4 flex gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] motion-safe:scroll-smooth xl:mx-0">
          {races.map((r, i) => {
            const status = statusOf(r);
            return (
              <Reveal key={r.round} index={i} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={i === at}
                  onClick={() => setPicked(r.round)}
                  className="group relative isolate flex h-32 w-80 flex-col justify-between overflow-hidden rounded-lg p-4 text-left text-white"
                  style={tint(i === at ? ACCENT : NEUTRAL)}
                >
                  <Surface />
                  <Tags race={r} status={status} />
                  <span className="flex w-full items-end justify-between gap-3">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-f1 text-lg leading-tight font-medium group-hover:underline">
                        <Flag country={r.circuit.country} className="h-4 w-[26px]" />
                        <span className="truncate">{r.circuit.country}</span>
                      </span>
                      <span className="mt-1 block truncate font-f1-text text-sm text-zinc-200">{r.circuit.locality}</span>
                      <span className="block font-f1-text text-sm text-zinc-200">{dayRange(r)}</span>
                    </span>
                    {r.circuit.outline && (
                      <CircuitThumb
                        outline={r.circuit.outline}
                        next={status === 'Next'}
                        className={`h-16 w-24 shrink-0 [&_circle]:[r:10px] [&_path]:stroke-5 ${status === 'Completed' && i !== at ? 'text-zinc-400' : 'text-white'}`}
                      />
                    )}
                  </span>
                </button>
              </Reveal>
            );
          })}
        </ol>
      </div>

      <RaceDetails race={race} status={statusOf(race)} season={season} />
    </div>
  );
}

export default function SchedulePage() {
  const [season, setSeason] = useSeason();
  const q = useApi<Race[]>(`/seasons/${season}/schedule`);
  return (
    <section>
      <PageHeader title={`${season} schedule`}>
        <SeasonSelect value={season} onChange={setSeason} />
      </PageHeader>
      <QueryState q={q}>
        {(races) =>
          races.length === 0 ? <p className="text-zinc-400">No races published for {season} yet.</p> : <Calendar key={season} races={races} season={season} />
        }
      </QueryState>
    </section>
  );
}
