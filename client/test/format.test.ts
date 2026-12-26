import type { Race } from '@f1/shared';
import { expect, it } from 'vitest';
import { dayRange, sessionWhen } from '../src/lib/format';

const race = (...startsAt: string[]) => ({ sessions: startsAt.map((s) => ({ type: 'race', startsAt: s })) }) as Race;

it('shows a weekend as a range and a single day once', () => {
  expect(dayRange(race('2026-03-06T12:00:00Z', '2026-03-08T12:00:00Z'))).toMatch(/6.* - .*8/);
  expect(dayRange(race('2026-03-08T12:00:00Z'))).not.toContain(' - ');
  expect(dayRange(race())).toBe('');
});

it('keeps the date of a race without a start time in every time zone', () => {
  const iso = '1955-01-16T00:00:00.000Z';
  expect(dayRange(race(iso))).toContain('16');
  expect(sessionWhen(iso)).toMatchObject({ day: expect.stringContaining('16'), time: null });
});
