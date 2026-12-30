import type { MacroPhase, ForkProgress } from '../types/timeline';
import { FORK_PROGRESS_MAP } from '../constants/timeline-phases';
import type { NetworkUpgrade } from '../data/upgrades';

export function deriveMacroPhase(progress: ForkProgress): MacroPhase {
  const phaseStatus = (phaseId: string) =>
    progress.phases.find(p => p.phaseId === phaseId)?.status;

  const active = (s?: string) => s === 'completed' || s === 'in-progress';

  if (active(phaseStatus('mainnet-deployment'))) return 'mainnet';
  if (active(phaseStatus('public-testnets'))) return 'testnets';
  if (active(phaseStatus('development'))) return 'devnets';
  if (active(phaseStatus('eip-selection'))) return 'scoping';
  return 'headliners';
}

export function getMacroPhaseForUpgrade(upgrade: NetworkUpgrade): MacroPhase {
  if (upgrade.macroPhaseOverride) return upgrade.macroPhaseOverride;

  const progress = FORK_PROGRESS_MAP[upgrade.id];
  if (progress) return deriveMacroPhase(progress);

  return 'headliners';
}
