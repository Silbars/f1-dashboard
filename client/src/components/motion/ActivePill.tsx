import { motion } from 'motion/react';
import { memo } from 'react';

/**
 * The highlight behind the chosen button of a group. The group shares one id, so the highlight slides between buttons.
 * The button must be `relative`, and its text too, to sit on top. memo: the replay page renders four times a second.
 */
export const ActivePill = memo(function ActivePill({ id, className }: { id: string; className: string }) {
  return (
    <motion.span aria-hidden layoutId={id} className={`absolute ${className}`} style={{ borderRadius: 4 }} transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} />
  );
});
