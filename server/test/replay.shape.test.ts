import type { ReplayLap, ReplaySample } from '@f1/shared';
import { describe, expect, it } from 'vitest';
import { lapTrace, measureShape, STEPS } from '../src/services/replay/shape.ts';

// A 4 km square lap, 1/10 m units, driven at an even pace round 100 points.
const SIDE = 10_000;
const at = (p: number): [number, number] => {
  const d = (((p % 1) + 1) % 1) * 4;
  const f = (d % 1) * SIDE;
  return [[f, 0], [SIDE, f], [SIDE - f, SIDE], [0, SIDE - f]][Math.floor(d)] as [number, number];
};
const outline = Array.from({ length: 100 }, (_, i) => at(i / 100));

/** Samples every 270 ms of a lap that reaches progress p after `time(p)` ms. */
function drive(n: number, t0: number, time: (p: number) => number): ReplaySample[] {
  const out: ReplaySample[] = [];
  let p = 0;
  for (let t = 0; t < time(1); t += 270) {
    while (time(p) < t) p += 0.0002;
    const [x, y] = at(p);
    out.push([n, t0 + t, Math.round(x), Math.round(y)]);
  }
  return out;
}
const lap = (n: number, t: number, time: number | null, sectors: ReplayLap['sectors']): ReplayLap => ({ n, lap: 2, t, time, sectors, speeds: [null, null, null], minis: ['', '', ''] });

const even = (total: number) => (p: number) => p * total;
const runs = [1, 2, 3, 4, 5].map((n) => {
  const total = 80_000 + n * 500;
  return { lap: lap(n, n * 1000, total / 1000, [(total * 0.4) / 1000, (total * 0.25) / 1000, (total * 0.35) / 1000]), samples: drive(n, n * 1000, even(total)) };
});
const shape = measureShape(outline, runs)!;

describe('measureShape', () => {
  it('finds the timing lines from the sector times and the positions', () => {
    expect(shape.lines[0]).toBeCloseTo(0.4, 2);
    expect(shape.lines[1]).toBeCloseTo(0.65, 2);
  });

  it('gives the pace of a usual lap from 0 to 1', () => {
    expect(shape.pace).toHaveLength(STEPS + 1);
    expect(shape.pace[0]).toBe(0);
    expect(shape.pace[STEPS]).toBe(1);
    expect(shape.pace[STEPS / 2]).toBeCloseTo(0.5, 2);
  });

  it('is null without a lap that has all three sector times', () => {
    expect(measureShape(outline, [{ lap: lap(1, 0, 80, [null, 20, 30]), samples: runs[0]!.samples }])).toBeNull();
  });
});

describe('lapTrace', () => {
  it('meets the official times at the timing lines, and never runs backwards', () => {
    // Quicker through the first sector than its share of the lap, slower after it.
    const time = (p: number) => (p < 0.4 ? p * 78_000 : 31_200 + (p - 0.4) * 82_000);
    const l = lap(9, 5000, 80.4, [31.2, 20.5, 28.7]);
    const trace = lapTrace(outline, shape, l, 85_400, drive(9, 5000, time)) as number[];
    expect(trace[0]).toBe(0);
    expect(trace[STEPS]).toBe(80_400);
    const step = shape.lines[0] * STEPS;
    const i = Math.floor(step);
    expect(trace[i]! + (trace[i + 1]! - trace[i]!) * (step - i)).toBeCloseTo(31_200, -1.5);
    // Half way through the first sector, within a tenth of a second.
    expect(Math.abs(trace[STEPS / 5]! - 15_600)).toBeLessThan(100);
    expect(trace.every((t, k) => k === 0 || t >= trace[k - 1]!)).toBe(true);
  });

  it('carries on after a gap in the signal, without passing the official times', () => {
    const l = lap(9, 0, 80, [32, 20, 28]);
    const gap = drive(9, 0, even(80_000)).filter(([, t]) => t < 24_000 || t > 40_000);
    const trace = lapTrace(outline, shape, l, 80_000, gap) as number[];
    expect(trace[STEPS]).toBe(80_000);
    expect(Math.abs(trace[220]! - 44_000)).toBeLessThan(300);
  });

  it('stops where a car that never finished the lap stopped', () => {
    const half = drive(9, 0, even(80_000)).filter(([, t]) => t < 40_000);
    const trace = lapTrace(outline, shape, lap(9, 0, null, [32, null, null]), null, half);
    expect(trace[STEPS / 4]).toBeCloseTo(20_000, -3);
    expect(trace[STEPS * 0.75]).toBeNull();
    expect(trace[STEPS]).toBeNull();
  });
});
