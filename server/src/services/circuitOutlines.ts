import type { Race } from '@f1/shared';
import { CircuitOutlineModel } from '../models/CircuitOutline.ts';
import { type OLap, type OLocation, type OSession, openf1 } from './openf1.ts';
import { outlineLap, toSamples } from './replay/transform.ts';

/** Jolpica circuit id to OpenF1 circuit_key. A circuit missing here gets no outline; add it when a new one joins the calendar, and place it on the map in the client's trackOnMap.ts. */
export const OPENF1_CIRCUIT_KEY: Record<string, number> = {
  albert_park: 10, shanghai: 49, suzuka: 46, miami: 151, villeneuve: 23, monaco: 22, catalunya: 15, red_bull_ring: 19,
  silverstone: 2, spa: 7, hungaroring: 4, zandvoort: 55, monza: 39, madring: 153, baku: 144, sepang: 12,
  marina_bay: 61, americas: 9, rodriguez: 65, interlagos: 14, vegas: 152, losail: 150, yas_marina: 70,
  bahrain: 63, jeddah: 149, imola: 6,
};

/** Raise this when the way an outline is made changes; stored ones are then fetched again. 2: smooth corners. */
export const OUTLINE_VERSION = 2;
/** How far a drawn line may stray from the curve, in OpenF1's 1/10 m. */
const TOLERANCE = 3;
/** Newest finished races tried before a circuit is recorded as having no outline. */
const RACES_TRIED = 3;
/** A lap gives about 300 distinct positions; far fewer means the car's position feed froze and the shape has corners cut off. */
const MIN_POSITIONS = 100;

type Point = [x: number, y: number];
const mix = (a: Point, b: Point, f: number): Point => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

/** Drops every point that lies within TOLERANCE of the line its neighbours make (Douglas-Peucker). */
function simplify(points: Point[]): Point[] {
  const [a, b] = [points[0]!, points.at(-1)!];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  let far = 0;
  let at = 0;
  points.forEach((p, i) => {
    const f = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.hypot(p[0] - a[0] - f * dx, p[1] - a[1] - f * dy);
    if (off > far) [far, at] = [off, i];
  });
  if (far <= TOLERANCE) return [a, b];
  return [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))];
}

/**
 * A closed curve through every recorded position (a centripetal Catmull-Rom spline), as points in whole units: close
 * together in corners, far apart on straights. Joining the positions with straight lines would give corners flat sides.
 */
export function smooth(trace: Point[]): Point[] {
  const points: Point[] = [];
  for (const p of trace) {
    const [a, b] = [points.at(-2), points.at(-1)];
    const still = String(p) === String(b);
    const back = a && b && (b[0] - a[0]) * (p[0] - b[0]) + (b[1] - a[1]) * (p[1] - b[1]) < 0; // a GPS slip: cars do not reverse
    if (!still && !back) points.push(p);
  }
  if (String(points[0]) === String(points.at(-1))) points.pop();
  const n = points.length;
  if (n < 4) return points;
  const curve = points.flatMap((_, i) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]!) as [Point, Point, Point, Point];
    const gap = (p: Point, q: Point) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1]));
    const t1 = gap(a, b);
    const t2 = t1 + gap(b, c);
    const t3 = t2 + gap(c, d);
    return Array.from({ length: 8 }, (_, k): Point => {
      const t = t1 + ((t2 - t1) * k) / 8;
      const ab = mix(a, b, t / t1);
      const bc = mix(b, c, (t - t1) / (t2 - t1));
      const cd = mix(c, d, (t - t2) / (t3 - t2));
      return mix(mix(ab, bc, t / t2), mix(bc, cd, (t - t1) / (t3 - t1)), (t - t1) / (t2 - t1));
    });
  });
  return simplify(curve).map(([x, y]) => [Math.round(x), Math.round(y)]);
}

/** True for a lap whose position feed worked. */
export const isLive = (trace: Point[]) => new Set(trace.map(String)).size >= MIN_POSITIONS;

/** The fastest clean lap of the newest finished race that has one with a working position feed. Throws on an OpenF1 failure, so nothing empty is stored for it. */
export async function fetchOutline(circuitKey: number): Promise<[number, number][]> {
  const races = (await openf1<OSession>(`sessions?circuit_key=${circuitKey}&session_name=Race`))
    .filter((s) => Date.parse(s.date_end) < Date.now())
    .sort((a, b) => Date.parse(b.date_start) - Date.parse(a.date_start))
    .slice(0, RACES_TRIED);
  for (const s of races) {
    const lap = outlineLap(await openf1<OLap>(`laps?session_key=${s.session_key}`));
    if (!lap) continue;
    const rows = await openf1<OLocation>(
      `location?session_key=${s.session_key}&driver_number=${lap.n}&date>=${lap.from}&date<${lap.to}`,
    );
    const trace = toSamples(rows, 0).map(([, , x, y]): [number, number] => [x, y]);
    if (isLive(trace)) return smooth(trace);
  }
  return [];
}

const filling = new Set<string>();

/** Stores one circuit's outline. A failure is logged and left unstored, so the next schedule request retries it. */
async function fill(circuitId: string, circuitKey: number) {
  try {
    const outline = await fetchOutline(circuitKey);
    await CircuitOutlineModel.updateOne({ circuitId }, { $set: { outline, version: OUTLINE_VERSION } }, { upsert: true });
  } catch (err) {
    console.error(`Track outline for ${circuitId} failed`, err);
  } finally {
    filling.delete(circuitId);
  }
}

/**
 * Adds stored outlines to the races. Circuits with none yet, or one made the old way, are fetched in the background, so the schedule
 * answers without waiting on OpenF1 (which is rate limited to one request every 2.1 s).
 */
export async function withOutlines(races: Race[]): Promise<Race[]> {
  const ids = [...new Set(races.map((r) => r.circuit.id))];
  const docs = await CircuitOutlineModel.find({ circuitId: { $in: ids } }).lean<{ circuitId: string; outline: Point[]; version?: number }[]>();
  const stored = new Map(docs.map((d) => [d.circuitId, d.outline]));
  const current = new Set(docs.filter((d) => d.version === OUTLINE_VERSION).map((d) => d.circuitId));
  for (const id of ids) {
    const key = OPENF1_CIRCUIT_KEY[id];
    if (key === undefined || current.has(id) || filling.has(id)) continue;
    filling.add(id);
    void fill(id, key);
  }
  return races.map((r) => {
    const outline = stored.get(r.circuit.id);
    return outline?.length ? { ...r, circuit: { ...r.circuit, outline } } : r;
  });
}
