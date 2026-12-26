import type { DriverCard, OverviewDriver, OverviewRound, SeasonOverview, StandingEntry } from '@f1/shared';
import { describe, expect, it } from 'vitest';
import { buildProgress } from '../src/lib/progress';
import { officialRows, rowsAfter } from '../src/lib/standings';

const round = (n: number): OverviewRound => ({
  round: n, raceName: `GP ${n}`, country: 'X', date: null, hasSprint: false, poleman: null, winner: null, sprintWinner: null,
});

type Cells = Record<number, { positionText: string; points: number; teamId?: string }>;
const withTeam = (cells: Cells): OverviewDriver['race'] => Object.fromEntries(Object.entries(cells).map(([r, c]) => [r, { teamId: 't', position: Number(c.positionText) || null, ...c }]));
const driver = (id: string, race: Cells, sprint: Cells = {}): OverviewDriver => ({
  driverId: id, code: id.toUpperCase(), name: id, colour: null, teamId: 't', teamName: 'T', race: withTeam(race), sprint: withTeam(sprint), qualifying: {},
});

const overview = (drivers: OverviewDriver[]): SeasonOverview => ({
  season: 2026, rounds: [round(1), round(2), round(3)], drivers, teams: ['t', 'u'].map((id) => ({ teamId: id, name: id.toUpperCase(), colour: null })),
});

describe('buildProgress', () => {
  it('only includes rounds someone has raced', () => {
    const p = buildProgress(overview([driver('a', { 1: { positionText: '1', points: 25 } })]), 'driver');
    expect(p.rounds.map((r) => r.round)).toEqual([1]);
  });

  it('accumulates race and sprint points', () => {
    const p = buildProgress(
      overview([driver('a', { 1: { positionText: '1', points: 25 }, 2: { positionText: '2', points: 18 } }, { 2: { positionText: '1', points: 8 } })]),
      'driver',
    );
    expect(p.series[0]!.points).toEqual([25, 51]);
  });

  it('breaks a points tie on wins, and leaves a late starter out until they start', () => {
    const p = buildProgress(
      overview([
        driver('a', { 1: { positionText: '2', points: 18 }, 2: { positionText: '2', points: 7 } }),
        driver('b', { 1: { positionText: '1', points: 7 }, 2: { positionText: '1', points: 18 } }),
        driver('c', { 2: { positionText: '3', points: 15 } }),
      ]),
      'driver',
    );
    const [a, b, c] = p.series;
    expect(a!.points).toEqual([18, 25]);
    expect(b!.points).toEqual([7, 25]);
    expect(b!.position).toEqual([2, 1]); // level on 25, b has the two wins
    expect(a!.position).toEqual([1, 2]);
    expect(c!.points).toEqual([null, 15]);
    expect(c!.position).toEqual([null, 3]);
  });

  it('adds up both cars for a team, and leaves earlier points behind when a driver switches', () => {
    const p = buildProgress(
      overview([
        driver('a', { 1: { positionText: '1', points: 25 }, 2: { positionText: '2', points: 18 } }, { 2: { positionText: '1', points: 8 } }),
        driver('b', { 1: { positionText: '3', points: 15 }, 2: { positionText: '1', points: 25, teamId: 'u' } }),
        driver('c', { 1: { positionText: '2', points: 18, teamId: 'u' } }),
      ]),
      'constructor',
    );
    const [t, u] = p.series;
    expect(t!.points).toEqual([40, 66]);
    expect(u!.points).toEqual([18, 43]);
    expect(u!.position).toEqual([2, 2]);
  });
});

describe('standings rows', () => {
  const p = buildProgress(
    overview([
      driver('a', { 1: { positionText: '1', points: 25 }, 2: { positionText: '5', points: 10 } }),
      driver('b', { 1: { positionText: '2', points: 18 }, 2: { positionText: '1', points: 25 } }),
    ]),
    'driver',
  );
  const entry = (id: string, position: number, points: number): StandingEntry => ({ id, position, points, wins: 1, name: id, code: null, teamId: 't', teamName: 'T F1 Team' });

  it('shows places gained and lost since the round before', () => {
    const rows = officialRows([entry('b', 1, 43), entry('a', 2, 35)], p, []);
    expect(rows.map((r) => [r.id, r.change])).toEqual([['b', 1], ['a', -1]]);
    expect(rows[0]!.detail).toBe('T, 1 win');
  });

  it('shows no movement when the official order differs from the rebuilt one, or without an overview', () => {
    expect(officialRows([entry('a', 1, 43), entry('b', 2, 35)], p, []).map((r) => r.change)).toEqual([null, null]);
    expect(officialRows([entry('a', 1, 43)], undefined, [])[0]!.change).toBeNull();
  });

  it('names the team on the driver card, not the one the standings happen to list last', () => {
    const card = { driverId: 'a', familyName: 'A', teamName: 'RB F1 Team' } as DriverCard;
    expect(officialRows([{ ...entry('a', 1, 43), teamName: 'Red Bull' }], undefined, [card])[0]!.detail).toMatch(/^RB\b/);
  });

  it('rebuilds the table after an earlier round', () => {
    expect(rowsAfter(p, 0, []).map((r) => [r.id, r.points, r.change])).toEqual([['a', 25, null], ['b', 18, null]]);
  });
});
