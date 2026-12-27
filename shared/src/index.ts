// Types shared by server and client. Type-only: always `import type { ... } from '@f1/shared'`.

export interface Circuit {
  id: string;
  name: string;
  locality: string;
  country: string;
  lat: number;
  long: number;
  outline?: [number, number][]; // track shape in OpenF1 coordinates; absent until stored
}

export type SessionType = 'fp1' | 'fp2' | 'fp3' | 'sprintQualifying' | 'sprint' | 'qualifying' | 'race';

export interface SessionTime {
  type: SessionType;
  startsAt: string; // ISO 8601 UTC
}

export interface Race {
  season: number;
  round: number;
  name: string;
  circuit: Circuit;
  sessions: SessionTime[]; // sorted by startsAt
}

export type ResultType = 'race' | 'sprint' | 'qualifying';

export interface ResultEntry {
  position: number | null;
  positionText: string;
  number: number | null;
  driverId: string;
  driverCode: string | null;
  driverName: string;
  teamId: string;
  teamName: string;
  grid: number | null;
  laps: number | null;
  status: string | null;
  points: number;
  time: string | null;
  fastestLap: string | null;
  q1: string | null;
  q2: string | null;
  q3: string | null;
}

export interface RaceResult {
  season: number;
  round: number;
  type: ResultType;
  raceName: string;
  entries: ResultEntry[];
}

/** One driver's result in one session. positionText is a number when classified, else R, D, W, N, F or E. */
export interface OverviewCell {
  position: number | null; // retirees have one too; positionText says how the session ended
  positionText: string;
  points: number;
  teamId: string; // the team driven for that day; drivers can switch mid-season
}

export interface OverviewPerson {
  driverId: string;
  code: string | null;
  name: string;
  colour: string | null;
}

export interface OverviewRound {
  round: number;
  raceName: string;
  country: string;
  date: string | null; // ISO 8601 UTC, race start
  hasSprint: boolean;
  poleman: OverviewPerson | null;
  winner: OverviewPerson | null;
  sprintWinner: OverviewPerson | null;
}

export interface OverviewDriver extends OverviewPerson {
  teamId: string;
  teamName: string;
  race: Record<number, OverviewCell>; // keyed by round
  sprint: Record<number, OverviewCell>;
  qualifying: Record<number, OverviewCell>;
}

export interface OverviewTeam {
  teamId: string;
  name: string;
  colour: string | null;
}

/** Every round of a season (raced or not) and every driver's race, sprint and qualifying result in each. */
export interface SeasonOverview {
  season: number;
  rounds: OverviewRound[];
  drivers: OverviewDriver[];
  teams: OverviewTeam[]; // every team that raced
}

export type StandingsKind = 'driver' | 'constructor';

export interface StandingEntry {
  position: number | null;
  points: number;
  wins: number;
  id: string; // driverId or teamId
  name: string;
  code: string | null; // driver code, null for constructors
  teamId: string | null;
  teamName: string | null;
}

export interface Standings {
  season: number;
  afterRound: number;
  kind: StandingsKind;
  entries: StandingEntry[];
}

export interface Driver {
  driverId: string;
  code: string | null;
  number: number | null;
  givenName: string;
  familyName: string;
  nationality: string;
  dateOfBirth: string | null;
}

export interface Team {
  teamId: string;
  name: string;
  nationality: string;
  colour: string | null; // '#RRGGBB', from server/src/services/teamColours.ts
}

/** A driver as the drivers page lists them: the team they raced for most that season, photo from OpenF1. */
export interface DriverCard extends Driver {
  headshot: string | null;
  teamId: string | null; // null before the driver has raced
  teamName: string | null;
  colour: string | null;
}

export interface TeamCardDriver {
  driverId: string;
  code: string | null;
  givenName: string;
  familyName: string;
  headshot: string | null;
}

export interface TeamCard extends Team {
  drivers: TeamCardDriver[]; // most points first
}

export interface DriverSeasonRow {
  round: number;
  raceName: string;
  position: number | null;
  positionText: string;
  points: number;
  grid: number | null;
  status: string | null;
  teamId: string;
}

export interface DriverDetail {
  season: number;
  driver: Driver;
  teams: Team[]; // the one raced for most first
  results: DriverSeasonRow[];
  totalPoints: number; // race + sprint points
}

export interface TeamRoundRow {
  round: number;
  raceName: string;
  points: number; // race + sprint points that round
  bestPosition: number | null;
}

export interface TeamDetail {
  season: number;
  team: Team;
  drivers: Driver[];
  results: TeamRoundRow[];
  totalPoints: number;
}

export interface H2HStats {
  driver: Driver;
  points: number; // race + sprint
  wins: number;
  podiums: number;
  dnfs: number; // races not classified (retired, disqualified, ...)
  raceAhead: number; // races finished ahead of the other driver
  qualiAhead: number; // qualifying sessions ahead of the other driver
}

