import type { ReplayDriver, ReplayLap, ReplayLapTrace, ReplaySample, ReplaySessionSummary, ReplaySessionType, ReplayTiming } from '@f1/shared';
import { ReplayChunkModel } from '../../models/ReplayChunk.ts';
import { type LapShape, ReplaySessionModel, type StoredTrack } from '../../models/ReplaySession.ts';
import { type OCarData, type OInterval, type ODriver, type OLap, type OLocation, type OPosition, type ORaceControl, type OSession, type OStint, openf1 } from '../openf1.ts';
import { fetchOutline, isLive } from '../circuitOutlines.ts';
import { lapTrace, measureShape } from './shape.ts';
import { fetchTrack } from './track.ts';
import { buildReplayData, outlineLap, pack, type ReplayData, raceWindow, safetyCars, toDrivers, toSamples, unpack } from './transform.ts';

const MINUTE = 60_000;
const CHUNK_CACHE_MAX = 60;
/** Raise this when what is stored changes; the warm job then fetches older sessions again. 2: sector times and car speeds. */
export const DATA_VERSION = 2;

export interface LoadedSession {
  summary: ReplaySessionSummary;
  drivers: ReplayDriver[];
  outline: [number, number][];
  data: ReplayData;
  startsAtMs: number;
  track: StoredTrack | null; // null until ensureTrack has stored it
  shape: LapShape | null; // null when it was stored without sector times
}

const sessions = new Map<number, LoadedSession>();
const chunks = new Map<string, ReplaySample[]>(); // insertion order = recency, oldest first
const pendingChunks = new Map<string, Promise<ReplaySample[]>>();
const pendingTracks = new Map<number, Promise<StoredTrack | null>>();

/** Test helper: forget in-memory chunks so the next read goes to Mongo. */
export function clearChunkMemory() {
  chunks.clear();
}

/** Drops a session from memory, e.g. after the warm job deletes it. */
export function forgetSession(sessionKey: number) {
  sessions.delete(sessionKey);
}

/** Fetches a session's metadata from OpenF1 and stores it, marked incomplete until its chunks are stored. */
export async function ingestSession(s: OSession, meetingName: string): Promise<void> {
  const k = s.session_key;
  const [drivers, laps, positions, intervals, stints, raceControl] = await Promise.all([
    openf1<ODriver>(`drivers?session_key=${k}`),
    openf1<OLap>(`laps?session_key=${k}`),
    openf1<OPosition>(`position?session_key=${k}`),
    openf1<OInterval>(`intervals?session_key=${k}`),
    openf1<OStint>(`stints?session_key=${k}`),
    openf1<ORaceControl>(`race_control?session_key=${k}`),
  ]);
  const win = raceWindow(laps);
  if (!win) throw new Error('No lap data');
  const lap = outlineLap(laps);
  const outlineRows = lap ? await openf1<OLocation>(`location?session_key=${k}&driver_number=${lap.n}&date>=${lap.from}&date<${lap.to}`) : [];
  const trace = toSamples(outlineRows, win.start).map(([, , x, y]): [number, number] => [x, y]);
  // When the whole race's position feed kept freezing (Hungary 2026), an earlier race still has the circuit's shape.
  const earlier = isLive(trace) ? [] : await fetchOutline(s.circuit_key);
  const outline = earlier.length > 0 ? earlier : trace;
  const data = buildReplayData({ laps, positions, intervals, stints, raceControl }, win.start);

  await ReplaySessionModel.updateOne(
    { sessionKey: k },
    {
      $set: {
        meetingKey: s.meeting_key,
        meetingName,
        countryName: s.country_name,
        sessionType: s.session_name as ReplaySessionType,
        startsAt: new Date(win.start),
        durationMs: win.durationMs,
        totalLaps: win.totalLaps,
        drivers: toDrivers(drivers),
        outline,
        data: pack(data),
        complete: false,
        version: DATA_VERSION,
      },
    },
    { upsert: true },
  );
}

/** Reads a stored session once and keeps it in memory; null when it was never stored. */
export async function loadSession(sessionKey: number): Promise<LoadedSession | null> {
  const cached = sessions.get(sessionKey);
  if (cached) return cached;
  const doc = await ReplaySessionModel.findOne({ sessionKey });
  if (!doc) return null;
  const loaded: LoadedSession = {
    summary: {
      sessionKey,
      meetingKey: doc.meetingKey,
      meetingName: doc.meetingName,
      countryName: doc.countryName,
      sessionType: doc.sessionType,
      startsAt: doc.startsAt.toISOString(),
      durationMs: doc.durationMs,
      totalLaps: doc.totalLaps,
    },
    drivers: doc.drivers,
    outline: doc.outline,
    data: unpack<ReplayData>(doc.data),
    startsAtMs: doc.startsAt.getTime(),
    track: doc.track ?? null,
    shape: doc.shape ?? null,
  };
  sessions.set(sessionKey, loaded);
  return loaded;
}

/**
 * Looks up a session's corners, pit lane and retirements once and stores them on the session.
 * Concurrent callers share one lookup. Resolves null when a source failed; the next join tries again.
 */
