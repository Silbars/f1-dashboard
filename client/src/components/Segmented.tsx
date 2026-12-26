import { useId } from 'react';
import { ActivePill } from './motion/ActivePill';

/** A labelled row of choices, one of them on. `tag` is the outlined look, to sit among tags. */
export function Segmented<T extends string>({ label, value, options, onChange, tag }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; tag?: boolean }) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2 text-sm">
      <span className="text-zinc-400">{label}</span>
      <div className={`flex rounded-full ${tag ? 'bg-white/15 p-0.5 text-xs' : 'bg-zinc-900 p-1 ring-1 ring-zinc-800 ring-inset'}`}>
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === value}
            onClick={() => onChange(v)}
            className={`relative rounded-full py-1 font-medium focus-visible:rounded-full! transition-colors ${tag ? 'px-3' : 'px-3.5'} ${v !== value ? 'text-zinc-300 hover:text-white' : tag ? 'text-accent-text' : 'text-accent-ink'}`}
          >
            {v === value && <ActivePill id={id} radius={99} className={`inset-0 ${tag ? 'bg-[color-mix(in_oklab,var(--accent)_22%,var(--color-zinc-950))] ring-[1.5px] ring-accent ring-inset' : 'bg-accent'}`} />}
            <span className="relative">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
