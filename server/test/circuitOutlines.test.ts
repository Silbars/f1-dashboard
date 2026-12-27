import type { Race } from '@f1/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CircuitOutlineModel } from '../src/models/CircuitOutline.ts';
import { clearDb, startDb, stopDb } from './db.ts';

vi.mock('../src/services/openf1.ts', async (importOriginal) => ({ ...(await importOriginal<object>()), openf1: vi.fn() }));
const { openf1 } = await import('../src/services/openf1.ts');
const { OUTLINE_VERSION, smooth, withOutlines } = await import('../src/services/circuitOutlines.ts');

const race = (round: number, id: string): Race => ({
  season: 2025,
  round,
  name: `Round ${round}`,
  circuit: { id, name: id, locality: 'Somewhere', country: 'Nowhere', lat: 0, long: 0 },
  sessions: [],
});

/** n points round a circle, as a car on a round track would record them. */
const circle = (n: number, r: number) => Array.from({ length: n }, (_, i): [number, number] => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
const rows = circle(300, 8000).map(([x, y], i) => ({ date: new Date(Date.UTC(2025, 2, 16, 5, 10) + i * 250).toISOString(), driver_number: 1, x: Math.round(x), y: Math.round(y) }));

/** Serves a finished race with one clean lap and its location trace, as OpenF1 would. */
function openf1Serves({ sessions, laps = [], locations = [] }: { sessions: unknown[]; laps?: unknown[]; locations?: unknown[] }) {
  vi.mocked(openf1).mockImplementation((async (path: string) => {
    if (path.startsWith('sessions?')) return sessions;
    if (path.startsWith('laps?')) return laps;
    if (path.startsWith('location?')) return locations;
    return [];
  }) as never);
}

const finishedRace = { session_key: 9001, date_start: '2025-03-16T05:00:00.000Z', date_end: '2025-03-16T07:00:00.000Z' };
const cleanLap = { driver_number: 1, lap_number: 2, date_start: '2025-03-16T05:10:00.000Z', lap_duration: 90, is_pit_out_lap: false };

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  vi.mocked(openf1).mockReset();
});

describe('smooth', () => {
  it('rounds a corner between the recorded points', () => {
    // A hairpin of 15 m radius recorded every 45 degrees: straight lines would cut 1.1 m off it.
    const out = smooth(circle(8, 150));
    const middles = out.map(([x, y], i) => {
      const [u, v] = out[(i + 1) % out.length]!;
      return Math.hypot((x + u) / 2, (y + v) / 2);
    });
    expect(Math.min(...middles)).toBeGreaterThan(144);
    expect(Math.max(...out.map(([x, y]) => Math.hypot(x, y)))).toBeLessThan(152);
  });

  it('skips a reading that jumps back', () => {
    // 1.5 m to the side and 5 m back, as in Las Vegas.
    const lap = circle(300, 8000);
    const [x, y] = lap[0]!; // heading straight up the y axis here
    const out = smooth([...lap.slice(225), lap[0]!, [x + 15, y - 50], ...lap.slice(1, 225)]);
    const forward = out.map((b, i) => {
      const [a, c] = [out.at(i - 1)!, out[(i + 1) % out.length]!];
      return (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
    });
    expect(Math.min(...forward)).toBeGreaterThan(0);
  });

  it('spends no points on a straight, and copes with a car standing still', () => {
    const square = [...Array.from({ length: 50 }, (_, i): [number, number] => [i * 100, 0]), [4900, 0], [4900, 4900], [0, 4900]] as [number, number][];
    const out = smooth(square);
    expect(out.flat().every(Number.isFinite)).toBe(true);
    expect(out.filter(([x, y]) => y === 0 && x > 200 && x < 4700)).toHaveLength(0);
  });
});

describe('withOutlines', () => {
  it('skips a race whose position feed froze and uses the one before', async () => {
    const older = { session_key: 9000, date_start: '2024-03-16T05:00:00.000Z', date_end: '2024-03-16T07:00:00.000Z' };
    openf1Serves({ sessions: [older, finishedRace], laps: [cleanLap] });
    const serve = vi.mocked(openf1).getMockImplementation()!;
    const frozen = rows.map((r, i) => ({ ...r, x: Math.floor(i / 15) * 100 + 1, y: 1 }));
    vi.mocked(openf1).mockImplementation((async (path: string) =>
      path.startsWith('location?') ? (path.includes('session_key=9001') ? frozen : rows) : serve(path)) as never);

    await withOutlines([race(1, 'hungaroring')]);
    await vi.waitFor(async () => expect(await CircuitOutlineModel.countDocuments({ circuitId: 'hungaroring' })).toBe(1));
    expect((await CircuitOutlineModel.findOne({ circuitId: 'hungaroring' }).lean())?.outline[0]).toEqual([8000, 0]);
  });

  it('serves an outline stored before the format changed while it fetches it again', async () => {
    openf1Serves({ sessions: [finishedRace], laps: [cleanLap], locations: rows });
    await CircuitOutlineModel.create({ circuitId: 'monza', outline: [[1, 2]] });
    const [first] = await withOutlines([race(1, 'monza')]);
    expect(first!.circuit.outline).toEqual([[1, 2]]);
    await vi.waitFor(async () => expect((await CircuitOutlineModel.findOne({ circuitId: 'monza' }).lean())?.version).toBe(OUTLINE_VERSION));
    expect((await withOutlines([race(1, 'monza')]))[0]!.circuit.outline![0]).toEqual([8000, 0]);
  });

  it('attaches the outline once the background fetch has stored it', async () => {
    openf1Serves({ sessions: [finishedRace], laps: [cleanLap], locations: rows });

    const first = await withOutlines([race(1, 'albert_park')]);
    expect(first[0]!.circuit.outline).toBeUndefined();

    await vi.waitFor(async () => expect(await CircuitOutlineModel.countDocuments({ circuitId: 'albert_park' })).toBe(1));
    const [second] = await withOutlines([race(1, 'albert_park')]);
    expect(second!.circuit.outline![0]).toEqual([8000, 0]);
  });

  it('never asks OpenF1 for a circuit it has no key for', async () => {
    openf1Serves({ sessions: [finishedRace], laps: [cleanLap], locations: rows });
    const races = await withOutlines([race(1, 'unknown_circuit')]);
    expect(races[0]!.circuit.outline).toBeUndefined();
    expect(openf1).not.toHaveBeenCalled();
  });

  it('records a circuit with no usable lap, so it is not fetched again', async () => {
    openf1Serves({ sessions: [] });
    await withOutlines([race(1, 'monza')]);
    await vi.waitFor(async () => expect(await CircuitOutlineModel.countDocuments({ circuitId: 'monza' })).toBe(1));
    expect((await CircuitOutlineModel.findOne({ circuitId: 'monza' }).lean())?.outline).toEqual([]);

    vi.mocked(openf1).mockClear();
    const races = await withOutlines([race(1, 'monza')]);
    expect(races[0]!.circuit.outline).toBeUndefined();
    expect(openf1).not.toHaveBeenCalled();
  });
});