export interface H2HRound {
  round: number;
  raceName: string;
  a: string | null; // positionText, null when the driver did not take part
  b: string | null;
  gap: number | null; // b's position minus a's: positive when a finished ahead
}

export interface HeadToHead {
  season: number;
  a: H2HStats;
  b: H2HStats;
  rounds: H2HRound[];
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  favouriteDriverId: string | null;
  favouriteTeamId: string | null;
}

export interface NextSession {
  raceName: string;
  round: number;
  country: string;
  session: SessionTime;
}

export interface FastestPitStop {
  driverName: string;
  teamName: string;
  duration: number;
  round: number;
  raceName: string;
}

export interface HomeData {
  season: number;
  totalRounds: number;
  completedRounds: number;
  progressPct: number;
  nextRace: Race | null;
  nextSession: NextSession | null;
  driverTop10: StandingEntry[];
  constructorTop10: StandingEntry[];
  fastestPitStop: FastestPitStop | null; // null until Plan 3
  favourites: { driver: StandingEntry | null; team: StandingEntry | null } | null; // null when logged out
}

export interface ApiErrorBody {
  error: { code: string; message: string };
}

export type ReplaySessionType = 'Race' | 'Sprint';

export interface ReplaySessionSummary {
  sessionKey: number;
  meetingKey: number;
  meetingName: string;
  countryName: string;
  sessionType: ReplaySessionType;
  startsAt: string; // ISO 8601 UTC, lights out
  durationMs: number;
  totalLaps: number;
}

export interface ReplayDriver {
  n: number;
  code: string;
  name: string;
  teamName: string;
  colour: string; // '#RRGGBB', '#888888' when missing
}

/** [driver number, first lap, last lap, compound]; compound is null when OpenF1 did not say. */
export type ReplayStint = [n: number, lapStart: number, lapEnd: number, compound: string | null];

/** A numbered turn. x and y are in the outline's frame; angle is the direction (degrees, y up) to place its label, clear of the track. */
export interface ReplayCorner {
  number: number;
  x: number;
  y: number;
  angle: number;
}

/** [driver number, ms]: the replay time the car's last lap began. A retired car can only be parked after that. */
export type ReplayRetirement = [n: number, fromMs: number];

export interface ReplayTrack {
  corners: ReplayCorner[];
  pitLane: [number, number][];
  retired: ReplayRetirement[];
}

export interface ReplayMeta {
  session: ReplaySessionSummary;
  drivers: ReplayDriver[];
  outline: [number, number][];
  stints: ReplayStint[];
  /** null until the server has looked the track details up; a replay:track event follows when it has. */
  track: ReplayTrack | null;
}

/** speed is in km/h, and absent when the car sent no reading around that moment. */
export type ReplaySample = [n: number, t: number, x: number, y: number, speed?: number];

type Three<T> = [T, T, T];

/** One lap as the timing system measured it, in seconds and km/h; null where it has no figure. */
export interface ReplayLap {
  n: number;
  lap: number;
  t: number; // replay time the lap began, ms
  time: number | null;
  sectors: Three<number | null>;
  speeds: Three<number | null>; // at the end of sector 1, the end of sector 2 and on the main straight
  minis: Three<string>; // a letter per mini-sector: p fastest of anyone, g personal best, y neither, l pit lane, - unknown
}

/** The whole race's timing. The page shows only what is over at the replay time. */
export interface ReplayTiming {
  laps: ReplayLap[];
  /** Where sectors 1 and 2 end, as fractions of a lap; null when the race was stored without sector times. */
  lines: [number, number] | null;
  /** The share of its lap time a car has used at even steps round a usual lap, from 0 to 1. */
  pace: number[];
  safetyCars: { from: number; to: number; status: TrackStatus }[];
}

/** When a car reached each of even steps round a lap, in ms from the lap's start; null beyond where it got to. */
export type ReplayLapTrace = (number | null)[];

export interface ReplayState {
  playing: boolean;
  speed: number;
  t: number;
  reset: boolean;
}

export interface BoardRow {
  n: number;
  position: number;
  gap: string | null;
  interval: string | null;
  before: [gap: string | null, interval: string | null]; // the same two, half a minute earlier
  compound: string | null;
}

export type TrackStatus = 'GREEN' | 'YELLOW' | 'DOUBLE YELLOW' | 'VSC' | 'SAFETY CAR' | 'RED' | 'CHEQUERED';

export interface ReplayBoard {
  t: number;
  lap: number;
  status: TrackStatus;
  rows: BoardRow[];
}

export interface ReplayEvent {
  t: number;
  category: string;
  flag: string | null;
  message: string;
}

export interface ReplayError {
  code: string;
  message: string;
}
