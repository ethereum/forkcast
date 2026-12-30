import React from 'react';
import type { TimelinePhase } from '../../types/timeline';
import { getCurrentPhaseIndex, getUpgradeTimeline } from '../../domain/upgrades/summary';
import { useAnalytics } from '../../hooks/useAnalytics';
import { Tooltip } from '../ui';

const DOT_CLASSES: Record<TimelinePhase['status'], string> = {
  completed: 'bg-emerald-500 dark:bg-emerald-400 border-emerald-500 dark:border-emerald-400',
  'in-progress': 'bg-purple-500 dark:bg-purple-400 border-purple-500 dark:border-purple-400 ring-4 ring-purple-200/70 dark:ring-purple-900/60',
  upcoming: 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-500',
};

/** The upcoming phase the reader is waiting on: still hollow, but ringed in the "now" purple. */
const NEXT_DOT_CLASSES = 'bg-white dark:bg-slate-800 border-purple-500 dark:border-purple-400';

const segmentClass = (phase: TimelinePhase) =>
  phase.status === 'completed' ? 'bg-emerald-300 dark:bg-emerald-700' : 'bg-slate-300/70 dark:bg-slate-600';

const titleClass = (phase: TimelinePhase, isCurrent: boolean) =>
  isCurrent
    ? 'font-semibold text-slate-900 dark:text-slate-100'
    : phase.status === 'upcoming'
      ? 'text-slate-500 dark:text-slate-400'
      : 'text-slate-700 dark:text-slate-300';

const Dot: React.FC<{ phase: TimelinePhase; isNext?: boolean; className?: string }> = ({ phase, isNext = false, className = '' }) => (
  <span
    aria-hidden="true"
    className={`relative w-2.5 h-2.5 flex-shrink-0 rounded-full border-2 ${isNext ? NEXT_DOT_CLASSES : DOT_CLASSES[phase.status]} ${className}`}
  />
);

/** A small-caps label, a rule and optional trailing links on one line, doubling as a divider. */
export const PanelHeader: React.FC<{ id: string; label: string; children?: React.ReactNode }> = ({ id, label, children }) => (
  <div className="flex items-center gap-3 mb-3 text-[11px]">
    <span id={id} className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {label}
    </span>
    <span aria-hidden="true" className="h-px flex-1 bg-purple-200/60 dark:bg-purple-900/50" />
    {children}
  </div>
);

const describePhases = (phases: TimelinePhase[]) => {
  const currentIndex = getCurrentPhaseIndex(phases);
  const isNext = (phase: TimelinePhase, i: number) => i === currentIndex && phase.status === 'upcoming';
  const status = (phase: TimelinePhase, i: number) => (
    <span className="sr-only"> — {isNext(phase, i) ? 'up next' : phase.status.replace('-', ' ')}</span>
  );
  return { currentIndex, isNext, status };
};

/** Phases as a vertical list, dates at the right edge. */
export const PhaseList: React.FC<{ phases: TimelinePhase[]; className?: string }> = ({ phases, className }) => {
  const { currentIndex, isNext, status } = describePhases(phases);
  return (
    <ol className={className}>
      {phases.map((phase, i) => (
        <li key={phase.id} className="relative flex items-start gap-3 pb-2.5 last:pb-0">
          {/* From this dot's centre (mt-1 + half its 10px) to the next one's, 9px into the next item. */}
          {i < phases.length - 1 && (
            <span aria-hidden="true" className={`absolute left-[4.5px] top-[9px] -bottom-[9px] w-px ${segmentClass(phase)}`} />
          )}
          <Dot phase={phase} isNext={isNext(phase, i)} className="mt-1" />
          <span className="flex-1 min-w-0 flex items-baseline justify-between gap-3">
            <Tooltip text={phase.description} className="text-xs leading-snug">
              <span className={`cursor-help text-xs leading-snug ${titleClass(phase, i === currentIndex || phase.status === 'in-progress')}`}>
                {phase.title}
                {status(phase, i)}
              </span>
            </Tooltip>
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">{phase.dateRange}</span>
          </span>
        </li>
      ))}
    </ol>
  );
};

/**
 * The upgrade's phases, without a frame of its own: a horizontal stepper from `sm` up,
 * a vertical list below it, where five labels side by side would not fit. `column` is
 * for a timeline sharing its row with other content from `lg` up, which is as narrow
 * as a phone, so it takes the vertical list there too.
 */
export const UpgradeTimeline: React.FC<{ forkName: string; column?: boolean }> = ({ forkName, column = false }) => {
  const { trackLinkClick } = useAnalytics();
  const config = getUpgradeTimeline(forkName);
  if (!config) return null;

  const { phases, sourceUrl, sourceLabel, tentative } = config;
  const { currentIndex, isNext, status } = describePhases(phases);

  return (
    <div id={`${forkName.toLowerCase()}-timeline`} role="group" aria-labelledby={`${forkName.toLowerCase()}-timeline-label`}>
      <PanelHeader id={`${forkName.toLowerCase()}-timeline-label`} label="Timeline">
        {tentative && <span className="italic text-slate-500 dark:text-slate-400">Dates subject to change</span>}
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackLinkClick('timeline_discussion', sourceUrl)}
          className="text-slate-500 hover:text-purple-700 dark:text-slate-400 dark:hover:text-purple-300 transition-colors"
        >
          {sourceLabel} ↗
        </a>
      </PanelHeader>

      {/* Each connector runs from its dot's centre across the full column to the next dot's centre. */}
      <ol className={column ? 'hidden sm:grid lg:hidden' : 'hidden sm:grid'} style={{ gridTemplateColumns: `repeat(${phases.length}, minmax(0, 1fr))` }}>
        {phases.map((phase, i) => (
          <li key={phase.id} className="relative pr-4">
            {i < phases.length - 1 && (
              <span aria-hidden="true" className={`absolute left-[5px] top-[4.5px] w-full h-px ${segmentClass(phase)}`} />
            )}
            <Dot phase={phase} isNext={isNext(phase, i)} className="block" />
            <Tooltip text={phase.description} className="mt-2" block>
              <span className="block cursor-help">
                <span className={`block text-xs leading-snug ${titleClass(phase, i === currentIndex || phase.status === 'in-progress')}`}>
                  {phase.title}
                  {status(phase, i)}
                </span>
                <span className="block mt-0.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{phase.dateRange}</span>
              </span>
            </Tooltip>
          </li>
        ))}
      </ol>

      <PhaseList phases={phases} className={column ? 'sm:hidden lg:block' : 'sm:hidden'} />
    </div>
  );
};
