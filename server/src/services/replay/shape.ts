import type { ReplayLap, ReplayLapTrace, ReplaySample } from '@f1/shared';
import type { LapShape } from '../../models/ReplaySession.ts';

/** A lap is described at this many even steps round the circuit. */
export const STEPS = 400;
/**
 * How far round the lap GPS noise is averaged over. Measured on Qatar laps: with this and the page's 14 sections and
 * 0.05 s limit, two halves of the samples agreed on which driver was quicker in 100 of 102 sections.
 */
const SMOOTH = 0.015;

type Outline = [number, number][];
type Point = [p: number, t: number]; // progress round the lap, ms since its start

/** Maps a position to progress round the outline, looking only a little `ahead` of `from` so nearby bits of track are never confused. */
function progressOn(outline: Outline): (x: number, y: number, from: number, ahead: number) => number {
  const cum = [0];
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length]!;
    cum.push(cum[i]! + Math.hypot(u - x, v - y));
  });
  const length = cum.at(-1)!;
  return (x, y, from, ahead) => {
    let best = Infinity;
    let p = from;
    outline.forEach(([ax, ay], i) => {
      if (cum[i + 1]! / length < from - 0.01 || cum[i]! / length > from + ahead) return;
      const [bx, by] = outline[(i + 1) % outline.length]!;
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy || 1;
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
      const d = (ax + f * dx - x) ** 2 + (ay + f * dy - y) ** 2;
      if (d < best) {
        best = d;
        p = (cum[i]! + f * Math.sqrt(len2)) / length;
      }
    });
    return p;
  };
}

/** The lap as points of progress and time, both rising. `end` is the replay time the lap ended, null when it never did. */
function pointsOf(outline: Outline, lap: ReplayLap, end: number | null, samples: ReplaySample[]): Point[] {
  const project = progressOn(outline);
  const points: Point[] = [[0, 0]];
  for (const [n, t, x, y] of samples) {
    if (n !== lap.n || t <= lap.t || (end !== null && t >= end)) continue;
    const [last, then] = points.at(-1)!;
    // After a gap in the signal the car can be further on: no lap is quicker than about 50 s.
    const p = project(x, y, last, 0.08 + (t - lap.t - then) / 50_000);
    if (p > last + 0.0004 && p < 0.9995) points.push([p, t - lap.t]);
  }
  if (end !== null) points.push([1, end - lap.t]);
  return points;
}

/** The value beside `v` on the line through the points, read from progress to time (key 0) or back (key 1). */
function interpolate(points: Point[], key: 0 | 1, v: number): number | null {
  const i = points.findIndex((q) => q[key] >= v);
  if (i <= 0) return i === 0 ? points[0]![1 - key]! : null;
  const a = points[i - 1]!;
  const b = points[i]!;
  return a[1 - key]! + ((b[1 - key]! - a[1 - key]!) * (v - a[key])) / (b[key] - a[key]);
}

const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!;
const steps = <T>(f: (p: number) => T) => Array.from({ length: STEPS + 1 }, (_, i) => f(i / STEPS));

/** Where the timing lines are and how a usual lap is paced, from clean laps; null when none has all its sector times. */
export function measureShape(outline: Outline, runs: { lap: ReplayLap; samples: ReplaySample[] }[]): LapShape | null {
  const laps = runs.flatMap(({ lap, samples }) => {
    const [s1, s2, s3] = lap.sectors;
    if (!lap.time || !s1 || !s2 || !s3) return [];
    const total = lap.time * 1000;
    const points = pointsOf(outline, lap, lap.t + total, samples);
    return [{ total, points, lines: [s1, s1 + s2].map((s) => interpolate(points, 1, s * 1000)!) }];
  });
  if (laps.length === 0) return null;
  const pace = steps((p) => laps.reduce((sum, l) => sum + interpolate(l.points, 0, p)! / l.total, 0) / laps.length);
  return {
    lines: [median(laps.map((l) => l.lines[0]!)), median(laps.map((l) => l.lines[1]!))],
    pace: pace.map((v) => Number(v.toFixed(5))),
  };
}

/** Straight-line fit through the points around p, nearer ones counting for more. */
function smoothAt(points: Point[], p: number): number {
  let w0 = 0;
  let w1 = 0;
  let w2 = 0;
  let y0 = 0;
  let y1 = 0;
  for (const [q, v] of points) {
    const d = q - p;
    if (Math.abs(d) > 3 * SMOOTH) continue;
    const w = Math.exp(-(d * d) / (2 * SMOOTH * SMOOTH));
    w0 += w;
    w1 += w * d;
    w2 += w * d * d;
    y0 += w * v;
    y1 += w * v * d;
  }
  if (w0 === 0) return interpolate(points, 0, p) ?? 0; // no signal around here
  const q = w0 * w2 - w1 * w1;
  return q > 1e-12 ? (w2 * y0 - w1 * y1) / q : y0 / w0;
}

/** When the car reached each step of the lap: GPS between the timing lines, the official sector times at them. */
export function lapTrace(outline: Outline, shape: LapShape, lap: ReplayLap, end: number | null, samples: ReplaySample[]): ReplayLapTrace {
  const points = pointsOf(outline, lap, end, samples);
  let trace: ReplayLapTrace;
  if (end === null) trace = steps((p) => interpolate(points, 0, p));
  else {
    // Smooth only what is left after taking out the shape every lap shares, so real corners stay sharp.
    const total = end - lap.t;
    const usual = (p: number) => {
      const i = Math.min(STEPS - 1, Math.floor(p * STEPS));
      return total * (shape.pace[i]! + (shape.pace[i + 1]! - shape.pace[i]!) * (p * STEPS - i));
    };
    const rest = points.map(([p, t]): Point => [p, t - usual(p)]);
    trace = steps((p) => usual(p) + smoothAt(rest, p));
  }

  // Stretch each sector so it starts and ends at the official times.
  const at = (p: number) => {
    const i = Math.min(STEPS - 1, Math.floor(p * STEPS));
    const a = trace[i]!;
    const b = trace[i + 1]!;
    return a === null || b === null ? null : a + (b - a) * (p * STEPS - i);
  };
  const [s1, s2] = lap.sectors;
  const [l1, l2] = shape.lines;
  const gps = [at(0), at(l1), at(l2), at(1)];
  const official = [0, s1 ? s1 * 1000 : gps[1], s1 && s2 ? (s1 + s2) * 1000 : gps[2], end === null ? gps[3] : end - lap.t];
  let reached = 0;
  return trace.map((t, i) => {
    const k = i / STEPS <= l1 ? 0 : i / STEPS <= l2 ? 1 : 2;
    const [g0, g1, o0, o1] = [gps[k], gps[k + 1], official[k], official[k + 1]];
    if (t === null) return null;
    const pinned = g0 == null || g1 == null || o0 == null || o1 == null || g1 <= g0 ? t : Math.min(o1, o0 + ((t - g0) / (g1 - g0)) * (o1 - o0));
    reached = Math.max(reached, Math.round(pinned)); // noise must not make a car go backwards
    return reached;
  });
}
