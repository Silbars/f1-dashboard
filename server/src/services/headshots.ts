import { HeadshotsModel } from '../models/Headshots.ts';
import { withMeta } from './f1data.ts';
import { type ODriver, type OSession, openf1 } from './openf1.ts';

const FAIL_RETRY = 300_000;
const WAIT_MS = 8_000; // OpenF1 calls are queued 2 s apart; a slow lookup must not hold the page up

type Photos = [code: string, url: string][];

const retryAt = new Map<number, number>(); // seasons with nothing stored whose lookup failed

/** OpenF1 lists a headshot per driver per session; the season's last finished race has everyone who drove. */
async function lookup(year: number): Promise<Photos> {
  const last = (await openf1<OSession>(`sessions?year=${year}&session_name=Race`))
    .filter((s) => Date.parse(s.date_end) < Date.now())
    .sort((a, b) => a.date_start.localeCompare(b.date_start))
    .at(-1);
  if (!last) return [];
  const drivers = await openf1<ODriver>(`drivers?session_key=${last.session_key}`);
  // The default 1col crop is soft at card size; 2col is the next size up.
  const photos = drivers.flatMap((d): Photos => (d.headshot_url ? [[d.name_acronym, d.headshot_url.replace('/1col/', '/2col/')]] : []));
  // Every finished race has photos, so none is a fault. Storing it would leave a past season without them for good.
  if (photos.length === 0) throw new Error(`OpenF1 returned no headshots for session ${last.session_key}`);
  return photos;
}

/** Headshot URL by driver code, stored in Mongo. Empty when OpenF1 has none, is down or is slow; a later request tries again. */
export async function headshots(year: number): Promise<Map<string, string>> {
  if ((retryAt.get(year) ?? 0) > Date.now()) return new Map();
  const run = withMeta<Photos>(
    `headshots:${year}`,
    year,
    async () => (await HeadshotsModel.findOne({ season: year }).lean<{ photos: Photos }>())?.photos ?? [],
    () => lookup(year),
    async (photos) => {
      await HeadshotsModel.updateOne({ season: year }, { $set: { photos } }, { upsert: true });
    },
  ).then(
    (r) => new Map(r.data),
    (err: Error) => {
      console.warn('Headshot lookup failed:', err.message);
      retryAt.set(year, Date.now() + FAIL_RETRY);
      return new Map<string, string>();
    },
  );
  return Promise.race([run, new Promise<Map<string, string>>((r) => setTimeout(() => r(new Map()), WAIT_MS).unref())]);
}
