import type { DriverCard } from '@f1/shared';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { followIn, Reveal } from '../components/motion/Reveal';
import { cardBackground, cardFrame, Headshot, shortTeam } from '../components/PaddockCard';
import { SeasonSelect } from '../components/SeasonSelect';
import { PageHeader, QueryState } from '../components/States';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

export default function DriversPage() {
  const [season, setSeason] = useSeason();
  const q = useApi<DriverCard[]>(`/seasons/${season}/drivers`);
  return (
    <section>
      <PageHeader title={`${season} drivers`}>
        <SeasonSelect value={season} onChange={setSeason} />
      </PageHeader>
      <QueryState q={q}>
        {(drivers) => {
          if (drivers.length === 0) return <p className="text-zinc-400">No drivers listed for {season} yet.</p>;
          // Jolpica also lists reserves who never started; once anyone has raced, show only those who did.
          const raced = drivers.filter((d) => d.teamId);
          const shown = raced.length ? raced : drivers;
          return (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {shown.map((d, i) => (
                <Reveal key={d.driverId} index={i}>
                  <Link to={`/drivers/${season}/${d.driverId}`} className={cardFrame}>
                    <div className="relative h-44 overflow-hidden rounded-lg" style={{ background: cardBackground(d.colour) }}>
                      {d.number !== null && (
                        <span aria-hidden className="absolute right-28 -bottom-3 text-8xl leading-none font-black text-white/10 tabular-nums transition-transform duration-500 ease-glide motion-safe:group-hover:-translate-x-3">
                          {d.number}
                        </span>
                      )}
                      <motion.div variants={followIn} className="absolute right-1 bottom-0 h-[88%] w-40">
                        <Headshot
                          src={d.headshot}
                          code={d.code}
                          className="size-full origin-bottom transition-transform duration-500 ease-glide motion-safe:group-hover:scale-105"
                        />
                      </motion.div>
                      <div className="relative flex h-full max-w-[62%] flex-col p-4">
                        <p className="text-sm text-zinc-300">{d.givenName}</p>
                        <h2 className="text-2xl leading-tight font-black tracking-tight break-words 2xl:text-3xl">{d.familyName}</h2>
                        {d.teamId && d.teamName && <p className="mt-auto text-sm font-medium text-zinc-200">{shortTeam(d.teamName)}</p>}
                      </div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </ul>
          );
        }}
      </QueryState>
    </section>
  );
}
