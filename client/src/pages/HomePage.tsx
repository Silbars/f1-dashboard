import type { DriverCard, HomeData, Race, SeasonOverview, StandingEntry, StandingsKind, TeamCard } from '@f1/shared';
import { motion } from 'motion/react';
import { type ReactNode, useMemo } from 'react';
import { Link } from 'react-router';
import { CircuitThumb } from '../components/CircuitThumb';
import { ColourCard, type Subject } from '../components/ColourCard';
import { Countdown } from '../components/Countdown';
import { ACCENT, NEUTRAL, Surface, tint } from '../components/F1Card';
import { Flag } from '../components/Flag';
import { CountUp } from '../components/motion/CountUp';
import { StandingsTable } from '../components/StandingsTable';
import { PageHeader, QueryState } from '../components/States';
import { f1Team } from '../lib/f1Media';
import { dayRange, formatDateTime, SESSION_LABEL } from '../lib/format';
import { buildProgress, seasonDecided } from '../lib/progress';
import { officialRows, type StandingRow } from '../lib/standings';
import { useApi } from '../lib/useApi';
import { useMe } from '../lib/useMe';
import { THIS_YEAR } from '../lib/useSeason';

const tile = 'relative isolate flex min-h-48 flex-col overflow-hidden rounded-lg p-4 font-f1-text text-white xl:col-span-2';
const big = 'font-f1 text-xl leading-7 font-medium';

function Label({ children }: { children: ReactNode }) {
  return <h2 className="text-sm leading-5">{children}</h2>;
}

function NextSession({ next, season }: { next: NonNullable<HomeData['nextSession']>; season: number }) {
  return (
    <Link
      to={`/schedule?season=${season}`}
      className={`${tile} justify-between gap-3`}
      style={tint(ACCENT)}
    >
      <Surface />
      <h2 className="flex items-center gap-2 text-sm font-medium">
        <span className="shrink-0 rounded border border-current px-1.5 text-xs leading-5">{SESSION_LABEL[next.session.type]}</span>
        <span className="truncate">{next.raceName}</span>
      </h2>
      <Countdown target={next.session.startsAt} />
      <p className="text-xs">{formatDateTime(next.session.startsAt)}</p>
    </Link>
  );
}

function NextTrack({ race, season }: { race: Race; season: number }) {
  // Only the schedule carries the track's shape. Without it the card is just the words.
  const schedule = useApi<Race[]>(`/seasons/${season}/schedule`);
  const outline = schedule.data?.data.find((r) => r.round === race.round)?.circuit.outline;
  return (
    <Link to={`/schedule?season=${season}`} className={`group ${tile}`} style={tint(NEUTRAL)}>
      <Surface />
      <Label>Next race, round {race.round}</Label>
      <p className={`mt-1 group-hover:underline ${big}`}>{race.circuit.country}</p>
      <p className="flex items-center gap-2 text-sm text-zinc-300">
        <Flag country={race.circuit.country} />
        {dayRange(race)}
      </p>
      {outline && (
        <motion.div initial="hidden" whileInView="shown" viewport={{ once: true }} className="absolute inset-y-5 right-5 flex w-[38%] items-center">
          <CircuitThumb outline={outline} next className="h-full w-full text-zinc-100" />
        </motion.div>
      )}
    </Link>
  );
}

