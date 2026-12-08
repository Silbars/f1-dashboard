import type { HomeData, SeasonOverview } from '@f1/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { HomeRaceModule } from '../src/pages/HomePage';

const home = (nextSession: HomeData['nextSession']): HomeData => ({
  season: 2025,
  totalRounds: 24,
  completedRounds: nextSession ? 1 : 24,
  progressPct: nextSession ? 4.2 : 100,
  nextRace: null,
  nextSession,
  driverTop10: [],
  constructorTop10: [],
  fastestPitStop: null,
  favourites: null,
});

const overview = (winner: SeasonOverview['rounds'][number]['winner']): SeasonOverview => ({
  season: 2025,
  rounds: [
    {
      round: 24,
      raceName: 'Abu Dhabi Grand Prix',
      country: 'UAE',
      date: '2025-12-07T13:00:00Z',
      hasSprint: false,
      poleman: null,
      winner,
      sprintWinner: null,
    },
  ],
  drivers: [],
});

const unsortedOverview: SeasonOverview = {
  season: 2025,
  rounds: [
    {
      round: 24,
      raceName: 'Abu Dhabi Grand Prix',
      country: 'UAE',
      date: '2025-12-07T13:00:00Z',
      hasSprint: false,
      poleman: null,
      winner: { driverId: 'max', code: 'VER', name: 'Max Verstappen', colour: null },
      sprintWinner: null,
    },
    {
      round: 23,
      raceName: 'Qatar Grand Prix',
      country: 'Qatar',
      date: '2025-11-30T13:00:00Z',
      hasSprint: false,
      poleman: null,
      winner: { driverId: 'lando', code: 'NOR', name: 'Lando Norris', colour: null },
      sprintWinner: null,
    },
  ],
  drivers: [],
};

describe('HomeRaceModule', () => {
  it('chooses the winner from the greatest completed round, not array order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HomeRaceModule data={home(null)} overview={unsortedOverview} />
      </MemoryRouter>,
    );

    expect(html).toContain('Max Verstappen');
    expect(html).not.toContain('Lando Norris');
  });

  it('leads with the next GP and exposes its weekend details and schedule action', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HomeRaceModule
          data={home({
            raceName: 'Australian Grand Prix',
            round: 1,
            country: 'Australia',
            session: { type: 'race', startsAt: '2025-03-16T04:00:00Z' },
          })}
          overview={null}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('Australian Grand Prix');
    expect(html).toContain('Round 1');
    expect(html).toContain('Race');
    expect(html).toContain('Mar 16, 2025');
    expect(html).toContain('View full schedule');
    expect(html).not.toContain('Follow every');
    expect(html).not.toContain('ScheduleStandings');
  });

  it('shows the latest known winner and a replay-picker action off season', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HomeRaceModule
          data={home(null)}
          overview={overview({ driverId: 'max', code: 'VER', name: 'Max Verstappen', colour: null })}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('Abu Dhabi Grand Prix');
    expect(html).toContain('Max Verstappen');
    expect(html).toContain('Choose a replay');
    expect(html).toContain('href="/replay"');
  });

  it('does not invent a winner or event when completed data is unavailable', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HomeRaceModule data={home(null)} overview={{ season: 2025, rounds: [], drivers: [] }} />
      </MemoryRouter>,
    );

    expect(html).toContain('No completed race data is available yet.');
    expect(html).not.toContain('Grand Prix');
    expect(html).not.toContain('season is complete');
    expect(html).toContain('Choose a replay');
  });
});
