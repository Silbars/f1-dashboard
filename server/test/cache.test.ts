import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../src/errors.ts';
import { cachedQuery, isStale } from '../src/services/cache.ts';

const at = (iso: string) => new Date(iso);

describe('isStale', () => {
  const now = at('2026-10-15T12:00:00Z');

  it('never expires a past season fetched after it ended', () => {
    expect(isStale(2024, at('2025-01-10T00:00:00Z'), now)).toBe(false);
  });

  it('expires a past season that was fetched while it was still running', () => {
    expect(isStale(2025, at('2025-12-01T00:00:00Z'), now)).toBe(true);
  });

  it('expires current-season data after one hour', () => {
    expect(isStale(2026, at('2026-10-15T11:30:00Z'), now)).toBe(false);
    expect(isStale(2026, at('2026-10-15T10:59:00Z'), now)).toBe(true);
  });
});

describe('cachedQuery', () => {
  const now = () => at('2026-10-15T12:00:00Z');
  const fresh = { data: 'cached', fetchedAt: at('2026-10-15T11:50:00Z') };
  const old = { data: 'cached', fetchedAt: at('2026-10-15T09:00:00Z') };

  it('returns fresh cache without calling upstream', async () => {
    const fetch = vi.fn();
    const r = await cachedQuery({ key: 'fresh', season: 2026, load: async () => fresh, fetch, save: vi.fn(), now });
    expect(r).toEqual({ data: 'cached', stale: false });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('answers with the expired copy at once and refreshes behind it', async () => {
    const upstream = Promise.withResolvers<string>();
    const save = vi.fn();
    const r = await cachedQuery({ key: 'expired', season: 2026, load: async () => old, fetch: () => upstream.promise, save, now });
    expect(r).toEqual({ data: 'cached', stale: false });
    expect(save).not.toHaveBeenCalled();
    upstream.resolve('new');
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith('new', now()));
  });

  it('runs one refresh per key at a time', async () => {
    const upstream = Promise.withResolvers<string>();
    const fetch = vi.fn(() => upstream.promise);
    const save = vi.fn();
    const ask = () => cachedQuery({ key: 'single', season: 2026, load: async () => old, fetch, save, now });
    await ask();
    await ask();
    expect(fetch).toHaveBeenCalledOnce();
    upstream.resolve('new');
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
  });

  it('fetches when nothing is cached', async () => {
    const r = await cachedQuery({ key: 'empty', season: 2026, load: async () => null, fetch: async () => 'new', save: vi.fn(), now });
    expect(r).toEqual({ data: 'new', stale: false });
  });

  it('marks the copy stale once a refresh has failed, until one succeeds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetch = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('down'));
    const save = vi.fn();
    const ask = () => cachedQuery({ key: 'failing', season: 2026, load: async () => old, fetch, save, now });
    expect((await ask()).stale).toBe(false); // the failure is not known yet
    await vi.waitFor(async () => expect(await ask()).toEqual({ data: 'cached', stale: true }));
    expect(warn).toHaveBeenCalled();
    fetch.mockResolvedValue('new');
    await vi.waitFor(async () => expect((await ask()).stale).toBe(false));
    warn.mockRestore();
  });

  it('throws 503 UPSTREAM_UNAVAILABLE when upstream fails and nothing is cached', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const p = cachedQuery({
      key: 'down',
      season: 2026,
      load: async () => null,
      fetch: async () => {
        throw new Error('down');
      },
      save: vi.fn(),
      now,
    });
    await expect(p).rejects.toMatchObject({ status: 503, code: 'UPSTREAM_UNAVAILABLE' });
    await expect(p).rejects.toBeInstanceOf(AppError);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});
