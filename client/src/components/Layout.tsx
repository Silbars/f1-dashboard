import {
  CalendarDotsIcon,
  FactoryIcon,
  FilmSlateIcon,
  FlagCheckeredIcon,
  HouseIcon,
  type Icon,
  SwordIcon,
  TrophyIcon,
  UserCircleIcon,
  UserIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react';
import { useIsFetching, useMutation, useQueryClient } from '@tanstack/react-query';
import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { motion } from 'motion/react';
import { type CSSProperties, type ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router';
import { api } from '../lib/api';
import { GarageCar, GaragePaint, TeamMenu } from './Garage';
import { ActivePill } from './motion/ActivePill';
import { applyLivery, liveryById, readStoredLivery, writeStoredLivery } from '../lib/livery';
import { useMe } from '../lib/useMe';
import { Loading, PageErrorBoundary, TopBar } from './States';

interface NavItem {
  to: string;
  label: string;
  icon: Icon;
  end?: boolean;
}

const GROUPS: { heading?: string; items: NavItem[] }[] = [
  {
    items: [
      { to: '/', label: 'Home', icon: HouseIcon, end: true },
      { to: '/schedule', label: 'Schedule', icon: CalendarDotsIcon },
      { to: '/results', label: 'Results', icon: FlagCheckeredIcon, end: true },
    ],
  },
  {
    heading: 'Championship',
    items: [
      { to: '/standings/drivers', label: 'Drivers’ standings', icon: TrophyIcon },
      { to: '/standings/constructors', label: 'Constructors’ standings', icon: FactoryIcon },
    ],
  },
  {
    heading: 'Paddock',
    items: [
      { to: '/drivers', label: 'Drivers', icon: UserIcon },
      { to: '/teams', label: 'Teams', icon: UsersThreeIcon },
      { to: '/head-to-head', label: 'Head-to-Head', icon: SwordIcon },
    ],
  },
  {
    heading: 'Replays',
    items: [{ to: '/replay', label: 'Race replays', icon: FilmSlateIcon }],
  },
];

const SIDEBAR_KEY = 'f1.sidebarCollapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
  } catch {
    // Private mode: the sidebar state lasts for this visit only.
  }
}

/** A light runs along the top of the sidebar while data is on its way. */
function LoadingBar() {
  if (useIsFetching() === 0) return null;
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 h-1 overflow-hidden motion-reduce:hidden">
      <div className="h-full animate-sweep bg-linear-to-r from-transparent via-white/90 to-transparent" />
    </div>
  );
}

/** Render's free tier sleeps; the first request can take about a minute. */
export function WakingBanner() {
  const fetching = useIsFetching() > 0;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!fetching) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(t);
  }, [fetching]);
  if (!slow) return null;
  return (
    <p role="status" className="bg-zinc-800 px-4 py-2 text-center text-sm">
      Waking up the server… this can take up to a minute on the first visit.
    </p>
  );
}

export function Disclaimer() {
  return <footer className="px-4 pb-8 text-center text-xs text-zinc-500">Unofficial fan project. Not associated with Formula 1, the FIA or Formula One Management.</footer>;
}

export function AccountMenu() {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const logout = useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: async () => {
      // Leave the profile page before clearing the session, or it bounces through /login.
      navigate('/');
      qc.setQueryData(['me'], null);
      await qc.invalidateQueries({ queryKey: ['/home'] });
    },
  });
  if (me.isPending) return null;
  if (!me.data)
    return (
      <Link to="/login" className="block rounded-lg bg-white px-3 py-2 text-center text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-200">
        Log in
      </Link>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
      <Link to="/profile" className="min-w-0 flex-1 truncate font-medium hover:underline">
        {me.data.displayName}
      </Link>
      <button type="button" className="text-zinc-200 hover:text-white hover:underline disabled:opacity-50" disabled={logout.isPending} onClick={() => logout.mutate()}>
        Log out
      </button>
      {logout.isError && (
        <span role="alert" className="basis-full text-xs text-red-300">
          {logout.error.message}
        </span>
      )}
    </div>
  );
}

