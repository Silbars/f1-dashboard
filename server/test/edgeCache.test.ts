import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CacheMeta } from '../src/models/CacheMeta.ts';
import { clearDb, startDb, stopDb } from './db.ts';

vi.mock('../src/services/jolpica.ts', () => ({
  jolpica: { schedule: vi.fn(async () => []), standings: vi.fn(async () => null), teams: vi.fn(async () => []) },
}));
const { jolpica } = await import('../src/services/jolpica.ts');
const { createApp } = await import('../src/app.ts');

const EDGE = 'cloudflare-cdn-cache-control';
const clientDir = mkdtempSync(path.join(tmpdir(), 'client-'));
writeFileSync(path.join(clientDir, 'index.html'), '<!doctype html><div id="root"></div>');
const app = createApp({ clientDir });

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe('what Cloudflare may keep', () => {
  it.each(['/drivers', '/api/home', '/api/seasons/2025/standings/drivers'])('keeps the page and public data for everyone, and browsers check back: %s', async (url) => {
    const res = await request(app).get(url).expect(200);
    expect(res.headers[EDGE]).toBe('max-age=60, stale-while-revalidate=3600');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it("never keeps a logged-in user's home page or account", async () => {
    const user = request.agent(app); // keeps the login cookie
    const registered = await user.post('/api/auth/register').send({ email: 'a@example.com', password: 'password123', displayName: 'A' });
    for (const res of [registered, await user.get('/api/home'), await user.get('/api/auth/me')]) {
      expect(res.status).toBeLessThan(300);
      expect(res.headers[EDGE]).toBeUndefined();
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });

  it('never keeps errors', async () => {
    for (const url of ['/api/nope', '/api/seasons/1900/schedule', '/api/auth/me']) {
      const res = await request(app).get(url);
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.headers[EDGE]).toBeUndefined();
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });

  it('never keeps a "Showing saved data" answer, so the notice ends with the outage', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await request(app).get('/api/seasons/2025/schedule');
    await CacheMeta.updateOne({ key: 'schedule:2025' }, { $set: { fetchedAt: new Date('2025-06-01T00:00:00Z') } });
    vi.mocked(jolpica.schedule).mockRejectedValue(new Error('down'));
    await vi.waitFor(async () => {
      const res = await request(app).get('/api/seasons/2025/schedule');
      expect(res.headers['x-data-stale']).toBe('true');
      expect(res.headers[EDGE]).toBeUndefined();
      expect(res.headers['cache-control']).toBe('no-store');
    });
    warn.mockRestore();
  });
});
