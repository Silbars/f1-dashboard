import type { DriverCard, StandingEntry } from '@f1/shared';
import { shortTeam } from '../components/PaddockCard';
import type { Progress } from './progress';

export interface StandingRow {
  id: string;
  name: string;
  code: string | null;
  detail: string;
  position: number | null;
  points: number;
  colour: string | null;
  /** The driver, for their photo; null for a team or before the driver list has loaded. */
  driver: DriverCard | null;
  /** Places gained (positive) or lost since the round before; null when there is nothing to compare. */
  change: number | null;
}

/** Half points exist (shortened races), so trim float noise but keep one decimal when there is one. */
export const pts = (n: number) => Math.round(n * 10) / 10;

const byDriver = (cards: DriverCard[]) => new Map(cards.map((c) => [c.driverId, c]));

/** The official table. Colour, driver and movement are added when the overview and driver list have them. */
export function officialRows(entries: StandingEntry[], progress: Progress | undefined, cards: DriverCard[]): StandingRow[] {
  const card = byDriver(cards);
  const series = new Map(progress?.series.map((s) => [s.id, s]));
  return entries.map((e) => {
    const s = series.get(e.id);
    const before = s?.position.at(-2) ?? null;
    // Rebuilt positions can differ from the official ones (penalties, dropped scores); then movement would mislead.
    const agrees = s !== undefined && s.position.at(-1) === e.position;
    const team = card.get(e.id)?.teamName ?? e.teamName;
    const wins = e.wins > 0 && `${e.wins} ${e.wins === 1 ? 'win' : 'wins'}`;
    return {
      id: e.id,
      name: card.get(e.id)?.familyName ?? shortTeam(e.name),
      code: e.code,
      detail: [team && shortTeam(team), wins].filter(Boolean).join(', '),
      position: e.position,
      points: pts(e.points),
      colour: s?.colour ?? card.get(e.id)?.colour ?? null,
      driver: card.get(e.id) ?? null,
      change: agrees && before !== null ? before - e.position! : null,
    };
  });
}

/** The table as it stood after an earlier round, rebuilt from the results. */
export function rowsAfter(progress: Progress, at: number, cards: DriverCard[]): StandingRow[] {
  const card = byDriver(cards);
  return progress.series
    .filter((s) => s.position[at] != null)
    .sort((a, b) => a.position[at]! - b.position[at]!)
    .map((s) => {
      const before = s.position[at - 1] ?? null;
      return {
        id: s.id,
        name: card.get(s.id)?.familyName ?? shortTeam(s.name),
        code: s.code,
        detail: s.teamName === s.name ? '' : shortTeam(s.teamName),
        position: s.position[at]!,
        points: pts(s.points[at]!),
        colour: s.colour,
        driver: card.get(s.id) ?? null,
        change: before === null ? null : before - s.position[at]!,
      };
    });
}
