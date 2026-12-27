import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

const dir = mkdtempSync(path.join(tmpdir(), 'client-'));
writeFileSync(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
mkdirSync(path.join(dir, 'assets'));
writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log(1)');
writeFileSync(path.join(dir, 'flag.png'), 'png');
const app = createApp({ clientDir: dir });

describe('serving the built client', () => {
  it('serves assets', async () => {
    const res = await request(app).get('/assets/app.js');
    expect(res.status).toBe(200);
    expect(res.text).toBe('console.log(1)');
  });

  it('lets browsers keep hashed assets for a year, other files for an hour, and the page not at all', async () => {
    const cacheControl = async (url: string) => (await request(app).get(url)).headers['cache-control'];
    expect(await cacheControl('/assets/app.js')).toBe('public, max-age=31536000, immutable');
    expect(await cacheControl('/flag.png')).toBe('public, max-age=3600');
    expect(await cacheControl('/')).toBe('public, max-age=0');
  });

  it('lets pages load images from formula1.com', async () => {
    const res = await request(app).get('/drivers');
    expect(res.headers['content-security-policy']).toMatch(/img-src [^;]*https:\/\/media\.formula1\.com https:\/\/www\.formula1\.com/);
  });

  it('404s missing assets instead of serving index.html', async () => {
    expect((await request(app).get('/assets/missing.js')).status).toBe(404);
  });

  it('falls back to index.html for client routes', async () => {
    const res = await request(app).get('/drivers/2025/norris');
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="root"');
  });

  it('keeps unknown API routes as JSON 404s', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('serves index.html when the client dir sits under a dot-directory', async () => {
    const dotDir = mkdtempSync(path.join(tmpdir(), '.client-'));
    writeFileSync(path.join(dotDir, 'index.html'), '<!doctype html><div id="root"></div>');
    const res = await request(createApp({ clientDir: dotDir })).get('/drivers/2025/norris');
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="root"');
  });
});
