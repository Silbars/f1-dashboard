import type { BoardRow } from '@f1/shared';
import { CaretDownIcon } from '@phosphor-icons/react';
import type { CSSProperties } from 'react';
import { lapTimeAt, minisAt, sectorAt, sectorSummary } from '../../lib/battle';
import { formatLap, secondsOf, speedAt } from '../../lib/replay';
import type { Duel } from './drawTrack';
import { Minis } from './Minis';
import { type Pair, type Race, sharedLap, tyreAge, useReplayTime } from './race';
import { Tyre } from './Tyre';

interface Props {
  race: Race;
  duel: Duel;
  rows: BoardRow[];
  out: Set<number>;
  onPair: (pair: Pair) => void;
  onLive: (live: boolean) => void;
}

const TRAPS = [
  ['Main straight, km/h', 2],
  ['End of sector 1', 0],
  ['End of sector 2', 1],
] as const;

/** How much quicker one side was: a bar pulling towards them. */
function Pull({ a, b, max }: { a: number | null; b: number | null; max: number }) {
  const diff = a === null || b === null ? null : a - b;
  const width = diff === null ? 0 : Math.min(1, Math.abs(diff) / max) * 34;
  const first = diff !== null && diff < 0;
  return (
    <div className="relative mt-[3px] mb-1.5 h-[18px]">
      <span className="absolute inset-y-0 left-1/2 -ml-px w-0.5 bg-[#6a6a80]" />
      {diff !== null && Math.abs(diff) >= 0.0005 && (
        <>
          <span
            className={`absolute top-1 h-2.5 ${first ? 'right-[calc(50%+2px)] rounded-l bg-(--a)' : 'left-[calc(50%+2px)] rounded-r bg-(--b)'}`}
            style={{ width: `${width}%` }}
          />
          <span className="absolute -top-px text-sm/5 font-semibold" style={{ [first ? 'right' : 'left']: `calc(${50 + width}% + 9px)` }}>
            -{Math.abs(diff).toFixed(3)}
          </span>
        </>
      )}
    </div>
  );
}

function Time({ text, state }: { text: string; state: 'won' | 'lost' | 'running' }) {
  return <span className={`font-f1 text-[19px] last:text-right ${state === 'won' ? 'font-medium text-white' : state === 'running' ? 'text-white/70' : 'text-soft'}`}>{text}</span>;
}