/** The way to the profile in the closed sidebar, once logged in. Logging in and out takes the open sidebar. */
function ProfileIcon({ collapsed }: { collapsed: boolean }) {
  const me = useMe();
  if (!me.data) return null;
  const label = `Profile: ${me.data.displayName}`;
  return (
    <NavLink
      to="/profile"
      aria-label={label}
      title={label}
      className={({ isActive }) =>
        `absolute inset-x-3 bottom-3 grid h-9 place-items-center rounded-lg max-md:hidden motion-safe:transition-[opacity,visibility,background-color] ${isActive ? 'bg-white/15' : 'hover:bg-white/10'} ${collapsed ? 'motion-safe:duration-300' : 'invisible opacity-0 motion-safe:duration-150'}`
      }
    >
      <UserCircleIcon aria-hidden size={20} weight="fill" />
    </NavLink>
  );
}

/** From md up the page scrolls inside its panel, so the browser no longer resets or restores the position itself. */
function usePanelScroll() {
  const { key, pathname } = useLocation();
  const back = useNavigationType() === 'POP';
  const panel = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    panel.current!.scrollTop = back ? (positions.current.get(key) ?? 0) : 0;
    // The scroll keys only reach a panel that has the focus.
    if (document.activeElement === document.body) panel.current!.focus({ preventScroll: true });
    // Only a new page moves the panel; a changed filter keeps its place.
  }, [pathname]);
  return { ref: panel, onScroll: () => void positions.current.set(key, panel.current!.scrollTop) };
}

