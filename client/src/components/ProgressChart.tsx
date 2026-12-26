import { motion, useReducedMotion } from 'motion/react';
import { type KeyboardEvent, type MouseEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flagSrc } from '../lib/flags';
import type { Progress, Series } from '../lib/progress';
import { pts } from '../lib/standings';
import { shortTeam } from './PaddockCard';

type Metric = 'points' | 'position';

const FALLBACK = '#a1a1aa';
/** Below this the lines are unreadable, so the chart scrolls sideways instead. */
const MIN_WIDTH = 560;

/** A team's second driver draws dashed and a third dotted, so teammates sharing a colour stay apart. */
function dashes(series: Series[]): Map<string, string | undefined> {
  const seen = new Map<string, number>();
  const out = new Map<string, string | undefined>();
  [...series]
    .sort((a, b) => (b.points.at(-1) ?? -1) - (a.points.at(-1) ?? -1))
    .forEach((s) => {
      const n = seen.get(s.teamName) ?? 0;
      seen.set(s.teamName, n + 1);
      out.set(s.id, n === 0 ? undefined : n === 1 ? '7 4' : '2 4');
    });
  return out;
}

/** Axis step that gives four to five gridlines. */
const pointStep = (max: number) => [10, 25, 50, 100, 200, 500].find((s) => max / s <= 5) ?? 500;

/** The name at the end of a line: a driver's code (their surname's first letters before codes existed), or the team. */
const endLabel = (s: Series) => s.code ?? (s.teamName === s.name ? shortTeam(s.name) : s.name.split(' ').at(-1)!.slice(0, 3).toUpperCase());

