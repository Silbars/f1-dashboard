import type { Driver, DriverCard, Team } from '@f1/shared';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { driverNumber, driverPhoto, f1Team, type F1Team, teamCar, teamLogo } from '../lib/f1Media';
import { roundFlagSrc } from '../lib/flags';
import { Headshot, shortTeam } from './PaddockCard';

/** What a photo needs. teamId and headshot are absent on a plain Driver. */
export type Pictured = Pick<Driver, 'code' | 'givenName' | 'familyName'> & Partial<Pick<DriverCard, 'teamId' | 'headshot' | 'colour'>>;

type Tint = Pick<F1Team, 'colour' | 'dark'>;
/** For cards that belong to no team. */
export const NEUTRAL: Tint = { colour: '#52525b', dark: '#18181b' };
export const ACCENT: Tint = { colour: 'var(--accent)', dark: 'color-mix(in oklab, var(--accent) 40%, black)' };

/** Colours for Surface and the cards; goes on the box itself. */
export const tint = (t: Tint) => ({ '--team': t.colour, '--dark': t.dark }) as CSSProperties;

const dots = 'absolute aspect-[2.02845] bg-(--team) mask-[url(/f1/pattern-driver.webp)] mask-contain mask-center mask-no-repeat';

/** The background of a formula1.com driver card. Its parent needs `relative isolate overflow-hidden` and tint(). */
export function Surface() {
  return (
    <span aria-hidden className="absolute inset-0 -z-10 overflow-clip bg-(--dark)">
      <span className={`${dots} top-1/2 right-0 h-[max(316px,100%)] -translate-y-1/2`} />
      <span className="absolute inset-0 bg-[linear-gradient(269.74deg,transparent_10%,var(--dark)_75%)]" />
    </span>
  );
}

/** A driver from the head down, cropped by its box. An OpenF1 headshot, then the driver's code, stand in before 2024. */
export function DriverImage({ season, driver, teamId, code, className }: { season: number; driver: Pictured | null | undefined; teamId?: string | null; code: string | null; className: string }) {
  const src = driver && driverPhoto(season, f1Team(season, teamId ?? driver.teamId ?? null, '', null), driver, 440);
  if (!src) return <Headshot src={driver?.headshot ?? null} code={code} className={className} />;
  return (
    <span className={`${className} block overflow-hidden`}>
      <img src={src} alt="" loading="lazy" width={440} height={1265} className="h-auto w-full" />
    </span>
  );
}

/** Round face on the team colour, for tables and lists. */
export function Avatar({ season, driver, teamId, code, colour, className = 'size-7' }: { season: number; driver: Pictured | null | undefined; teamId?: string | null; code: string | null; colour: string | null; className?: string }) {
  const [failed, setFailed] = useState<string>();
  const team = f1Team(season, teamId ?? driver?.teamId ?? null, '', colour);
  const photo = driver && (driverPhoto(season, team, driver, 96) ?? driver.headshot);
  const src = photo === failed ? null : photo;
  return (
    <span aria-hidden className={`${className} grid shrink-0 place-items-center overflow-hidden rounded-full text-[9px] font-bold text-white`} style={{ background: src ? team.colour : team.dark }}>
      {src ? <img src={src} alt="" loading="lazy" className="size-full origin-top scale-125 object-cover object-top" onError={() => setFailed(src)} /> : code}
    </span>
  );
}

/** White team logo on a dark disc; nothing when formula1.com has none. */
export function TeamBadge({ season, team, className = 'size-12 p-1.5' }: { season: number; team: F1Team; className?: string }) {
  const src = teamLogo(season, team);
  if (!src) return null;
  return (
    <span className={`${className} block shrink-0 rounded-full`} style={{ background: team.dark }}>
      <img src={src} alt="" loading="lazy" className="size-full object-contain" />
    </span>
  );
}

/** The driver's own number lettering, or plain digits when formula1.com has none. */
function RaceNumber({ src, number }: { src: string | null; number: number | null }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) return <img src={src} alt={String(number ?? '')} className="h-6 w-24 object-contain object-left" onError={() => setFailed(true)} />;
  return number === null ? null : <p className="text-2xl leading-6 font-medium">{number}</p>;
}

/** A card that is a link, or a plain box on the page it would link to. */
function Box({ to, className, style, children }: { to?: string; className: string; style: CSSProperties; children: ReactNode }) {
  return to ? (
    <Link to={to} className={`group ${className}`} style={style}>
      {children}
    </Link>
  ) : (
    <div className={className} style={style}>
      {children}
    </div>
  );
}

