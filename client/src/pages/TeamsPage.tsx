import type { TeamCard } from '@f1/shared';
import { TeamTile } from '../components/F1Card';
import { Reveal } from '../components/motion/Reveal';
import { SeasonSelect } from '../components/SeasonSelect';
import { PageHeader, QueryState } from '../components/States';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

export default function TeamsPage() {
  const [season, setSeason] = useSeason();
  const q = useApi<TeamCard[]>(`/seasons/${season}/teams`);
  return (
    <section className="@container">
      <PageHeader title={`${season} teams`}>
        <SeasonSelect value={season} onChange={setSeason} />
      </PageHeader>
      <QueryState q={q}>
        {(teams) =>
          teams.length === 0 ? (
            <p className="text-zinc-400">No teams listed for {season} yet.</p>
          ) : (
            <ul className="grid gap-4 lg:gap-6 @[680px]:grid-cols-2">
              {teams.map((t, i) => (
                <Reveal key={t.teamId} index={i}>
                  <TeamTile t={t} drivers={t.drivers} season={season} to={`/teams/${season}/${t.teamId}`} />
                </Reveal>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}
