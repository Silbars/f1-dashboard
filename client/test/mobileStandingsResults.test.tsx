import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DriverCard, SeasonOverview, Standings } from '@f1/shared';

const apiData = vi.hoisted(() => new Map<string, unknown>());
vi.mock('../src/lib/useApi', () => ({
  useApi: (path: string) => ({ data: { data: apiData.get(path) }, isLoading: false, isError: false }),
}));

import StandingsPage from '../src/pages/StandingsPage';
import SeasonResultsPage from '../src/pages/SeasonResultsPage';
import { SeasonCharts } from '../src/components/SeasonCharts';

const standings: Standings = {
  season: 2025,
  afterRound: 4,
  kind: 'driver',
  entries: [
    { position: 1, points: 100, wins: 3, id: 'long-name', name: 'A Very Long Driver Name', code: 'LNG', teamId: 'team', teamName: 'Long Team', },
    { position: null, points: 100, wins: 1, id: 'second', name: 'Second Driver', code: 'SEC', teamId: null, teamName: null },
  ],
};

const constructorStandings: Standings = {
  ...standings,
  kind: 'constructor',
  entries: [
    { ...standings.entries[0]!, id: 'team', name: 'Long Team', code: null, teamId: null, teamName: null },
    { ...standings.entries[1]!, position: 2, id: 'team-2', name: 'Another Team', code: null },
  ],
};

const cards: DriverCard[] = [
  { driverId: 'long-name', givenName: 'A Very Long', familyName: 'Driver Name', code: 'LNG', number: 1, nationality: 'X', dateOfBirth: null, headshot: null, teamId: 'team', teamName: 'Long Team', colour: '#fff' },
  { driverId: 'second', givenName: 'Second', familyName: 'Driver', code: 'SEC', number: 2, nationality: 'X', dateOfBirth: null, headshot: null, teamId: null, teamName: null, colour: null },
];

const overview: SeasonOverview = {
  season: 2025,
  rounds: [
    { round: 1, raceName: 'Alpha Grand Prix', country: 'A', date: '2025-03-01', hasSprint: true, poleman: { driverId: 'second', code: 'SEC', name: 'Second Driver', colour: null }, winner: { driverId: 'long-name', code: 'LNG', name: 'A Very Long Driver Name', colour: null }, sprintWinner: { driverId: 'second', code: 'SEC', name: 'Second Driver', colour: null } },
    { round: 2, raceName: 'Beta Grand Prix', country: 'B', date: '2025-03-08', hasSprint: false, poleman: null, winner: null, sprintWinner: null },
  ],
  drivers: [
    { driverId: 'long-name', code: 'LNG', name: 'A Very Long Driver Name', colour: null, teamId: 'team', teamName: 'Long Team', race: { 1: { positionText: '1', points: 25 } }, sprint: {} },
  ],
};

beforeEach(() => {
  apiData.clear();
  apiData.set('/seasons/2025/standings/drivers', standings);
  apiData.set('/seasons/2025/standings/constructors', constructorStandings);
  apiData.set('/seasons/2025/drivers', cards);
  apiData.set('/seasons/2025/overview', overview);
});

describe('mobile standings and results', () => {
  it('keeps rank, driver, points, gap and season navigation in the primary standings view', () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/standings/drivers?season=2025']}><StandingsPage kind="drivers" /></MemoryRouter>);
    expect(html).toContain('>Gap<');
    expect(html.match(/>Leader</g)).toHaveLength(1);
    expect(html).toContain('>0<');
    expect(html).toContain('A Very Long Driver Name');
    expect(html).toContain('href="/standings/constructors?season=2025"');
    expect(html).not.toContain('Season progress');
  });

  it('keeps the constructors gap and canonical season switch on a phone', () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/standings/constructors?season=2025']}><StandingsPage kind="constructors" /></MemoryRouter>);
    expect(html).toContain('>Gap<');
    expect(html.match(/>Leader</g)).toHaveLength(1);
    expect(html).toContain('>0<');
    expect(html).toContain('href="/standings/drivers?season=2025"');
  });

  it('makes trends opt-in and exposes a touch and keyboard round selector', () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/standings/drivers?season=2025']}><StandingsPage kind="drivers" /></MemoryRouter>);
    expect(html).toContain('Show trends');
    const chart = renderToStaticMarkup(<MemoryRouter><SeasonCharts season={2025} /></MemoryRouter>);
    expect(chart).toContain('aria-label="Round"');
    expect(chart).toContain('type="range"');
  });

  it('leads mobile results with event and winner while keeping the matrix on demand', () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/results?season=2025']}><SeasonResultsPage /></MemoryRouter>);
    expect(html.indexOf('Alpha Grand Prix')).toBeLessThan(html.indexOf('Season matrix'));
    expect(html).toContain('A Very Long Driver Name');
    expect(html).toContain('Season matrix');
    expect(html).toContain('<details');
  });

  it('keeps secondary result metadata available in the mobile result card', () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/results?season=2025']}><SeasonResultsPage /></MemoryRouter>);
    const mobile = html.slice(html.indexOf('md:hidden'), html.indexOf('hidden overflow-x-auto'));
    expect(mobile).toContain('A');
    expect(mobile).toContain('Second Driver');
    expect(mobile).toContain('Pole');
    expect(mobile).toContain('Sprint winner');
  });
});
