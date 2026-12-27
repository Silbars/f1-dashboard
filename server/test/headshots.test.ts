import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CacheMeta } from '../src/models/CacheMeta.ts';
import { HeadshotsModel } from '../src/models/Headshots.ts';
import { clearDb, startDb, stopDb } from './db.ts';

vi.mock('../src/services/openf1.ts', () => ({ openf1: vi.fn() }));
const { openf1 } = await import('../src/services/openf1.ts');
const { headshots } = await import('../src/services/headshots.ts');

const race = (session_key: number, day: string) => ({ session_key, date_start: `${day}T13:00:00Z`, date_end: `${day}T15:00:00Z` });
const answer = (sessions: unknown[], drivers: Record<number, unknown[]>) =>
  vi.mocked(openf1).mockImplementation(async (path) => (path.startsWith('sessions') ? sessions : (drivers[Number(path.split('=')[1])] ?? [])) as never);
const NOR = { name_acronym: 'NOR', headshot_url: 'https://media.formula1.com/1col/nor.png' };

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  vi.mocked(openf1).mockReset();
});

describe('headshots', () => {
  it("takes the photos from the season's last finished race and stores them", async () => {
    answer([race(2, '2025-12-07'), race(1, '2025-03-16'), race(3, '2999-01-01')], { 2: [NOR, { name_acronym: 'XXX', headshot_url: null }] });
    const photos = [['NOR', 'https://media.formula1.com/2col/nor.png']];
    expect([...(await headshots(2025))]).toEqual(photos);
    expect((await HeadshotsModel.findOne({ season: 2025 }).lean())?.photos).toEqual(photos);
  });

  it('reads photos stored before a restart without asking OpenF1', async () => {
    await HeadshotsModel.create({ season: 2024, photos: [['VER', 'ver.png']] });
    await CacheMeta.create({ key: 'headshots:2024', fetchedAt: new Date() });
    expect((await headshots(2024)).get('VER')).toBe('ver.png');
    expect(openf1).not.toHaveBeenCalled();
  });

  it('remembers that a season has no races on OpenF1', async () => {
    answer([], {});
    expect((await headshots(2010)).size).toBe(0);
    expect((await headshots(2010)).size).toBe(0);
    expect(openf1).toHaveBeenCalledOnce();
  });

  it('stores nothing when a finished race comes back without photos, and holds off before asking again', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    answer([race(9, '2023-11-26')], {});
    expect((await headshots(2023)).size).toBe(0);
    expect((await headshots(2023)).size).toBe(0);
    expect(openf1).toHaveBeenCalledTimes(2); // one lookup: sessions, then drivers
    expect(await HeadshotsModel.countDocuments()).toBe(0);
    error.mockRestore();
  });
});
