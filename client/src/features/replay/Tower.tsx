import type { BoardRow } from '@f1/shared';
import { motion } from 'motion/react';
import { Tyre } from './Tyre';
import type { Race } from './race';

interface Props {
  race: Race;
  rows: BoardRow[];
  out: Set<number>;
  lap: number;
  picked: Map<number, string>; // the drivers being compared, with their colours
  onPick: (n: number) => void;
  className: string;
}

/** The running order. Rows slide to their new places when it changes. */
export function Tower({ race, rows, out, lap, picked, onPick, className }: Props) {
  const total = race.meta.session.totalLaps;
  return (
    <nav aria-label="Race order. Pick a driver to compare." className={`flex min-h-0 flex-col bg-tower ${className}`}>
      <p className="px-4 pt-3 pb-2.5 font-f1 text-[22px]/none font-medium">
        Lap {lap}
        <span className="text-[15px] font-normal text-soft"> of {total}</span>
      </p>
      <div className="flex-1 overflow-y-auto">
        {rows.length === 0 && <p className="px-4 text-soft">Waiting for timing data.</p>}
        <ol className="grid auto-rows-[34px] lg:min-h-full lg:auto-rows-[minmax(23px,1fr)]">
          {rows.map(({ n, interval, compound }, i) => {
            const d = race.drivers.get(n);
            const isOut = out.has(n);
            const colour = picked.get(n);
            return (
              <motion.li key={n} layout="position" layoutDependency={rows} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }} className="grid">
                <button
                  type="button"
                  title={d?.full}
                  aria-pressed={colour !== undefined}
                  onClick={() => onPick(n)}
                  className={`grid grid-cols-[30px_26px_44px_1fr_26px] items-center gap-1.5 pr-3 pl-2 text-left text-sm -outline-offset-2 transition-colors lg:max-xl:grid-cols-[24px_38px_1fr_22px] lg:max-xl:gap-1 ${isOut ? 'opacity-70' : ''} ${colour ? '' : 'hover:bg-panel'}`}
                  style={colour ? { background: `color-mix(in srgb, ${colour} 34%, #101017)`, boxShadow: `inset 4px 0 0 ${colour}` } : undefined}
                >
                  <span className="text-center font-f1 text-[13px]">{isOut ? '' : i + 1}</span>
                  <span className="lg:max-xl:hidden">{d?.logo && <img src={d.logo} alt="" className="size-5 object-contain" />}</span>
                  <span className="font-f1 font-medium">{d?.code ?? n}</span>
                  <span className={`text-right ${colour ? 'text-white' : 'text-soft'}`}>{isOut ? 'Out' : i === 0 ? 'Leader' : (interval ?? '').replace(/(\.\d)\d+$/, '$1')}</span>
                  <span className="justify-self-end">{!isOut && <Tyre compound={compound} />}</span>
                </button>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
