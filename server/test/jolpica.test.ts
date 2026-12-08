import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchJson } from '../src/services/queue.ts';
import { jolpica } from '../src/services/jolpica.ts';

const JOLPICA_USER_AGENT = 'Silbars-F1-Dashboard/1.0 (+https://github.com/Silbars/f1-dashboard)';

function schedulePage(total: string, round: string) {
  return {
    MRData: {
      total,
      RaceTable: {
        Races: [
          {
            season: '2025',
            round,
            raceName: `Test Grand Prix ${round}`,
            date: '2025-03-16',
            Circuit: {
              circuitId: 'test-circuit',
              circuitName: 'Test Circuit',
              Location: { lat: '1', long: '2', locality: 'Test', country: 'Testland' },
            },
          },
        ],
      },
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Jolpica HTTP identity', () => {
  it('identifies every paginated Jolpica request while preserving JSON acceptance', async () => {
    const requests: RequestInit[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      requests.push(init ?? {});
      const offset = new URL(String(_url)).searchParams.get('offset');
      return new Response(JSON.stringify(schedulePage('101', offset === '0' ? '1' : '2')), {
        headers: { 'content-type': 'application/json' },
      });
    });

    const races = await jolpica.schedule(2025);

    expect(races).toHaveLength(2);
    expect(requests).toHaveLength(2);
    for (const init of requests) {
      const headers = new Headers(init.headers);
      expect(headers.get('Accept')).toBe('application/json');
      expect(headers.get('User-Agent')).toBe(JOLPICA_USER_AGENT);
    }
  });

  it('does not apply the Jolpica identity to generic fetchJson calls', async () => {
    const requests: RequestInit[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      requests.push(init ?? {});
      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'content-type': 'application/json' },
      });
    });

    await expect(fetchJson<{ ok: boolean }>('https://api.openf1.org/v1/test')).resolves.toEqual({ ok: true });

    const headers = new Headers(requests[0]?.headers);
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.get('User-Agent')).toBeNull();
  });
});
