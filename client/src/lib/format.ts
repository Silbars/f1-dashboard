import type { Race } from '@f1/shared';

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => date.format(new Date(iso));

export const SESSION_LABEL: Record<string, string> = {
  fp1: 'Practice 1',
  fp2: 'Practice 2',
  fp3: 'Practice 3',
  sprintQualifying: 'Sprint Qualifying',
  sprint: 'Sprint',
  qualifying: 'Qualifying',
  race: 'Race',
};

/** Older seasons have only a date, stored as midnight UTC. */
const dateOnly = (d: Date) => d.getTime() % 864e5 === 0;

/** In the given time zone, or the viewer's. A date without a time is the same day everywhere. */
const inZone = (d: Date, timeZone: string | undefined, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { ...options, timeZone: dateOnly(d) ? 'UTC' : timeZone });

/** The race weekend, first session to last; one day when both fall on it. */
export const dayRange = (r: Race, timeZone?: string) => {
  const days = [r.sessions[0], r.sessions.at(-1)].flatMap((s) => {
    if (!s) return [];
    const d = new Date(s.startsAt);
    return inZone(d, timeZone, { day: '2-digit', month: 'short' }).format(d);
  });
  return [...new Set(days)].join(' - ');
};

/** A session's day and time; time is null when only the date is known. */
export const sessionWhen = (iso: string, timeZone?: string): { day: string; time: string | null } => {
  const d = new Date(iso);
  return {
    day: inZone(d, timeZone, { weekday: 'short', day: '2-digit', month: 'short' }).format(d),
    time: dateOnly(d) ? null : inZone(d, timeZone, { hour: '2-digit', minute: '2-digit' }).format(d),
  };
};

/** "GMT+11": how far the zone is from GMT on that day, since clocks change through the season. */
export const gmtOffset = (iso: string, timeZone?: string) =>
  new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'shortOffset' }).formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName')!.value;
