import type { ReplaySample } from '@f1/shared';

export const SPEEDS = [1, 2, 4, 8, 16] as const;
/** A car is held at its last position across a gap longer than this, rather than sliding to the next sample. */
export const HOLD_MS = 2000;
const KEEP_MS = 5000;

type SampleBuffer = Map<number, ReplaySample[]>;

/** Appends samples per car, keeping each car's list sorted by t (a seek can deliver older samples). */
export function addSamples(buf: SampleBuffer, samples: ReplaySample[]): void {
  for (const s of samples) {
    const list = buf.get(s[0]) ?? [];
    list.push(s);
    buf.set(s[0], list);
  }
  for (const list of buf.values()) {
    if (list.some((s, i) => i > 0 && s[1] < list[i - 1]![1])) list.sort((a, b) => a[1] - b[1]);
  }
}

/** Drops samples older than t − 5 s, but keeps the last sample at or before t so the car can still be drawn. */
export function pruneBefore(buf: SampleBuffer, t: number): void {
  for (const list of buf.values()) {
    let lastAtOrBefore = -1;
    for (let i = 0; i < list.length && list[i]![1] <= t; i++) lastAtOrBefore = i;
    const firstKept = list.findIndex((s) => s[1] >= t - KEEP_MS);
    const cut = Math.min(firstKept === -1 ? list.length : firstKept, lastAtOrBefore === -1 ? list.length : lastAtOrBefore);
    if (cut > 0) list.splice(0, cut);
  }
}

/** Where a car is at time t: linear between the samples either side, held across long gaps. */
export function positionAt(list: ReplaySample[], t: number): [number, number] | null {
  let lo = 0;
  let hi = list.length - 1;
  let i = -1; // last index with sample.t ≤ t
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]![1] <= t) {
      i = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (i === -1) {
    // Before the first sample: a car on the grid is shown where its first sample puts it, if that is close.
    const first = list[0];
    return first && first[1] - t <= HOLD_MS ? [first[2], first[3]] : null;
  }
  const [, t0, x0, y0] = list[i]!;
  const next = list[i + 1];
  if (!next || next[1] - t0 > HOLD_MS) return [x0, y0];
  const f = (t - t0) / (next[1] - t0);
  return [x0 + (next[2] - x0) * f, y0 + (next[3] - y0) * f];
}

/** The car's speed reading at time t in km/h, or null when there is none within 2 s. */
export function speedAt(list: ReplaySample[], t: number): number | null {
  const near = list.findLast((s) => s[1] <= t) ?? list[0];
  return near && Math.abs(near[1] - t) <= HOLD_MS ? (near[4] ?? null) : null;
}

/** A gap as the timing feed writes it, in seconds; null for a car that is laps behind. */
export const secondsOf = (gap: string | null) => (gap && /^\+[\d.]+$/.test(gap) ? Number(gap) : null);

/** m:ss.mmm */
export const formatLap = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;

/** The point at each fraction of a lap round a closed outline. */
export function alongOutline(outline: [number, number][]): (p: number) => [number, number] {
  const cum = [0];
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length]!;
    cum.push(cum[i]! + Math.hypot(u - x, v - y));
  });
  return (p) => {
    const d = (((p % 1) + 1) % 1) * cum.at(-1)!;
    const i = Math.max(0, cum.findIndex((c) => c > d) - 1);
    const [x, y] = outline[i]!;
    const [u, v] = outline[(i + 1) % outline.length]!;
    const f = (d - cum[i]!) / (cum[i + 1]! - cum[i]! || 1);
    return [x + f * (u - x), y + f * (v - y)];
  };
}

/** Uniform scale into the canvas minus padding, centred, with y flipped so larger y is higher on screen. */
export function fitToCanvas(outline: [number, number][], w: number, h: number, pad = 24): (x: number, y: number) => [number, number] {
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX || 1;
  const spanY = Math.max(...ys) - minY || 1;
  const scale = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY);
  const offX = pad + (w - 2 * pad - spanX * scale) / 2;
  const offY = pad + (h - 2 * pad - spanY * scale) / 2;
  const maxY = minY + spanY;
  return (x, y) => [offX + (x - minX) * scale, offY + (maxY - y) * scale];
}

/** Replay time now, from the last state the server sent (`at` is this tab's performance.now()). */
export function clockAt(s: { t: number; playing: boolean; speed: number; at: number }, now: number, durationMs: number): number {
  if (!s.playing) return s.t;
  return Math.min(s.t + (now - s.at) * s.speed, durationMs);
}

/** h:mm:ss */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** A car whose samples around the replay time span no more than this (1/10 m, OpenF1's unit) is parked. */
export const PARK_UNITS = 100;
const PARK_BEHIND_MS = 4000;
/** The server sends two seconds ahead at 1x, so that is as far ahead as the buffer can be trusted. */
const PARK_AHEAD_MS = 2000;

/** Whether a car sits still around t: true or false, or null when fewer than two of its samples fall in the window. */
export function parkedAt(list: ReplaySample[], t: number): boolean | null {
  let count = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, st, x, y] of list) {
    if (st < t - PARK_BEHIND_MS) continue;
    if (st > t + PARK_AHEAD_MS) break;
    count++;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  if (count < 2) return null;
  return maxX - minX <= PARK_UNITS && maxY - minY <= PARK_UNITS;
}

/**
 * Whether a retired car is left off the map. Before its last lap it never is. After, it goes once it sits still.
 * With no samples of its own around t (a seek just emptied the buffer, or its data ended) it goes only if other cars have
 * samples there; otherwise the previous answer stands.
 */
export function retiredHidden(wasHidden: boolean, t: number, fromMs: number, parked: boolean | null, othersHaveData: () => boolean): boolean {
  if (t < fromMs) return false;
  if (parked !== null) return parked;
  return othersHaveData() ? true : wasHidden;
}