/** One bar per round, in the winning team's colour once it has been run. */
function SeasonProgress({ h, overview }: { h: HomeData; overview: SeasonOverview | undefined }) {
  return (
    <Link to={`/results?season=${h.season}`} className={`group ${tile}`} style={tint(NEUTRAL)}>
      <Surface />
      <Label>Season progress</Label>
      <p className={`mt-1 group-hover:underline ${big}`}>
        <CountUp value={h.progressPct} />%
      </p>
      <p className="text-sm text-zinc-300">
        {h.completedRounds} of {h.totalRounds} rounds run
      </p>
      <div className="stagger mt-auto flex h-6 gap-0.5" role="progressbar" aria-valuenow={h.progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Season progress">
        {Array.from({ length: h.totalRounds }, (_, i) => {
          const winner = overview?.rounds[i]?.winner;
          return (
            <span
              key={i}
              title={winner ? `${overview!.rounds[i]!.raceName}: ${winner.name}` : undefined}
              className={`flex-1 rounded-[2px] ${i < h.completedRounds ? 'bg-accent' : 'bg-zinc-800'}`}
              style={winner?.colour ? { background: winner.colour } : undefined}
            />
          );
        })}
      </div>
    </Link>
  );
}

function LatestWinner({ o, season, cards }: { o: SeasonOverview; season: number; cards: DriverCard[] }) {
  const last = o.rounds.findLast((r) => r.winner);
  if (!last?.winner)
    return (
      <div className={tile} style={tint(NEUTRAL)}>
        <Surface />
        <Label>Latest winner</Label>
        <p className="mt-1 text-zinc-300">No races have been run in {season} yet.</p>
      </div>
    );
  const card = cards.find((c) => c.driverId === last.winner!.driverId);
  return (
    <ColourCard
      className="xl:col-span-2"
      label="Latest winner"
      name={card?.familyName ?? last.winner.name}
      note={
        <span className="flex items-center gap-2">
          <Flag country={last.country} />
          {last.raceName}
        </span>
      }
      season={season}
      team={f1Team(season, card?.teamId ?? null, last.winner.name, last.winner.colour)}
      subject={{ driver: card ?? null, code: last.winner.code }}
      to={`/results/${season}/${last.round}`}
    />
  );
}

const teamOf = (kind: StandingsKind, r: StandingRow, season: number) => f1Team(season, kind === 'driver' ? (r.driver?.teamId ?? null) : r.id, r.name, r.colour);

function Favourite({ kind, row, chosen, subject, season }: { kind: StandingsKind; row: StandingRow | undefined; chosen: boolean; subject: Subject; season: number }) {
  const what = kind === 'driver' ? 'driver' : 'team';
  const change = (
    <Link to="/profile" className="text-zinc-200 underline underline-offset-2 hover:text-white">
      {chosen ? 'Change' : `Choose a ${what}`}
    </Link>
  );
  if (!row)
    return (
      <div className={tile} style={tint(NEUTRAL)}>
        <Surface />
        <Label>Your {what}</Label>
        <p className="mt-1 text-zinc-300">{chosen ? 'Not in the standings yet' : 'Not chosen yet'}</p>
        <p className="mt-1 text-xs">{change}</p>
      </div>
    );
  return (
    <ColourCard
      className="xl:col-span-2"
      label={`Your ${what}`}
      name={row.name}
      note={`P${row.position ?? '-'}, ${row.points} points`}
      season={season}
      team={teamOf(kind, row, season)}
      subject={subject}
      to={`/${what}s/${season}/${row.id}`}
      action={change}
    />
  );
}

function Dashboard({ h }: { h: HomeData }) {
  const { season } = h;
  const me = useMe();
  const overview = useApi<SeasonOverview>(`/seasons/${season}/overview`);
  const drivers = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  const teams = useApi<TeamCard[]>(`/seasons/${season}/teams`);
  const o = overview.data?.data;
  const cards = drivers.data?.data ?? [];

  const rows = useMemo(() => {
    const of = (kind: StandingsKind, entries: StandingEntry[]) => officialRows(entries, o && buildProgress(o, kind), kind === 'driver' ? cards : []);
    const f = h.favourites;
    return {
      driver: of('driver', h.driverTop10),
      constructor: of('constructor', h.constructorTop10),
      favDriver: of('driver', f?.driver ? [f.driver] : [])[0],
      favTeam: of('constructor', f?.team ? [f.team] : [])[0],
    };
    // cards is a new array while loading; the query data is what changes.
  }, [h, o, drivers.data]);

  const asDriver = (r: StandingRow | undefined): Subject => ({ driver: r?.driver ?? null, code: r?.code ?? null });
  const asTeam = (id: string | undefined): Subject => ({ drivers: teams.data?.data.find((t) => t.teamId === id)?.drivers ?? [] });
  const decided = o !== undefined && seasonDecided(o);
  const [first] = rows.driver;
  const [firstTeam] = rows.constructor;

  return (
    <div className="stagger grid gap-4 lg:grid-cols-2 xl:grid-cols-6">
      {h.nextSession && <NextSession next={h.nextSession} season={season} />}
      {h.nextRace && <NextTrack race={h.nextRace} season={season} />}
      {!h.nextSession && first && (
        <ColourCard
          className="xl:col-span-2"
          label={decided ? 'Drivers’ champion' : 'Drivers’ championship leader'}
          name={first.name}
          note={<><CountUp value={first.points} /> points</>}
          season={season}
          team={teamOf('driver', first, season)}
          subject={asDriver(first)}
          to={`/drivers/${season}/${first.id}`}
        />
      )}
      {!h.nextRace && firstTeam && (
        <ColourCard
          className="xl:col-span-2"
          label={decided ? 'Constructors’ champion' : 'Constructors’ championship leader'}
          name={firstTeam.name}
          note={<><CountUp value={firstTeam.points} /> points</>}
          season={season}
          team={teamOf('constructor', firstTeam, season)}
          subject={asTeam(firstTeam.id)}
          to={`/teams/${season}/${firstTeam.id}`}
        />
      )}
      {h.totalRounds > 0 ? (
        <SeasonProgress h={h} overview={o} />
      ) : (
        <div className={tile} style={tint(NEUTRAL)}>
        <Surface />
          <Label>Season progress</Label>
          <p className="mt-1 text-zinc-300">The {season} calendar is not out yet.</p>
        </div>
      )}

      {o ? (
        <LatestWinner o={o} season={season} cards={cards} />
      ) : (
        <div className={`${tile} ${overview.isPending ? 'animate-pulse' : ''}`} style={tint(NEUTRAL)}>
          <Surface />
          <Label>Latest winner</Label>
          {overview.isError && <p className="mt-1 text-zinc-300">Race results are not available right now.</p>}
        </div>
      )}
      {h.favourites ? (
        <>
          <Favourite kind="driver" row={rows.favDriver} chosen={Boolean(me.data?.favouriteDriverId)} subject={asDriver(rows.favDriver)} season={season} />
          <Favourite kind="constructor" row={rows.favTeam} chosen={Boolean(me.data?.favouriteTeamId)} subject={asTeam(rows.favTeam?.id)} season={season} />
        </>
      ) : (
        <div className={`${tile} lg:col-span-2 xl:col-span-4!`} style={tint(NEUTRAL)}>
          <Surface />
          <Label>Your driver and team</Label>
          <p className="mt-1 text-zinc-300">
            <Link to="/login" className="text-accent-text hover:underline">
              Log in
            </Link>{' '}
            to follow your favourite driver and team here.
          </p>
        </div>
      )}

      {(['driver', 'constructor'] as const).map((kind) => {
        const title = kind === 'driver' ? 'Drivers’ standings' : 'Constructors’ standings';
        return (
          <section key={kind} className="card overflow-hidden p-0 xl:col-span-3">
            <h2 className="px-4 pt-4 pb-2 text-lg font-bold tracking-tight">{title}</h2>
            {rows[kind].length === 0 ? (
              <p className="px-4 pb-4 text-sm text-zinc-400">No standings yet.</p>
            ) : (
              <>
                <StandingsTable caption={title} kind={kind} season={season} rows={rows[kind]} />
                <Link to={`/standings/${kind}s?season=${season}`} className="block border-t border-zinc-800/80 py-3 text-center text-sm font-medium transition-colors hover:bg-zinc-900 hover:text-accent-text">
                  Full {kind}s’ standings
                </Link>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function HomePage() {
  const q = useApi<HomeData>('/home');
  // Asked for alongside /home, so names and photos are ready when Dashboard reads them.
  useApi(`/seasons/${THIS_YEAR}/overview`);
  useApi(`/seasons/${THIS_YEAR}/drivers`);
  useApi(`/seasons/${THIS_YEAR}/teams`);
  return (
    <>
      <PageHeader title="Home" />
      <QueryState q={q}>{(h) => <Dashboard h={h} />}</QueryState>
    </>
  );
}
