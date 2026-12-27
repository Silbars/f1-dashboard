import type { BoardRow, ReplayEvent } from '@f1/shared';
import { Disclaimer } from '../../components/Layout';
import { formatClock, secondsOf } from '../../lib/replay';
import { inkFor, type Pair, type Race } from './race';

const NEAR_S = 2.6; // a gap that can turn into a fight

/** Beside the map in the Race view: who is close to whom, and what race control says. */
export function RacePanel({ race, rows, events, onBattle }: { race: Race; rows: BoardRow[]; events: ReplayEvent[]; onBattle: (pair: Pair) => void }) {
  const close = rows
    .flatMap((row, i) => {
      const gap = secondsOf(row.interval);
      const ahead = rows[i - 1];
      return ahead && gap !== null && gap > 0 && gap < NEAR_S ? [{ ahead: ahead.n, behind: row.n, place: i, gap, was: secondsOf(row.before[1]) }] : [];
    })
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 5);
  const feed = events.filter((e) => e.flag !== 'BLUE');

  const chip = (n: number) => {
    const d = race.drivers.get(n);
    return (
      <b className="rounded px-2 py-0.5 font-f1 text-[13px] font-medium" style={{ background: d?.team.colour, color: d && inkFor(d.team.colour) }}>
        {d?.code ?? n}
      </b>
    );
  };

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4.5 lg:h-full">
      <h2 className="font-f1 text-[15px] font-medium">Closest battles</h2>
      {close.length === 0 && <p className="text-sm text-soft">Nobody is within {NEAR_S} seconds of the car ahead.</p>}
      <ul className="grid gap-2">
        {close.map(({ ahead, behind, place, gap, was }) => {
          const change = was === null ? 0 : gap - was;
          return (
            <li key={behind}>
              <button type="button" onClick={() => onBattle([ahead, behind])} className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 rounded-lg bg-raise px-3.5 py-2.5 text-left transition-colors hover:bg-[#3a3a4d]">
                <span className="flex gap-1.5">
                  {chip(ahead)}
                  {chip(behind)}
                </span>
                <span className="text-sm text-soft">
                  {Math.abs(change) < 0.05 ? 'Steady' : change < 0 ? 'Closing' : 'Growing'}, for P{place}
                </span>
                <span className="font-f1 text-[17px] font-medium">{gap.toFixed(1)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <h2 id="race-control" className="mt-3.5 font-f1 text-[15px] font-medium">
        Race control
      </h2>
      {feed.length === 0 && <p className="text-sm text-soft">No messages yet.</p>}
      {/* About six messages show; the rest scroll. Focusable so the arrow keys can scroll it. */}
      <div role="region" aria-labelledby="race-control" tabIndex={0} className="-mr-4 max-h-96 min-h-40 overflow-y-auto pr-4 lg:max-h-none lg:flex-1">
        <ol className="grid gap-2.5 text-sm">
          {feed.map((e, i) => (
            // Counted from the oldest, so a new message on top does not move what someone has scrolled to.
            <li key={feed.length - i} className="grid grid-cols-[58px_1fr]">
              <time className="text-soft">{formatClock(e.t)}</time>
              <span>{e.message}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="pt-2 [&_footer]:p-0 [&_footer]:pb-4 [&_footer]:text-left [&_footer]:text-soft">
        <Disclaimer />
      </div>
    </div>
  );
}
