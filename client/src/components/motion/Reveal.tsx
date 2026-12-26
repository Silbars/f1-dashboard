import { type HTMLMotionProps, motion, type Variants } from 'motion/react';

const EASE = [0.16, 1, 0.3, 1] as const;

/** For a motion element inside a Reveal: it follows the card in from further down. */
export const followIn: Variants = {
  hidden: { opacity: 0, y: 48 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.8, delay: 0.15, ease: EASE } },
};

/** A grid item that rises in the first time it scrolls into view. index staggers the items of a row. */
export function Reveal({ index, ...props }: HTMLMotionProps<'li'> & { index: number }) {
  return (
    <motion.li
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.1 }}
      variants={{
        hidden: { opacity: 0, y: 28 },
        shown: { opacity: 1, y: 0, transition: { duration: 0.6, delay: (index % 3) * 0.07, ease: EASE } },
      }}
      {...props}
    />
  );
}
