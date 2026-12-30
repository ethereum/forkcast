import React from 'react';
import type { NetworkUpgrade } from '../../data/upgrades';
import { getMacroTimeline } from '../../domain/upgrades/summary';

const MARK_CLASSES = {
  completed: 'bg-emerald-400 dark:bg-emerald-500',
  'in-progress': 'bg-purple-500 dark:bg-purple-400',
  upcoming: 'bg-slate-200 dark:bg-slate-600',
};

/** How far along an upgrade is, as one small mark per broad phase. */
export const UpgradePhaseMarks: React.FC<{ upgrade: NetworkUpgrade; className?: string }> = ({ upgrade, className = '' }) => {
  const phases = getMacroTimeline(upgrade);
  const current = phases.find(p => p.status === 'in-progress');
  return (
    <span className={`flex gap-0.5 ${className}`}>
      {current && <span className="sr-only">Phase: {current.title}</span>}
      {phases.map(phase => (
        <span key={phase.id} aria-hidden="true" className={`h-[3px] flex-1 rounded-full ${MARK_CLASSES[phase.status]}`} />
      ))}
    </span>
  );
};
