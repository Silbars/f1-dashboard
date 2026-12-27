const COLOUR: Record<string, string> = { p: 'bg-fastest', g: 'bg-personal', y: 'bg-slower', l: 'bg-[#7a7a90]' };

/** One block per mini-sector, lit in the timing screen's colours as the car leaves it. */
export function Minis({ minis }: { minis: string[] }) {
  return (
    <span aria-hidden className="flex h-1.5 gap-0.5">
      {minis.map((m, i) => (
        <i key={i} className={`flex-1 rounded-[1px] ${COLOUR[m] ?? 'bg-raise'}`} />
      ))}
    </span>
  );
}
