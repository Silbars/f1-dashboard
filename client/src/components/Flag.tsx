import { flagSrc } from '../lib/flags';

/** Decorative: the country or race name always stands next to it. */
export function Flag({ country, className = 'h-3.5 w-[22px]' }: { country: string; className?: string }) {
  const src = flagSrc(country);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      className={`${className} shrink-0 rounded-[3px] object-cover`}
      onError={(e) => {
        e.currentTarget.hidden = true;
      }}
    />
  );
}
