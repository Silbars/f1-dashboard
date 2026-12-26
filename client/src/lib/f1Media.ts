/** Images on formula1.com's CDN. The paths are built from season, team and driver; the CDN has them from 2024 on. */
const CDN = 'https://media.formula1.com/image/upload';
const FIRST_SEASON = 2024;
const FIRST_NUMBERS = 2025;

export interface F1Team {
  name: string;
  slug: string | null; // null: formula1.com has no images for this team
  colour: string;
  dark: string;
}

// Names and colours as formula1.com/en/teams shows them in 2026 (sauber: 2025).
// shortcut: hand-kept list, add a line when a new team joins the grid; unknown teams get no F1 images.
const TEAMS: Record<string, F1Team> = {
  alpine: { name: 'Alpine', slug: 'alpine', colour: '#00a1e8', dark: '#004e70' },
  aston_martin: { name: 'Aston Martin', slug: 'astonmartin', colour: '#229971', dark: '#0f4331' },
  audi: { name: 'Audi', slug: 'audi', colour: '#ff2d00', dark: '#751500' },
  cadillac: { name: 'Cadillac', slug: 'cadillac', colour: '#aaaaad', dark: '#58585b' },
  ferrari: { name: 'Ferrari', slug: 'ferrari', colour: '#e8002d', dark: '#5c0012' },
  haas: { name: 'Haas F1 Team', slug: 'haasf1team', colour: '#dee1e2', dark: '#667175' },
  mclaren: { name: 'McLaren', slug: 'mclaren', colour: '#ff8000', dark: '#804000' },
  mercedes: { name: 'Mercedes', slug: 'mercedes', colour: '#27f4d2', dark: '#067e6a' },
  rb: { name: 'Racing Bulls', slug: 'racingbulls', colour: '#6692ff', dark: '#0038c2' },
  red_bull: { name: 'Red Bull Racing', slug: 'redbullracing', colour: '#3671c6', dark: '#142948' },
  sauber: { name: 'Kick Sauber', slug: 'kicksauber', colour: '#01c00e', dark: '#006300' },
  williams: { name: 'Williams', slug: 'williams', colour: '#1868db', dark: '#082145' },
};

/** A team as formula1.com styles it. Before 2024, and for teams not listed, the app's own name and colour. */
export function f1Team(season: number, teamId: string | null, name: string, colour: string | null): F1Team {
  const known = teamId ? TEAMS[teamId] : undefined;
  if (!known || season < FIRST_SEASON) {
    const c = colour ?? '#71717a';
    return { name, slug: null, colour: c, dark: `color-mix(in oklab, ${c} 45%, black)` };
  }
  // These two are filed under other names in 2024.
  if (season === 2024 && (teamId === 'rb' || teamId === 'haas')) return { ...known, name, slug: teamId };
  return known;
}

/** OpenF1 names teams as formula1.com does, and has no ids. */
export const teamIdNamed = (name: string) => Object.keys(TEAMS).find((id) => TEAMS[id]!.name === name) ?? null;

type Name = { givenName: string; familyName: string };

/** "Sergio Pérez" is filed as serper01. Some sources put a middle name with the surname ("Kimi Antonelli"), so only the surname itself counts. */
const driverKey = (d: Name) =>
  `${[d.givenName, d.familyName.replace(/^.*?(?=(?<!\S)(\p{Ll}+ )*\S+$)/u, '')]
    .map((n) => n.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '').slice(0, 3))
    .join('')}01`;

/** Full-length photo, width in pixels. The CDN answers with F1's own silhouette when it has no photo of the driver. */
export function driverPhoto(season: number, team: F1Team, d: Name, width: number): string | null {
  if (!team.slug) return null;
  const key = driverKey(d);
  const fallback = 'd_common:f1:2026:fallback:driver:2026fallbackdriverright.webp';
  return `${CDN}/c_lfill,w_${width}/q_auto/${fallback}/v1740000001/common/f1/${season}/${team.slug}/${key}/${season}${team.slug}${key}right.webp`;
}

/** The driver's race number in their own lettering, white. */
export function driverNumber(season: number, team: F1Team, d: Name): string | null {
  if (!team.slug || season < FIRST_NUMBERS) return null;
  const key = driverKey(d);
  return `${CDN}/c_fit,w_876,h_742/q_auto/v1740000001/common/f1/${season}/${team.slug}/${key}/${season}${team.slug}${key}numberwhitefrless.webp`;
}

export const teamCar = (season: number, team: F1Team): string | null =>
  team.slug && `${CDN}/c_lfill,h_224/q_auto/v1740000001/common/f1/${season}/${team.slug}/${season}${team.slug}carright.webp`;

export const teamLogo = (season: number, team: F1Team): string | null =>
  team.slug && `${CDN}/c_lfill,w_96/q_auto/v1740000001/common/f1/${season}/${team.slug}/${season}${team.slug}logowhite.webp`;
