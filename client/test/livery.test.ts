import { expect, it } from 'vitest';
import { LIVERIES, liveryById, liveryTeam } from '../src/lib/livery';

it('has a car and a logo for every team, and none for F1 red', () => {
  const missing = LIVERIES.filter((l) => !liveryTeam(l).car || !liveryTeam(l).logo).map((l) => l.id);
  expect(missing).toEqual(['default']);
});

it('takes the images of a team that has left the grid from its last season', () => {
  expect(liveryTeam(liveryById('sauber')).car).toContain('/2025/kicksauber/');
  expect(liveryTeam(liveryById('audi')).car).toContain('/2026/audi/');
});
