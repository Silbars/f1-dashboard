import type { ResultEntry } from '@f1/shared';

/** Jolpica's non-numeric positionText letters, as the broadcast abbreviations. */
export const STATUS: Record<string, string> = { R: 'DNF', D: 'DSQ', E: 'DSQ', W: 'DNS', F: 'DNS', N: 'NC' };

/** "1:35.275" or "55.404" in seconds. */
const seconds = (lap: string) => lap.split(':').reduce((total, part) => total * 60 + Number(part), 0);

/** Who set the quickest lap; null in the seasons without lap times. */
export const fastestLap = (entries: ResultEntry[]) =>
  entries.reduce<ResultEntry | null>((best, e) => (e.fastestLap && (!best || seconds(e.fastestLap) < seconds(best.fastestLap!)) ? e : best), null);

/** Who took first, second and third. In the 1950s drivers could share a car, and so a place. */
export const podium = (entries: ResultEntry[]) => ['1', '2', '3'].map((place) => entries.filter((e) => e.positionText === place));
