import type { ResultEntry } from '@f1/shared';
import { expect, it } from 'vitest';
import { fastestLap, podium } from '../src/lib/results';

const laps = (...times: (string | null)[]) => times.map((t, i) => ({ driverId: `d${i}`, fastestLap: t }) as ResultEntry);

it('finds the quickest lap by time, not by text', () => {
  expect(fastestLap(laps('1:35.275', null, '1:34.753'))?.driverId).toBe('d2');
  expect(fastestLap(laps('1:00.100', '59.900'))?.driverId).toBe('d1');
});

it('has no quickest lap when a season has no lap times', () => {
  expect(fastestLap(laps(null, null))).toBeNull();
});

it('puts everyone who shared a place on the same step', () => {
  const entries = ['1', '1', '2', '3', '4', 'R'].map((positionText, i) => ({ driverId: `d${i}`, positionText }) as ResultEntry);
  expect(podium(entries).map((place) => place.map((e) => e.driverId))).toEqual([['d0', 'd1'], ['d2'], ['d3']]);
});
