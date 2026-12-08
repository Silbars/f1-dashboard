import type { Race } from '@f1/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SchedulePage from '../src/pages/SchedulePage';

const useApi = vi.hoisted(() => vi.fn());
vi.mock('../src/lib/useApi', () => ({ useApi }));

const race = (overrides: Partial<Race> = {}): Race => ({
  season: 2026,
  round: 1,
  name: 'Australian Grand Prix',
  circuit: { id: 'albert-park', name: 'Albert Park', locality: 'Melbourne', country: 'Australia', lat: -37.8, long: 144.9 },
  sessions: [
    { type: 'qualifying', startsAt: '2026-03-07T05:00:00Z' },
    { type: 'race', startsAt: '2026-03-08T04:00:00Z' },
  ],
  ...overrides,
});

function renderSchedule(races: Race[]) {
  useApi.mockReturnValue({ isPending: false, isError: false, data: { data: races, stale: false } });
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/schedule?season=2026']}>
      <SchedulePage />
    </MemoryRouter>,
  );
}

describe('SchedulePage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T00:00:00Z'));
  });

  it('surfaces the next unfinished round with session details instead of a results link', () => {
    const html = renderSchedule([
      race(),
      race({ round: 2, name: 'Japanese Grand Prix', sessions: [{ type: 'race', startsAt: '2026-03-22T05:00:00Z' }] }),
    ]);

    expect(html).toContain('Next up');
    expect(html).toContain('Australian Grand Prix');
    expect(html).toContain('Qualifying');
    expect(html).toContain('Mar 7, 2026');
    expect(html).toContain('Jump to the next race');
    expect(html).not.toContain('href="/results/2026/1"');
  });

  it('links completed rounds to results while keeping later rounds available', () => {
    const html = renderSchedule([
      race({ round: 1, name: 'Bahrain Grand Prix', sessions: [{ type: 'race', startsAt: '2026-02-01T15:00:00Z' }] }),
      race({ round: 2, name: 'Saudi Arabian Grand Prix', sessions: [{ type: 'race', startsAt: '2026-03-15T17:00:00Z' }] }),
      race({ round: 3, name: 'Australian Grand Prix', sessions: [{ type: 'race', startsAt: '2026-04-05T04:00:00Z' }] }),
    ]);

    expect(html).toContain('Results');
    expect(html).toContain('href="/results/2026/1"');
    expect(html).toContain('Saudi Arabian Grand Prix');
    expect(html).toContain('Upcoming');
  });

  it('handles a completed season and rounds without published session details honestly', () => {
    const html = renderSchedule([
      race({ round: 1, name: 'Bahrain Grand Prix', sessions: [{ type: 'race', startsAt: '2026-02-01T15:00:00Z' }] }),
      race({ round: 2, name: 'Finale Grand Prix', sessions: [] }),
    ]);

    expect(html).not.toContain('Next up');
    expect(html).not.toContain('Jump to the next race');
    expect(html).toContain('Finale Grand Prix');
    expect(html).toContain('Schedule details unavailable');
    expect(html).not.toContain('Invalid Date');
  });
});
