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

const dayFormat = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short' });
const dayFormatUtc = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', timeZone: 'UTC' });
/** The race weekend, first session to last; one day when both fall on it. */
export const dayRange = (r: Race) => {
  const days = [r.sessions[0], r.sessions.at(-1)].flatMap((s) => {
    if (!s) return [];
    const d = new Date(s.startsAt);
    return (dateOnly(d) ? dayFormatUtc : dayFormat).format(d);
  });
  return [...new Set(days)].join(' - ');
};

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: '2-digit', month: 'short' });
const weekdayUtc = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });
const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
/** A session's day and time for the viewer; time is null when only the date is known. */
export const sessionWhen = (iso: string): { day: string; time: string | null } => {
  const d = new Date(iso);
  return dateOnly(d) ? { day: weekdayUtc.format(d), time: null } : { day: weekday.format(d), time: clock.format(d) };
};
