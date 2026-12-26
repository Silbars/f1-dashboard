import { ActivePill } from './motion/ActivePill';

/** A labelled row of choices, one of them on. `tag` is the round, outlined look, to sit among tags. */
export function Segmented<T extends string>({ label, value, options, onChange, tag }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; tag?: boolean }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2 text-sm">
      <span className="text-zinc-400">{label}</span>
      <div className={`flex p-0.5 ${tag ? 'rounded-full bg-white/15 text-xs' : 'rounded bg-zinc-900 ring-1 ring-zinc-800'}`}>
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === value}
            onClick={() => onChange(v)}
            className={`relative px-3 py-1 font-medium transition-colors ${tag ? 'rounded-full' : 'rounded'} ${v !== value ? 'text-zinc-300 hover:text-white' : tag ? 'text-accent-text' : 'text-accent-ink'}`}
          >
            {v === value && <ActivePill id={label} radius={tag ? 99 : 4} className={`inset-0 ${tag ? 'bg-[color-mix(in_oklab,var(--accent)_22%,var(--color-zinc-950))] ring-[1.5px] ring-accent ring-inset' : 'bg-accent'}`} />}
            <span className="relative">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
