import type { BoardRow, DriverCard, ReplayBoard, ReplayMeta, ReplaySample, ReplayTiming, ReplayTrack } from '@f1/shared';
import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import { type MutableRefObject, useEffect, useMemo, useReducer, useState } from 'react';
import type { ApiResult } from '../../lib/api';
import { type Laps, lapAt, lapsByDriver, type Run } from '../../lib/battle';
import { driverPhoto, f1Team, type F1Team, teamIdNamed, teamLogo } from '../../lib/f1Media';
import { clockAt, parkedAt, retiredHidden } from '../../lib/replay';
import { apiQuery, useApi } from '../../lib/useApi';
import type { LiveState } from './useReplay';

export interface RaceDriver {
  n: number;
  code: string;
  short: string; // family name
  full: string;
  team: F1Team;
  colour: string; // the team colour, light enough to see on the dark map
  photo: string | null;
  logo: string | null;
}

/** Everything the views read. */
export interface Race {
  meta: ReplayMeta;
  track: ReplayTrack | null;
  timing: ReplayTiming | null; // null until it has loaded
  laps: Laps;
  drivers: Map<number, RaceDriver>;
  buffer: MutableRefObject<Map<number, ReplaySample[]>>;
  state: LiveState | null;
}

export type View = 'race' | 'battle' | 'timing';
export type Pair = [a: number, b: number];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** 0 to 1: how bright a colour looks. */
export const luma = (hex: string) => {
  const [r, g, b] = rgb(hex) as [number, number, number];
  return (0.3 * r + 0.6 * g + 0.1 * b) / 255;
};
/** Dark team colours are mixed with white until they show on the dark page. */
const lift = (hex: string) => {
  if (luma(hex) >= 0.45) return hex;
  return `#${rgb(hex).map((v) => Math.round(v + (255 - v) * 0.28).toString(16).padStart(2, '0')).join('')}`;
};
export const inkFor = (hex: string) => (luma(hex) > 0.5 ? '#15151e' : '#ffffff');

/** The two drivers' colours; team-mates and near-identical teams get white for the second. */
export function pairColours(a: RaceDriver, b: RaceDriver): [string, string] {
  const other = rgb(b.team.colour);
  const apart = Math.hypot(...rgb(a.team.colour).map((v, i) => v - other[i]!));
  return [a.colour, apart < 110 ? '#ffffff' : b.colour];
}

const properCase = (s: string) => s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase());

/** The replay knows drivers by number and code; the season's list adds the name and team their photo is filed under. */
export function useDrivers(meta: ReplayMeta | null): Map<number, RaceDriver> {
  const season = meta ? new Date(meta.session.startsAt).getUTCFullYear() : 0;
  const cards = useApi<DriverCard[]>(`/seasons/${season}/drivers`, meta !== null).data?.data;
  return useMemo(() => {
    const drivers = (meta?.drivers ?? []).map((d): [number, RaceDriver] => {
      const card = cards?.find((c) => c.code === d.code);
      const [given = '', ...family] = d.name.split(' ');
      const name = card ?? { givenName: given, familyName: properCase(family.join(' ')) };
      const team = f1Team(season, teamIdNamed(d.teamName) ?? card?.teamId ?? null, d.teamName, d.colour); // the team of the day
      return [
        d.n,
        { n: d.n, code: d.code, short: name.familyName || d.code, full: `${name.givenName} ${name.familyName}`, team, colour: lift(team.colour), photo: driverPhoto(season, team, name, 440), logo: teamLogo(season, team) },
      ];
    });
    return new Map(drivers);
  }, [meta, cards, season]);
}

/** The whole race's laps. A replay stored before sector times were kept has none. */
export function useTiming(meta: ReplayMeta | null) {
  const q = useApi<ReplayTiming>(`/replay/${meta?.session.sessionKey}/timing`, meta !== null);
  const timing = q.data?.data ?? null;
  return { timing, laps: useMemo(() => lapsByDriver(timing?.laps ?? []), [timing]), error: q.error, retry: q.refetch };
}

/** The replay time, re-read (and the component re-rendered) this often while playing. */
export function useReplayTime(state: LiveState | null, durationMs: number, everyMs: number): number {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const playing = state?.playing ?? false;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(tick, everyMs);
    return () => clearInterval(id);
  }, [playing, everyMs]);
  return state ? clockAt(state, performance.now(), durationMs) : 0;
}

/** The cars out of the race at the replay time: retired later or not, they count only once they are parked. */
export function useRetired(track: ReplayTrack | null, meta: ReplayMeta | null, buffer: Race['buffer'], state: LiveState | null): Set<number> {
  const [out, setOut] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (!track || !meta || !state) return;
    const retired = new Set(track.retired.map(([n]) => n));
    const check = () => {
      const t = clockAt(state, performance.now(), meta.session.durationMs);
      const samples = (n: number) => buffer.current.get(n) ?? [];
      const othersHaveData = () => meta.drivers.some((d) => !retired.has(d.n) && parkedAt(samples(d.n), t) !== null);
      setOut((prev) => {
        const next = track.retired.filter(([n, from]) => retiredHidden(prev.has(n), t, from, parkedAt(samples(n), t), othersHaveData)).map(([n]) => n);
        return next.length === prev.size && next.every((n) => prev.has(n)) ? prev : new Set(next);
      });
    };
    check();
    const id = setInterval(check, 500); // also while paused: after a seek the samples arrive a moment later
    return () => clearInterval(id);
  }, [track, meta, buffer, state]);
  return out;
}

/** The running order, with the cars that are out at the end. */
export const orderOf = (board: ReplayBoard | null, out: Set<number>): BoardRow[] => {
  const rows = board?.rows ?? [];
  return [...rows.filter((r) => !out.has(r.n)), ...rows.filter((r) => out.has(r.n))];
};

/** The lap both drivers have started. */
export const sharedLap = (laps: Laps, [a, b]: Pair, t: number) => Math.min(lapAt(laps.get(a), t), lapAt(laps.get(b), t));

const traces = (results: UseQueryResult<ApiResult<Run['trace']>>[]) => results.map((r) => r.data?.data);

export type RunOf = (n: number, lap: number) => Run | undefined;

/** Both drivers' laps in detail: this one, the two before it for the comparison, and the next so it is there in time. */
export function useRuns(race: Race, pair: Pair | null, lap: number): RunOf {
  const { sessionKey } = race.meta.session;
  const wanted = useMemo(
    () =>
      !pair || !race.timing?.lines
        ? []
        : pair.flatMap((n) => (race.laps.get(n) ?? []).filter((l) => l.lap >= lap - 2 && l.lap <= lap + 1)),
    [pair, race.timing, race.laps, lap],
  );
  const loaded = useQueries({
    queries: wanted.map((l) => ({ ...apiQuery<Run['trace']>(`/replay/${sessionKey}/laps/${l.n}/${l.lap}`), staleTime: Infinity })),
    combine: traces,
  });
  return useMemo(() => {
    const runs = new Map(wanted.flatMap((l, i) => (loaded[i] ? [[`${l.n}/${l.lap}`, { t: l.t, trace: loaded[i] }] as const] : [])));
    return (n, number) => runs.get(`${n}/${number}`);
  }, [wanted, loaded]);
}

/** Laps the tyres have done, from the stint the car is on. */
export function tyreAge(race: Race, n: number, t: number): number | null {
  const lap = lapAt(race.laps.get(n), t);
  const stint = race.meta.stints.find(([sn, from, to]) => sn === n && from <= lap && lap <= to);
  return stint ? lap - stint[1] + 1 : null;
}
