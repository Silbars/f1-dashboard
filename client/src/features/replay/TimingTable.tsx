import type { BoardRow } from '@f1/shared';
import { useMemo } from 'react';
import { bestsAt, lapAt, lapTimeAt, minisAt, sectorAt } from '../../lib/battle';
import { formatLap } from '../../lib/replay';
import { Key } from './BattlePanel';
import { Minis } from './Minis';
import { type Race, tyreAge, useReplayTime } from './race';
import { Tyre } from './Tyre';

const HEADS = ['Pos', 'Driver', 'Gap', 'Interval', 'Last lap', 'Best lap', 'Sector 1', 'Sector 2', 'Sector 3', 'Tyre'];

/** The full timing screen. */
export function TimingTable({ race, rows, out }: { race: Race; rows: BoardRow[]; out: Set<number> }) {
  const t = useReplayTime(race.state, race.meta.session.durationMs, 500);
  const second = Math.floor(t / 1000) * 1000;
  const bests = useMemo(() => bestsAt(race.laps, second), [race.laps, second]);
  const tone = (time: number | null, n: number, i: number) => {
    if (time === null) return '';
    if (time <= bests.overall[i]!) return 'text-[#d58bff]';
    return time <= (bests.own.get(n)?.[i] ?? 0) ? 'text-[#5fe383]' : '';
  };

  return (
    <section aria-label="Timing screen" className="min-h-0 overflow-auto px-5 pb-1 max-lg:px-3 lg:col-span-3">
      <table className="w-full min-w-[940px] border-collapse">
        <thead>
          <tr>
            {HEADS.map((h) => (
              <th key={h} scope="col" className="sticky top-0 z-10 bg-carbon px-2 py-2.5 text-left text-[13px]! font-normal! tracking-normal! text-soft normal-case!">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody data-reorder>
          {rows.map(({ n, gap, interval, compound }, i) => {
            const d = race.drivers.get(n);
            const laps = race.laps.get(n);
            const lap = lapAt(laps, t);
            const row = laps?.find((l) => l.lap === lap);
            const last = laps?.find((l) => l.lap === lap - 1);
            const best = bests.own.get(n)?.[3] ?? Infinity;
            // The last lap of the race has no next one: its time is the last lap once it is over.
            const lastTime = lapTimeAt(row, t) ?? lapTimeAt(last, t);
            const driver = (
              <th scope="row" className="px-2 text-left font-normal">
                <span className="mr-2 inline-block h-[15px] w-1 align-[-2px]" style={{ background: d?.colour }} />
                <b className="font-f1 font-medium">{d?.code ?? n}</b> <span className="text-soft">{d?.short}</span>
              </th>
            );
            if (out.has(n))
              return (
                <tr key={n} className="h-[27px] opacity-70 even:bg-[#1a1a25] max-lg:h-9">
                  <td />
                  {driver}
                  <td colSpan={8} className="px-2">
                    Out
                  </td>
                </tr>
              );
            return (
              <tr key={n} className="h-[27px] text-[15px] whitespace-nowrap even:bg-[#1a1a25] max-lg:h-9 lg:h-[max(27px,calc((100dvh-240px)/22))] [&>td]:px-2">
                <td className="font-f1">{i + 1}</td>
                {driver}
                <td>{i === 0 ? 'Leader' : (gap ?? '-')}</td>
                <td>{i === 0 ? '-' : (interval ?? '-')}</td>
                <td className={tone(lastTime, n, 3)}>{lastTime ? formatLap(lastTime) : '-'}</td>
                <td className={best === bests.overall[3] ? 'text-[#d58bff]' : ''}>{Number.isFinite(best) ? formatLap(best) : '-'}</td>
                {[0, 1, 2].map((s) => {
                  const now = sectorAt(row, s, t).done;
                  const shown = now ?? sectorAt(last, s, t).done;
                  return (
                    <td key={s}>
                      <span className="grid min-w-[130px] grid-cols-[52px_1fr] items-center gap-2">
                        <span className={now === null ? 'text-soft' : tone(now, n, s)}>{shown?.toFixed(3) ?? '-'}</span>
                        {race.timing && <Minis minis={minisAt(row, s, race.timing, t)} />}
                      </span>
                    </td>
                  );
                })}
                <td>
                  <span className="flex items-center gap-1.5">
                    <Tyre compound={compound} /> {tyreAge(race, n, t)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="sticky left-0 mt-2 [&>p]:px-2">
        <Key />
      </div>
    </section>
  );
}
