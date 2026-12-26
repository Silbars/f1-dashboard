import type { OverviewCell, OverviewDriver, OverviewRound, OverviewTeam, SeasonOverview, StandingsKind } from '@f1/shared';

export type Score = [a: number, b: number];

/** Two drivers of one team, and how often each was ahead while they were team-mates. a scored more points for the team. */
export interface MatchUp {
  team: OverviewTeam;
  a: OverviewDriver;
  b: OverviewDriver;
  race: Score;
  qualifying: Score;
}

// W = withdrawn, F = failed to qualify: never started, so there is nothing to compare. Same rule as the server's headToHead.
const started = (c: OverviewCell | undefined): c is OverviewCell & { position: number } => c != null && c.position !== null && !['W', 'F'].includes(c.positionText);

/** Every team's pairings, best team first. A mid-season driver change gives a team more than one. */
export function matchUps(o: SeasonOverview): MatchUp[] {
  return o.teams
    .map((team) => {
      const ours = (c: OverviewCell | undefined) => c?.teamId === team.teamId;
      const points = (d: OverviewDriver) => [...Object.values(d.race), ...Object.values(d.sprint)].filter(ours).reduce((sum, c) => sum + c.points, 0);
      const crew = o.drivers.filter((d) => Object.values(d.race).some(ours)).sort((a, b) => points(b) - points(a));
      const pairs = crew.flatMap((a, i) =>
        crew.slice(i + 1).map((b) => {
          const score = (session: 'race' | 'qualifying'): Score => {
            const s: Score = [0, 0];
            for (const { round } of o.rounds) {
              const [x, y] = [a[session][round], b[session][round]];
              if (ours(x) && ours(y) && started(x) && started(y)) s[x.position < y.position ? 0 : 1]++;
            }
            return s;
          };
          return { team, a, b, race: score('race'), qualifying: score('qualifying'), together: o.rounds.filter((r) => ours(a.race[r.round]) && ours(b.race[r.round])).length };
        }),
      );
      return {
        total: crew.reduce((sum, d) => sum + points(d), 0),
        // shortcut: three pairings cover any modern season; the 1950s, with five cars a team, show only their most frequent ones.
        pairs: pairs.filter((p) => p.together > 0).sort((p, q) => q.together - p.together).slice(0, 3),
      };
    })
    .sort((s, t) => t.total - s.total)
    .flatMap((t) => t.pairs.map(({ together: _, ...p }) => p));
}

/** Who did something most often. `level` holds the ids of anyone who did it just as often. */
export interface Leader {
  id: string; // driverId or teamId
  count: number;
  level: string[];
}

/** The highest count, or null when nobody has one. Of those level, the first id leads. */
function most(ids: string[], count: (id: string) => number): Leader | null {
  const counts = ids.map((id) => ({ id, count: count(id) }));
  const best = Math.max(0, ...counts.map((c) => c.count));
  const [first, ...rest] = counts.filter((c) => c.count === best);
  return first && best > 0 ? { ...first, level: rest.map((c) => c.id) } : null;
}

/** Who leads the season in what. Grands Prix only; sprints count for nothing but the order of those level. */
export function seasonLeaders(o: SeasonOverview) {
  const cells = (kind: StandingsKind, id: string, session: 'race' | 'sprint' | 'qualifying', round: number): OverviewCell[] =>
    o.drivers
      .filter((d) => kind === 'constructor' || d.driverId === id)
      .flatMap((d) => d[session][round] ?? [])
      .filter((c) => kind === 'driver' || c.teamId === id);
  const raced = o.rounds.filter((r) => o.drivers.some((d) => d.race[r.round]));

  // Most points first, so the better scorer leads those level.
  const byPoints = (kind: StandingsKind, ids: string[]) => {
    const points = new Map(ids.map((id) => [id, o.rounds.flatMap((r) => [...cells(kind, id, 'race', r.round), ...cells(kind, id, 'sprint', r.round)]).reduce((sum, c) => sum + c.points, 0)]));
    return ids.sort((a, b) => points.get(b)! - points.get(a)!);
  };
  const ids = { driver: byPoints('driver', o.drivers.map((d) => d.driverId)), constructor: byPoints('constructor', o.teams.map((t) => t.teamId)) };

  const won = (kind: StandingsKind, id: string, round: number) => cells(kind, id, 'race', round).some((c) => c.positionText === '1');
  const rounds = (kind: StandingsKind, test: (id: string, round: number) => boolean) => most(ids[kind], (id) => o.rounds.filter((r) => test(id, r.round)).length);
  const results = (kind: StandingsKind, test: (c: OverviewCell) => boolean) => most(ids[kind], (id) => o.rounds.flatMap((r) => cells(kind, id, 'race', r.round)).filter(test).length);
  const both = (of: (kind: StandingsKind) => Leader | null) => ({ driver: of('driver'), constructor: of('constructor') });

  const streak = (id: string): OverviewRound[] => {
    let run: OverviewRound[] = [];
    let best = run;
    for (const r of raced) {
      run = won('driver', id, r.round) ? [...run, r] : [];
      if (run.length > best.length) best = run;
    }
    return best;
  };
  const climb = (id: string) => {
    let best = { places: 0, from: 0, to: 0, country: '' };
    for (const r of raced) {
      const from = cells('driver', id, 'qualifying', r.round)[0]?.position ?? 0;
      const to = Number(cells('driver', id, 'race', r.round)[0]?.positionText); // NaN when not classified
      if (from - to > best.places) best = { places: from - to, from, to, country: r.country };
    }
    return best;
  };
  const longest = most(ids.driver, (id) => streak(id).length);
  const climber = most(ids.driver, (id) => climb(id).places);

  return {
    // Counted by race, since two drivers of one team could share a winning car in the 1950s.
    wins: both((kind) => rounds(kind, (id, r) => won(kind, id, r))),
    poles: rounds('driver', (id, r) => cells('driver', id, 'qualifying', r).some((c) => c.position === 1)),
    podiums: both((kind) => results(kind, (c) => ['1', '2', '3'].includes(c.positionText))),
    pointsFinishes: both((kind) => results(kind, (c) => c.points > 0)),
    retirements: results('driver', (c) => c.positionText === 'R'),
    // One win is not a streak.
    streak: longest && longest.count > 1 ? { ...longest, from: streak(longest.id)[0]!.country, to: streak(longest.id).at(-1)!.country } : null,
    climb: climber && { ...climber, ...climb(climber.id) },
  };
}
