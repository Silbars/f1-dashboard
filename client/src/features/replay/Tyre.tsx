import { tyreOf } from './tyres';

/** A tyre as TV timing draws it: the compound's letter in a ring of its colour. */
export function Tyre({ compound }: { compound: string | null }) {
  if (!compound) return null;
  const { letter, hex } = tyreOf(compound);
  return (
    <span
      key={compound} // a tyre change pops the new one in
      role="img"
      aria-label={compound.toLowerCase()}
      className="grid size-[19px] shrink-0 place-items-center rounded-full border-3 text-[10px]/none font-bold motion-safe:animate-pop"
      style={{ borderColor: hex }}
    >
      {letter}
    </span>
  );
}
