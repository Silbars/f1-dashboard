import type { TrackStatus } from '@f1/shared';
import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, PauseIcon, PlayIcon } from '@phosphor-icons/react';
import { useMemo, useRef } from 'react';
import { formatClock, SPEEDS } from '../../lib/replay';
import { type Race, useReplayTime } from './race';

interface Props {
  race: Race;
  onPlay: () => void;
  onSkip: (ms: number) => void;
  onSeek: (t: number) => void;
  onSpeed: (x: number) => void;
}

const MARK: Partial<Record<TrackStatus, [label: string, colour: string]>> = {
  'SAFETY CAR': ['Safety car', 'bg-slower'],
  VSC: ['Virtual safety car', 'bg-slower'],
  RED: ['Red flag', 'bg-[#ff5a52]'],
};

/** Play, skip, scrub and speed. The bar marks a safety car only once the viewer has got to it. */
export function ControlBar({ race, onPlay, onSkip, onSeek, onSpeed }: Props) {
  const { durationMs, totalLaps } = race.meta.session;
  const t = useReplayTime(race.state, durationMs, 250);
  const reached = useRef(0);
  reached.current = Math.max(reached.current, t);
  const playing = race.state?.playing ?? false;
  const at = (ms: number) => `${(ms / durationMs) * 100}%`;

  const lapMarks = useMemo(() => {
    const starts = new Map<number, number>(); // when the leader began each lap
    for (const rows of race.laps.values()) for (const l of rows) starts.set(l.lap, Math.min(starts.get(l.lap) ?? Infinity, l.t));
    const every = totalLaps >= 40 ? 10 : 5;
    return [...starts].filter(([lap]) => lap === 1 || lap % every === 0).sort(([a], [b]) => a - b);
  }, [race.laps, totalLaps]);

  const round = 'grid size-10 place-items-center rounded-full transition-[background-color,scale] hover:bg-raise active:scale-95 max-lg:size-9';
  return (
    <footer className="z-20 flex items-center gap-x-2.5 bg-tower px-3.5 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:flex-wrap lg:col-span-3 lg:gap-5 lg:px-5 lg:py-0">
      <div className="flex items-center gap-2.5">
        <button type="button" aria-label="Back 10 seconds" onClick={() => onSkip(-10_000)} className={round}>
          <ArrowCounterClockwiseIcon aria-hidden size={22} weight="fill" />
        </button>
        <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={onPlay} className="grid size-13 place-items-center rounded-full bg-f1red transition-[background-color,scale] hover:bg-[#f01a14] active:scale-95 max-lg:size-11">
          {playing ? <PauseIcon aria-hidden size={24} weight="fill" /> : <PlayIcon aria-hidden size={24} weight="fill" />}
        </button>
        <button type="button" aria-label="Forward 10 seconds" onClick={() => onSkip(10_000)} className={round}>
          <ArrowClockwiseIcon aria-hidden size={22} weight="fill" />
        </button>
      </div>
      <span className="min-w-[62px] text-[15px] max-lg:-order-2">{formatClock(t)}</span>
      <div className="relative h-13 flex-1 max-lg:-order-1 max-lg:h-11 max-lg:basis-3/5">
        <input
          type="range"
          aria-label="Position in the race"
          aria-valuetext={formatClock(t)}
          min={0}
          max={durationMs}
          step={1000}
          value={Math.round(t)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
        />
        <div className="absolute inset-x-0 top-[21px] h-1.5 overflow-hidden rounded-full bg-rule">
          <span className="absolute inset-y-0 left-0 bg-f1red" style={{ width: at(t) }} />
          {race.timing?.safetyCars.map((s) => s.from <= reached.current && <span key={s.from} className={`absolute inset-y-0 ${MARK[s.status]?.[1]}`} style={{ left: at(s.from), width: at(Math.min(s.to, reached.current) - s.from) }} />)}
        </div>
        <span className="absolute top-[15px] -ml-[9px] size-[18px] rounded-full bg-white outline-offset-3 peer-focus-visible:outline-2 peer-focus-visible:outline-white" style={{ left: at(t) }} />
        {race.timing?.safetyCars.map((s) => {
          if (s.from > reached.current) return null;
          return (
            <span key={s.from} className="absolute -top-px -translate-x-1/2 text-xs whitespace-nowrap text-slower max-lg:hidden" style={{ left: at((s.from + Math.min(s.to, reached.current)) / 2) }}>
              {MARK[s.status]?.[0]}
            </span>
          );
        })}
        {lapMarks.map(([lap, start]) => (
          <span key={lap} className="absolute top-9 -translate-x-1/2 text-xs whitespace-nowrap text-soft first-of-type:translate-x-0 max-lg:hidden" style={{ left: at(start) }}>
            Lap {lap}
          </span>
        ))}
      </div>
      <div role="group" aria-label="Playback speed" className="flex rounded-md bg-raise p-[3px] max-lg:ml-auto">
        {SPEEDS.map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={race.state?.speed === x}
            onClick={() => onSpeed(x)}
            className={`rounded px-2.5 py-1.5 text-sm transition-colors max-lg:h-9 max-lg:min-w-9 max-lg:px-1.5 ${race.state?.speed === x ? 'bg-white font-bold text-carbon' : 'text-soft hover:text-white'}`}
          >
            {x}×
          </button>
        ))}
      </div>
    </footer>
  );
}
