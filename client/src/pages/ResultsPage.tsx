import type { DriverCard, Race, RaceResult, ResultEntry, ResultType } from '@f1/shared';
import { Link, useParams, useSearchParams } from 'react-router';
import { CardDetail, CardGrid, ColourCard } from '../components/ColourCard';
import { Avatar, TeamBadge } from '../components/F1Card';
import { Podium } from '../components/Podium';
import { Segmented } from '../components/Segmented';
import { PageHeader, QueryState } from '../components/States';
import { type F1Team, f1Team } from '../lib/f1Media';
import { STATUS } from '../lib/results';
import { useApi } from '../lib/useApi';

const TYPES: [ResultType, string][] = [
  ['race', 'Race'],
  ['sprint', 'Sprint'],
  ['qualifying', 'Qualifying'],
];

const PLACES = ['Pole position', 'Second', 'Third', 'Fourth'];

const NONE = <span className="text-zinc-600">-</span>;

/** The team driven for in this session, in its colours for the season. */
const teamOf = (e: ResultEntry, season: number, drivers: DriverCard[]) =>
  f1Team(season, e.teamId, e.teamName, drivers.find((d) => d.driverId === e.driverId)?.colour ?? null);

/** The front of the grid. */
function QualifyingCards({ entries, season, drivers }: { entries: ResultEntry[]; season: number; drivers: DriverCard[] }) {
  return (
    <CardGrid>
      {entries.slice(0, 4).map((e, i) => {
        const driver = drivers.find((d) => d.driverId === e.driverId) ?? null;
        return (
          <ColourCard
            key={e.driverId}
            compact
            label={PLACES[i]!}
            name={driver?.familyName ?? e.driverName}
            season={season}
            team={teamOf(e, season, drivers)}
            subject={{ driver, code: e.driverCode }}
            to={`/drivers/${season}/${e.driverId}`}
            note={
              <>
                <span className="block font-f1 text-lg leading-7 font-medium whitespace-nowrap tabular-nums @min-[11.5rem]:text-[clamp(1rem,8.5cqi,1.5rem)] @min-[14rem]:leading-9">{e.q3 ?? e.q2 ?? e.q1 ?? '-'}</span>
                <CardDetail>{e.teamName}</CardDetail>
              </>
            }
          />
        );
      })}
    </CardGrid>
  );
}

/** The team's logo on its colour, or its initial in seasons without logos. */
function TeamMark({ season, team }: { season: number; team: F1Team }) {
  if (team.slug) return <TeamBadge season={season} team={team} className="size-7 p-1" />;
  return (
    <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: team.dark }}>
      {team.name[0]}
    </span>
  );
}

function ResultsTable({ r, season, type, drivers }: { r: RaceResult; season: number; type: ResultType; drivers: DriverCard[] }) {
  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-zinc-800">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <caption className="sr-only">
          {r.raceName} {type} results
        </caption>
        <thead>
          <tr>
            <th scope="col" className="w-16 p-3">Pos</th>
            <th scope="col" className="pr-3">Driver</th>
            <th scope="col" className="pr-3">Team</th>
            {type === 'qualifying' ? (
              <>
                <th scope="col" className="pr-3">Q1</th>
                <th scope="col" className="pr-3">Q2</th>
                <th scope="col" className="pr-3">Q3</th>
              </>
            ) : (
              <>
                <th scope="col" className="pr-3">Grid</th>
                <th scope="col" className="pr-3">Laps</th>
                <th scope="col" className="pr-3">Time / status</th>
                <th scope="col" className="pr-3 text-right">Pts</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {/* The index: a 1950s driver who took over a second car is listed twice. */}
          {r.entries.map((e, i) => (
            <tr key={`${e.driverId}-${i}`}>
              <td className={`px-3 py-2.5 font-semibold ${STATUS[e.positionText] ? 'text-red-300' : ''}`}>{STATUS[e.positionText] ?? e.positionText}</td>
              <td className="pr-3">
                <Link to={`/drivers/${season}/${e.driverId}`} className="inline-flex items-center gap-2 font-medium whitespace-nowrap hover:underline">
                  <Avatar season={season} driver={drivers.find((d) => d.driverId === e.driverId)} teamId={e.teamId} code={e.driverCode} colour={null} />
                  {e.driverName}
                </Link>
              </td>
              <td className="pr-3 text-zinc-400">
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <TeamMark season={season} team={teamOf(e, season, drivers)} />
                  {e.teamName}
                </span>
              </td>
              {type === 'qualifying' ? (
                <>
                  <td className="pr-3">{e.q1 ?? NONE}</td>
                  <td className="pr-3">{e.q2 ?? NONE}</td>
                  <td className="pr-3">{e.q3 ?? NONE}</td>
                </>
              ) : (
                <>
                  <td className="pr-3 text-zinc-400">{e.grid ?? NONE}</td>
                  <td className="pr-3 text-zinc-400">{e.laps ?? NONE}</td>
                  <td className="pr-3">{e.time ?? e.status ?? NONE}</td>
                  <td className="pr-3 text-right text-base font-black">{e.points}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ResultsPage() {
  const params = useParams();
  const season = Number(params.season);
  const [search, setSearch] = useSearchParams();
  const results = `/seasons/${season}/races/${params.round}/results`;
  const schedule = useApi<Race[]>(`/seasons/${season}/schedule`).data?.data;
  // Until the schedule is here, a link straight to a sprint is taken at its word.
  const hasSprint = schedule ? schedule.some((r) => r.round === Number(params.round) && r.sessions.some((s) => s.type === 'sprint')) : search.get('type') === 'sprint';
  // Qualifying data starts in 1994; the season decides until the answer for this race is here.
  const qualifying = useApi<RaceResult>(`${results}?type=qualifying`).data?.data;
  const hasQualifying = qualifying ? qualifying.entries.length > 0 : season >= 1994;
  const types = TYPES.filter(([t]) => (t !== 'sprint' || hasSprint) && (t !== 'qualifying' || hasQualifying));
  const [type, label] = types.find(([t]) => t === search.get('type')) ?? types[0]!;
  const q = useApi<RaceResult>(`${results}?type=${type}`);
  const drivers = useApi<DriverCard[]>(`/seasons/${season}/drivers`).data?.data ?? [];

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Link to={`/results?season=${season}`} className="text-sm text-zinc-400 hover:text-white">
          ← {season} Results
        </Link>
        <Segmented label="Session" value={type} options={types} onChange={(t) => setSearch({ type: t }, { replace: true })} />
      </div>
      <QueryState q={q}>
        {(r) => (
          <>
            <PageHeader title={`${r.raceName} ${season}`} />
            {r.entries.length === 0 ? (
              <p className="text-zinc-400">No results yet for this session.</p>
            ) : (
              // The key replays the entrance for each session; drivers appear in all three.
              <div key={type}>
                <h2 className="mb-4 text-xl font-black tracking-tight">{label} results</h2>
                {type === 'qualifying' ? (
                  <QualifyingCards entries={r.entries} season={season} drivers={drivers} />
                ) : (
                  <Podium entries={r.entries} season={season} drivers={drivers} teamOf={(e) => teamOf(e, season, drivers)} />
                )}
                <div className="mt-6">
                  <ResultsTable r={r} season={season} type={type} drivers={drivers} />
                </div>
              </div>
            )}
          </>
        )}
      </QueryState>
    </section>
  );
}
