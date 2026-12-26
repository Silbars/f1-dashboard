import type { OverviewCell, SeasonOverview, StandingsKind } from '@f1/shared';

/** Finishing places the countback tiebreak looks at (P1 first); a tie that survives 20 places is vanishingly rare. */
const COUNTBACK = 20;

export interface Series {
  id: string; // driverId or teamId
  code: string | null;
  name: string;
  colour: string | null;
  teamName: string;
  /** Cumulative race + sprint points after each raced round; null before the first start. */
  points: (number | null)[];
  /** Championship position after each raced round; null before the first start. */
  position: (number | null)[];
}

export interface Progress {
  rounds: { round: number; raceName: string; country: string }[];
  series: Series[];
}

type Entrant = Omit<Series, 'points' | 'position'> & { cells: (session: 'race' | 'sprint', round: number) => OverviewCell[] };

function entrants(o: SeasonOverview, kind: StandingsKind): Entrant[] {
  const present = (c: OverviewCell | undefined) => c !== undefined;
  if (kind === 'driver')
    return o.drivers.map((d) => ({ id: d.driverId, code: d.code, name: d.name, colour: d.colour, teamName: d.teamName, cells: (s, r) => [d[s][r]].filter(present) }));
  return o.teams.map((t) => ({
    id: t.teamId,
    code: null,
    name: t.name,
    colour: t.colour,
    teamName: t.name,
    cells: (s, r) => o.drivers.map((d) => d[s][r]).filter(present).filter((c) => c.teamId === t.teamId),
  }));
}

/** Rebuilds a championship round by round from the overview: points, then wins, then second places and so on. */
export function buildProgress(o: SeasonOverview, kind: StandingsKind): Progress {
  const rounds = o.rounds
    .filter((r) => o.drivers.some((d) => d.race[r.round]))
    .map((r) => ({ round: r.round, raceName: r.raceName, country: r.country }));
  const all = entrants(o, kind);

  const state = all.map((e) => {
    let pts = 0;
    let started = false;
    const finishes: number[] = new Array(COUNTBACK).fill(0);
    return rounds.map(({ round }) => {
      const race = e.cells('race', round);
      const scored = [...race, ...e.cells('sprint', round)];
      started ||= scored.length > 0;
      for (const c of scored) pts += c.points;
      for (const c of race) {
        // positionText is a number only for classified finishers.
        const place = Number(c.positionText);
        if (Number.isInteger(place) && place >= 1 && place <= COUNTBACK) finishes[place - 1]!++;
      }
      return started ? { pts, finishes: [...finishes] } : null;
    });
  });

  const position = all.map((): (number | null)[] => rounds.map(() => null));
  rounds.forEach((_, i) => {
    all
      .map((_, ei) => ({ ei, s: state[ei]![i] }))
      .filter((x): x is { ei: number; s: NonNullable<typeof x.s> } => x.s !== null)
      .sort((a, b) => {
        if (a.s.pts !== b.s.pts) return b.s.pts - a.s.pts;
        const k = a.s.finishes.findIndex((n, j) => n !== b.s.finishes[j]);
        return k === -1 ? a.ei - b.ei : b.s.finishes[k]! - a.s.finishes[k]!;
      })
      .forEach((x, rank) => (position[x.ei]![i] = rank + 1));
  });

  const series = all.map(({ cells: _, ...e }, ei) => ({ ...e, points: state[ei]!.map((s) => s?.pts ?? null), position: position[ei]! }));
  return { rounds, series };
}

/** True once the last scheduled round has a winner, so the leader is the champion. */
export const seasonDecided = (o: SeasonOverview): boolean => Boolean(o.rounds.at(-1)?.winner);
