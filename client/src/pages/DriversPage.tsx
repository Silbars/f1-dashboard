import type { DriverCard } from '@f1/shared';
import { DriverTile } from '../components/F1Card';
import { Reveal } from '../components/motion/Reveal';
import { shortTeam } from '../components/PaddockCard';
import { SeasonSelect } from '../components/SeasonSelect';
import { PageHeader, QueryState } from '../components/States';
import { f1Team } from '../lib/f1Media';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

export default function DriversPage() {
  const [season, setSeason] = useSeason();
  const q = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  return (
    <section className="@container">
      <PageHeader title={`${season} drivers`}>
        <SeasonSelect value={season} onChange={setSeason} />
      </PageHeader>
      <QueryState q={q}>
        {(drivers) => {
          if (drivers.length === 0) return <p className="text-zinc-400">No drivers listed for {season} yet.</p>;
          // Jolpica also lists reserves who never started; once anyone has raced, show only those who did.
          const raced = drivers.filter((d) => d.teamId);
          // Team-mates stand side by side, the team of the best-placed driver first.
          const teamOrder = [...new Set(raced.map((d) => d.teamId))];
          const shown = raced.length ? raced.sort((a, b) => teamOrder.indexOf(a.teamId) - teamOrder.indexOf(b.teamId)) : drivers;
          return (
            <ul className="grid gap-4 lg:gap-6 @[680px]:grid-cols-2 @[1660px]:grid-cols-4">
              {shown.map((d, i) => (
                <Reveal key={d.driverId} index={i}>
                  <DriverTile d={d} season={season} team={f1Team(season, d.teamId, shortTeam(d.teamName ?? ''), d.colour)} headshot={d.headshot} to={`/drivers/${season}/${d.driverId}`} />
                </Reveal>
              ))}
            </ul>
          );
        }}
      </QueryState>
    </section>
  );
}
