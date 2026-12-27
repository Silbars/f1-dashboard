import type { BoardRow } from '@f1/shared';
import { CLOSE, edge, sectionsOf, sectorAt } from '../../lib/battle';
import { alongOutline, positionAt, speedAt } from '../../lib/replay';
import { aeroZones, besideTrack, outsideOf, zonesOnLap } from './aero';
import { inkFor, luma, type Pair, type Race, type RunOf, sharedLap } from './race';

type Pt = [number, number];
type Ctx = CanvasRenderingContext2D;
type Box = [x: number, y: number, w: number, h: number];

const CARBON = '#15151e';
const SOFT = '#b9b9c6';
export const AERO = '#35d26a';
export const NEUTRAL = '#77778c'; // a section too close to call
export const f1Font = (px: number) => `500 ${px}px Formula1, "Titillium Web", sans-serif`;
export const textFont = (px: number) => `400 ${px}px "Titillium Web", sans-serif`;

/** Where everything on the map goes at the canvas's present size. */
export interface MapLayout {
  w: number;
  h: number;
  small: boolean;
  fit: (p: Pt) => Pt;
  at: (p: number) => Pt; // canvas point at a fraction of the lap
  line: Pt[]; // the lap in even steps, to keep labels off it
  outside: 1 | -1; // the side of the track that is outside it: 1 is the driver's left
  sections: { from: number; to: number; path: Path2D }[];
  callouts: (Pt | null)[]; // the middle of each sector's label in the Battle view
  corners: { text: string; at: Pt }[];
  aero: Pt[][]; // beside the track, where the wings may open
  sectors: (Pt | null)[]; // the middle of each sector's label in the Race view
}

/** Each sector's label (halfW and halfH are half its size) goes where it is clear of the given points and of the labels already placed. */
function placeCallouts(l: Pick<MapLayout, 'w' | 'h' | 'at'>, lines: Pt, points: Pt[], halfW: number, halfH: number): (Pt | null)[] {
  const placed: (Pt | null)[] = [];
  const bounds = [0, ...lines, 1];
  for (let s = 0; s < 3; s++) {
    const [from, to] = [bounds[s]!, bounds[s + 1]!];
    let best: { at: Pt; score: number } | null = null;
    for (let i = 2; i <= 18; i++) {
      const p = from + ((to - from) * i) / 20;
      const [x, y] = l.at(p);
      const [x2, y2] = l.at(p + 0.004);
      const len = Math.hypot(x2 - x, y2 - y) || 1;
      for (const side of [1, -1]) {
        for (const off of [halfH + 18, halfH + 38, halfH + 58]) {
          const cx = x + ((y2 - y) / len) * off * side * 1.3;
          const cy = y - ((x2 - x) / len) * off * side;
          if (cx < halfW + 6 || cx > l.w - halfW - 6 || cy < halfH + 6 || cy > l.h - halfH - 6) continue;
          let clear = Math.min(...points.map(([u, v]) => Math.max(Math.abs(u - cx) - halfW, Math.abs(v - cy) - halfH)));
          for (const c of placed) if (c) clear = Math.min(clear, Math.max(Math.abs(c[0] - cx) - 2 * halfW, Math.abs(c[1] - cy) - 2 * halfH));
          const score = Math.min(clear, 16) - off * 0.05 - Math.abs(i - 10) * 0.3;
          if (!best || score > best.score) best = { at: [cx, cy], score };
        }
      }
    }
    placed.push(best?.at ?? null);
  }
  return placed;
}

