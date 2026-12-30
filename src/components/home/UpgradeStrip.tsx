import React from 'react';
import { Link } from '../navigation';
import { getUpcomingStops, type ForkStop } from '../../domain/upgrades/forkStops';
import { getCurrentStretch } from '../../domain/upgrades/summary';
import { HereDot, stopDotClass, stopTone, UpgradeStop } from '../network-upgrade/UpgradeStop';
import { UpgradePhaseMarks } from '../ui/UpgradePhaseMarks';

/** The fork's own page, or its panel on `/upgrades` when it has none. */
const stopPath = (stop: ForkStop) =>
  stop.kind === 'upgrade' && !stop.upgrade.disabled ? stop.upgrade.path : `/upgrades/#${stop.id}`;

const mascotOf = (stop: ForkStop) => (stop.kind === 'upgrade' ? stop.upgrade.mascot?.emoji : undefined);

interface StripProps {
  stops: ForkStop[];
  /** Index of the stop today comes right after, and the share of the way to the next. */
  lastLiveIndex: number;
  elapsed: number | null;
}

const HorizontalStrip: React.FC<StripProps> = ({ stops, lastLiveIndex, elapsed }) => (
  <div className="relative hidden pt-5 md:block">
    <div aria-hidden="true" className="absolute left-0 right-2 top-[25px] h-0.5 bg-gradient-to-r from-transparent via-indigo-200 via-15% to-cyan-200 dark:via-indigo-800 dark:to-cyan-800">
      <svg className="absolute left-full top-1/2 -ml-px h-3 w-2 -translate-y-1/2 text-cyan-200 dark:text-cyan-800" viewBox="0 0 8 12" fill="currentColor">
        <path d="M0 0 L8 6 L0 12 Z" />
      </svg>
    </div>
    <ol className="relative grid items-start" style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}>
      {stops.map(stop => (
        <li key={stop.id} className="flex justify-center">
          <Link
            to={stopPath(stop)}
            className="group flex flex-col items-center rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple-500"
          >
            <UpgradeStop
              name={stop.name}
              date={stop.activationDate}
              live={stop.status === 'Live'}
              isCurrent={false}
              tone={stopTone(stop)}
              mascot={mascotOf(stop)}
            >
              {stop.kind === 'upgrade' && stop.status !== 'Live' && (
                <UpgradePhaseMarks upgrade={stop.upgrade} showLabel className="mt-1.5 w-full min-w-16" />
              )}
            </UpgradeStop>
          </Link>
        </li>
      ))}
    </ol>
    {elapsed !== null && (
      // Stop n is centred on column n + 0.5; the marker keeps clear of the stops either side.
      <span className="absolute top-5 -translate-x-1/2" style={{ left: `${((lastLiveIndex + 0.7 + elapsed * 0.6) / stops.length) * 100}%` }}>
        <HereDot />
        <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-purple-600 dark:text-purple-400">
          we are here
        </span>
      </span>
    )}
  </div>
);

/** For phones: newest at the top, as on `/upgrades`. */
const VerticalStrip: React.FC<StripProps> = ({ stops, lastLiveIndex, elapsed }) => (
  <ol className="md:hidden">
    {stops
      .map((stop, i) => (
        <li key={stop.id} className="relative pl-6">
          {/* Down to the next dot, 22px into the next item. */}
          {i > 0 && <span aria-hidden="true" className="absolute left-[4.5px] top-[22px] -bottom-[22px] w-px bg-indigo-200 dark:bg-indigo-800" />}
          <span
            aria-hidden="true"
            className={`absolute left-0 top-[17px] h-2.5 w-2.5 rounded-full ${stopDotClass(stopTone(stop), stop.status === 'Live')}`}
          />
          <Link to={stopPath(stop)} className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {stop.name}
              {mascotOf(stop) && <span aria-hidden="true" className="ml-1.5">{mascotOf(stop)}</span>}
            </span>
            <span className="flex items-center gap-3">
              {stop.kind === 'upgrade' && stop.status !== 'Live' && <UpgradePhaseMarks upgrade={stop.upgrade} showLabel className="w-16" />}
              <span className="w-20 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{stop.activationDate}</span>
            </span>
          </Link>
          {elapsed !== null && i === lastLiveIndex + 1 && (
            <span className="flex items-center py-2 text-[10px] font-medium text-purple-600 dark:text-purple-400">
              <span className="absolute left-[-1px]">
                <HereDot />
              </span>
              we are here
            </span>
          )}
        </li>
      ))
      .reverse()}
  </ol>
);

/** Where things stand at a glance: the latest upgrade, today, and every fork still to come, each linking to its page. */
const UpgradeStrip: React.FC = () => {
  const [strip] = React.useState<StripProps>(() => {
    const now = Date.now();
    const stops = getUpcomingStops(now);
    return { stops, ...getCurrentStretch(stops, now) };
  });
  return (
    <>
      <HorizontalStrip {...strip} />
      <VerticalStrip {...strip} />
    </>
  );
};

export default UpgradeStrip;
