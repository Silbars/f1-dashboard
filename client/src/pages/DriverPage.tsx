import type { DriverCard, DriverDetail } from '@f1/shared';
import { Link, useParams } from 'react-router';
import { DriverTile, NEUTRAL, Surface, tint } from '../components/F1Card';
import { CountUp } from '../components/motion/CountUp';
import { PageHeader, QueryState } from '../components/States';
import { shortTeam } from '../components/PaddockCard';
import { f1Team } from '../lib/f1Media';
import { formatDate } from '../lib/format';
import { useApi } from '../lib/useApi';

export default function DriverPage() {
  const { season, driverId } = useParams();
  const q = useApi<DriverDetail>(`/seasons/${season}/drivers/${driverId}`);
  const cards = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  const card = cards.data?.data.find((c) => c.driverId === driverId);
  return (
    <section>
      <Link to={`/drivers?season=${season}`} className="mb-3 inline-block text-sm text-zinc-400 hover:text-white">
        ← {season} drivers
      </Link>
      <QueryState q={q}>
        {({ driver: d, teams, results, totalPoints }) => {
          const t = teams[0];
          return (
          <>
            <PageHeader title={`${d.givenName} ${d.familyName}`} />
            <div className="mb-6 grid gap-4 xl:grid-cols-2">
              <DriverTile d={d} season={Number(season)} team={f1Team(Number(season), t?.teamId ?? null, shortTeam(t?.name ?? ''), t?.colour ?? null)} headshot={card?.headshot ?? null} />
            <dl className="stagger grid grid-cols-2 gap-4">
              {[
                ['Team', teams.map((t) => t.name).join(', ') || '—'],
                ['Nationality', d.nationality],
                ['Born', d.dateOfBirth ? formatDate(d.dateOfBirth) : '—'],
                [`${season} points`, <CountUp value={totalPoints} />],
              ].map(([k, v]) => (
                <div key={k as string} className="relative isolate flex min-h-24 flex-col justify-between gap-2 overflow-hidden rounded-lg p-4 text-white" style={tint(NEUTRAL)}>
                  <Surface />
                  <dt className="font-f1-text text-sm">{k}</dt>
                  <dd className="font-f1 text-lg leading-6 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            </div>
            {results.length === 0 ? (
              <p className="text-zinc-400">No race results in {season}.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Race-by-race results</caption>
                <thead className="text-zinc-400">
                  <tr>
                    <th className="py-2 pr-3">Round</th>
                    <th className="pr-3">Race</th>
                    <th className="pr-3">Grid</th>
                    <th className="pr-3">Finish</th>
                    <th className="pr-3">Status</th>
                    <th className="pr-3 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.round} className="border-t border-zinc-800">
                      <td className="py-2 pr-3">{r.round}</td>
                      <td className="pr-3">
                        <Link to={`/results/${season}/${r.round}`} className="hover:underline">
                          {r.raceName}
                        </Link>
                      </td>
                      <td className="pr-3">{r.grid ?? '—'}</td>
                      <td className="pr-3 font-semibold">{r.positionText}</td>
                      <td className="pr-3 text-zinc-400">{r.status ?? '—'}</td>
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
