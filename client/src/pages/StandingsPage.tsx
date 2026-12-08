import type { Standings } from '@f1/shared';
import { Link } from 'react-router';
import { SeasonSelect } from '../components/SeasonSelect';
import { DriverStandings } from './DriverStandings';
import { PageHeader, QueryState } from '../components/States';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

export default function StandingsPage({ kind }: { kind: 'drivers' | 'constructors' }) {
  const [season, setSeason] = useSeason();
  const q = useApi<Standings>(`/seasons/${season}/standings/${kind}`);
  const title = kind === 'drivers' ? 'Drivers’ championship' : 'Constructors’ championship';
  return (
    <section>
      <PageHeader title={`${season} ${title}`}>
        <SeasonSelect value={season} onChange={setSeason} />
      </PageHeader>
      <nav aria-label="Championship standings" className="mb-6 flex gap-2 text-sm">
        <Link
          to={`/standings/drivers?season=${season}`}
          aria-current={kind === 'drivers' ? 'page' : undefined}
          className={`rounded px-3 py-2 ${kind === 'drivers' ? 'bg-accent text-accent-ink' : 'text-zinc-400 hover:text-white'}`}
        >
          Drivers
        </Link>
        <Link
          to={`/standings/constructors?season=${season}`}
          aria-current={kind === 'constructors' ? 'page' : undefined}
          className={`rounded px-3 py-2 ${kind === 'constructors' ? 'bg-accent text-accent-ink' : 'text-zinc-400 hover:text-white'}`}
        >
          Constructors
        </Link>
      </nav>
      <QueryState q={q}>
        {(s, stale) =>
          s.entries.length === 0 ? (
            <p className="text-zinc-400">No standings yet for {season}.</p>
          ) : kind === 'drivers' ? (
            <DriverStandings s={s} season={season} parentHasStatus={stale || q.isError} />
          ) : (
            <>
              <p className="mb-3 text-sm text-zinc-400">After round {s.afterRound}</p>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{title}</caption>
                <thead className="text-zinc-400">
                  <tr>
                    <th className="py-2 pr-3">Pos</th>
                    <th className="pr-3">Team</th>
                    <th className="hidden pr-3 text-right sm:table-cell">Wins</th>
                    <th className="pr-3 text-right">Points</th>
                    <th className="text-right">Gap</th>
                  </tr>
                </thead>
                <tbody>
                  {s.entries.map((e, i) => (
                    <tr key={e.id} className="border-t border-zinc-800">
                      <td className={`py-2 pr-3 font-semibold ${(e.position ?? 99) <= 3 ? 'text-accent-text' : ''}`}>{e.position ?? '—'}</td>
                      <td className="pr-3">
                        <Link to={`/teams/${season}/${e.id}`} className="break-words hover:underline">
                          {e.name}
                        </Link>
                      </td>
                      <td className="hidden pr-3 text-right sm:table-cell">{e.wins}</td>
                      <td className="pr-3 text-right font-semibold">{e.points}</td>
                      <td className="text-right text-zinc-400">{i === 0 ? 'Leader' : s.entries[0]!.points === e.points ? '0' : `−${s.entries[0]!.points - e.points}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )
        }
      </QueryState>
    </section>
  );
}
