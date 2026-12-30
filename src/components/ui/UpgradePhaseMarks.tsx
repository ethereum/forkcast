import React from 'react';
import type { NetworkUpgrade } from '../../data/upgrades';
import { getMacroTimeline } from '../../domain/upgrades/summary';

const MARK_CLASSES = {
  completed: 'bg-emerald-400 dark:bg-emerald-500',
  'in-progress': 'bg-purple-500 dark:bg-purple-400',
  upcoming: 'bg-slate-200 dark:bg-slate-600',
};

/** How far along an upgrade is, as one small mark per broad phase, optionally with the current phase's name. */
export const UpgradePhaseMarks: React.FC<{ upgrade: NetworkUpgrade; className?: string; showLabel?: boolean }> = ({
  upgrade,
  className = '',
  showLabel = false,
}) => {
  const phases = getMacroTimeline(upgrade);
  const current = phases.find(p => p.status === 'in-progress');
  return (
    <span className={`block ${className}`}>
      <span aria-hidden="true" className="flex gap-0.5">
        {phases.map(phase => (
          <span key={phase.id} className={`h-[3px] flex-1 rounded-full ${MARK_CLASSES[phase.status]}`} />
        ))}
      </span>
      {current && (
        <span className={showLabel ? 'mt-1 block text-center text-[11px] text-slate-600 dark:text-slate-300' : 'sr-only'}>
          <span className="sr-only">Phase: </span>
          {current.title}
        </span>
      )}
    </span>
  );
};