/** Fits the circuit to the canvas, turned on its side when that makes it larger. */
export function layoutMap({ meta, timing, track }: Race, w: number, h: number): MapLayout {
  const { outline } = meta;
  const lines = timing?.lines ?? null;
  const small = w < 520;
  const pad = small ? 34 : 64;
  const fits = [([x, y]: Pt): Pt => [x, -y], ([x, y]: Pt): Pt => [y, x]].map((turn) => {
    const pts = outline.map(turn);
    const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [spanX, spanY] = [Math.max(...xs) - x0 || 1, Math.max(...ys) - y0 || 1];
    const k = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY);
    const fit = (p: Pt): Pt => {
      const [x, y] = turn(p);
      return [(w - spanX * k) / 2 + (x - x0) * k, (h - spanY * k) / 2 + (y - y0) * k];
    };
    return { k, fit };
  });
  const { fit } = fits[1]!.k > fits[0]!.k ? fits[1]! : fits[0]!;
  const along = alongOutline(outline);
  const at = (p: number) => fit(along(p));
  const bounds = lines ? sectionsOf(lines) : [];
  const sections = bounds.slice(0, -1).map((from, k) => {
    const to = bounds[k + 1]!;
    const path = new Path2D();
    const gap = 0.0016;
    for (let i = 0; i <= 24; i++) path.lineTo(...at(from + gap + ((to - from - 2 * gap) * i) / 24));
    return { from, to, path };
  });
  const line = Array.from({ length: 300 }, (_, i) => at(i / 300));
  const aero = zonesOnLap(aeroZones(meta.session), track?.corners ?? [], outline).map((zone) => besideTrack(at, line, zone, small ? 10 : 14));
  const room = ([x, y]: Pt, points: Pt[]) => Math.min(...points.map(([u, v]) => Math.hypot(u - x, v - y)));
  const corners = (track?.corners ?? []).map(({ number, x, y, angle }) => {
    const turn = (angle * Math.PI) / 180;
    const [u, v] = fit([x, y]);
    const [u2, v2] = fit([x + Math.cos(turn), y + Math.sin(turn)]);
    const len = Math.hypot(u2 - u, v2 - v) || 1;
    const out = (off: number): Pt => [u + ((u2 - u) * off) / len, v + ((v2 - v) * off) / len];
    const near = out(small ? 13 : 17);
    if (room(near, aero.flat()) >= 11) return { text: String(number), at: near };
    // An aero zone would run through the number: put it beyond the zone, or else across the track.
    const spots = [out(small ? 21 : 27), out(small ? -13 : -17)];
    return { text: String(number), at: spots.find((spot) => room(spot, [...line, ...aero.flat()]) >= 9) ?? near };
  });
  const place = (points: Pt[], halfW: number, halfH: number) => (lines ? placeCallouts({ w, h, at }, lines, points, halfW, halfH) : []);
  return {
    w, h, small, fit, at, sections, line, outside: outsideOf(line), corners, aero,
    callouts: place(line, 62, 22),
    sectors: place([...line, ...corners.map((corner) => corner.at), ...aero.flat()], 28, 9),
  };
}

function strokePath(c: Ctx, pts: Pt[], close = false) {
  c.beginPath();
  for (const p of pts) c.lineTo(...p);
  if (close) c.closePath();
  c.stroke();
}

const hit = (a: Box, b: Box) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** Which side of its car each name sits on, and where from the car it is drawn; kept between frames so names do not hop about. */
export type NameSlots = Map<number, { side: number; dx: number; dy: number }>;
const SIDES: Pt[] = [[1, -1], [1, 1], [-1, -1], [-1, 1], [1, 0], [-1, 0], [0, -1], [0, 1]];

export interface Scene {
  race: Race;
  rows: BoardRow[]; // the running order, without cars that are out
  t: number;
}

const carsOf = ({ race, rows, t }: Scene, l: MapLayout) =>
  rows.flatMap(({ n }) => {
    const p = positionAt(race.buffer.current.get(n) ?? [], t);
    const driver = race.drivers.get(n);
    return p && driver ? [{ n, driver, at: l.fit(p) }] : [];
  });

/** The circuit itself, as a band, and the pit lane. */
function drawBand(c: Ctx, l: MapLayout, { meta, track }: Race, width: number, colour: string) {
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  if (track && track.pitLane.length > 1) {
    c.strokeStyle = '#4a4a5e';
    c.lineWidth = 3;
    strokePath(c, track.pitLane.map(l.fit));
  }
  c.strokeStyle = colour;
  c.lineWidth = width;
  strokePath(c, meta.outline.map(l.fit), true);
}

/** White lines across the band at fractions of the lap: thinner where a sector ends than at the start line. */
function drawLines(c: Ctx, l: MapLayout, at: number[]) {
  c.strokeStyle = '#ffffff';
  for (const p of at) {
    const [x, y] = l.at(p);
    const [x2, y2] = l.at(p + 0.004);
    const len = Math.hypot(x2 - x, y2 - y) || 1;
    const reach = p ? 13 : 17;
    const [nx, ny] = [((y2 - y) / len) * reach, (-(x2 - x) / len) * reach];
    c.lineWidth = p ? 2 : 4;
    strokePath(c, [[x - nx, y - ny], [x + nx, y + ny]]);
  }
}

