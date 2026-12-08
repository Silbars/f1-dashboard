import type { HomeData, SeasonOverview, StandingEntry } from '@f1/shared';
import { Link } from 'react-router';
import { Countdown } from '../components/Countdown';
import { Loading, QueryState } from '../components/States';

import { formatDateTime, SESSION_LABEL } from '../lib/format';
import { useApi } from '../lib/useApi';

function Top10({ title, rows, to }: { title: string; rows: StandingEntry[]; to: string }) {
  return (
    <div className="card relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-accent">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-400">No standings yet.</p>
      ) : (
        <ol className="space-y-1 text-sm">
          {rows.map((e) => (
            <li key={e.id} className="flex justify-between gap-2">
              <span>
                <span className="inline-block w-6 font-mono text-zinc-400">{e.position}</span>
                {e.name}
              </span>
              <span className="font-mono font-semibold tabular-nums">{e.points}</span>
            </li>
          ))}
        </ol>
      )}
      <Link to={to} className="mt-3 inline-block text-sm text-accent-text hover:underline">
        Full standings →
      </Link>
    </div>
  );
}

function Favourite({ label, entry }: { label: string; entry: StandingEntry | null }) {
  return (
    <div>
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="font-semibold">{entry ? `${entry.name}: P${entry.position ?? '—'}, ${entry.points} pts` : 'Not chosen yet'}</p>
    </div>
  );
}

export default function HomePage() {
  const q = useApi<HomeData>('/home');
  const overview = useApi<SeasonOverview>(`/seasons/${new Date().getUTCFullYear()}/overview`);
  return (
    <div className="grid gap-8">
      <QueryState q={q} loading={<Loading variant="home" label="Loading race weekend…" />}>
        {(h) => (
          <div className="grid gap-6">
            <HomeRaceModule data={h} overview={overview.data?.data ?? null} />
            <section className="rounded-lg border border-zinc-800 p-4" aria-labelledby="favourites-heading">
              <h2 id="favourites-heading" className="sr-only">Your favourites</h2>
              {h.favourites ? (
                <div className="flex flex-wrap gap-8">
                  <Favourite label="Your driver" entry={h.favourites.driver} />
                  <Favourite label="Your team" entry={h.favourites.team} />
                  <Link to="/profile" className="self-center text-sm text-accent-text hover:underline">Change</Link>
                </div>
              ) : (
                <p className="text-sm"><Link to="/login" className="text-accent-text hover:underline">Log in</Link>{' '}to follow your favourite driver and team.</p>
              )}
            </section>
            <div className="grid gap-6 md:grid-cols-2">
              <Top10 title={`${h.season} drivers`} rows={h.driverTop10} to="/standings/drivers" />
              <Top10 title={`${h.season} constructors`} rows={h.constructorTop10} to="/standings/constructors" />
            </div>
          </div>
        )}
      </QueryState>
    </div>
  );
}

export function HomeRaceModule({ data, overview }: { data: HomeData; overview: SeasonOverview | null }) {
  const latest = (overview?.rounds ?? []).reduce<SeasonOverview['rounds'][number] | null>((current, round) => {
    if (!round.winner) return current;
    return !current || round.round > current.round ? round : current;
  }, null);
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6" aria-labelledby="race-weekend-heading">
      {data.nextSession ? (
        <>
          <p className="mb-2 text-sm text-zinc-400">Next race weekend</p>
          <h1 id="race-weekend-heading" className="text-3xl font-black tracking-tight sm:text-5xl">{data.nextSession.raceName}</h1>
          <p className="mt-2 text-sm text-zinc-400">Round {data.nextSession.round} · {SESSION_LABEL[data.nextSession.session.type]} · {data.nextSession.country}</p>
          <p className="mt-1 text-sm"><time dateTime={data.nextSession.session.startsAt}>{formatDateTime(data.nextSession.session.startsAt)}</time></p>
          <div className="mt-4"><Countdown target={data.nextSession.session.startsAt} /></div>
          <Link to="/schedule" className="mt-6 inline-flex rounded bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hi">View full schedule</Link>
        </>
      ) : (
        <>
          <p className="mb-2 text-sm text-zinc-400">{latest ? 'Off-season' : 'Race information unavailable'}</p>
          <h1 id="race-weekend-heading" className="text-3xl font-black tracking-tight sm:text-5xl">{latest?.raceName ?? 'Race information unavailable'}</h1>
          {latest?.winner ? <p className="mt-3 text-sm text-zinc-300">Most recent winner: <strong>{latest.winner.name}</strong> · Round {latest.round}</p> : <p className="mt-3 text-sm text-zinc-400">No completed race data is available yet.</p>}
          <Link to="/replay" className="mt-6 inline-flex rounded border border-zinc-700 px-4 py-2 text-sm font-semibold hover:border-accent">Choose a replay</Link>
        </>
      )}
      <div className="mt-6">
        <p className="mb-1 text-xs text-zinc-400">{data.progressPct}% of the {data.season} season completed ({data.completedRounds}/{data.totalRounds} rounds)</p>
        <div className="h-2 rounded bg-zinc-800" role="progressbar" aria-valuenow={data.progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Season progress"><div className="h-2 rounded bg-accent" style={{ width: `${data.progressPct}%` }} /></div>
      </div>
    </section>
  );
}
