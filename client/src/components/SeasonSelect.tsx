import { CalendarDays } from 'lucide-react';
import { THIS_YEAR } from '../lib/useSeason';

const SEASONS = Array.from({ length: THIS_YEAR - 1949 }, (_, i) => THIS_YEAR - i);

export function SeasonSelect({ value, onChange }: { value: number; onChange: (s: number) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-zinc-800 py-1 pr-1.5 pl-3 text-sm transition-colors hover:border-zinc-600">
      <CalendarDays aria-hidden size={16} strokeWidth={1.75} className="text-zinc-400" />
      Season
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="rounded-md bg-zinc-800 px-1.5 py-1 font-medium"
      >
        {SEASONS.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );
}
