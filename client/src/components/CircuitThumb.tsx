import { motion, useReducedMotion } from 'motion/react';
import { fitToCanvas } from '../lib/replay';

/**
 * The circuit draws itself as its card scrolls in, and a car laps it on hover. The next race's car never stops.
 * It follows a motion parent's hidden and shown states (see Reveal).
 */
export function CircuitThumb({ outline, className, next }: { outline: [number, number][]; className: string; next: boolean }) {
  const reduce = useReducedMotion();
  const fit = fitToCanvas(outline, 280, 112, 2); // the replay map's fit, so the track reads the same way round
  const d = `${outline.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${fit(x, y).map((v) => v.toFixed(1)).join(' ')}`).join(' ')} Z`;
  return (
    <svg viewBox="0 0 280 112" className={`overflow-visible ${className}`} aria-hidden>
      <motion.path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        variants={{ hidden: { pathLength: reduce ? 1 : 0 }, shown: { pathLength: 1, transition: { duration: 1.6, delay: 0.2, ease: 'easeInOut' } } }}
      />
      <circle
        r={4}
        style={{ offsetPath: `path("${d}")` }}
        className={`fill-accent-2 motion-reduce:hidden ${next ? 'animate-lap' : 'opacity-0 transition-opacity group-hover:animate-lap group-hover:opacity-100'}`}
      />
    </svg>
  );
}
