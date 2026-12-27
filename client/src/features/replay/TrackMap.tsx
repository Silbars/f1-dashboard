import type { BoardRow } from '@f1/shared';
import { useReducedMotion } from 'motion/react';
import { type MutableRefObject, useRef } from 'react';
import { clockAt } from '../../lib/replay';
import { drawBattle, drawRace, type Duel, layoutMap, type MapLayout, type NameSlots } from './drawTrack';
import type { Race } from './race';
import { useCanvas } from './useCanvas';

interface Props {
  race: Race;
  rows: BoardRow[]; // the running order, without cars that are out
  duel: Duel | null; // set in the Battle view
  hover: MutableRefObject<number | null>; // the point of the lap under the pointer in the gap chart
}

export function TrackMap({ race, rows, duel, hover }: Props) {
  const still = useReducedMotion() ?? false;
  const slots = useRef<NameSlots>(new Map());
  const layout = useRef<{ key: string; map: MapLayout } | null>(null);
  const { meta, timing, state } = race;

  const ref = useCanvas((c, w, h) => {
    if (meta.outline.length < 2) return;
    const key = [meta.session.sessionKey, timing?.lines, race.track !== null, w, h].join();
    if (layout.current?.key !== key) layout.current = { key, map: layoutMap(race, w, h) };
    const scene = { race, rows, t: state ? clockAt(state, performance.now(), meta.session.durationMs) : 0 };
    if (duel) drawBattle(c, layout.current.map, scene, duel, hover.current);
    else drawRace(c, layout.current.map, scene, slots.current, still);
  });

  const label = duel
    ? 'Circuit map with every car, coloured by which of the two drivers was quicker in each section'
    : 'Circuit map with every car, turn numbers, sectors, active aero zones, the pit lane, the start line and the direction of travel';
  return <canvas ref={ref} role="img" aria-label={label} className="block h-[min(44vh,88vw)] w-full flex-none lg:h-0 lg:min-h-0 lg:flex-1" />;
}