export function Layout({ account }: { account?: ReactNode }) {
  const { pathname } = useLocation();
  const panelScroll = usePanelScroll();
  const me = useMe();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);
  const [topBar, setTopBar] = useState<HTMLElement | null>(null);
  // A livery the viewer picked wins; otherwise their favourite team's; otherwise F1 red.
  const [picked, setPicked] = useState<string | null>(readStoredLivery);
  const livery = liveryById(picked ?? me.data?.favouriteTeamId);

  useLayoutEffect(() => applyLivery(livery), [livery]);

  const choose = (id: string) => {
    setPicked(id);
    writeStoredLivery(id);
  };
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      writeCollapsed(!c);
      return !c;
    });
  };
  const closeMenu = () => setMenuOpen(false);

  // Text leaves at once and comes back row by row; the icons never move, so the sidebar closes around them.
  const slide = `whitespace-nowrap motion-safe:md:transition-[opacity,translate] ${
    collapsed ? 'motion-safe:md:duration-150 md:-translate-x-2 md:opacity-0' : 'motion-safe:md:delay-(--d) motion-safe:md:duration-300'
  }`;
  const row = (n: number) => ({ '--d': `${60 + n * 20}ms` }) as CSSProperties;

  return (
    <div className="min-h-dvh md:flex md:h-dvh md:overflow-hidden">
      {/* layoutRoot and layoutScroll keep the sliding nav marker in place when the page or the nav has scrolled. */}
      <motion.aside
        layoutRoot
        className={`relative isolate flex flex-col border-b border-white/10 text-white md:h-full md:shrink-0 md:border-b-0 motion-safe:md:transition-[width] motion-safe:md:duration-450 motion-safe:md:ease-glide ${collapsed ? 'md:w-17' : 'md:w-64'}`}
      >
        <GaragePaint collapsed={collapsed} />
        <LoadingBar />

        <div className="flex items-center gap-2 px-2 py-2.5">
          <TeamMenu livery={livery} collapsed={collapsed} onChoose={choose} textClass={slide} />
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="sidebar-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="grid size-9 place-items-center rounded-md text-white hover:bg-white/15 md:hidden"
          >
            <span key={String(menuOpen)} className="motion-safe:animate-pop">
              {menuOpen ? <X size={20} strokeWidth={1.75} aria-hidden /> : <Menu size={20} strokeWidth={1.75} aria-hidden />}
            </span>
          </button>
        </div>

        {/* On a phone this row grows from nothing to the height of the menu and clips it; from md up it fills the sidebar. */}
        <div
          className={`grid overflow-hidden motion-safe:max-md:transition-[grid-template-rows,visibility,opacity] motion-safe:max-md:duration-450 motion-safe:max-md:ease-glide md:min-h-0 md:flex-1 md:grid-rows-[minmax(0,1fr)] ${menuOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] max-md:invisible max-md:opacity-0'}`}
        >
          <div className="flex min-h-0 min-w-0 flex-col">
            {/* pt-1 and scroll-py-1 leave room for the focus ring, which this scroll box would clip. */}
            <motion.nav layoutScroll id="sidebar-nav" aria-label="Main" className="shrink-0 overflow-x-hidden overflow-y-auto scroll-py-1 px-3 pt-1 pb-4 md:min-h-0 md:flex-1">
              {GROUPS.map((group, gi) => (
                <div key={gi} className="mt-4 first:mt-0">
                  {group.heading && (
                    <p className="relative mb-1 px-3 font-f1 text-[11px]/4">
                      <span className={`block ${slide}`} style={row(gi * 3)}>
                        {group.heading}
                      </span>
                      <span
                        aria-hidden
                        className={`absolute top-1/2 left-3 h-px w-5 bg-white/40 max-md:hidden motion-safe:transition-[scale] ${collapsed ? 'motion-safe:delay-150 motion-safe:duration-300' : 'scale-x-0 motion-safe:duration-150'}`}
                      />
                    </p>
                  )}
                  <ul className="space-y-0.5">
                    {group.items.map(({ to, label, icon: Icon, end }, i) => (
                      <li key={to}>
                        <NavLink
                          to={to}
                          end={end}
                          onClick={closeMenu}
                          title={collapsed ? label : undefined}
                          className={({ isActive }) =>
                            `group relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2 font-f1 text-[12.5px]/5 transition-colors ${
                              isActive ? 'font-medium' : `hover:bg-black/20 ${collapsed ? 'md:hover:bg-white/10' : ''}`
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && <ActivePill id="nav" className={`inset-0 bg-black/40 ${collapsed ? 'md:bg-white/15' : ''}`} radius={8} />}
                              <Icon aria-hidden size={20} weight="fill" className="relative shrink-0 transition-transform duration-300 motion-safe:group-hover:scale-115" />
                              <span className={`relative ${slide}`} style={row(gi * 3 + i)}>
                                {label}
                              </span>
                            </>
                          )}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </motion.nav>

            {/* A fixed width, so the car is covered as the sidebar closes instead of being squeezed. */}
            <div
              className={`shrink-0 md:w-64 motion-safe:md:transition-[opacity,visibility] ${collapsed ? 'motion-safe:md:duration-150 md:invisible md:opacity-0' : 'motion-safe:md:delay-200 motion-safe:md:duration-300'}`}
            >
              <GarageCar livery={livery} />
              <div className="bg-black/55 px-4 py-3">{account}</div>
            </div>
          </div>
        </div>
        <ProfileIcon collapsed={collapsed} />
      </motion.aside>

      <div className="flex min-w-0 flex-1 flex-col bg-(--surface) md:relative md:my-2 md:mr-2 md:overflow-hidden md:rounded-2xl md:border md:border-white/10">
        <WakingBanner />
        {/* layoutScroll: table rows that swap places would jump by the distance scrolled without it. */}
        <motion.div layoutScroll tabIndex={-1} {...panelScroll} className="flex flex-1 flex-col outline-none md:min-h-0 md:scroll-pt-18 md:overflow-y-auto">
        <main className="flex-1">
          <div className="flex min-h-14 items-center gap-3 border-b border-zinc-800 bg-(--surface)/90 px-4 backdrop-blur md:sticky md:top-0 md:z-20">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden size-8 shrink-0 place-items-center rounded-md text-zinc-400 hover:bg-zinc-900 hover:text-white md:grid"
            >
              <span key={String(collapsed)} className="motion-safe:animate-pop">
                {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden /> : <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden />}
              </span>
            </button>
            {/* Each page's PageHeader fills this, so the bar stays put while pages change. */}
            <div ref={setTopBar} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2" />
          </div>
          <TopBar value={topBar}>
            <div key={pathname} className="mx-auto max-w-[112rem] p-4 pb-10 motion-safe:animate-rise">
              <PageErrorBoundary>
                <Suspense fallback={<Loading />}>
                  <Outlet />
                </Suspense>
              </PageErrorBoundary>
            </div>
          </TopBar>
        </main>
        <Disclaimer />
        </motion.div>
      </div>
    </div>
  );
}