/** The chequered start line, and an arrow inside the track for the direction of travel; returns the arrow's place. */
function drawStart(c: Ctx, l: MapLayout): Box {
  const [x, y] = l.at(0);
  const [x2, y2] = l.at(0.004);
  c.save();
  c.translate(x, y);
  const turn = Math.atan2(y2 - y, x2 - x);
  c.rotate(turn);
  c.fillStyle = '#ffffff';
  c.fillRect(-4.5, -11.5, 9, 23);
  c.fillStyle = CARBON;
  for (let i = 0; i < 2; i++) {
    for (let j = -3; j < 3; j++) {
      if ((i + j) & 1) c.fillRect(i * 3.5 - 3.5, j * 3.5, 3.5, 3.5);
    }
  }
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  const side = 15 * l.outside;
  strokePath(c, [[4, side], [32, side]]);
  strokePath(c, [[25, side - 5], [32, side], [25, side + 5]]);
  c.restore();
  const [ax, ay] = [x + 20 * Math.cos(turn) - side * Math.sin(turn), y + 20 * Math.sin(turn) + side * Math.cos(turn)];
  return [ax - 10, ay - 10, 20, 20];
}

/** Race view: the circuit with its turns, sectors and active aero zones, and every car with its name. */
export function drawRace(c: Ctx, l: MapLayout, scene: Scene, slots: NameSlots, still: boolean) {
  const { w, h, small } = l;
  const radius = small ? 6 : 8;
  drawBand(c, l, scene.race, small ? 4 : 5, '#6e6e84');
  c.strokeStyle = AERO;
  c.lineWidth = small ? 4 : 6;
  for (const path of l.aero) {
    c.setLineDash([2, 3]);
    strokePath(c, path);
    c.setLineDash([]);
    // A solid block at each end.
    for (const [[x, y], [u, v]] of [path.slice(0, 2), path.slice(-2).reverse()] as [Pt, Pt][]) {
      const k = 4 / (Math.hypot(u - x, v - y) || 1);
      strokePath(c, [[x, y], [x + (u - x) * k, y + (v - y) * k]]);
    }
  }
  drawLines(c, l, scene.race.timing?.lines ?? []);
  const arrow = drawStart(c, l);

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = SOFT;
  c.font = textFont(small ? 11 : 13);
  for (const { text, at } of l.corners) c.fillText(text, ...at);
  const labels: Box[] = [arrow, ...l.corners.map(({ at: [x, y] }): Box => [x - 8, y - 8, 16, 16])];
  l.sectors.forEach((at, i) => {
    if (!at) return;
    const box: Box = [at[0] - 28, at[1] - 9, 56, 18];
    labels.push(box);
    c.fillStyle = '#2f2f3f';
    c.beginPath();
    c.roundRect(...box, 4);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillText(`Sector ${i + 1}`, ...at);
  });

  const cars = carsOf(scene, l);
  c.lineWidth = 2;
  c.strokeStyle = CARBON;
  for (const { driver, at } of [...cars].reverse()) {
    c.beginPath();
    c.arc(...at, radius, 0, 7);
    c.fillStyle = driver.colour;
    c.fill();
    c.stroke();
  }

  // Each name takes the clearest of eight sides; the car ahead chooses first, and one with no room goes unnamed.
  c.font = f1Font(small ? 11 : 13);
  c.fillStyle = '#ffffff';
  c.lineWidth = 4;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  const high = small ? 12 : 14;
  const names: Box[] = [];
  const lines = [...l.line, ...l.aero.flat()];
  for (const { n, driver, at: [x, y] } of cars) {
    const wide = c.measureText(driver.code).width;
    const old = slots.get(n);
    let best: { cost: number; side: number; box: Box } | null = null;
    SIDES.forEach(([dx, dy], side) => {
      const gap = radius + 4;
      const box: Box = [dx > 0 ? x + gap : dx < 0 ? x - gap - wide : x - wide / 2, y + dy * (dx ? 11 : radius + 11) - high / 2, wide, high];
      if (box[0] < 3 || box[1] < 3 || box[0] + wide > w - 3 || box[1] + high > h - 3 || names.some((o) => hit(box, o))) return;
      const onCars = cars.filter((o) => o.n !== n && hit(box, [o.at[0] - radius, o.at[1] - radius, 2 * radius, 2 * radius])).length;
      const onLabels = labels.filter((o) => hit(box, o)).length;
      const onTrack = lines.filter(([u, v]) => hit(box, [u - 1, v - 1, 2, 2])).length;
      const cost = side * 0.1 + (old?.side === side ? 0 : 9) + 6 * onLabels + 12 * onCars + Math.min(4, onTrack * 2);
      if (!best || cost < best.cost) best = { cost, side, box };
    });
    if (!best) continue;
    const { side, box } = best as { side: number; box: Box };
    // A name that has to change sides glides there.
    const glide = (from: number | undefined, to: number) => (still || from === undefined ? to : from + (to - from) * 0.25);
    const slot = { side, dx: glide(old?.dx, box[0] - x), dy: glide(old?.dy, box[1] - y) };
    slots.set(n, slot);
    names.push(box);
    c.strokeText(driver.code, x + slot.dx, y + slot.dy + high / 2);
    c.fillText(driver.code, x + slot.dx, y + slot.dy + high / 2);
  }
}

