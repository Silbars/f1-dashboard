import type { OverviewDriver, SeasonOverview } from '@f1/shared';
import { describe, expect, it } from 'vitest';
import { inkOn } from '../src/components/PaddockCard';
import { matchUps, seasonLeaders } from '../src/lib/seasonStats';

type Result = [place: number | null, team?: string, text?: string];
const cells = (list: Record<number, Result>): OverviewDriver['race'] =>
  Object.fromEntries(
    Object.entries(list).map(([r, [position, teamId = 't', positionText = String(position)]]) => [r, { position, positionText, teamId, points: position ? 10 - position : 0 }]),
  );
const driver = (id: string, race: Record<number, Result>, qualifying: Record<number, Result> = {}): OverviewDriver => ({
  driverId: id, code: id, name: id, colour: null, teamId: 't', teamName: 'T', race: cells(race), sprint: {}, qualifying: cells(qualifying),
});
const season = (...drivers: OverviewDriver[]): SeasonOverview => ({
  season: 2025,
  rounds: [1, 2, 3].map((n) => ({ round: n, raceName: `GP ${n}`, country: 'X', date: null, hasSprint: false, poleman: null, winner: null, sprintWinner: null })),
  drivers,
  teams: ['t', 'u'].map((id) => ({ teamId: id, name: id.toUpperCase(), colour: null })),
});

describe('matchUps', () => {
  const summary = (o: SeasonOverview) => matchUps(o).map((m) => [m.team.teamId, m.a.driverId, m.b.driverId, m.race, m.qualifying]);

  it('scores races and qualifying, retired cars included, cars that never started left out', () => {
    const o = season(driver('b', { 1: [5], 2: [19, 't', 'R'], 3: [20, 't', 'W'] }, { 1: [3] }), driver('a', { 1: [1], 2: [18, 't', 'R'], 3: [2] }, { 1: [4] }));
    expect(summary(o)).toEqual([['t', 'a', 'b', [2, 0], [0, 1]]]);
  });

  it('gives each pairing its own score when drivers swap teams', () => {
    const o = season(
      driver('a', { 1: [1], 2: [1], 3: [1] }),
      driver('b', { 1: [9], 2: [9, 'u'], 3: [9, 'u'] }),
      driver('c', { 1: [8, 'u'], 2: [2], 3: [2] }),
      driver('d', { 1: [7, 'u'], 2: [7, 'u'], 3: [10, 'u'] }),
    );
    expect(summary(o)).toEqual([
      ['t', 'a', 'c', [2, 0], [0, 0]],
      ['t', 'a', 'b', [1, 0], [0, 0]],
      ['u', 'd', 'b', [1, 1], [0, 0]],
      ['u', 'd', 'c', [1, 0], [0, 0]],
    ]);
  });
});

describe('inkOn', () => {
  it('is dark on light team colours and white on dark ones', () => {
    expect(['#00D7B6', '#F47600', '#ED1131'].map(inkOn)).toEqual(['#050505', '#050505', '#050505']);
    expect(['#1868DB', '#C92D4B'].map(inkOn)).toEqual(['#ffffff', '#ffffff']);
  });
});

describe('seasonLeaders', () => {
  const o = season(
    driver('a', { 1: [1], 2: [1], 3: [20, 't', 'R'] }, { 1: [1], 2: [4], 3: [1] }),
    driver('b', { 1: [2], 2: [9], 3: [3, 'u'] }, { 1: [2], 2: [1], 3: [9, 'u'] }),
    driver('c', { 1: [15, 'u', 'R'], 2: [2, 'u'], 3: [1, 'u'] }, { 1: [5, 'u'], 2: [6, 'u'], 3: [2, 'u'] }),
  );
  const l = seasonLeaders(o);

  it('counts wins, poles and results for drivers, and for the team they drove for that day', () => {
    expect(l.wins).toEqual({ driver: { id: 'a', count: 2, level: [] }, constructor: { id: 't', count: 2, level: [] } });
    expect(l.poles).toEqual({ id: 'a', count: 2, level: [] });
    expect(l.podiums.constructor).toMatchObject({ count: 3 });
  });

  it('names everyone level, best scorer first', () => {
    expect(l.retirements).toEqual({ id: 'c', count: 1, level: ['a'] });
  });

  it('finds the longest streak and the biggest climb by a classified car', () => {
    expect(l.streak).toMatchObject({ id: 'a', count: 2 });
    expect(l.climb).toMatchObject({ id: 'b', places: 6, from: 9, to: 3 });
  });

  it('has no leaders before the first race, and no streak from a single win', () => {
    expect(Object.values(seasonLeaders(season())).every((v) => v === null || ('driver' in v && v.driver === null && v.constructor === null))).toBe(true);
    expect(seasonLeaders(season(driver('a', { 1: [1] }))).streak).toBeNull();
  });
});
