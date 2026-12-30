/* eslint-disable react-refresh/only-export-components -- the stop and its dot colours belong together */
import React from 'react';
import type { ForkStop } from '../../domain/upgrades/forkStops';

/** Height of the row each stop's dot sits in; the timeline runs through its middle. */
export const StopDotRow: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <span className={`h-3 flex items-center ${className}`}>{children}</span>
);

/** `bpo` and `soft` mark the smaller forks between major upgrades, each in its own colour. */
export type StopTone = 'major' | 'bpo' | 'soft';

export const stopTone = (stop: ForkStop): StopTone => (stop.kind === 'bpo' || stop.kind === 'soft' ? stop.kind : 'major');

/** Dot (filled once live, else an outline) and box colours. */
const TONES: Record<StopTone, { live: string; upcoming: string; box: string }> = {
  major: {
    live: 'bg-emerald-400 dark:bg-emerald-500',
    upcoming: 'border-indigo-300 dark:border-indigo-600',
    box: 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-500',
  },
  bpo: {
    live: 'bg-sky-400 dark:bg-sky-500',
    upcoming: 'border-sky-400 dark:border-sky-500',
    box: 'bg-sky-50 dark:bg-[color-mix(in_oklab,var(--color-sky-950)_60%,var(--color-slate-900))] border-sky-200 dark:border-sky-800',
  },
  soft: {
    live: 'bg-amber-400 dark:bg-amber-500',
    upcoming: 'border-amber-500 dark:border-amber-500',
    box: 'bg-amber-50 dark:bg-[color-mix(in_oklab,var(--color-amber-950)_60%,var(--color-slate-900))] border-amber-300 dark:border-amber-800',
  },
};

/** The dot's fill or outline for a stop that isn't the current one. */
export const stopDotClass = (tone: StopTone, live: boolean) =>
  live ? TONES[tone].live : `border-[1.5px] ${TONES[tone].upcoming} bg-slate-50 dark:bg-slate-900`;

interface UpgradeStopProps {
  name: string;
  date?: string;
  live: boolean;
  isCurrent: boolean;
  /** The box is the far end of a `ZoomConnector` projection. */
  zoomed?: boolean;
  tone?: StopTone;
  /** A smaller dot and lighter name, for stops that aren't major upgrades. */
  minor?: boolean;
  mascot?: string;
  /** Below the date, inside the box. */
  children?: React.ReactNode;
}

/**
 * A dot on the timeline with the upgrade's box hanging from it on a short stem. The dot is
 * filled green once live and hollow while still to come. Put it in a `group` for hover.
 */
export const UpgradeStop: React.FC<UpgradeStopProps> = ({
  name,
  date,
  live,
  isCurrent,
  zoomed = false,
  tone = 'major',
  minor = tone !== 'major',
  mascot,
  children,
}) => {
  const isSource = isCurrent && zoomed;
  return (
    <>
      <StopDotRow>
        <span
          className={`${minor && live ? 'w-1.5 h-1.5' : 'w-2 h-2'} rounded-full ${
            isCurrent
              ? 'bg-purple-400 dark:bg-purple-500'
              : stopDotClass(tone, live)
          }`}
        />
      </StopDotRow>
      <span className={`w-px h-2 ${isCurrent ? 'bg-purple-300 dark:bg-purple-700' : 'bg-slate-200 dark:bg-slate-600'}`} />
      <span
        data-zoom-source={isSource ? '' : undefined}
        className={`flex flex-col items-center px-3 py-1 rounded border leading-tight transition-colors ${
          isSource
            ? 'border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-[color-mix(in_oklab,var(--color-purple-950)_40%,var(--color-slate-900))]'
            : isCurrent
              ? 'bg-white dark:bg-slate-800 border-purple-300 dark:border-purple-600 shadow-sm ring-2 ring-purple-100 dark:ring-purple-900/40'
              : `${TONES[tone].box} shadow-sm group-hover:border-purple-300 dark:group-hover:border-purple-600 group-hover:shadow`
        }`}
      >
        <span
          className={`text-xs whitespace-nowrap ${
            isCurrent
              ? 'font-semibold text-slate-900 dark:text-slate-100'
              : `${minor ? 'font-normal' : 'font-medium'} text-slate-700 dark:text-slate-200 group-hover:text-purple-700 dark:group-hover:text-purple-300`
          }`}
        >
          {name}
          {mascot && <span aria-hidden="true" className="ml-1">{mascot}</span>}
        </span>
        {date && (
          <span className={`text-[11px] whitespace-nowrap ${isCurrent ? 'text-slate-600 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
            {date}
          </span>
        )}
        {children}
      </span>
    </>
  );
};

/** The pulsing "now" dot. */
export const HereDot: React.FC = () => (
  <span aria-hidden="true" className="relative flex h-3 w-3">
    <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-purple-300 dark:bg-purple-400 opacity-50" />
    <span className="relative inline-flex h-3 w-3 rounded-full bg-purple-300 dark:bg-purple-400 border-2 border-purple-200 dark:border-purple-500" />
  </span>
);
