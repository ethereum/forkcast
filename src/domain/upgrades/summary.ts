import type { TimelinePhase } from '../../types/timeline';
import { networkUpgrades, type ActivationDetails, type NetworkUpgrade } from '../../data/upgrades';
import { getMacroPhaseForUpgrade } from '../../utils/macroPhase';
import {
  MACRO_PHASES,
  FUSAKA_TIMELINE_PHASES,
  GLAMSTERDAM_TIMELINE_PHASES,
  HEZE_TIMELINE_PHASES,
  PECTRA_TIMELINE_PHASES,
} from '../../constants/timeline-phases';

export interface UpgradeTimelineConfig {
  phases: TimelinePhase[];
  sourceUrl: string;
  sourceLabel: string;
  /** Planning dates are estimates; deployment dates are not. */
  tentative: boolean;
}

const UPGRADE_TIMELINES: Record<string, UpgradeTimelineConfig> = {
  heze: {
    phases: HEZE_TIMELINE_PHASES,
    sourceUrl: 'https://ethereum-magicians.org/t/eip-8081-hegota-network-upgrade-meta-thread/26876',
    sourceLabel: 'Meta thread',
    tentative: true,
  },
  glamsterdam: {
    phases: GLAMSTERDAM_TIMELINE_PHASES,
    sourceUrl: 'https://ethereum-magicians.org/t/eip-7773-glamsterdam-network-upgrade-meta-thread/21195',
    sourceLabel: 'Meta thread',
    tentative: false,
  },
  fusaka: {
    phases: FUSAKA_TIMELINE_PHASES,
    sourceUrl: 'https://eips.ethereum.org/EIPS/eip-7607',
    sourceLabel: 'Meta EIP',
    tentative: false,
  },
  pectra: {
    phases: PECTRA_TIMELINE_PHASES,
    sourceUrl: 'https://eips.ethereum.org/EIPS/eip-7600',
    sourceLabel: 'Meta EIP',
    tentative: false,
  },
};

export const getUpgradeTimeline = (forkName: string): UpgradeTimelineConfig | undefined =>
  UPGRADE_TIMELINES[forkName.toLowerCase()];

/**
 * The phase the reader is waiting on. Devnets and testnets can run in parallel, so
 * it is the furthest-along phase in progress; between phases, the next one up.
 */
export const getCurrentPhaseIndex = (phases: TimelinePhase[]): number => {
  const inProgress = phases.map(p => p.status).lastIndexOf('in-progress');
  if (inProgress >= 0) return inProgress;
  const upcoming = phases.findIndex(p => p.status === 'upcoming');
  return upcoming >= 0 ? upcoming : -1;
};

/**
 * When an upgrade activates or activated, in ms: its ISO `projectedActivation` if set,
 * else an `activationDate` that names a day ("Dec 3, 2025"). A bare year or "TBD" is
 * no date at all.
 */
export const activationTime = (upgrade: Pick<NetworkUpgrade, 'activationDate' | 'projectedActivation'>): number | null => {
  if (upgrade.projectedActivation) {
    const t = Date.parse(`${upgrade.projectedActivation}T00:00:00Z`);
    if (!Number.isNaN(t)) return t;
  }
  if (upgrade.activationDate && /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(upgrade.activationDate)) {
    const t = Date.parse(`${upgrade.activationDate} UTC`);
    if (!Number.isNaN(t)) return t;
  }
  return null;
};

/** How far `now` is from `from` to `to`, as a share in [0, 1]; null without both ends. */
export const shareElapsed = (from: number | null, to: number | null, now: number): number | null => {
  if (from === null || to === null || to <= from) return null;
  return Math.min(Math.max((now - from) / (to - from), 0), 1);
};

/** The upgrades with a page of their own, oldest first. */
export const getUpgradesWithPages = (): NetworkUpgrade[] => networkUpgrades.filter(u => !u.disabled);

/**
 * The stretch of the timeline today falls in: the last live upgrade's index, and how much
 * of the time to the next one has passed (half when either date is unknown). `elapsed` is
 * null when there is no such stretch.
 */
export const getCurrentStretch = (
  upgrades: Pick<NetworkUpgrade, 'status' | 'activationDate' | 'projectedActivation'>[],
  now: number
): { lastLiveIndex: number; elapsed: number | null } => {
  const lastLiveIndex = upgrades.map(u => u.status).lastIndexOf('Live');
  const next = upgrades[lastLiveIndex + 1];
  const elapsed =
    lastLiveIndex >= 0 && next
      ? (shareElapsed(activationTime(upgrades[lastLiveIndex]), activationTime(next), now) ?? 0.5)
      : null;
  return { lastLiveIndex, elapsed };
};

/**
 * The broad phases every upgrade goes through, marked with where this one is. Stands in
 * for a dated timeline while an upgrade is too early to have one; only mainnet carries a
 * date, the upgrade's target.
 */
export const getMacroTimeline = (upgrade: NetworkUpgrade): TimelinePhase[] => {
  const current = MACRO_PHASES.findIndex(p => p.id === getMacroPhaseForUpgrade(upgrade));
  const isLive = upgrade.status === 'Live';
  return MACRO_PHASES.map(({ id, label, description }, i) => ({
    id,
    title: label,
    description,
    dateRange: id === 'mainnet' ? (upgrade.activationDate ?? '') : '',
    status: isLive || i < current ? 'completed' : i === current ? 'in-progress' : 'upcoming',
  }));
};

/** Forks whose overview carries a hand-written status note. */
const NOTICE_FORKS = ['heze', 'izar', 'bogota', 'glamsterdam'];

/** Whether the upgrade page's overview has anything to show. */
export const hasOverview = (forkName: string, status: string, activationDetails?: ActivationDetails): boolean =>
  NOTICE_FORKS.includes(forkName.toLowerCase()) || (status === 'Live' && !!activationDetails);
