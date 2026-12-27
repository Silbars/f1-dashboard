import type { ReplayCorner, ReplaySessionSummary } from '@f1/shared';
import { alongOutline } from '../../lib/replay';

/**
 * Straight Mode zones, where the front and rear wings may open, as [start, end] in turns: 3.25 is a quarter of the way
 * from turn 3 to turn 4. Starts are read off Formula 1's 2026 circuit maps, which are not to scale; each zone ends
 * where the race's fastest lap braked.
 * shortcut: typed in by hand because no data feed has them; add a line when a new race is stored, or it shows none.
 */
const ZONES: Record<string, [from: number, to: number][]> = {
  '2026 Las Vegas Grand Prix': [[4.08, 4.85], [12.18, 13.87], [16.08, 16.79]],
  '2026 Qatar Grand Prix': [[16.12, 16.85], [3.25, 3.76], [10.36, 11.57], [15.2, 15.82]],
  '2026 Abu Dhabi Grand Prix': [[16.16, 16.82], [3.57, 4.68], [5.11, 5.89], [8.02, 8.77]],
};

export const aeroZones = (s: ReplaySessionSummary) => ZONES[`${new Date(s.startsAt).getUTCFullYear()} ${s.meetingName}`] ?? [];

/** Turns a zone into fractions of a lap; one that crosses the start line ends above 1. */
export function zonesOnLap(zones: [number, number][], corners: ReplayCorner[], outline: [number, number][]): [number, number][] {
  if (corners.length === 0) return [];
  const STEPS = 2000;
  const at = alongOutline(outline);
  const lap = Array.from({ length: STEPS }, (_, i) => at(i / STEPS));
  const turns = corners.map(({ x, y }) => {
    const off = lap.map(([u, v]) => Math.hypot(u - x, v - y));
    return off.indexOf(Math.min(...off)) / STEPS;
  });
  const place = (turn: number) => {
    const i = Math.floor(turn);
    const a = turns[i - 1]!;
    const b = turns[i % turns.length]!;
    return a + (b < a ? b + 1 - a : b - a) * (turn - i);
  };
  return zones.map(([from, to]) => {
    const [a, b] = [place(from), place(to)];
    return [a, b < a ? b + 1 : b];
  });
}

/** 1 when the outside of the track is on the driver's left, -1 when it is on their right (y runs down the screen). */
export function outsideOf(line: [number, number][]): 1 | -1 {
  const area = line.reduce((sum, [x, y], i) => {
    const [u, v] = line[(i + 1) % line.length]!;
    return sum + x * v - u * y;
  }, 0);
  return area >= 0 ? 1 : -1;
}

/** A line `off` away from a stretch of the lap: outside the track, or inside where another part of it leaves no room. */
export function besideTrack(at: (p: number) => [number, number], line: [number, number][], [from, to]: [number, number], off: number): [number, number][] {
  const beside = (side: number) =>
    Array.from({ length: 61 }, (_, i): [number, number] => {
      const p = from + ((to - from) * i) / 60;
      const [[x, y], [u, v], [u2, v2]] = [at(p), at(p - 0.003), at(p + 0.003)];
      const k = (side * off) / (Math.hypot(u2 - u, v2 - v) || 1);
      return [x + (v2 - v) * k, y - (u2 - u) * k];
    });
  const room = (path: [number, number][]) => Math.min(...path.flatMap(([x, y]) => line.map(([u, v]) => Math.hypot(u - x, v - y))));
  const side = outsideOf(line);
  const [outside, inside] = [beside(side), beside(-side)];
  return room(outside) >= off * 0.8 || room(outside) >= room(inside) ? outside : inside;
}
