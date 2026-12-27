import type { Response } from 'express';
import { EDGE_CACHE } from '../middleware/edgeCache.ts';
import type { CacheResult } from '../services/cache.ts';

export const stale = (...results: CacheResult<unknown>[]): boolean => results.some((r) => r.stale);

export function send<T>(res: Response, result: CacheResult<T>): void {
  if (result.stale) res.set('X-Data-Stale', 'true');
  else if (!res.locals.userId) res.set(EDGE_CACHE); // a logged-in user's answer is theirs alone
  res.json(result.data);
}
