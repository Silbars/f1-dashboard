import type { BoardRow, ReplayBoard, ReplayDriver, ReplayEvent, ReplayLap, ReplaySample, ReplayTiming, TrackStatus } from '@f1/shared';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { OCarData, ODriver, OInterval, OLap, OLocation, OPosition, ORaceControl, OStint } from '../openf1.ts';

const ms = (iso: string) => Date.parse(iso);

/** Race start is the earliest lap-1 start; the end is the latest lap end across all cars. */
export function raceWindow(laps: OLap[]): { start: number; durationMs: number; totalLaps: number } | null {
  const starts = laps.filter((l) => l.lap_number === 1 && l.date_start).map((l) => ms(l.date_start!));
  if (starts.length === 0) return null;
  const start = starts.reduce((a, b) => Math.min(a, b));
  const end = laps
    .filter((l) => l.date_start && l.lap_duration !== null)
    .reduce((a, l) => Math.max(a, ms(l.date_start!) + l.lap_duration! * 1000), -Infinity);
  const totalLaps = laps.reduce((a, l) => Math.max(a, l.lap_number), 0);
  return { start, durationMs: end - start, totalLaps };
}

/** The fastest clean lap (not lap 1, not a pit-out lap) is the one whose GPS trace draws the circuit. */
export function outlineLap(laps: OLap[]): { n: number; from: string; to: string } | null {
  type Clean = OLap & { date_start: string; lap_duration: number };
  const clean = laps.filter(
    (l): l is Clean => l.lap_number > 1 && !l.is_pit_out_lap && l.date_start !== null && l.lap_duration !== null,
  );
  if (clean.length === 0) return null;
  const best = clean.reduce((a, l) => (l.lap_duration < a.lap_duration ? l : a));
  const from = ms(best.date_start);
  return {
    n: best.driver_number,
    from: new Date(from).toISOString(),
    to: new Date(from + best.lap_duration * 1000).toISOString(),
  };
}

const SPEED_GAP_MS = 2000; // a reading further away than this says nothing about now

/** `(0, 0)` is OpenF1's no-signal value. Each position gets the car's speed at that moment, if `cars` has it. */
export function toSamples(rows: OLocation[], start: number, cars: OCarData[] = []): ReplaySample[] {
  const samples = rows
    .filter((r) => !(r.x === 0 && r.y === 0))
    .map((r): ReplaySample => [r.driver_number, ms(r.date) - start, r.x, r.y])
    .sort((a, b) => a[1] - b[1]);
  const readings = new Map<number, [t: number, speed: number][]>();
  for (const [n, t, v] of cars.map((c) => [c.driver_number, ms(c.date) - start, c.speed] as const).sort((a, b) => a[1] - b[1])) {
    const list = readings.get(n);
    if (list) list.push([t, v]);
    else readings.set(n, [[t, v]]);
  }
  const next = new Map<number, number>(); // per car, the first reading after the last sample
  for (const s of samples) {
    const list = readings.get(s[0]);
    if (!list) continue;
    let i = next.get(s[0]) ?? 0;
    while (i < list.length && list[i]![0] <= s[1]) i++;
    next.set(s[0], i);
    const near = [list[i - 1], list[i]].filter((r) => r !== undefined).filter(([t]) => Math.abs(t - s[1]) <= SPEED_GAP_MS);
    const [a, b = a] = near;
    if (a && b) s[4] = Math.round(a === b ? a[1] : a[1] + ((b[1] - a[1]) * (s[1] - a[0])) / (b[0] - a[0]));
  }
  return samples;
}

const MINI: Record<number, string> = { 2048: 'y', 2049: 'g', 2051: 'p', 2064: 'l' };

export function toLaps(laps: OLap[], start: number): ReplayLap[] {
  const minis = (segments: (number | null)[] | null) => (segments ?? []).map((s) => MINI[s ?? 0] ?? '-').join('');
  return laps
    .filter((l): l is OLap & { date_start: string } => l.date_start !== null)
    .map((l) => ({
      n: l.driver_number,
      lap: l.lap_number,
      t: ms(l.date_start) - start,
      time: l.lap_duration,
      sectors: [l.duration_sector_1, l.duration_sector_2, l.duration_sector_3] satisfies ReplayLap['sectors'],
      speeds: [l.i1_speed, l.i2_speed, l.st_speed] satisfies ReplayLap['speeds'],
      minis: [minis(l.segments_sector_1), minis(l.segments_sector_2), minis(l.segments_sector_3)] satisfies ReplayLap['minis'],
    }))
    .sort((a, b) => a.t - b.t);
}

export interface ReplayData {
  laps: [n: number, lap: number, t: number][];
  positions: [n: number, t: number, position: number][];
  intervals: [n: number, t: number, gap: string | null, interval: string | null][];
  stints: [n: number, lapStart: number, lapEnd: number, compound: string | null][];
  events: ReplayEvent[];
  timing?: ReplayLap[]; // absent on sessions stored before sector times were kept
}

export function formatGap(v: number | string | null): string | null {
  if (v === null) return null;
  return typeof v === 'number' ? `+${v.toFixed(3)}` : v;
}