export function ensureTrack(s: LoadedSession): Promise<StoredTrack | null> {
  if (s.track) return Promise.resolve(s.track);
  const { sessionKey } = s.summary;
  const pending = pendingTracks.get(sessionKey);
  if (pending) return pending;
  const p = fetchTrack(sessionKey)
    .then(async (track) => {
      await ReplaySessionModel.updateOne({ sessionKey }, { $set: { track } });
      s.track = track;
      return track;
    })
    .catch((err: unknown) => {
      console.error(`Track details for session ${sessionKey} failed`, err);
      return null;
    })
    .finally(() => pendingTracks.delete(sessionKey));
  pendingTracks.set(sessionKey, p);
  return p;
}

export const minutesOf = (s: LoadedSession) => Math.ceil(s.summary.durationMs / MINUTE);

function remember(key: string, samples: ReplaySample[]) {
  chunks.set(key, samples);
  if (chunks.size > CHUNK_CACHE_MAX) chunks.delete(chunks.keys().next().value!);
}

async function readChunk(s: LoadedSession, minute: number): Promise<ReplaySample[]> {
  const stored = await ReplayChunkModel.findOne({ sessionKey: s.summary.sessionKey, minute });
  return stored ? unpack<ReplaySample[]>(stored.data) : fetchChunk(s, minute);
}

/** Fetches one minute from OpenF1 and stores it, over an older version if there is one. */
export async function fetchChunk(s: LoadedSession, minute: number): Promise<ReplaySample[]> {
  const { sessionKey } = s.summary;
  const from = new Date(s.startsAtMs + minute * MINUTE).toISOString();
  const to = new Date(s.startsAtMs + (minute + 1) * MINUTE).toISOString();
  const window = `session_key=${sessionKey}&date>=${from}&date<${to}`;
  const [rows, cars] = await Promise.all([openf1<OLocation>(`location?${window}`), openf1<OCarData>(`car_data?${window}`)]);
  const samples = toSamples(rows, s.startsAtMs, cars);
  // An empty minute is stored too, so it is never fetched again.
  await ReplayChunkModel.updateOne({ sessionKey, minute }, { $set: { data: pack(samples), version: DATA_VERSION } }, { upsert: true });
  remember(`${sessionKey}:${minute}`, samples);
  return samples;
}

/** Samples for one minute: memory, then Mongo, then OpenF1. Concurrent callers share one fetch. */
export function getChunk(s: LoadedSession, minute: number): Promise<ReplaySample[]> {
  const key = `${s.summary.sessionKey}:${minute}`;
  const hit = chunks.get(key);
  if (hit) {
    chunks.delete(key); // move to the back: most recently used
    chunks.set(key, hit);
    return Promise.resolve(hit);
  }
  const pending = pendingChunks.get(key);
  if (pending) return pending;
  const p = readChunk(s, minute)
    .then((samples) => {
      remember(key, samples);
      return samples;
    })
    .finally(() => pendingChunks.delete(key));
  pendingChunks.set(key, p);
  return p;
}

/** Samples with from < t ≤ to, across every minute the window touches. */
export async function samplesBetween(s: LoadedSession, from: number, to: number): Promise<ReplaySample[]> {
  const last = minutesOf(s) - 1;
  const clamp = (m: number) => Math.min(Math.max(Math.floor(m / MINUTE), 0), last);
  const first = clamp(from);
  const lastMinute = clamp(to);
  const minutes = Array.from({ length: lastMinute - first + 1 }, (_, i) => first + i);
  const parts = await Promise.all(minutes.map((m) => getChunk(s, m)));
  return parts.flat().filter(([, t]) => t > from && t <= to).sort((a, b) => a[1] - b[1]);
}

const SHAPE_LAPS = 40;

/** Measures the timing lines and a usual lap's pace from clean laps spread over the race, and stores them. */
export async function storeShape(s: LoadedSession): Promise<void> {
  const timed = (s.data.timing ?? []).filter((l): l is ReplayLap & { time: number } => l.lap > 1 && l.time !== null && l.sectors.every((x) => x !== null));
  const usual = timed.map((l) => l.time).sort((a, b) => a - b)[timed.length >> 1] ?? 0;
  const clean = timed.filter((l) => l.time < usual * 1.04);
  const every = Math.max(1, Math.floor(clean.length / SHAPE_LAPS));
  const runs: { lap: ReplayLap; samples: ReplaySample[] }[] = [];
  for (const lap of clean.filter((_, i) => i % every === 0)) runs.push({ lap, samples: await samplesBetween(s, lap.t, lap.t + lap.time * 1000) });
  s.shape = s.outline.length > 1 ? measureShape(s.outline, runs) : null;
  await ReplaySessionModel.updateOne({ sessionKey: s.summary.sessionKey }, { $set: { shape: s.shape } });
}

export function timingOf(s: LoadedSession): ReplayTiming {
  return {
    laps: s.data.timing ?? [],
    lines: s.shape?.lines ?? null,
    pace: s.shape?.pace ?? [],
    safetyCars: safetyCars(s.data.events, s.summary.durationMs),
  };
}

/** One car's lap, step by step; null when there is no such lap or nothing to measure it against. */
export async function traceOf(s: LoadedSession, n: number, lap: number): Promise<ReplayLapTrace | null> {
  const row = s.data.timing?.find((l) => l.n === n && l.lap === lap);
  if (!row || !s.shape) return null;
  const end = s.data.timing!.find((l) => l.n === n && l.lap === lap + 1)?.t ?? (row.time === null ? null : row.t + row.time * 1000);
  const samples = await samplesBetween(s, row.t, end ?? s.summary.durationMs);
  return lapTrace(s.outline, s.shape, row, end, samples);
}
