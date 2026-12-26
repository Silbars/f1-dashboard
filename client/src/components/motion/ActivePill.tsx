import { motion } from 'motion/react';
import { memo } from 'react';

/**
 * The highlight behind the chosen button of a group. The group shares one id, so the highlight slides between buttons.
 * The button must be `relative`, and its text too, to sit on top. memo: the replay page renders four times a second.
 */
export const ActivePill = memo(function ActivePill({ id, className, radius = 4 }: { id: string; className: string; radius?: number }) {
  return (
    <motion.span aria-hidden layoutId={id} className={`absolute ${className}`} style={{ borderRadius: radius }} transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} />
  );
});
