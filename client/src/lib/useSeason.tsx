import { createContext, type ReactNode, useContext, useState } from 'react';
import { useSearchParams } from 'react-router';

export const THIS_YEAR = new Date().getUTCFullYear();

const SeasonContext = createContext(THIS_YEAR);

/** Remembers the last season picked, so a page opened without ?season= shows that one. */
export function SeasonProvider({ children }: { children: ReactNode }) {
  const [params] = useSearchParams();
  const [season, setSeason] = useState(THIS_YEAR);
  const raw = Number(params.get('season'));
  if (Number.isInteger(raw) && raw >= 1950 && raw <= THIS_YEAR && raw !== season) setSeason(raw);
  return <SeasonContext value={season}>{children}</SeasonContext>;
}

export function useSeason(): [number, (s: number) => void] {
  const [, setParams] = useSearchParams();
  // Replaces the address: going back to one without ?season= would still show the remembered season.
  return [useContext(SeasonContext), (s) => setParams((p) => (p.set('season', String(s)), p), { replace: true })];
}