export function buildReplayData(
  raw: { laps: OLap[]; positions: OPosition[]; intervals: OInterval[]; stints: OStint[]; raceControl: ORaceControl[] },
  start: number,
): ReplayData {
  const t = (iso: string) => ms(iso) - start;
  const byT = <T extends { t: number }>(a: T, b: T) => a.t - b.t;
  return {
    laps: raw.laps
      .filter((l): l is OLap & { date_start: string } => l.date_start !== null)
      .map((l): [number, number, number] => [l.driver_number, l.lap_number, t(l.date_start)])
      .sort((a, b) => a[2] - b[2]),
    positions: raw.positions
      .map((p): [number, number, number] => [p.driver_number, t(p.date), p.position])
      .sort((a, b) => a[1] - b[1]),
    intervals: raw.intervals
      .map((i): [number, number, string | null, string | null] => [i.driver_number, t(i.date), formatGap(i.gap_to_leader), formatGap(i.interval)])
      .sort((a, b) => a[1] - b[1]),
    stints: raw.stints.map((s): [number, number, number, string | null] => [s.driver_number, s.lap_start, s.lap_end, s.compound]),
    events: raw.raceControl
      .map((r) => ({ t: t(r.date), category: r.category, flag: r.flag, message: r.message }))
      .sort(byT),
    timing: toLaps(raw.laps, start),
  };
}

/** The flag in force at time t. Yellows are raised and cleared per sector; the rest covers the whole track. */
export function trackStatusAt(events: ReplayEvent[], t: number): TrackStatus {
  let whole: TrackStatus = 'GREEN';
  const sectors = new Map<string, TrackStatus>();
  for (const e of events) {
    if (e.t > t) break;
    const sector = /SECTOR (\d+)/.exec(e.message)?.[1];
    if (e.flag === 'YELLOW' || e.flag === 'DOUBLE YELLOW') sectors.set(sector ?? '', e.flag);
    else if (e.flag === 'CLEAR' && sector) sectors.delete(sector);
    else if (e.flag === 'CLEAR' || e.flag === 'GREEN') {
      whole = 'GREEN';
      sectors.clear();
    } else if (e.flag === 'RED' || e.flag === 'CHEQUERED') whole = e.flag;
    // "VSC ENDING" and "SAFETY CAR IN THIS LAP" change nothing: the track is not clear yet.
    else if (e.category === 'SafetyCar' && e.message.includes('DEPLOYED')) whole = /VSC|VIRTUAL/.test(e.message) ? 'VSC' : 'SAFETY CAR';
    else if (whole === 'RED' && e.category === 'SessionStatus' && /STARTED|RESUMED/.test(e.message)) whole = 'GREEN';
  }
  if (whole !== 'GREEN') return whole;
  const yellows = [...sectors.values()];
  return yellows.includes('DOUBLE YELLOW') ? 'DOUBLE YELLOW' : (yellows[0] ?? 'GREEN');
}

/** The stretches of the race run behind a safety car, a virtual one or a red flag. */
export function safetyCars(events: ReplayEvent[], durationMs: number): ReplayTiming['safetyCars'] {
  const spans: ReplayTiming['safetyCars'] = [];
  let status: TrackStatus = 'GREEN';
  for (const { t } of events) {
    const now = trackStatusAt(events, t);
    if (now === status) continue;
    const open = spans.at(-1);
    if (open?.to === durationMs) open.to = t;
    if (now === 'SAFETY CAR' || now === 'VSC' || now === 'RED') spans.push({ from: t, to: durationMs, status: now });
    status = now;
  }
  return spans;
}

const BEFORE_MS = 30_000;

/** The order, gaps and tyres at time t. Each list is sorted by t, so the scans stop at t. */
export function boardAt(d: ReplayData, t: number): ReplayBoard {
  const position = new Map<number, number>();
  for (const [n, pt, p] of d.positions) {
    if (pt > t) break;
    position.set(n, p);
  }
  const gaps = new Map<number, [string | null, string | null]>();
  const before: typeof gaps = new Map();
  for (const [n, it, gap, interval] of d.intervals) {
    if (it > t) break;
    gaps.set(n, [gap, interval]);
    if (it <= t - BEFORE_MS) before.set(n, [gap, interval]);
  }
  const lapOf = new Map<number, number>();
  for (const [n, lap, lt] of d.laps) {
    if (lt > t) break;
    lapOf.set(n, lap);
  }
  const rows: BoardRow[] = [...position].map(([n, p]) => {
    const lap = lapOf.get(n) ?? 0;
    const stint = d.stints.find(([sn, from, to]) => sn === n && from <= lap && lap <= to);
    const [gap, interval] = gaps.get(n) ?? [null, null];
    return { n, position: p, gap, interval, before: before.get(n) ?? [null, null], compound: stint ? stint[3] : null };
  });
  rows.sort((a, b) => a.position - b.position);
  return { t, lap: Math.max(0, ...lapOf.values()), status: trackStatusAt(d.events, t), rows };
}

export function toDrivers(rows: ODriver[]): ReplayDriver[] {
  return rows.map((d) => ({
    n: d.driver_number,
    code: d.name_acronym,
    name: d.full_name,
    teamName: d.team_name,
    colour: d.team_colour ? `#${d.team_colour}` : '#888888',
  }));
}

/** Chunks and session data are stored gzipped to keep the Atlas free tier comfortable. */
export function pack(value: unknown): Buffer {
  return gzipSync(JSON.stringify(value));
}

export function unpack<T>(buf: Buffer): T {
  return JSON.parse(gunzipSync(buf).toString('utf8')) as T;
}
