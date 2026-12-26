import type { DriverCard, SeasonOverview, TeamCard } from '@f1/shared';
import { type ReactNode, useMemo } from 'react';
import { f1Team } from '../lib/f1Media';
import { type Leader, seasonLeaders } from '../lib/seasonStats';
import { useApi } from '../lib/useApi';
import { CardDetail, CardGrid, ColourCard } from './ColourCard';
import { CountUp } from './motion/CountUp';

/** Two rows of four, or four rows of two on a narrow page. */
const SHOWN = 8;

/** The season's records, one card each, with only the driver or team that leads it. */
export function SeasonLeaders({ data, season }: { data: SeasonOverview; season: number }) {
  const drivers = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  const teams = useApi<TeamCard[]>(`/seasons/${season}/teams`);
  const s = useMemo(() => seasonLeaders(data), [data]);

  const driverOf = (id: string) => {
    const d = data.drivers.find((x) => x.driverId === id)!;
    const card = drivers.data?.data.find((c) => c.driverId === id) ?? null;
    return { name: card?.familyName ?? d.name, to: `/drivers/${season}/${id}`, team: f1Team(season, card?.teamId ?? d.teamId, d.teamName, d.colour), subject: { driver: card, code: d.code } };
  };
  const teamOf = (id: string) => {
    const t = data.teams.find((x) => x.teamId === id)!;
    const team = f1Team(season, id, t.name, t.colour);
    return { name: team.name, to: `/teams/${season}/${id}`, team, subject: { drivers: teams.data?.data.find((c) => c.teamId === id)?.drivers ?? [] } };
  };

  /** Nothing when nobody has done it yet. */
  const card = (label: string, who: typeof driverOf | typeof teamOf, leader: Leader | null, detail?: ReactNode) =>
    leader && (
      <ColourCard
        key={label}
        compact
        label={label}
        season={season}
        {...who(leader.id)}
        note={
          <>
            <span className="block font-f1 text-3xl leading-9 font-medium @min-[14rem]:text-4xl @min-[14rem]:leading-11">
              <CountUp value={leader.count} />
            </span>
            {detail && <CardDetail>{detail}</CardDetail>}
            {leader.level.length > 0 && (
              <CardDetail className="font-normal">Level with {leader.level.length === 1 ? who(leader.level[0]!).name : `${leader.level.length} others`}</CardDetail>
            )}
          </>
        }
      />
    );

  if (!s.wins.driver) return null;
  const cards = [
    card('Most wins', driverOf, s.wins.driver),
    card('Most poles', driverOf, s.poles),
    card('Most podiums', driverOf, s.podiums.driver),
    card('Most team wins', teamOf, s.wins.constructor),
    card('Biggest climb', driverOf, s.climb, s.climb && `P${s.climb.from} to P${s.climb.to}, ${s.climb.country}`),
    card('Win streak', driverOf, s.streak, s.streak && `${s.streak.from} to ${s.streak.to}`),
    card('Points finishes', driverOf, s.pointsFinishes.driver),
    card('Most DNFs', driverOf, s.retirements),
    // Stand-ins, so the last row stays full when a season has no qualifying data or no streak yet.
    card('Team podiums', teamOf, s.podiums.constructor),
    card('Team points finishes', teamOf, s.pointsFinishes.constructor),
  ];
  return <CardGrid>{cards.filter(Boolean).slice(0, SHOWN)}</CardGrid>;
}