/** Same layout and sizes as the cards on formula1.com/en/drivers. */
export function DriverTile({ d, team, season, headshot, to }: { d: Driver; team: F1Team; season: number; headshot: string | null; to?: string }) {
  const photo = driverPhoto(season, team, d, 440);
  const flag = roundFlagSrc(d.nationality);
  return (
    <Box to={to} className="@container relative isolate grid min-h-64 grid-cols-2 grid-rows-[1fr_7rem] overflow-clip rounded-lg bg-(--dark) p-4 font-f1 text-white" style={tint(team)}>
      <div aria-hidden className="absolute top-1/2 left-[31px] h-[316px] w-[1122px] -translate-y-1/2 @[474px]:left-1/2 @[474px]:-translate-x-1/2 @[474px]:opacity-95">
        <span className={`${dots} top-0 left-0 h-full @[474px]:right-0 @[474px]:left-auto`} />
        <span className={`${dots} top-0 left-0 hidden h-full opacity-30 @[474px]:block`} />
      </div>
      <div aria-hidden className="absolute inset-y-0 left-0 w-64 bg-[linear-gradient(269.74deg,transparent_20.12%,var(--dark)_89.81%)] lg:w-[479px]" />
      <div className="relative">
        <h2 className="text-xl leading-6 group-hover:underline">
          <span className="block">{d.givenName}</span>
          <span className="block font-medium">{d.familyName}</span>
        </h2>
        <p className="pt-1 pb-4 font-f1-text text-sm leading-4 font-semibold">{team.name}</p>
        <RaceNumber src={driverNumber(season, team, d)} number={d.number} />
      </div>
      <div className="relative col-start-1 row-start-2 flex items-end">
        {flag && <img src={flag} alt={d.nationality} className="size-6 rounded-full border-2 border-white bg-white" />}
      </div>
      <div className="relative col-start-2 row-start-2">
        {photo ? (
          <img src={photo} alt="" loading="lazy" width={440} height={1265} className="absolute -top-28 -left-[45px] h-auto w-[220px] max-w-none" />
        ) : (
          <Headshot src={headshot} code={d.code} className="absolute -bottom-4 -left-[45px] h-52 w-[220px]" />
        )}
      </div>
    </Box>
  );
}

/** Same layout and sizes as the cards on formula1.com/en/teams. */
export function TeamTile({ t, drivers, season, to }: { t: Team; drivers: (Pictured & { driverId: string })[]; season: number; to?: string }) {
  const team = f1Team(season, t.teamId, shortTeam(t.name), t.colour);
  const car = teamCar(season, team);
  // A team that changed a driver mid-season lists three; the card shows the two best placed.
  const pair = drivers.slice(0, 2);
  return (
    <Box to={to} className="@container relative isolate flex min-h-64 flex-col overflow-hidden rounded-lg bg-(--team) p-4 text-white lg:p-6" style={tint(team)}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-[max(494px,100%)] bg-[linear-gradient(315deg,transparent,var(--dark))]" />
      <span
        aria-hidden
        className="absolute -bottom-0.5 -left-[401px] aspect-[6.09816] h-[129px] bg-(--team) mask-[url(/f1/pattern-team.webp)] mask-contain mask-center mask-no-repeat opacity-70 lg:right-0 lg:left-auto lg:h-[150px]"
      />
      {!car && (
        <span aria-hidden className="absolute right-2 bottom-0 flex h-36">
          {pair.map((d, i) => (
            <Headshot key={d.driverId} src={d.headshot ?? null} code={d.code} className={`h-full w-36 ${i > 0 && d.headshot ? '-ml-12' : ''}`} />
          ))}
        </span>
      )}
      <div className="relative flex flex-1 flex-col justify-between gap-[22px] lg:gap-9">
        <div className="flex items-start justify-between gap-6">
          <div className="flex flex-col gap-3">
            <h2 className="font-f1 text-xl leading-6 font-medium group-hover:underline lg:text-2xl lg:leading-7">{team.name}</h2>
            <ul className="flex flex-col gap-x-4 gap-y-2 font-f1-text text-sm leading-4 @[474px]:flex-row">
              {pair.map((d) => (
                <li key={d.driverId} className="flex items-center gap-2">
                  <Avatar season={season} driver={d} teamId={t.teamId} code={null} colour={t.colour} className="size-5" />
                  <span>
                    {d.givenName} <span className="font-bold uppercase">{d.familyName}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <TeamBadge season={season} team={team} />
        </div>
        <div className="relative h-28">{car && <img src={car} alt="" className="absolute bottom-0 left-0 h-28 max-w-none" />}</div>
      </div>
    </Box>
  );
}
