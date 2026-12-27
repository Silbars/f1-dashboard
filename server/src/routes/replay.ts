import type { ReplaySessionSummary } from '@f1/shared';
import { type RequestHandler, Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { config } from '../config.ts';
import { AppError } from '../errors.ts';
import { EDGE_CACHE } from '../middleware/edgeCache.ts';
import { validate } from '../middleware/validate.ts';
import { ReplaySessionModel } from '../models/ReplaySession.ts';
import { loadSession, timingOf, traceOf } from '../services/replay/store.ts';
import { startWarm, warmStatus } from '../services/replay/warm.ts';

export function replayRouter() {
  const r = Router();
  r.get('/sessions', async (_req, res) => {
    const docs = await ReplaySessionModel.find({}, { data: 0, drivers: 0, outline: 0 }).sort({ startsAt: -1 }).lean();
    const out: ReplaySessionSummary[] = docs.map((d) => ({
      sessionKey: d.sessionKey,
      meetingKey: d.meetingKey,
      meetingName: d.meetingName,
      countryName: d.countryName,
      sessionType: d.sessionType,
      startsAt: d.startsAt.toISOString(),
      durationMs: d.durationMs,
      totalLaps: d.totalLaps,
    }));
    res.json(out);
  });

  const Session = z.object({ sessionKey: z.coerce.number().int().positive() });
  const load = async (sessionKey: number) => {
    const session = await loadSession(sessionKey);
    if (!session) throw new AppError(404, 'NOT_FOUND', `No stored replay ${sessionKey}`);
    return session;
  };
  r.get('/:sessionKey/timing', validate({ params: Session }), async (_req, res) => {
    const session = await load(res.locals.params.sessionKey);
    res.set(EDGE_CACHE).json(timingOf(session));
  });
  r.get(
    '/:sessionKey/laps/:n/:lap',
    validate({ params: Session.extend({ n: z.coerce.number().int().positive(), lap: z.coerce.number().int().positive() }) }),
    async (_req, res) => {
      const { sessionKey, n, lap } = res.locals.params;
      const trace = await traceOf(await load(sessionKey), n, lap);
      if (!trace) throw new AppError(404, 'NOT_FOUND', `No lap ${lap} for car ${n}`);
      res.set(EDGE_CACHE).json(trace);
    },
  );
  return r;
}

/** Constant-time comparison of `Authorization: Bearer <token>`; a missing or unset token never matches. */
const requireWarmToken: RequestHandler = (req, _res, next) => {
  const expected = config.WARM_TOKEN;
  const given = Buffer.from(req.get('authorization') ?? '');
  const want = Buffer.from(`Bearer ${expected ?? ''}`);
  if (!expected || given.length !== want.length || !timingSafeEqual(given, want)) {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Missing or invalid token'));
  }
  next();
};

export function internalRouter() {
  const r = Router();
  r.use(requireWarmToken);
  r.post('/warm', (_req, res) => res.status(202).json(startWarm()));
  r.get('/warm', (_req, res) => res.json(warmStatus()));
  return r;
}
