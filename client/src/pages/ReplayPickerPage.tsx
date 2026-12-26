import type { ReplaySessionSummary } from '@f1/shared';
import { Link } from 'react-router';
import { NEUTRAL, Surface, tint } from '../components/F1Card';
import { Flag } from '../components/Flag';
import { Reveal } from '../components/motion/Reveal';
import { PageHeader, QueryState } from '../components/States';
import { formatDateTime } from '../lib/format';
import { useApi } from '../lib/useApi';

/** The server sends newest first, so the order of first appearance keeps the weekends newest first too. */
function byWeekend(sessions: ReplaySessionSummary[]) {
  const weekends = new Map<number, ReplaySessionSummary[]>();
  for (const s of sessions) weekends.set(s.meetingKey, [...(weekends.get(s.meetingKey) ?? []), s]);
  return [...weekends.values()];
}

export default function ReplayPickerPage() {
  const q = useApi<ReplaySessionSummary[]>('/replay/sessions');
  return (
    <section>
      <PageHeader title="Race replays" />
      <QueryState q={q}>
        {(sessions) =>
          sessions.length === 0 ? (
            <p className="text-zinc-400">No replays are stored yet. They are added automatically after each race weekend.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {byWeekend(sessions).map((weekend, i) => (
                <Reveal key={weekend[0]!.meetingKey} index={i} className="relative isolate overflow-hidden rounded-lg p-4 text-white" style={tint(NEUTRAL)}>
                  <Surface />
                  <h2 className="font-f1 text-lg leading-6 font-medium">{weekend[0]!.meetingName}</h2>
                  <p className="mt-1 mb-4 flex items-center gap-2 font-f1-text text-sm font-semibold">
                    <Flag country={weekend[0]!.countryName} />
                    {weekend[0]!.countryName}
                  </p>
                  <ul className="space-y-2">
                    {weekend.map((s) => (
                      <li key={s.sessionKey}>
                        <Link to={`/replay/${s.sessionKey}`} className="block rounded border border-white/15 bg-black/40 p-3 transition duration-300 hover:border-accent motion-safe:hover:translate-x-1">
                          <span className="font-medium">{s.sessionType}</span>
                          <span className="block text-sm text-zinc-300">
                            <time dateTime={s.startsAt}>{formatDateTime(s.startsAt)}</time> · {s.totalLaps} laps
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}
