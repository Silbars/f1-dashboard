import { readFileSync } from 'node:fs';
import type { ReplaySample } from '@f1/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../src/config.ts';
import { ReplayChunkModel } from '../src/models/ReplayChunk.ts';
import { ReplaySessionModel } from '../src/models/ReplaySession.ts';
import { openf1, type OSession } from '../src/services/openf1.ts';
import { clearChunkMemory, forgetSession, getChunk, ingestSession, loadSession } from '../src/services/replay/store.ts';
import { pack } from '../src/services/replay/transform.ts';
import { pickNewestWeekends, startWarm, warm, warmStatus } from '../src/services/replay/warm.ts';
import { clearDb, startDb, stopDb } from './db.ts';

vi.mock('../src/services/openf1.ts', () => ({ openf1: vi.fn() }));
const { createApp } = await import('../src/app.ts');

const NOW = Date.parse('2026-10-19T12:00:00Z');
const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/openf1/${name}.json`, import.meta.url), 'utf8'));
const location10s = fixture('location-10s');

const session = (session_key: number, meeting_key: number, session_name: 'Race' | 'Sprint' | 'Practice', start: string, end: string): OSession => ({
  circuit_key: 4,
  session_key,
  session_name,
  session_type: session_name,
  meeting_key,
  date_start: start,
  date_end: end,
  year: 2026,
  country_name: 'X',
  location: 'X',
});
// The measured meetings: Spain 1294, Azerbaijan 1295, Bahrain 1308 and Singapore 1296 (with a sprint).
const SESSIONS: OSession[] = [
  session(11300, 1294, 'Race', '2026-09-13T13:00:00+00:00', '2026-09-13T15:00:00+00:00'),
  session(11301, 1295, 'Race', '2026-09-26T13:00:00+00:00', '2026-09-26T15:00:00+00:00'),
  session(11302, 1308, 'Race', '2026-10-04T13:00:00+00:00', '2026-10-04T15:00:00+00:00'),
  session(11386, 1296, 'Sprint', '2026-10-10T19:00:00+00:00', '2026-10-10T20:00:00+00:00'),
  session(11388, 1296, 'Race', '2026-10-11T12:03:39+00:00', '2026-10-11T13:50:00+00:00'),
  session(11399, 1310, 'Race', '2026-10-19T11:00:00+00:00', '2026-10-19T11:59:00+00:00'), // ended 1 min ago: not finished
];
const MEETINGS = [
  { meeting_key: 1294, meeting_name: 'Spanish Grand Prix', year: 2026 },
  { meeting_key: 1295, meeting_name: 'Azerbaijan Grand Prix', year: 2026 },
  { meeting_key: 1308, meeting_name: 'Bahrain Grand Prix', year: 2026 },
  { meeting_key: 1296, meeting_name: 'Singapore Grand Prix', year: 2026 },
];

/** OpenF1 answers from the fixtures; location answers filter the 10 s window by its date range. */
function answer(path: string): unknown[] {
  if (path.startsWith('sessions?')) return path.endsWith('2026') ? SESSIONS : [];
  if (path.startsWith('meetings?')) return path.endsWith('2026') ? MEETINGS : [];
  const name = path.split('?')[0]!;
  if (name === 'location') {
    if (path.includes('driver_number=')) return location10s;
    const from = Date.parse(/date>=([^&]+)/.exec(path)![1]!);
    const to = Date.parse(/date<([^&]+)/.exec(path)![1]!);
    return location10s.filter((r: { date: string }) => Date.parse(r.date) >= from && Date.parse(r.date) < to);
  }
  if (name === 'car_data') return location10s.map((r: { date: string; driver_number: number }) => ({ date: r.date, driver_number: r.driver_number, speed: 123 }));
  return fixture(name);
}

async function waitForIdle() {
  while (warmStatus().running) await new Promise((r) => setTimeout(r, 20));
}

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await waitForIdle();
  clearChunkMemory();
  vi.mocked(openf1).mockReset();
  vi.mocked(openf1).mockImplementation(async (path: string) => answer(path) as never);
});

describe('pickNewestWeekends', () => {
  it('draws the circuit from an earlier race when the position feed was frozen', async () => {
    const lap = Array.from({ length: 200 }, (_, i) => ({ driver_number: 1, date: new Date(Date.parse('2025-08-03T13:10:00Z') + i * 400).toISOString(), x: Math.round(5000 * Math.cos(i / 32)), y: Math.round(5000 * Math.sin(i / 32)), z: 0 }));
    const old = { ...SESSIONS[0]!, session_key: 9001, date_start: '2025-08-03T13:00:00+00:00', date_end: '2025-08-03T15:00:00+00:00' };
    vi.mocked(openf1).mockImplementation(async (path: string) => {
      if (path.startsWith('sessions?circuit_key=')) return [old] as never;
      if (path.startsWith('location?session_key=9001')) return lap as never;
      if (path.startsWith('location?') && path.includes('driver_number=')) return Array.from({ length: 200 }, (_, i) => ({ ...lap[i]!, x: Math.floor(i / 20) * 100 + 1, y: 1 })) as never;
      return answer(path) as never;
    });
    await ingestSession(SESSIONS[0]!, 'Spanish Grand Prix');
    const { outline } = (await ReplaySessionModel.findOne({ sessionKey: SESSIONS[0]!.session_key }))!;
    expect(outline[0]).toEqual([5000, 0]);
  });

  it('keeps the Race and Sprint of the 3 newest weekends by date, not meeting key', () => {
    const keys = pickNewestWeekends(SESSIONS, NOW).map((s) => s.session_key);
    expect(keys.sort()).toEqual([11301, 11302, 11386, 11388].sort());
  });

  it('excludes a session that ended less than 30 minutes ago', () => {
    expect(pickNewestWeekends(SESSIONS, NOW).some((s) => s.session_key === 11399)).toBe(false);
  });
});

describe('warm', () => {
  it('stores the picked sessions completely and deletes older ones', async () => {
    await ReplaySessionModel.create({
      sessionKey: 1,
      meetingKey: 1000,
      meetingName: 'Old GP',
      countryName: 'X',
      sessionType: 'Race',
      startsAt: new Date('2025-01-01T00:00:00Z'),
      durationMs: 60_000,
      totalLaps: 1,
      drivers: [],
      outline: [],
      data: pack({}),
      complete: true,
    });
    await ReplayChunkModel.create({ sessionKey: 1, minute: 0, data: pack([]) });

    const result = await warm(NOW);
    expect(result.stored.sort()).toEqual([11301, 11302, 11386, 11388]);
    expect(result.deleted).toEqual([1]);
    const stored = await ReplaySessionModel.find({}, { sessionKey: 1, complete: 1 }).lean();
    expect(stored.every((d) => d.complete)).toBe(true);
    expect(await ReplayChunkModel.countDocuments({ sessionKey: 11388 })).toBe(104);
    expect(await ReplayChunkModel.countDocuments({ sessionKey: 1 })).toBe(0);
  });

  it('makes no OpenF1 location calls when run again', async () => {
    await warm(NOW);
    vi.mocked(openf1).mockClear();
    await warm(NOW);
    const calls = vi.mocked(openf1).mock.calls.map(([p]) => p);
    expect(calls.filter((p) => p.startsWith('location'))).toHaveLength(0);
  });

  it('stores speeds, lap timing and the shape of a lap', async () => {
    await warm(NOW);
    const s = (await loadSession(11388))!;
    expect(s.data.timing).toHaveLength(fixture('laps').length);
    expect((await getChunk(s, 0)).every((x) => x[4] === 123)).toBe(true);
  });

  it('fetches a session again when an older version of the app stored it, and picks up where it stopped', async () => {
    await warm(NOW);
    await ReplaySessionModel.updateOne({ sessionKey: 11388 }, { $unset: { version: 1 } });
    await ReplayChunkModel.updateMany({ sessionKey: 11388, minute: { $lt: 3 } }, { $unset: { version: 1 } });
    vi.mocked(openf1).mockClear();
    expect((await warm(NOW)).stored).toEqual([11388]);
    const minutes = vi.mocked(openf1).mock.calls.filter(([p]) => p.startsWith('location') && !p.includes('driver_number='));
    expect(minutes).toHaveLength(3);
  });

  it('keeps existing replays when OpenF1 fails', async () => {
    await ReplaySessionModel.create({
      sessionKey: 1,
      meetingKey: 1000,
      meetingName: 'Old GP',
      countryName: 'X',
      sessionType: 'Race',
      startsAt: new Date('2025-01-01T00:00:00Z'),
      durationMs: 60_000,
      totalLaps: 1,
      drivers: [],
      outline: [],
      data: pack({}),
      complete: true,
    });
    vi.mocked(openf1).mockRejectedValue(new Error('OpenF1 down'));
    await expect(warm(NOW)).rejects.toThrow('OpenF1 down');
    expect(await ReplaySessionModel.countDocuments({ sessionKey: 1 })).toBe(1);
  });

  it('starts at most one run at a time', async () => {
    forgetSession(11388);
    expect(startWarm()).toEqual({ started: true });
    expect(startWarm()).toEqual({ started: false });
    await waitForIdle();
    expect(warmStatus()).toMatchObject({ running: false, error: null });
  });
});

describe('replay routes', () => {
  const app = createApp();

  it('GET /api/replay/sessions lists stored sessions, newest first', async () => {
    const base = { meetingKey: 1, meetingName: 'GP', countryName: 'X', durationMs: 60_000, totalLaps: 1, drivers: [], outline: [], data: pack({}) };
    await ReplaySessionModel.create({ ...base, sessionKey: 1, sessionType: 'Race', startsAt: new Date('2026-10-01T00:00:00Z') });
    await ReplaySessionModel.create({ ...base, sessionKey: 2, sessionType: 'Sprint', startsAt: new Date('2026-10-11T00:00:00Z') });
    const res = await request(app).get('/api/replay/sessions');
    expect(res.status).toBe(200);
    expect(res.body.map((s: { sessionKey: number }) => s.sessionKey)).toEqual([2, 1]);
    expect(res.body[0]).not.toHaveProperty('data');
    expect(res.body[0]).toMatchObject({ sessionType: 'Sprint', startsAt: '2026-10-11T00:00:00.000Z' });
  });

  describe('one session', () => {
    beforeEach(async () => {
      forgetSession(5);
      const samples: ReplaySample[] = [];
      for (let t = 0; t < 60_000; t += 250) {
        const p = Math.min(t / 40_000, 1) * 4000;
        samples.push([1, t, p < 2000 ? p : 4000 - p, p < 2000 ? 0 : 50, 200]);
      }
      const data = {
        laps: [[1, 1, 0], [1, 2, 40_000]],
        positions: [],
        intervals: [],
        stints: [],
        events: [{ t: 10, category: 'SafetyCar', flag: null, message: 'SAFETY CAR DEPLOYED' }],
        timing: [
          { n: 1, lap: 1, t: 0, time: 40, sectors: [10, 20, 10], speeds: [300, 280, 310], minis: ['g', 'y', 'p'] },
          { n: 1, lap: 2, t: 40_000, time: null, sectors: [null, null, null], speeds: [null, null, null], minis: ['', '', ''] },
        ],
      };
      await ReplaySessionModel.create({
        sessionKey: 5, meetingKey: 1, meetingName: 'GP', countryName: 'X', sessionType: 'Race', startsAt: new Date('2026-10-11T00:00:00Z'),
        durationMs: 60_000, totalLaps: 2, drivers: [], outline: [[0, 0], [2000, 0], [2000, 50], [0, 50]], data: pack(data),
        shape: { lines: [0.25, 0.75], pace: Array.from({ length: 401 }, (_, i) => i / 400) },
      });
      await ReplayChunkModel.create({ sessionKey: 5, minute: 0, data: pack(samples) });
    });

    it('GET /api/replay/:sessionKey/timing answers every lap, the timing lines and the safety cars', async () => {
      const res = await request(app).get('/api/replay/5/timing');
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ lines: [0.25, 0.75], laps: [{ n: 1, lap: 1, sectors: [10, 20, 10] }, { lap: 2 }], safetyCars: [{ from: 10, to: 60_000, status: 'SAFETY CAR' }] });
      expect((await request(app).get('/api/replay/99/timing')).status).toBe(404);
    });

    it('GET /api/replay/:sessionKey/laps/:n/:lap answers when the car reached each point of the lap', async () => {
      const res = await request(app).get('/api/replay/5/laps/1/1');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(401);
      expect(res.body.at(-1)).toBe(40_000);
      expect((await request(app).get('/api/replay/5/laps/1/9')).status).toBe(404);
      expect((await request(app).get('/api/replay/5/laps/one/1')).status).toBe(400);
    });
  });

  it('internal warm routes need the bearer token', async () => {
    const denied = await request(app).post('/api/internal/warm');
    expect(denied.status).toBe(401);
    expect(denied.body.error.code).toBe('UNAUTHENTICATED');
    expect((await request(app).get('/api/internal/warm').set('Authorization', 'Bearer wrong')).status).toBe(401);

    const ok = await request(app).post('/api/internal/warm').set('Authorization', `Bearer ${config.WARM_TOKEN}`);
    expect(ok.status).toBe(202);
    expect(ok.body).toEqual({ started: true });
    await waitForIdle();

    const status = await request(app).get('/api/internal/warm').set('Authorization', `Bearer ${config.WARM_TOKEN}`);
    expect(status.status).toBe(200);
    expect(status.body).toMatchObject({ running: false, startedAt: expect.any(String), finishedAt: expect.any(String) });
  });
});