export function ProgressChart({ title, metric, progress, at, onRound, hover, onHover }: {
  title: string;
  metric: Metric;
  progress: Progress;
  at: number;
  /** The round under the pointer, or null when it leaves. */
  onRound: (i: number | null) => void;
  hover: string | null;
  onHover: (id: string | null) => void;
}) {
  const { rounds, series } = progress;
  const dash = useMemo(() => dashes(series), [series]);
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(MIN_WIDTH);
  // Drawn at the size it is shown, so text stays the same size on every screen.
  useLayoutEffect(() => {
    const o = new ResizeObserver(([e]) => setWidth(Math.max(MIN_WIDTH, Math.floor(e!.contentRect.width))));
    o.observe(box.current!);
    box.current!.scrollLeft = box.current!.scrollWidth; // a chart too wide for the screen opens on the latest rounds
    return () => o.disconnect();
  }, []);

  const n = rounds.length;
  const maxPos = Math.max(2, ...series.flatMap((s) => s.position.map((p) => p ?? 0)));
  const height = metric === 'points' ? 380 : Math.min(520, Math.max(280, maxPos * 21 + 46));
  const m = { l: 40, r: 16 + 7 * Math.max(...series.map((s) => endLabel(s).length)), t: 14, b: 32 };
  const plotW = width - m.l - m.r;
  const plotH = height - m.t - m.b;
  const x = (i: number) => (n > 1 ? m.l + (i * plotW) / (n - 1) : m.l + plotW / 2);

  const maxPoints = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p ?? 0)));
  const step = pointStep(maxPoints);
  const yMax = Math.ceil(maxPoints / step) * step;
  const y = (v: number) => (metric === 'points' ? height - m.b - (v / yMax) * plotH : m.t + ((v - 1) / (maxPos - 1)) * plotH);
  const values = (s: Series) => (metric === 'points' ? s.points : s.position);
  const ticks =
    metric === 'points'
      ? Array.from({ length: yMax / step + 1 }, (_, i) => i * step)
      : Array.from({ length: maxPos }, (_, i) => i + 1).filter((p) => maxPos <= 24 || p === 1 || p % 5 === 0);

  const path = (s: Series) =>
    values(s)
      .map((v, i) => (v === null ? null : { x: x(i), y: y(v).toFixed(1) }))
      .filter((p) => p !== null)
      .map((p, i, all) => {
        const end = `${p.x.toFixed(1)} ${p.y}`;
        if (i === 0) return `M${end}`;
        if (metric === 'points') return `L${end}`;
        // Level at every round, so a position line bends smoothly and never swings past a place the driver held.
        const from = all[i - 1]!;
        const mid = ((from.x + p.x) / 2).toFixed(1);
        return `C${mid} ${from.y} ${mid} ${p.y} ${end}`;
      })
      .join(' ');

  // Lines that end close together would print their names on top of each other; the higher one keeps its name.
  let above = -Infinity;
  const labelled = series
    .filter((s) => values(s).at(-1) != null)
    .sort((a, b) => y(values(a).at(-1)!) - y(values(b).at(-1)!))
    .filter((s) => {
      const here = y(values(s).at(-1)!);
      if (here - above < 12) return s.id === hover;
      above = here;
      return true;
    });

  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    onRound(Math.min(n - 1, Math.max(0, Math.round(((px - m.l) / plotW) * (n - 1)))));
  };
  const leave = () => {
    onRound(null);
    onHover(null);
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onRound(Math.min(n - 1, Math.max(0, next)));
  };

  const hovered = series.find((s) => s.id === hover);
  const value = hovered && values(hovered)[at];

  return (
    <section className="card min-w-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <p className="text-sm tabular-nums text-zinc-400">
          Round {rounds[at]!.round}, {rounds[at]!.raceName}
          {hovered && value != null && <span className="font-semibold text-zinc-100">{`: ${shortTeam(hovered.name)} ${metric === 'points' ? `${pts(value)} pts` : `P${value}`}`}</span>}
        </p>
      </div>
      <div ref={box} className="overflow-x-auto">
        <svg
          width={width}
          height={height}
          className="block"
          role="group"
          tabIndex={0}
          aria-label={`${title} by round. Use the arrow keys to move between rounds; the table follows.`}
          // A tap keeps its round until the next tap; only a mouse can point without pressing.
          onClick={pick}
          onPointerMove={(e) => e.pointerType === 'mouse' && pick(e)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && leave()}
          onPointerCancel={leave}
          onBlur={leave}
          onKeyDown={key}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} className="stroke-zinc-800" />
              <text x={m.l - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[11px] tabular-nums">
                {t}
              </text>
            </g>
          ))}
          {rounds.map((r, i) => {
            const src = flagSrc(r.country);
            const faded = i === at ? 1 : 0.55;
            return src ? (
              <image key={r.round} href={src} x={x(i) - 8} y={height - 18} width={16} height={11} preserveAspectRatio="xMidYMid slice" opacity={faded} />
            ) : (
              <text key={r.round} x={x(i)} y={height - 9} textAnchor="middle" className="fill-zinc-300 text-[11px] tabular-nums" opacity={faded}>
                {r.round}
              </text>
            );
          })}
          <line x1={x(at)} x2={x(at)} y1={m.t} y2={height - m.b} className="stroke-zinc-600" strokeDasharray="3 3" />

          <g className="motion-safe:animate-chart-reveal">
            {series.map((s) => (
              <g key={s.id} style={{ opacity: hover && hover !== s.id ? 0.12 : 1, transition: 'opacity 150ms' }}>
                <path
                  d={path(s)}
                  fill="none"
                  stroke={s.colour ?? FALLBACK}
                  strokeWidth={hover === s.id ? 3.5 : 2}
                  strokeDasharray={dash.get(s.id)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {values(s)[at] != null && (
                  <motion.circle
                    initial={false}
                    animate={{ cx: x(at), cy: y(values(s)[at]!) }}
                    transition={{ duration: reduce ? 0 : 0.2 }}
                    r={hover === s.id ? 5 : 3.5}
                    fill={s.colour ?? FALLBACK}
                  />
                )}
                {labelled.includes(s) && (
                  <text x={x(n - 1) + 10} y={y(values(s).at(-1)!)} dy="0.32em" fill={`color-mix(in oklab, ${s.colour ?? FALLBACK} 70%, white)`} className="text-[11px] font-bold">
                    {endLabel(s)}
                  </text>
                )}
                <path d={path(s)} fill="none" stroke="transparent" strokeWidth={12} onPointerEnter={() => onHover(s.id)} />
              </g>
            ))}
          </g>
        </svg>
      </div>
    </section>
  );
}
