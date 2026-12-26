import type { OverviewCell, OverviewDriver, OverviewTeam, SeasonOverview } from '@f1/shared';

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
