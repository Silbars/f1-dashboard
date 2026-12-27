import type { TrackStatus } from '@f1/shared';
import { ArrowLeftIcon } from '@phosphor-icons/react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { WakingBanner } from '../components/Layout';
import { ErrorState } from '../components/States';
import { BattlePanel } from '../features/replay/BattlePanel';
import { ControlBar } from '../features/replay/ControlBar';
import { aeroZones } from '../features/replay/aero';
import { AERO, type Duel, NEUTRAL } from '../features/replay/drawTrack';
import { GapChart } from '../features/replay/GapChart';
import { orderOf, type Pair, pairColours, type Race, sharedLap, useDrivers, useReplayTime, useRetired, useRuns, useTiming, type View } from '../features/replay/race';
import { RacePanel } from '../features/replay/RacePanel';
import { TimingTable } from '../features/replay/TimingTable';
import { Tower } from '../features/replay/Tower';
import { TrackMap } from '../features/replay/TrackMap';
import { useReplay } from '../features/replay/useReplay';
import { clockAt } from '../lib/replay';
import { useMe } from '../lib/useMe';

const VIEWS: [View, string][] = [
  ['race', 'Race'],
  ['battle', 'Battle'],
  ['timing', 'Timing'],
];

const STATUS: Record<TrackStatus, [label: string, tone: string]> = {
  GREEN: ['Green flag', 'bg-[#12391f] text-[#7df09a]'],
  YELLOW: ['Yellow flag', 'bg-slower text-[#1c1700]'],
  'DOUBLE YELLOW': ['Double yellow flag', 'bg-slower text-[#1c1700]'],
  VSC: ['Virtual safety car', 'bg-slower text-[#1c1700]'],
  'SAFETY CAR': ['Safety car', 'bg-slower text-[#1c1700]'],
  RED: ['Red flag', 'bg-f1red text-white'],
  CHEQUERED: ['Chequered flag', 'bg-white text-carbon'],
};

export default function ReplayPage() {
  const { sessionKey } = useParams();
  const key = Number(sessionKey);
  const valid = Number.isInteger(key) && key > 0;
  if (!valid) return <Notice title="Replay">That replay does not exist.</Notice>;
  return <ReplayView key={key} sessionKey={key} />;
}

const Exit = () => (
  <Link to="/replay" aria-label="All replays" title="All replays" className="grid size-9 shrink-0 place-items-center rounded-full bg-raise transition-colors hover:bg-[#3a3a4d]">
    <ArrowLeftIcon aria-hidden size={18} weight="fill" />
  </Link>
);

/** The page before there is a race to show: loading, or what went wrong. */
function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-carbon font-f1-text">
      <header className="flex h-14 items-center gap-4.5 border-b-3 border-f1red px-5">
        <Exit />
        <h1 className="font-f1 text-[17px] font-medium">{title}</h1>
      </header>
      <WakingBanner />
      <main className="p-5">{children}</main>
    </div>
  );
}

function ReplayView({ sessionKey }: { sessionKey: number }) {
  useMe(); // a request WakingBanner can see: it knows nothing of the socket
  const r = useReplay(sessionKey);
  const { meta, track, state, board, events, buffer, error } = r;
  const drivers = useDrivers(meta);
  const { timing, laps, error: timingError, retry: retryTiming } = useTiming(meta);
  const out = useRetired(track, meta, buffer, state);
  const race = useMemo<Race | null>(() => meta && { meta, track, timing, laps, drivers, buffer, state }, [meta, track, timing, laps, drivers, buffer, state]);

  if (!race) {
    return (
      <Notice title="Replay">
        {error ? (
          <ErrorState error={new Error(error.message)} onRetry={r.retry} />
        ) : (
          <div role="status" className="grid gap-4 lg:grid-cols-[268px_minmax(0,1fr)_408px]">
            <span className="sr-only">Loading the race</span>
            <div className="h-[70dvh] rounded-lg bg-tower motion-safe:animate-pulse max-lg:order-1 max-lg:h-40" />
            <div className="h-[70dvh] rounded-lg bg-panel/60 motion-safe:animate-pulse max-lg:h-[44vh]" />
            <div className="h-[70dvh] rounded-lg bg-panel motion-safe:animate-pulse max-lg:hidden" />
          </div>
        )}
      </Notice>
    );
  }
  return (
    <Player
      race={race}
      board={board}
      events={events}
      out={out}
      buffering={r.buffering}
      problem={error ? { message: error.message, retry: r.retry } : timingError ? { message: `Sector times did not load. ${timingError.message}`, retry: () => void retryTiming() } : null}
      controls={r}
    />
  );
}

