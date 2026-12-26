import type { DriverCard, TeamDetail } from '@f1/shared';
import { Link, useParams } from 'react-router';
import { DriverTile, TeamTile } from '../components/F1Card';
import { CountUp } from '../components/motion/CountUp';
import { PageHeader, QueryState } from '../components/States';
import { shortTeam } from '../components/PaddockCard';
import { f1Team } from '../lib/f1Media';
import { useApi } from '../lib/useApi';

export default function TeamPage() {
  const { season, teamId } = useParams();
  const cards = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  const q = useApi<TeamDetail>(`/seasons/${season}/teams/${teamId}`);
  return (
    <section>
      <Link to={`/teams?season=${season}`} className="mb-3 inline-block text-sm text-zinc-400 hover:text-white">
        ← {season} teams
      </Link>
      <QueryState q={q}>
        {({ team, drivers: crew, results, totalPoints }) => {
          // The driver list has the headshots and is sorted by points; the team's own list is neither.
          const list = cards.data?.data ?? [];
          const place = (id: string) => list.findIndex((c) => c.driverId === id);
          const drivers = crew.map((d) => ({ ...d, headshot: list[place(d.driverId)]?.headshot ?? null })).sort((a, b) => place(a.driverId) - place(b.driverId));
          return (
          <>
            <PageHeader title={team.name} />
            <TeamTile t={team} drivers={drivers} season={Number(season)} />
            <p className="my-4 text-sm text-zinc-400">
              {team.nationality} · <CountUp value={totalPoints} /> points in {season}
            </p>
            <h2 className="mb-2 font-semibold">Drivers</h2>
            {drivers.length === 0 ? (
              <p className="mb-6 text-zinc-400">No drivers have raced for this team in {season} yet.</p>
            ) : (
              <ul className="stagger mb-6 grid gap-4 xl:grid-cols-2">
                {drivers.map((d) => (
                  <li key={d.driverId}>
                    <DriverTile d={d} season={Number(season)} team={f1Team(Number(season), team.teamId, shortTeam(team.name), team.colour)} headshot={d.headshot} to={`/drivers/${season}/${d.driverId}`} />
                  </li>
                ))}
              </ul>
            )}
            {results.length === 0 ? (
              <p className="text-zinc-400">No race results in {season}.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Points by round</caption>
                <thead className="text-zinc-400">
                  <tr>
                    <th className="py-2 pr-3">Round</th>
                    <th className="pr-3">Race</th>
                    <th className="pr-3">Best finish</th>
                    <th className="pr-3 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.round} className="border-t border-zinc-800">
                      <td className="py-2 pr-3">{r.round}</td>
                      <td className="pr-3">{r.raceName}</td>
                      <td className="pr-3">{r.bestPosition ?? '—'}</td>
                      <td className="pr-3 text-right">{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
          );
        }}
      </QueryState>
    </section>
  );
}