function tag(c: Ctx, l: MapLayout, [x, y]: Pt, text: string, fill: string) {
  c.font = f1Font(12);
  const wide = c.measureText(text).width + 14;
  const bx = Math.min(l.w - wide - 4, x + 14);
  const by = Math.max(4, y - 27);
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(bx, by, wide, 20, 4);
  c.fill();
  c.fillStyle = luma(fill) > 0.5 ? inkFor(fill) : '#ffffff';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(text, bx + 7, by + 10.5);
}

export interface Duel {
  pair: Pair;
  colours: [string, string];
  runOf: RunOf;
  live: boolean; // the lap being driven, or the one before it
}

/** Battle view: the circuit coloured by which of the two drivers was quicker in each section. */
export function drawBattle(c: Ctx, l: MapLayout, scene: Scene, { pair, colours, runOf, live }: Duel, hover: number | null) {
  const { race, t } = scene;
  const { small } = l;
  const [a, b] = pair;
  const lap = sharedLap(race.laps, pair, t);
  drawBand(c, l, race, small ? 12 : 18, '#2f2f3f');

  c.lineWidth = small ? 7 : 10;
  for (const { from, to, path } of l.sections) {
    let quicker = live ? edge(runOf(a, lap), runOf(b, lap), from, to, t) : null;
    const faded = live && quicker === null;
    quicker ??= edge(runOf(a, lap - 1), runOf(b, lap - 1), from, to, t);
    c.strokeStyle = quicker === null ? '#4a4a5e' : Math.abs(quicker) < CLOSE ? NEUTRAL : quicker > 0 ? colours[0] : colours[1];
    c.globalAlpha = faded ? 0.3 : 1;
    c.stroke(path);
  }
  c.globalAlpha = 1;

  drawLines(c, l, [0, ...(race.timing?.lines ?? [])]);

  const rowOf = (n: number, number: number) => race.laps.get(n)?.find((r) => r.lap === number);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  l.callouts.forEach((at, i) => {
    if (!at) return;
    const times = (number: number) => [a, b].map((n) => sectorAt(rowOf(n, number), i, t).done);
    let [ta, tb] = live ? times(lap) : [null, null];
    const old = ta == null || tb == null;
    if (old) [ta, tb] = times(lap - 1);
    if (ta == null || tb == null) return;
    const [x, y] = at;
    c.globalAlpha = live && old ? 0.6 : 1;
    c.font = textFont(13);
    c.fillStyle = SOFT;
    c.fillText(`Sector ${i + 1}`, x, y - 10);
    const text = ta === tb ? 'Level' : `${race.drivers.get(ta < tb ? a : b)?.code} -${Math.abs(ta - tb).toFixed(3)}`;
    c.font = f1Font(small ? 13 : 15);
    c.fillStyle = '#ffffff';
    c.fillText(text, x + 7, y + 9);
    if (ta !== tb) {
      c.fillStyle = ta < tb ? colours[0] : colours[1];
      c.fillRect(x - c.measureText(text).width / 2 - 6, y + 2, 5, 14);
    }
    c.globalAlpha = 1;
  });

  const cars = carsOf(scene, l);
  c.lineWidth = 2;
  c.strokeStyle = CARBON;
  c.fillStyle = '#d5d5e0';
  for (const { at } of cars.filter((car) => !pair.includes(car.n))) {
    c.beginPath();
    c.arc(...at, 4, 0, 7);
    c.fill();
    c.stroke();
  }
  const two = pair.flatMap((n, i) => cars.filter((car) => car.n === n).map((car) => ({ ...car, colour: colours[i]!, text: `${car.driver.code} ${speedAt(race.buffer.current.get(n) ?? [], t) ?? ''}`.trim() })));
  for (const { at, colour } of [...two].reverse()) {
    c.beginPath();
    c.arc(...at, 9, 0, 7);
    c.fillStyle = colour;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#ffffff';
    c.stroke();
  }
  // Close together, one name goes above and the other below.
  const near = two.length === 2 && Math.hypot(two[0]!.at[0] - two[1]!.at[0], two[0]!.at[1] - two[1]!.at[1]) < 100;
  if (near) two.sort((p, q) => p.at[1] - q.at[1]);
  two.forEach(({ at: [x, y], colour, text }, i) => tag(c, l, [x, near && i === 1 ? y + 36 : y], text, colour));

  if (hover !== null) {
    c.beginPath();
    c.arc(...l.at(hover), 13, 0, 7);
    c.lineWidth = 3;
    c.strokeStyle = '#ffffff';
    c.stroke();
  }
}
