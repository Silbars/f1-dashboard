import { useIsFetching, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Clapperboard,
  Factory,
  Flag,
  House,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Swords,
  Trophy,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { type CSSProperties, type ReactNode, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { api } from '../lib/api';
import { ActivePill } from './motion/ActivePill';
import { applyLivery, LIVERIES, liveryById, readStoredLivery, writeStoredLivery } from '../lib/livery';
import { useMe } from '../lib/useMe';
import { Loading, PageErrorBoundary, TopBar } from './States';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const GROUPS: { heading?: string; items: NavItem[] }[] = [
  {
    items: [
      { to: '/', label: 'Home', icon: House, end: true },
      { to: '/schedule', label: 'Schedule', icon: CalendarDays },
      { to: '/results', label: 'Results', icon: Flag, end: true },
    ],
  },
  {
    heading: 'Championship',
    items: [
      { to: '/standings/drivers', label: 'Drivers’ standings', icon: Trophy },
      { to: '/standings/constructors', label: 'Constructors’ standings', icon: Factory },
    ],
  },
  {
    heading: 'Paddock',
    items: [
      { to: '/drivers', label: 'Drivers', icon: UserRound },
      { to: '/teams', label: 'Teams', icon: Users },
      { to: '/head-to-head', label: 'Head-to-Head', icon: Swords },
    ],
  },
  {
    heading: 'Replays',
    items: [{ to: '/replay', label: 'Race replays', icon: Clapperboard }],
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

/** The racing stripe doubles as the loading bar: a light runs along it while data is on its way. */
function LiveryStripe() {
  const fetching = useIsFetching() > 0;
  return (
    <div className="livery-stripe h-1.5 shrink-0 origin-left overflow-hidden motion-safe:animate-bar-grow">
      {fetching && <div className="h-full bg-linear-to-r from-transparent via-white/80 to-transparent motion-safe:animate-sweep motion-reduce:hidden" />}
    </div>
  );
}

/** Render's free tier sleeps; the first request can take about a minute. */
function WakingBanner() {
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

export function AccountMenu() {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const logout = useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: async () => {
      // Leave protected pages before clearing the session, or RequireAuth bounces through /login.
      navigate('/');
      qc.setQueryData(['me'], null);
      await qc.invalidateQueries({ queryKey: ['/home'] });
    },
  });
  if (me.isPending) return null;
  if (!me.data)
    return (
      <Link to="/login" className="block rounded-lg bg-accent px-3 py-2 text-center text-sm font-medium text-accent-ink hover:bg-accent-hi">
        Log in
      </Link>
    );
  return (
    <div className="grid gap-2 text-sm">
      <Link to="/profile" className="truncate font-medium hover:underline">
        {me.data.displayName}
      </Link>
      <button type="button" className="justify-self-start text-zinc-400 hover:text-white disabled:opacity-50" disabled={logout.isPending} onClick={() => logout.mutate()}>
        Log out
      </button>
      {logout.isError && (
        <span role="alert" className="text-xs text-red-400">
          {logout.error.message}
        </span>
      )}
    </div>
  );
}

export function Layout({ account }: { account?: ReactNode }) {
  const { pathname } = useLocation();
  const me = useMe();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [toggled, setToggled] = useState(false);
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
    setToggled(true);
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
    <div className="min-h-dvh md:flex">
      {/* layoutRoot and layoutScroll keep the sliding nav marker in place when the page or the nav has scrolled. */}
      <motion.aside
        layoutRoot
        className={`flex flex-col border-b border-zinc-800 bg-zinc-950 md:sticky md:top-0 md:h-dvh md:shrink-0 md:border-r md:border-b-0 motion-safe:md:transition-[width] motion-safe:md:duration-450 motion-safe:md:ease-glide ${collapsed ? 'md:w-17' : 'md:w-64'}`}
      >
        <LiveryStripe />
        {toggled && (
          <span key={String(collapsed)} aria-hidden className="pointer-events-none absolute inset-y-0 -right-px w-0.5 overflow-hidden max-md:hidden motion-reduce:hidden">
            <span className="block h-full animate-edge bg-linear-to-b from-transparent via-accent to-transparent" />
          </span>
        )}

        <div className="flex items-center justify-between gap-2 overflow-hidden px-4.25 py-4">
          <Link to="/" onClick={closeMenu} className="flex items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent text-sm font-black text-accent-ink">F1</span>
            <span className={`text-lg font-black tracking-tight ${slide}`}>Dashboard</span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="sidebar-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="grid size-9 place-items-center rounded-md text-zinc-300 hover:bg-zinc-900 md:hidden"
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
            <motion.nav layoutScroll id="sidebar-nav" aria-label="Main" className="shrink-0 overflow-x-hidden overflow-y-auto px-3 pb-4 md:min-h-0 md:flex-1">
              {GROUPS.map((group, gi) => (
                <div key={gi} className="mt-4 first:mt-0">
                  {group.heading && (
                    <p className="relative mb-1 px-3 text-xs text-zinc-500">
                      <span className={`block ${slide}`} style={row(gi * 3)}>
                        {group.heading}
                      </span>
                      <span
                        aria-hidden
                        className={`absolute top-1/2 left-3 h-px w-4.5 bg-zinc-700 max-md:hidden motion-safe:transition-[scale] ${collapsed ? 'motion-safe:delay-150 motion-safe:duration-300' : 'scale-x-0 motion-safe:duration-150'}`}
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
                            `group relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2 text-sm transition-colors ${
                              isActive ? 'bg-zinc-800/80 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && <ActivePill id="nav" className="inset-y-1.5 left-0 w-0.5 bg-accent" />}
                              <Icon aria-hidden size={18} strokeWidth={1.75} className={`shrink-0 transition-transform duration-300 motion-safe:group-hover:scale-115 ${isActive ? 'text-accent-text' : ''}`} />
                              <span className={slide} style={row(gi * 3 + i)}>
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

            {/* A fixed width, so the picker is covered as the sidebar closes instead of being squeezed. */}
            <div
              className={`shrink-0 space-y-4 border-t border-zinc-800 p-4 md:w-64 motion-safe:md:transition-[opacity,visibility] ${collapsed ? 'motion-safe:md:duration-150 md:invisible md:opacity-0' : 'motion-safe:md:delay-200 motion-safe:md:duration-300'}`}
            >
              <label className="grid gap-1 text-xs text-zinc-400">
                Team livery
                <select
                  value={livery.id}
                  onChange={(e) => choose(e.target.value)}
                  className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100"
                >
                  {LIVERIES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
              {account}
            </div>
          </div>
        </div>
      </motion.aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <WakingBanner />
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
        <footer className="px-4 pb-8 text-center text-xs text-zinc-500">Unofficial fan project. Not associated with Formula 1, the FIA or Formula One Management.</footer>
      </div>
    </div>
  );
}