interface PlayerProps {
  race: Race;
  board: ReturnType<typeof useReplay>['board'];
  events: ReturnType<typeof useReplay>['events'];
  out: Set<number>;
  buffering: boolean;
  problem: { message: string; retry: () => void } | null;
  controls: Pick<ReturnType<typeof useReplay>, 'play' | 'pause' | 'seek' | 'setSpeed'>;
}

function Player({ race, board, events, out, buffering, problem, controls }: PlayerProps) {
  const { play, pause, seek, setSpeed } = controls;
  const { meta, state, laps, drivers } = race;
  const { durationMs: duration, meetingName, sessionType } = meta.session;
  const [view, setView] = useState<View>('race');
  const [picked, setPicked] = useState<Pair | null>(null);
  const [live, setLive] = useState(true);
  const hover = useRef<number | null>(null);
  const t = useReplayTime(state, duration, 250);
  const rows = useMemo(() => orderOf(board, out), [board, out]);
  const running = useMemo(() => rows.filter((row) => !out.has(row.n)), [rows, out]);

  // Until the viewer picks two drivers, Battle compares the first two.
  const front = rows.length > 1 ? `${rows[0]!.n},${rows[1]!.n}` : null;
  const pair = useMemo<Pair | null>(() => picked ?? (front ? (front.split(',').map(Number) as Pair) : null), [picked, front]);
  const open = view === 'battle' && pair !== null && pair.every((n) => drivers.has(n));
  const runOf = useRuns(race, open ? pair : null, pair ? sharedLap(laps, pair, t) : 0);
  const duel = useMemo<Duel | null>(() => (open ? { pair, colours: pairColours(drivers.get(pair[0])!, drivers.get(pair[1])!), runOf, live } : null), [open, pair, drivers, runOf, live]);

  const battle = (next: Pair) => {
    setPicked(next);
    setView('battle');
    setLive(true);
  };
  const show = (next: View) => {
    // The pair on screen stays the pair, whoever leads later.
    if (next === 'battle') setPicked(pair);
    setView(next);
  };
  const pick = (n: number) => {
    if (view === 'battle' && pair) {
      if (!pair.includes(n)) setPicked([pair[1], n]); // a new pick replaces the older of the two
      return;
    }
    // From the race, a driver meets the car they are chasing.
    const i = rows.findIndex((row) => row.n === n);
    const rival = rows[i - 1] ?? rows[1];
    if (rival) battle(i > 0 ? [rival.n, n] : [n, rival.n]);
  };

  const playing = state?.playing ?? false;
  const now = useCallback(() => (state ? clockAt(state, performance.now(), duration) : 0), [state, duration]);
  const skip = useCallback((ms: number) => seek(Math.min(Math.max(now() + ms, 0), duration)), [seek, now, duration]);
  const toggle = useCallback(() => {
    if (playing) return pause();
    if (now() >= duration) seek(0);
    play();
  }, [playing, pause, play, seek, now, duration]);

  // Space plays and pauses, the arrow keys skip 10 s. A focused control keeps its own keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { tagName } = e.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space' && tagName !== 'BUTTON' && tagName !== 'A') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'ArrowLeft') skip(-10_000);
      else if (e.key === 'ArrowRight') skip(10_000);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, skip]);

  const status = board && STATUS[board.status];
  const names = duel?.pair.map((n) => drivers.get(n)!.short);
  const lap = pair ? sharedLap(laps, pair, t) - (live ? 0 : 1) : 0;
  const legend: [background: string, label: string][] = [];
  if (duel && names && race.timing?.lines) {
    legend.push([duel.colours[0], `${names[0]} quicker`], [duel.colours[1], `${names[1]} quicker`], [NEUTRAL, 'Within 0.05 s']);
    if (live) legend.push([`${NEUTRAL}59`, 'Faded: last lap']);
  } else if (view === 'race' && race.track?.corners.length && aeroZones(race.meta.session).length > 0) {
    legend.push([`repeating-linear-gradient(90deg, ${AERO} 0 2px, transparent 2px 5px)`, 'Active aero zone, where the wings can open']);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-carbon pb-26 font-f1-text text-[15px]/[1.35] tabular-nums lg:grid lg:h-dvh lg:grid-cols-[196px_minmax(0,1fr)_330px] lg:grid-rows-[56px_minmax(0,1fr)_88px] lg:pb-0 xl:grid-cols-[268px_minmax(0,1fr)_408px]">
      <header className="z-20 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b-3 border-f1red bg-carbon px-3.5 pt-2.5 max-lg:sticky max-lg:top-0 lg:col-span-3 lg:flex-nowrap lg:gap-4.5 lg:px-5 lg:pt-0">
        <Exit />
        <h1 className="min-w-0 truncate font-f1 text-[17px] font-medium max-lg:flex-1 max-lg:text-[15px]">{sessionType === 'Sprint' ? `${meetingName} sprint` : meetingName}</h1>
        <div role="group" aria-label="View" className="flex gap-1 self-stretch font-f1 text-sm max-lg:order-last max-lg:h-10 max-lg:basis-full lg:ml-3">
          {VIEWS.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => show(v)}
              className={`px-4 -outline-offset-2 transition-colors max-lg:flex-1 ${view === v ? 'bg-linear-to-b from-f1red/0 to-f1red/33 font-medium' : 'text-soft hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p role="status" className="ml-auto text-[13px] text-soft">
          {buffering && 'Loading'}
        </p>
        {status && (
          <p role="status" className={`shrink-0 rounded px-3 py-1 text-sm font-bold transition-colors ${status[1]}`}>
            {status[0]}
          </p>
        )}
      </header>

      {problem && (
        <div role="alert" className="fixed inset-x-3 bottom-28 z-30 mx-auto flex w-fit max-w-xl items-center gap-4 rounded-lg bg-white px-4 py-3 text-carbon">
          <p>{problem.message}</p>
          <button type="button" onClick={problem.retry} className="shrink-0 rounded bg-carbon px-3 py-1.5 font-semibold text-white hover:bg-raise">
            Try again
          </button>
        </div>
      )}

      {view === 'timing' ? (
        <TimingTable race={race} rows={rows} out={out} />
      ) : (
        <>
          <Tower
            race={race}
            rows={rows}
            out={out}
            lap={board?.lap ?? 0}
            picked={new Map(duel ? duel.pair.map((n, i) => [n, duel.colours[i]!]) : [])}
            onPick={pick}
            className={`max-lg:order-1 ${view === 'battle' ? 'max-lg:hidden' : ''}`}
          />
          <main className="flex min-h-0 min-w-0 flex-col">
            {legend.length > 0 && (
              <p className="flex flex-wrap gap-x-4.5 gap-y-1 px-5 pt-3 text-sm text-soft max-lg:px-3.5">
                {legend.map(([background, label]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <i className="h-2 w-4.5 rounded-xs" style={{ background }} />
                    {label}
                  </span>
                ))}
              </p>
            )}
            <TrackMap race={race} rows={running} duel={duel} hover={hover} />
            {duel && race.timing?.lines && (
              <section className="flex h-49 flex-none flex-col px-5 pb-3 max-lg:px-3.5">
                <h2 className="font-f1 text-[15px] font-medium">
                  Gap around the lap
                  {lap > 1 && (
                    <span className="ml-2 font-f1-text text-sm font-normal text-soft">
                      lap {lap}, in seconds, with lap {lap - 1} in grey
                    </span>
                  )}
                </h2>
                <GapChart race={race} duel={duel} aheadFirst={rows.findIndex((row) => row.n === duel.pair[0]) < rows.findIndex((row) => row.n === duel.pair[1])} hover={hover} />
              </section>
            )}
          </main>
          <aside className="min-h-0 bg-panel max-lg:order-2 lg:overflow-y-auto">
            {duel ? <BattlePanel race={race} duel={duel} rows={rows} out={out} onPair={setPicked} onLive={setLive} /> : <RacePanel race={race} rows={running} events={events} onBattle={battle} />}
          </aside>
        </>
      )}

      <ControlBar race={race} onPlay={toggle} onSkip={skip} onSeek={seek} onSpeed={setSpeed} />
    </div>
  );
}
