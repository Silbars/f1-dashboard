import type { ReplayLap, ReplayTiming } from '@f1/shared';
import { describe, expect, it } from 'vitest';
import { bestsAt, edge, gapLine, lapAt, lapsByDriver, minisAt, reachedAt, sectionsOf, sectorAt, sectorSummary } from '../src/lib/battle';

const lap = (n: number, number: number, t: number, sectors: ReplayLap['sectors'], minis: ReplayLap['minis'] = ['', '', '']): ReplayLap => ({
  n,
  lap: number,
  t,
  time: sectors.every((s) => s !== null) ? sectors.reduce<number>((a, s) => a + s!, 0) : null,
  sectors,
  speeds: [null, null, null],
  minis,
});
const even = (total: number) => Array.from({ length: 401 }, (_, i) => (i / 400) * total);

describe('lapAt', () => {
  it('is the lap a car is on, and 0 before the start', () => {
    const rows = lapsByDriver([lap(1, 1, 0, [30, 30, 30]), lap(1, 2, 90_000, [30, 30, 30])]).get(1)!;
    expect([-1, 0, 89_999, 90_000, 1e9].map((t) => lapAt(rows, t))).toEqual([0, 1, 1, 2, 2]);
  });
});

describe('sectionsOf', () => {
  it('splits the lap into 14 sections that meet the timing lines', () => {
    const s = sectionsOf([0.4, 0.7]);
    expect(s).toHaveLength(15);
    expect([s[0], s[5], s[9], s[14]]).toEqual([0, 0.4, 0.7, 1]);
  });
});

describe('edge', () => {
  const a = { t: 0, trace: even(80_000) };
  const b = { t: 1000, trace: even(84_000) };
  it('is how much quicker the first driver was, once both are through', () => {
    expect(edge(a, b, 0.25, 0.5, 60_000)).toBeCloseTo(1);
    expect(edge(b, a, 0.25, 0.5, 60_000)).toBeCloseTo(-1);
  });
  it('is null while either is still in the section, or did not finish it', () => {
    expect(edge(a, b, 0.25, 0.5, 42_500)).toBeNull();
    expect(edge(a, { t: 0, trace: even(80_000).map((v, i) => (i > 100 ? null : v)) }, 0.25, 0.5, 1e9)).toBeNull();
    expect(edge(a, undefined, 0, 1, 1e9)).toBeNull();
  });
  it('reads a trace between its steps', () => {
    expect(reachedAt(b, 0.50125)).toBeCloseTo(1000 + 42_105);
  });
});

describe('gapLine', () => {
  it('follows the gap round the lap and stops at the replay time', () => {
    const line = gapLine({ t: 0, trace: even(80_000) }, { t: 1000, trace: even(84_000) }, 43_000);
    expect(line[0]).toEqual([0, 1]);
    expect(line.at(-1)![0]).toBeCloseTo(0.5);
    expect(line.at(-1)![1]).toBeCloseTo(3);
  });
});

describe('sectorAt', () => {
  const row = lap(1, 2, 100_000, [30, 40, 20]);
  it('shows a sector time only once the sector is over', () => {
    expect(sectorAt(row, 1, 169_999)).toEqual({ done: null, running: 39.999 });
    expect(sectorAt(row, 1, 170_000)).toEqual({ done: 40, running: null });
    expect(sectorAt(row, 2, 150_000)).toEqual({ done: null, running: null });
  });
  it('holds back what follows a missing sector time until the lap is over', () => {
    const gap = { ...lap(1, 2, 0, [null, 40, 20]), time: 90 };
    expect(sectorAt(gap, 1, 60_000).done).toBeNull();
    expect(sectorAt(gap, 1, 90_000).done).toBe(40);
  });
});

describe('minisAt', () => {
  const timing: Pick<ReplayTiming, 'lines' | 'pace'> = { lines: [0.5, 0.75], pace: Array.from({ length: 401 }, (_, i) => i / 400) };
  it('lights each mini-sector as the car leaves it', () => {
    const row = lap(1, 2, 0, [40, 20, 20], ['gpgy', 'gg', '-l']);
    expect(minisAt(row, 0, timing, 25_000)).toEqual(['g', 'p', '', '']);
    expect(minisAt(row, 1, timing, 25_000)).toEqual(['', '']);
    expect(minisAt(row, 2, timing, 1e9)).toEqual(['', 'l']);
  });
});

describe('bestsAt', () => {
  it('counts only laps that are over', () => {
    const laps = lapsByDriver([lap(1, 1, 0, [30, 30, 30]), lap(1, 2, 90_000, [20, 20, 20]), lap(2, 1, 0, [31, 29, 30])]);
    expect(bestsAt(laps, 100_000).overall).toEqual([30, 29, 30, 90]);
    expect(bestsAt(laps, 150_000).own.get(1)).toEqual([20, 20, 20, 60]);
  });
});

describe('sectorSummary', () => {
  it('says who won which sectors, the one with more first', () => {
    expect(sectorSummary([30, 40, 20], [31, 39, 21], 'Norris', 'Piastri')).toBe('Norris won sectors 1 and 3, Piastri won sector 2');
    expect(sectorSummary([30, 40, 20], [31, 41, 21], 'Norris', 'Piastri')).toBe('Norris was quicker in every sector');
    expect(sectorSummary([30, 40, 20], [30, 40, 21], 'Norris', 'Piastri')).toBe('Norris won sector 3');
    expect(sectorSummary([30, null, 20], [30, 40, 21], 'Norris', 'Piastri')).toBeNull();
  });
});
