import {
  FORK_HISTORY_URL,
  bpoUpgrades,
  historicalForks,
  networkUpgrades,
  shortUpgradeName,
  softForks,
  type BpoUpgrade,
  type HistoricalFork,
  type NetworkUpgrade,
  type SoftFork,
} from '../../data/upgrades';
import { activationTime } from './summary';

/** A fork as a stop on the timeline: a tracked upgrade, one from before The Merge, a blob-parameter-only fork or a soft fork. */
export type ForkStop = {
  id: string;
  name: string;
  status: NetworkUpgrade['status'];
  activationDate?: string;
  projectedActivation?: string;
} & ({ kind: 'upgrade'; upgrade: NetworkUpgrade } | { kind: 'history'; fork: HistoricalFork } | { kind: 'bpo'; bpo: BpoUpgrade } | { kind: 'soft'; soft: SoftFork });

/** Forks whose anchor on ethereum.org's history page differs from their id here. */
const HISTORY_ANCHORS: Record<string, string> = { 'the-merge': 'paris' };

export const getHistoryUrl = (id: string): string => `${FORK_HISTORY_URL}#${HISTORY_ANCHORS[id] ?? id}`;

/**
 * Every fork in the order it activated, or will. Forks without a day yet come last, in
 * the order the data lists them.
 */
export const getForkStops = (now: number): ForkStop[] => {
  const stops: ForkStop[] = [
    ...historicalForks.map<ForkStop>(fork => ({
      kind: 'history',
      id: fork.id,
      name: fork.name,
      status: 'Live',
      activationDate: fork.activationDate,
      fork,
    })),
    ...networkUpgrades
      .map<ForkStop>(upgrade => ({
        kind: 'upgrade',
        id: upgrade.id,
        name: shortUpgradeName(upgrade.name),
        status: upgrade.status,
        activationDate: upgrade.activationDate,
        projectedActivation: upgrade.projectedActivation,
        upgrade,
      })),
    ...bpoUpgrades.map<ForkStop>(bpo => ({
      kind: 'bpo',
      id: bpo.id,
      name: bpo.name,
      status: 'Live',
      activationDate: bpo.activationDate,
      bpo,
    })),
    ...softForks.map<ForkStop>(soft => ({
      kind: 'soft',
      id: soft.id,
      name: soft.name,
      status: now >= Date.parse(soft.activatesAt) ? 'Live' : 'Upcoming',
      activationDate: soft.activationDate,
      soft,
    })),
  ];
  const time = (stop: ForkStop) => activationTime(stop) ?? Number.MAX_SAFE_INTEGER;
  return stops.sort((a, b) => time(a) - time(b));
};

/** The latest major upgrade to go live, then every fork still to come. */
export const getUpcomingStops = (now: number): ForkStop[] => {
  const stops = getForkStops(now);
  const latest = stops.filter(s => s.kind === 'upgrade' && s.status === 'Live').at(-1);
  return stops.filter(s => s === latest || s.status !== 'Live');
};

/** Splits a path into rows of `size`, first row first. */
export const chunkRows = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

/** The EIPs a stop without a page of its own lists in its panel. */
export const getIncludedEips = (stop: ForkStop): number[] => {
  if (stop.kind === 'history') return stop.fork.includedEips ?? [];
  if (stop.kind === 'upgrade') return stop.upgrade.includedEips ?? [];
  return [];
};
