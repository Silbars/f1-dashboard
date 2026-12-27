import type { ReplayLap, ReplayLapTrace, ReplayTiming } from '@f1/shared';

/** Seconds. Less than this between two drivers in a section is closer than the GPS can tell apart. */
export const CLOSE = 0.05;

type Three<T> = [T, T, T];
export type Laps = Map<number, ReplayLap[]>; // per driver, in the order they were run
export type Bests = [s1: number, s2: number, s3: number, lap: number];

/** One lap of one car: when it began, and when it reached each step of it. */
export interface Run {
  t: number;
  trace: ReplayLapTrace;
}

export function lapsByDriver(laps: ReplayLap[]): Laps {
  const out: Laps = new Map();
  for (const l of laps) {
    const list = out.get(l.n);
    if (list) list.push(l);
    else out.set(l.n, [l]);
  }
  return out;
}

export const lapAt = (rows: ReplayLap[] | undefined, t: number) => rows?.findLast((l) => l.t <= t)?.lap ?? 0;

/**
 * Where the lap is cut to say who was quicker: 5, 4 and 5 parts of the three sectors.
 * It is the finest cut that OpenF1's positions, about four a second, can honestly support.
 */
export function sectionsOf([s1, s2]: [number, number]): number[] {
  const part = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / n);
  return [...part(0, s1, 5), ...part(s1, s2, 4), ...part(s2, 1, 5), 1];
}

/** The value at p between the even steps of a lap. */
function between(steps: (number | null)[], p: number): number | null {
  const x = p * (steps.length - 1);
  const i = Math.min(steps.length - 2, Math.floor(x));
  const a = steps[i];
  const b = steps[i + 1];
  if (x === i) return a ?? null;
  return a == null || b == null ? null : a + (b - a) * (x - i);
}

/** The replay time the car reached p, or null when it never did. */
export function reachedAt(run: Run, p: number): number | null {
  const ms = between(run.trace, p);
  return ms === null ? null : run.t + ms;
}

/** Seconds `a` was quicker by from p0 to p1 (negative: `b` was), or null until both are through at time t. */
export function edge(a: Run | undefined, b: Run | undefined, p0: number, p1: number, t: number): number | null {
  if (!a || !b) return null;
  const [a0, a1, b0, b1] = [reachedAt(a, p0), reachedAt(a, p1), reachedAt(b, p0), reachedAt(b, p1)];
  if (a0 === null || a1 === null || b0 === null || b1 === null || a1 > t || b1 > t) return null;
  return (b1 - b0 - (a1 - a0)) / 1000;
}

/** The gap in seconds at even steps round the lap, as far as the car behind has got at time t. */
export function gapLine(ahead: Run | undefined, behind: Run | undefined, t: number): [p: number, gap: number][] {
  const line: [number, number][] = [];
  if (!ahead || !behind) return line;
  for (let i = 0; i <= 200; i++) {
    const a = reachedAt(ahead, i / 200);
    const b = reachedAt(behind, i / 200);
    if (a === null || b === null || a > t || b > t) break;
    line.push([i / 200, (b - a) / 1000]);
  }
  return line;
}

/** When a sector began or ended; an unknown time earlier in the lap leaves only the end of the lap to go by. */
function sectorEnd(row: ReplayLap, i: number): number {
  const parts = row.sectors.slice(0, i + 1);
  if (parts.every((s) => s !== null)) return row.t + parts.reduce((a, s) => a + s, 0) * 1000;
  return row.time === null ? Infinity : row.t + row.time * 1000;
}

/** A sector time once the sector is over, or the seconds spent in it so far. */
export function sectorAt(row: ReplayLap | undefined, i: number, t: number): { done: number | null; running: number | null } {
  if (!row) return { done: null, running: null };
  if (sectorEnd(row, i) <= t) return { done: row.sectors[i]!, running: null };
  const from = sectorEnd(row, i - 1);
  return { done: null, running: t >= from ? (t - from) / 1000 : null };
}

/** The lap time once the lap is over. */
export const lapTimeAt = (row: ReplayLap | undefined, t: number) => (row?.time && row.t + row.time * 1000 <= t ? row.time : null);

/** The mini-sector colours of a sector, '' for one the car has not finished at time t. */
export function minisAt(row: ReplayLap | undefined, i: number, timing: Pick<ReplayTiming, 'lines' | 'pace'>, t: number): string[] {
  const minis = [...(row?.minis[i] ?? '')];
  if (!row || !timing.lines) return minis.map(() => '');
  const bounds = [0, ...timing.lines, 1];
  const [p0, p1] = [bounds[i]!, bounds[i + 1]!];
  const [from, to] = [sectorEnd(row, i - 1), sectorEnd(row, i)];
  const pace = (p: number) => between(timing.pace, p)!;
  return minis.map((c, k) => {
    const share = (pace(p0 + ((p1 - p0) * (k + 1)) / minis.length) - pace(p0)) / (pace(p1) - pace(p0));
    const left = Number.isFinite(to) && Number.isFinite(from) ? from + (to - from) * share : Infinity;
    return left <= t + 0.5 && c !== '-' ? c : '';
  });
}

/** The best sector and lap times set so far, by each driver and by anyone. */
export function bestsAt(laps: Laps, t: number): { overall: Bests; own: Map<number, Bests> } {
  const none = (): Bests => [Infinity, Infinity, Infinity, Infinity];
  const overall = none();
  const own = new Map<number, Bests>();
  for (const [n, rows] of laps) {
    const mine = none();
    for (const row of rows) {
      const times = [...[0, 1, 2].map((i) => sectorAt(row, i, t).done), lapTimeAt(row, t)];
      times.forEach((v, i) => {
        if (v) mine[i] = Math.min(mine[i]!, v);
      });
    }
    own.set(n, mine);
    mine.forEach((v, i) => (overall[i] = Math.min(overall[i]!, v)));
  }
  return { overall, own };
}

/** Who won which sectors of a lap, in words; null unless both have all three times. */
export function sectorSummary(a: Three<number | null>, b: Three<number | null>, nameA: string, nameB: string): string | null {
  if ([...a, ...b].some((s) => s === null)) return null;
  const won = (mine: typeof a, theirs: typeof b) => [0, 1, 2].filter((i) => mine[i]! < theirs[i]!).map((i) => i + 1);
  const sides = [
    { name: nameA, won: won(a, b) },
    { name: nameB, won: won(b, a) },
  ]
    .filter((s) => s.won.length > 0)
    .sort((x, y) => y.won.length - x.won.length);
  if (sides.length === 0) return `${nameA} and ${nameB} set the same sector times`;
  if (sides[0]!.won.length === 3) return `${sides[0]!.name} was quicker in every sector`;
  return sides.map((s) => `${s.name} won sector${s.won.length > 1 ? 's' : ''} ${s.won.join(' and ')}`).join(', ');
}