/** The two drivers side by side: gap, live speed, and every sector of the lap. */
export function BattlePanel({ race, duel, rows, out, onPair, onLive }: Props) {
  const t = useReplayTime(race.state, race.meta.session.durationMs, 100);
  const { pair, colours, live } = duel;
  const lap = sharedLap(race.laps, pair, t);
  const shown = live ? lap : lap - 1;
  const drivers = pair.map((n) => race.drivers.get(n)!);
  const board = pair.map((n) => rows.find((r) => r.n === n));
  const lapRow = (number: number) => pair.map((n) => race.laps.get(n)?.find((l) => l.lap === number));
  const [rowA, rowB] = lapRow(shown);
  const [lastA, lastB] = lapRow(lap - 1);

  const between = (gaps: (string | null)[]) => {
    const [a, b] = gaps.map((g, i) => (board[i]?.position === 1 ? 0 : secondsOf(g)));
    return a == null || b == null ? null : Math.abs(a - b);
  };
  const gap = between(board.map((r) => r?.gap ?? null));
  const was = between(board.map((r) => r?.before[0] ?? null));
  const anyOut = pair.some((n) => out.has(n));
  const trend = gap === null || was === null || anyOut ? '' : Math.abs(gap - was) < 0.05 ? 'Gap steady' : `${gap < was ? 'Closing' : 'Growing'}, was ${was.toFixed(1)}`;
  const summary = lastA && lastB && lapTimeAt(lastA, t) && lapTimeAt(lastB, t) ? sectorSummary(lastA.sectors, lastB.sectors, drivers[0]!.short, drivers[1]!.short) : null;
  const options = [...race.drivers.values()].sort((a, b) => a.short.localeCompare(b.short));
  const speeds = pair.map((n) => (out.has(n) ? null : speedAt(race.buffer.current.get(n) ?? [], t)));

  return (
    <div style={{ '--a': colours[0], '--b': colours[1] } as CSSProperties}>
      <div className="relative grid h-49 grid-cols-2">
        {drivers.map((d, i) => {
          const second = i === 1;
          const other = pair[1 - i]!;
          const place = rows.findIndex((r) => r.n === d.n) + 1;
          const age = tyreAge(race, d.n, t);
          const compound = board[i]?.compound ?? null;
          return (
            <div
              key={i}
              className={`relative isolate flex flex-col overflow-hidden px-3.5 py-3 after:absolute after:inset-x-0 after:bottom-0 after:-z-10 after:h-24 after:bg-linear-to-b after:from-transparent after:to-black/70 after:to-75% ${second ? 'items-end text-right' : ''}`}
              style={{ background: `linear-gradient(${second ? 200 : 160}deg, ${d.team.colour}, ${d.team.dark})` }}
            >
              {d.photo && <img key={d.n} src={d.photo} alt="" width={250} className="absolute top-4 left-1/2 -z-10 w-[250px] max-w-none -translate-x-1/2" />}
              <span className="font-f1 text-[26px]/none font-medium [text-shadow:0_1px_8px_#0008]">{out.has(d.n) ? 'Out' : place > 0 ? `P${place}` : ''}</span>
              <label className="group relative mt-auto flex items-center gap-1">
                <span className="sr-only">{second ? 'Second driver' : 'First driver'}</span>
                <select
                  value={d.n}
                  onChange={(e) => onPair(second ? [other, Number(e.target.value)] : [Number(e.target.value), other])}
                  className={`max-w-[170px] cursor-pointer appearance-none truncate bg-transparent py-1 font-f1 text-[17px] font-medium field-sizing-content group-hover:underline lg:max-xl:max-w-[130px] lg:max-xl:text-[15px] ${second ? 'text-right [text-align-last:right]' : ''}`}
                >
                  {options.map((o) => (
                    <option key={o.n} value={o.n} disabled={o.n === other} className="bg-panel font-sans text-[15px] text-white disabled:text-white/40">
                      {o.short}
                    </option>
                  ))}
                </select>
                <CaretDownIcon aria-hidden size={13} weight="fill" className="pointer-events-none shrink-0" />
              </label>
              <span className="flex min-h-5 items-center gap-1.5 text-sm">
                <Tyre compound={compound} />
                {compound && age !== null && (
                  <span className="capitalize">
                    {compound.toLowerCase()}, <span className="lowercase">{age === 1 ? '1 lap' : `${age} laps`}</span>
                  </span>
                )}
              </span>
            </div>
          );
        })}
        <p className="absolute top-0 left-1/2 z-10 min-w-26 -translate-x-1/2 rounded-b-[10px] bg-carbon px-3.5 pt-2 pb-2.5 text-center">
          <span className="block font-f1 text-[22px]/[1.1] font-medium">{anyOut ? 'Out' : gap === null ? (rows.length > 0 && lap > 1 ? 'Lapped' : '-') : gap.toFixed(3)}</span>
          <span className="block min-h-4.5 text-[13px] text-soft">{trend}</span>
        </p>
      </div>

      <p className="grid grid-cols-[1fr_auto_1fr] items-center bg-tower px-4 pt-2 pb-1.5">
        <span className="font-f1 text-[28px]/[1.1] font-medium">{speeds[0] ?? '-'}</span>
        <span className="text-sm text-soft">Live speed, km/h</span>
        <span className="text-right font-f1 text-[28px]/[1.1] font-medium">{speeds[1] ?? '-'}</span>
      </p>

      {race.timing && !race.timing.lines ? (
        <p className="p-4">This race was stored without sector times, so there are no laps to compare.</p>
      ) : (
        <>
          <div role="group" aria-label="Lap to compare" className="flex gap-1 px-4 pt-3">
            {[true, false].map((x) => (
              <button
                key={String(x)}
                type="button"
                aria-pressed={live === x}
                onClick={() => onLive(x)}
                className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${live === x ? 'bg-white text-carbon' : 'bg-raise text-soft hover:text-white'}`}
              >
                {x ? `${anyOut ? 'Lap' : 'Live, lap'} ${Math.max(lap, 1)}` : lap > 1 ? `Lap ${lap - 1}` : 'Last lap'}
              </button>
            ))}
          </div>
          {summary && (
            <p className="px-4 pt-2.5 text-[15px] text-balance">
              Lap {lap - 1}: {summary}.
            </p>
          )}
          <div className="divide-y divide-rule">
            {[0, 1, 2].map((i) => {
              const [a, b] = [sectorAt(rowA, i, t), sectorAt(rowB, i, t)];
              const show = (me: typeof a, other: typeof a) =>
                me.done !== null ? (
                  <Time text={me.done.toFixed(3)} state={other.done !== null && me.done < other.done ? 'won' : 'lost'} />
                ) : (
                  // Someone parked or in the pits for minutes is no longer setting a sector time.
                  <Time text={me.running === null || me.running > 99 ? '-' : me.running.toFixed(1)} state="running" />
                );
              return (
                <div key={i} className="px-4 pt-1.5 pb-2.5">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-baseline">
                    {show(a, b)}
                    <span className="text-sm text-soft">Sector {i + 1}</span>
                    {show(b, a)}
                  </div>
                  <Pull a={a.done} b={b.done} max={0.4} />
                  {race.timing && (
                    <div className="grid grid-cols-2 gap-5.5">
                      <Minis minis={minisAt(rowA, i, race.timing, t)} />
                      <Minis minis={minisAt(rowB, i, race.timing, t)} />
                    </div>
                  )}
                </div>
              );
            })}
            <LapRow a={lapTimeAt(rowA, t)} b={lapTimeAt(rowB, t)} lap={Math.max(shown, 1)} />
          </div>
          <div className="grid gap-[3px] border-t border-rule px-4 py-2">
            {TRAPS.map(([label, i]) => {
              const [a, b] = [lastA?.speeds[i] ?? null, lastB?.speeds[i] ?? null].map((v, k) => (lapTimeAt([lastA, lastB][k], t) ? v : null)) as [number | null, number | null];
              const strong = (me: number | null, other: number | null) => (me !== null && other !== null && me > other ? 'font-medium text-white' : 'text-soft');
              return (
                <p key={label} className="grid grid-cols-[1fr_auto_1fr]">
                  <span className={`font-f1 ${strong(a, b)}`}>{a ?? '-'}</span>
                  <span className="text-soft">{label}</span>
                  <span className={`text-right font-f1 ${strong(b, a)}`}>{b ?? '-'}</span>
                </p>
              );
            })}
          </div>
          <Key />
        </>
      )}
    </div>
  );
}

function LapRow({ a, b, lap }: { a: number | null; b: number | null; lap: number }) {
  const won = (me: number | null, other: number | null) => (me !== null && other !== null && me < other ? 'won' : 'lost');
  return (
    <div className="px-4 pt-1.5 pb-1">
      <div className="grid grid-cols-[1fr_auto_1fr] items-baseline">
        <Time text={a === null ? '-' : formatLap(a)} state={won(a, b)} />
        <span className="text-sm text-soft">Lap {lap}</span>
        <Time text={b === null ? '-' : formatLap(b)} state={won(b, a)} />
      </div>
      <Pull a={a} b={b} max={0.8} />
    </div>
  );
}

/** What the timing colours mean. */
export function Key() {
  return (
    <p className="flex flex-wrap gap-x-3.5 gap-y-1 px-4 pb-3 text-[13px] text-soft">
      {[
        ['bg-fastest', 'Fastest of anyone'],
        ['bg-personal', 'Personal best'],
        ['bg-slower', 'No improvement'],
      ].map(([colour, label]) => (
        <span key={label} className="flex items-center gap-1.5">
          <i className={`h-1.5 w-3.5 rounded-[1px] ${colour}`} />
          {label}
        </span>
      ))}
    </p>
  );
}
