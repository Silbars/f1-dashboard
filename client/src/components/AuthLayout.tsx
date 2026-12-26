import { motion } from 'motion/react';
import { type CSSProperties, Suspense, useLayoutEffect, useState } from 'react';
import { Link, Outlet } from 'react-router';
import { applyLivery, LIVERIES, type Livery, liveryById, liveryTeam, readStoredLivery } from '../lib/livery';
import { useMe } from '../lib/useMe';
import { Disclaimer, WakingBanner } from './Layout';
import { PageErrorBoundary } from './States';

// The teams racing now: F1 red is not a team, and Sauber became Audi.
const GRID = LIVERIES.filter((l) => l.id !== 'default' && l.id !== 'sauber');

/** One team's lane. Its car drives in once it has loaded, every second one a slot further back, as on a starting grid. */
function Lane({ livery, i }: { livery: Livery; i: number }) {
  const [loaded, setLoaded] = useState(false);
  const { car, colour, dark } = liveryTeam(livery);
  return (
    <div
      className={`relative min-h-0 flex-1 overflow-hidden bg-[linear-gradient(90deg,var(--dark),var(--colour))] md:bg-[linear-gradient(90deg,var(--surface),var(--dark)_25%,var(--colour)_110%)] ${i > 2 ? 'max-md:hidden' : ''}`}
      style={{ '--dark': dark, '--colour': colour } as CSSProperties}
    >
      <motion.div
        className="absolute inset-0"
        initial={{ x: '-100%' }}
        animate={loaded ? { x: 0 } : undefined}
        transition={{ duration: 1.1, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
      >
        <img src={car!} alt="" onLoad={() => setLoaded(true)} className={`absolute bottom-[8%] h-4/5 max-w-none ${i % 2 ? 'left-[8%] md:left-[14%]' : 'left-[32%] md:left-[36%]'}`} />
      </motion.div>
    </div>
  );
}

/** Log in and register fill the window, without the sidebar: the form beside this season's grid. */
export function AuthLayout() {
  useMe(); // Wakes a sleeping server while the visitor types, and tells WakingBanner about it.
  useLayoutEffect(() => applyLivery(liveryById(readStoredLivery())), []);
  return (
    <div className="flex min-h-dvh flex-col md:grid md:grid-cols-[minmax(24rem,2fr)_3fr]">
      {/* Beside the form the grid fades into its background; above it, on a phone, the lanes stay solid. */}
      <div aria-hidden className="flex h-36 shrink-0 flex-col md:mask-l-from-85% md:sticky md:top-0 md:order-last md:h-dvh">
        {GRID.map((l, i) => (
          <Lane key={l.id} livery={l} i={i} />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <WakingBanner />
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-5 text-sm">
          <Link to="/" className="flex items-center gap-2.5 font-f1 text-lg font-medium">
            <span aria-hidden className="grid size-8 place-items-center rounded-md bg-accent font-sans text-sm font-black text-accent-ink">
              F1
            </span>
            Dashboard
          </Link>
          <Link to="/" className="text-zinc-400 hover:text-white hover:underline">
            Continue as guest
          </Link>
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-8">
          <PageErrorBoundary>
            <Suspense>
              <Outlet />
            </Suspense>
          </PageErrorBoundary>
        </main>
        <Disclaimer />
      </div>
    </div>
  );
}
