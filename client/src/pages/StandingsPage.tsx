import type { DriverCard, SeasonOverview, Standings, TeamCard } from '@f1/shared';
import { useMemo, useState } from 'react';
import { ColourCard, type Subject } from '../components/ColourCard';
import { CountUp } from '../components/motion/CountUp';
import { ProgressChart } from '../components/ProgressChart';
import { SeasonSelect } from '../components/SeasonSelect';
import { StandingsTable } from '../components/StandingsTable';
import { PageHeader, QueryState } from '../components/States';
import { f1Team } from '../lib/f1Media';
import { buildProgress, type Progress, seasonDecided } from '../lib/progress';
import { officialRows, pts, rowsAfter } from '../lib/standings';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

/** The rebuilt totals after the last round, against the official ones. */
const differs = (s: Standings, p: Progress) => {
  const total = new Map(p.series.map((x) => [x.id, x.points.at(-1)]));
  return s.entries.some((e) => total.get(e.id) != null && pts(total.get(e.id)!) !== pts(e.points));
};

function Championship({ s, season }: { s: Standings; season: number }) {
  const { kind } = s;
  const title = kind === 'driver' ? 'drivers’' : 'constructors’';
  const overview = useApi<SeasonOverview>(`/seasons/${season}/overview`);
  const drivers = useApi<DriverCard[]>(`/seasons/${season}/drivers`, kind === 'driver');
  const teams = useApi<TeamCard[]>(`/seasons/${season}/teams`, kind === 'constructor');
  const o = overview.data?.data;
  const progress = useMemo(() => o && buildProgress(o, kind), [o, kind]);
  // Pointing at a round on either chart shows the table as it stood then; leaving goes back to the official one.
  const [round, setRound] = useState<number | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const last = (progress?.rounds.length ?? 0) - 1;
  const at = round ?? last;
  const { official, rows } = useMemo(() => {
    const cards = drivers.data?.data ?? [];
    const latest = officialRows(s.entries, progress, cards);
    return { official: latest, rows: progress && at < last ? rowsAfter(progress, at, cards) : latest };
  }, [s, progress, drivers.data, at, last]);

  const leader = official[0]!;
  const subject: Subject =
    kind === 'driver' ? { driver: leader.driver, code: leader.code } : { drivers: teams.data?.data.find((t) => t.teamId === leader.id)?.drivers ?? [] };
  const shown = progress?.rounds[at];

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[26rem_minmax(0,1fr)]">
      <div className="grid gap-4">
        <ColourCard
          className="motion-safe:animate-rise"
          label={o && seasonDecided(o) ? `${season} ${title} champion` : 'Championship leader'}
          name={leader.name}
          note={<><CountUp value={leader.points} /> points</>}
          season={season}
          team={f1Team(season, kind === 'driver' ? (leader.driver?.teamId ?? null) : leader.id, leader.name, leader.colour)}
          subject={subject}
          to={`/${kind === 'driver' ? 'drivers' : 'teams'}/${season}/${leader.id}`}
        />
        <section className="card overflow-hidden p-0">
          <div className="px-4 pt-4 pb-2">
            <h2 className="text-lg font-bold tracking-tight">After round {at < last ? shown!.round : s.afterRound}</h2>
            {shown && <p className="truncate text-xs text-zinc-400">{at < last ? shown.raceName : o!.rounds.find((r) => r.round === s.afterRound)?.raceName}</p>}
          </div>
          <StandingsTable caption={`${season} ${title} standings`} kind={kind} season={season} rows={rows} order={at} hover={hover} onHover={setHover} />
        </section>
      </div>
      <QueryState q={overview}>
        {() =>
          !progress || last < 0 ? (
            <p className="text-zinc-400">No races have been run in {season} yet.</p>
          ) : (
            <div className="grid min-w-0 gap-4">
              <ProgressChart title="Points" metric="points" progress={progress} at={at} onRound={setRound} hover={hover} onHover={setHover} />
              <ProgressChart title="Position" metric="position" progress={progress} at={at} onRound={setRound} hover={hover} onHover={setHover} />
              {differs(s, progress) && (
                <p className="text-xs text-zinc-400">
                  The charts add up race and sprint results. They can differ from the official table after a points penalty, a late correction, or in old seasons when only the best results counted.
                </p>
              )}
            </div>
          )
        }
      </QueryState>
    </div>
  );
}

export default function StandingsPage({ kind }: { kind: 'drivers' | 'constructors' }) {
  const [season, setSeason] = useSeason();
  const q = useApi<Standings>(`/seasons/${season}/standings/${kind}`);
  // Asked for alongside the table, so names, photos and charts are ready when Championship reads them.
  useApi(`/seasons/${season}/overview`);
  useApi(`/seasons/${season}/${kind === 'drivers' ? 'drivers' : 'teams'}`);
  return (
    <>
      <PageHeader title={`${season} ${kind === 'drivers' ? 'drivers’ championship' : 'constructors’ championship'}`}>
        <SeasonSelect value={season} onChange={setSeason} />
      </PageHeader>
      <QueryState q={q}>
        {(s) => (s.entries.length === 0 ? <p className="text-zinc-400">No standings yet for {season}.</p> : <Championship key={`${kind}-${season}`} s={s} season={season} />)}
      </QueryState>
    </>
  );
}
