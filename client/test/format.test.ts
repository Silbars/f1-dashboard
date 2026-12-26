import type { Race } from '@f1/shared';
import { expect, it } from 'vitest';
import { CIRCUIT_TIME_ZONE, circuitTimeZone } from '../src/lib/circuitTimeZone';
import { dayRange, gmtOffset, sessionWhen } from '../src/lib/format';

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

it('shows a session on the circuit clock, on the circuit day', () => {
  const vegas = '2026-11-22T04:00:00Z'; // Saturday evening in Las Vegas
  const { day, time } = sessionWhen(vegas, CIRCUIT_TIME_ZONE.vegas);
  expect(day).toContain('21');
  expect(time).toMatch(/8:00|20:00/);
  expect(dayRange(race(vegas), CIRCUIT_TIME_ZONE.vegas)).toContain('21');
  expect(sessionWhen('1955-01-16T00:00:00.000Z', CIRCUIT_TIME_ZONE.vegas)).toMatchObject({ day: expect.stringContaining('16'), time: null });
});

it('has no circuit clock for seasons whose stored times are wrong', () => {
  const at = (season: number) => circuitTimeZone({ season, circuit: { id: 'albert_park' } } as Race);
  expect(at(2006)).toBeUndefined();
  expect(at(2007)).toBe('Australia/Melbourne');
});

it('follows daylight saving in the offset', () => {
  expect(gmtOffset('2026-03-08T04:00:00Z', 'Australia/Melbourne')).toBe('GMT+11');
  expect(gmtOffset('2026-07-08T04:00:00Z', 'Australia/Melbourne')).toBe('GMT+10');
});
