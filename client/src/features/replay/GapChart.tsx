import type { MutableRefObject } from 'react';
import { CLOSE, edge, gapLine, sectionsOf } from '../../lib/battle';
import { clockAt } from '../../lib/replay';
import { type Duel, f1Font, textFont } from './drawTrack';
import { type Race, sharedLap } from './race';
import { useCanvas } from './useCanvas';

const LEFT = 38;
const RIGHT = 8;
const SOFT = '#b9b9c6';

/** The gap between the two drivers round the lap, in the colours of the map, with the lap before it in grey. */
export function GapChart({ race, duel, aheadFirst, hover }: { race: Race; duel: Duel; aheadFirst: boolean; hover: MutableRefObject<number | null> }) {
  const { meta, state, laps } = race;
  const lines = race.timing?.lines;
  const { pair, colours, runOf, live } = duel;

  const ref = useCanvas((c, w, h) => {
    if (!lines) return;
    const t = state ? clockAt(state, performance.now(), meta.session.durationMs) : 0;
    const lap = sharedLap(laps, pair, t) - (live ? 0 : 1);
    const [ahead, behind] = aheadFirst ? pair : [pair[1], pair[0]];
    const now = gapLine(runOf(ahead, lap), runOf(behind, lap), t);
    const before = gapLine(runOf(ahead, lap - 1), runOf(behind, lap - 1), t);
    const all = [...now, ...before].map(([, gap]) => gap);
    const [x0, x1, y0, y1] = [LEFT, w - RIGHT, 8, h - 22];
    const x = (p: number) => x0 + p * (x1 - x0);
    c.font = textFont(12);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    if (all.length === 0) {
      c.fillStyle = SOFT;
      c.fillText('No lap to compare yet.', x0, h / 2);
      return;
    }

    // About three or four round steps, whatever the size of the gap.
    const [least, most] = [Math.min(...all), Math.max(...all)];
    const step = [0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => (most - least) / s <= 4) ?? 100;
    const lo = Math.floor(least / step) * step;
    const hi = Math.max(Math.ceil(most / step) * step, lo + step);
    const y = (v: number) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0);
    c.fillStyle = '#1c1c28';
    c.fillRect(x(lines[0]), y0, x(lines[1]) - x(lines[0]), y1 - y0);
    c.strokeStyle = '#38384a';
    c.fillStyle = SOFT;
    c.lineWidth = 1;
    c.textAlign = 'right';
    for (let v = lo; v <= hi + step / 2; v += step) {
      c.beginPath();
      c.moveTo(x0, y(v));
      c.lineTo(x1, y(v));
      c.stroke();
      c.fillText(step < 1 ? v.toFixed(1) : String(Math.round(v)), x0 - 8, y(v));
    }
    c.textAlign = 'center';
    [0, ...lines].forEach((from, i) => c.fillText(`Sector ${i + 1}`, x((from + (lines[i] ?? 1)) / 2), h - 8));

    const stroke = (points: [number, number][]) => {
      c.beginPath();
      for (const [p, gap] of points) c.lineTo(x(p), y(gap));
      c.stroke();
    };
    c.lineJoin = c.lineCap = 'round';
    c.lineWidth = 2;
    c.strokeStyle = '#5a5a70';
    stroke(before);
    c.lineWidth = 3;
    const bounds = sectionsOf(lines);
    for (let k = 0; k < bounds.length - 1; k++) {
      const [from, to] = [bounds[k]!, bounds[k + 1]!];
      const quicker = edge(runOf(pair[0], lap), runOf(pair[1], lap), from, to, t);
      c.strokeStyle = quicker === null || Math.abs(quicker) < CLOSE ? '#8f8fa6' : quicker > 0 ? colours[0] : colours[1];
      stroke(now.filter(([p]) => p >= from - 0.0026 && p <= to + 0.0026));
    }
    const end = now.at(-1);
    if (end && live) {
      c.beginPath();
      c.arc(x(end[0]), y(end[1]), 5, 0, 7);
      c.fillStyle = '#ffffff';
      c.fill();
    }

    const at = hover.current;
    if (at === null) return;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x(at), y0);
    c.lineTo(x(at), y1);
    c.stroke();
    const i = Math.round(at * 200);
    const gap = now[i]?.[1] ?? before[i]?.[1];
    if (gap === undefined) return;
    const text = `${gap.toFixed(2)} s${now[i] ? '' : ` on lap ${lap - 1}`}`;
    c.font = f1Font(12);
    const wide = c.measureText(text).width + 14;
    const left = Math.min(x1 - wide, Math.max(x0, x(at) - wide / 2));
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(left, y0, wide, 22, 4);
    c.fill();
    c.fillStyle = '#15151e';
    c.textAlign = 'left';
    c.fillText(text, left + 7, y0 + 11.5);
  });

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Line chart of the gap between the two drivers around the lap"
      className="mt-1 block min-h-0 w-full flex-1 cursor-crosshair"
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        hover.current = Math.max(0, Math.min(1, (e.clientX - box.left - LEFT) / (box.width - LEFT - RIGHT)));
      }}
      onPointerLeave={() => (hover.current = null)}
    />
  );
}
