import type { TeamCard } from '@f1/shared';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { followIn, Reveal } from '../components/motion/Reveal';
import { cardBackground, cardFrame, Headshot, shortTeam } from '../components/PaddockCard';
import { SeasonSelect } from '../components/SeasonSelect';
import { PageHeader, QueryState } from '../components/States';
import { useApi } from '../lib/useApi';
import { useSeason } from '../lib/useSeason';

export default function TeamsPage() {
  const [season, setSeason] = useSeason();
  const q = useApi<TeamCard[]>(`/seasons/${season}/teams`);
  return (
    <section>
      <PageHeader title={`${season} teams`}>
        <SeasonSelect value={season} onChange={setSeason} />
      </PageHeader>
      <QueryState q={q}>
        {(teams) =>
          teams.length === 0 ? (
            <p className="text-zinc-400">No teams listed for {season} yet.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* A team that changed a driver mid-season lists three; the card shows the two best placed. */}
              {teams.map((t, i) => (
                <Reveal key={t.teamId} index={i}>
                  <Link to={`/teams/${season}/${t.teamId}`} className={cardFrame}>
                    <div className="relative h-48 overflow-hidden rounded-lg" style={{ background: cardBackground(t.colour) }}>
                      <motion.div variants={followIn} className="absolute right-1 bottom-0 flex h-[78%]">
                        {t.drivers.slice(0, 2).map((d, k) => (
                          <Headshot
                            key={d.driverId}
                            src={d.headshot}
                            code={d.code}
                            className={`h-full w-28 origin-bottom xl:w-32 transition-transform duration-500 ease-glide motion-safe:group-hover:scale-105 ${k > 0 && d.headshot ? '-ml-12' : ''}`}
                          />
                        ))}
                      </motion.div>
                      <div className="relative flex h-full flex-col p-4">
                        <h2 className="text-2xl leading-tight font-black tracking-tight break-words 2xl:text-3xl">{shortTeam(t.name)}</h2>
                        <p className="text-sm text-zinc-300">{t.nationality}</p>
                        <p className="mt-auto text-sm leading-snug font-semibold">
                          {t.drivers.slice(0, 2).map((d) => (
                            <span key={d.driverId} className="block">
                              {d.familyName}
                            </span>
                          ))}
                        </p>
                      </div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}
