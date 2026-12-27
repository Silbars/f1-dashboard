import { AppError } from '../errors.ts';

const HOUR = 3_600_000;

/** A past season fetched after it ended never changes; anything else is refreshed hourly. */
export function isStale(season: number, fetchedAt: Date, now: Date): boolean {
  if (season < now.getUTCFullYear() && fetchedAt.getUTCFullYear() > season) return false;
  return now.getTime() - fetchedAt.getTime() > HOUR;
}

export interface CacheResult<T> {
  data: T;
  stale: boolean;
}

const refreshing = new Set<string>();
const failed = new Set<string>(); // keys whose last refresh failed

/** An expired copy is served at once and refreshed behind the response; only a caller with no copy at all waits for the upstream. */
export async function cachedQuery<T>(opts: {
  key: string;
  season: number;
  load: () => Promise<{ data: T; fetchedAt: Date } | null>;
  fetch: () => Promise<T>;
  save: (data: T, fetchedAt: Date) => Promise<void>;
  now?: () => Date;
}): Promise<CacheResult<T>> {
  const { key } = opts;
  const now = (opts.now ?? (() => new Date()))();
  const cached = await opts.load();
  if (cached) {
    if (!isStale(opts.season, cached.fetchedAt, now)) return { data: cached.data, stale: false };
    if (!refreshing.has(key)) {
      refreshing.add(key);
      void opts
        .fetch()
        .then((fresh) => opts.save(fresh, now))
        .then(
          () => failed.delete(key),
          (err: Error) => {
            failed.add(key);
            console.warn(`Refreshing ${key} failed, serving the saved copy:`, err.message);
          },
        )
        .finally(() => refreshing.delete(key));
    }
    return { data: cached.data, stale: failed.has(key) };
  }

  let fresh: T;
  try {
    fresh = await opts.fetch();
  } catch (err) {
    console.error('Upstream failed and nothing is cached:', err);
    throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'The F1 data source is unavailable right now. Please try again shortly.');
  }
  await opts.save(fresh, now);
  failed.delete(key);
  return { data: fresh, stale: false };
}
