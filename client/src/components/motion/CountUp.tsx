import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect, useRef } from 'react';

/** Counts up from zero when it first scrolls into view, and from the old value to the new one after that. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const n = useMotionValue(reduce ? value : 0);
  // Whole numbers on the way; the exact value (half points exist) at the end.
  const text = useTransform(n, (v) => String(v === value ? v : Math.round(v)));

  useEffect(() => {
    if (!seen) return;
    if (reduce) return n.set(value);
    // Later changes are quick, so a number that follows the pointer keeps up.
    const controls = animate(n, value, { duration: n.get() === 0 ? 1 : 0.3, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [seen, reduce, value, n]);

  return <motion.span ref={ref}>{text}</motion.span>;
}
