import { EIP, InclusionStage } from '../../types/eip';
import {
  getEipLayer,
  getInclusionStage,
  getInclusionStageSortRank,
  getLaymanTitle,
  getProposalPrefix,
  isHeadliner,
  isUnselectedHeadlinerCandidate,
  sortByLayer,
  wasHeadlinerCandidate,
} from '../../utils/eip';

/** A stage the upgrade page's EIP table can show, in display order. */
export interface TableStage {
  stage: InclusionStage;
  /** Short name for chips and the Stage column. */
  label: string;
  /** Token for the `stage` query parameter. */
  param: string;
  /** What the stage means, shown on hover. */
  description: string;
}

const STAGES: Record<string, TableStage> = {
  included: {
    stage: 'Included',
    label: 'Included',
    param: 'included',
    description: 'Part of the activated upgrade on mainnet.',
  },
  sfi: {
    stage: 'Scheduled for Inclusion',
    label: 'Scheduled',
    param: 'sfi',
    description: 'Client teams have agreed to implement these in the next upgrade devnet. Very likely to ship.',
  },
  cfi: {
    stage: 'Considered for Inclusion',
    label: 'Considered',
    param: 'cfi',
    description: 'Client teams are positive. Implementation may begin, but inclusion is not yet guaranteed.',
  },
  pfi: {
    stage: 'Proposed for Inclusion',
    label: 'Proposed',
    param: 'pfi',
    description: 'Proposed for this upgrade and still under initial review by client teams.',
  },
  net: {
    stage: 'Networking',
    label: 'Networking',
    param: 'net',
    description: 'Peer-to-peer protocol changes. They need no hard fork, but activate alongside the upgrade.',
  },
  info: {
    stage: 'Informational',
    label: 'Informational',
    param: 'info',
    description: 'Analysis or context for decisions in this upgrade; no code changes of their own.',
  },
  dfi: {
    stage: 'Declined for Inclusion',
    label: 'Declined',
    param: 'dfi',
    description: 'Proposed but declined for this upgrade. They may be reconsidered for a future one.',
  },
};

const LIVE_STAGES = [STAGES.included, STAGES.dfi];
const PLANNING_STAGES = [
  STAGES.included,
  STAGES.sfi,
  STAGES.cfi,
  STAGES.pfi,
  STAGES.net,
  STAGES.info,
  STAGES.dfi,
];

export const getTableStages = (upgradeStatus: string): TableStage[] =>
  upgradeStatus === 'Live' ? LIVE_STAGES : PLANNING_STAGES;

export const getTableStage = (stage: InclusionStage): TableStage | undefined =>
  PLANNING_STAGES.find(s => s.stage === stage);

/**
 * The fork's EIPs that belong in the table, in display order: by stage, headliners
 * first within a stage, then by number. Glamsterdam's unselected headliner candidates
 * are left to the Headliner Proposals section.
 */
export const getTableEips = (eips: EIP[], forkName: string, upgradeStatus: string): EIP[] => {
  const shown = new Set(getTableStages(upgradeStatus).map(s => s.stage));
  const isGlamsterdam = forkName.toLowerCase() === 'glamsterdam';

  return eips
    .filter(eip => shown.has(getInclusionStage(eip, forkName)))
    .filter(eip => !(isGlamsterdam && isUnselectedHeadlinerCandidate(eip, forkName)))
    .sort((a, b) => {
      const byStage =
        getInclusionStageSortRank(getInclusionStage(a, forkName)) -
        getInclusionStageSortRank(getInclusionStage(b, forkName));
      if (byStage !== 0) return byStage;
      const byHeadliner = Number(isHeadliner(b, forkName)) - Number(isHeadliner(a, forkName));
      if (byHeadliner !== 0) return byHeadliner;
      return a.id - b.id;
    });
};

/** How many of the table's EIPs are at each stage, in display order, skipping empty stages. */
export const getStageCounts = (
  eips: EIP[],
  forkName: string,
  upgradeStatus: string
): { label: string; param: string; count: number }[] => {
  const tableEips = getTableEips(eips, forkName, upgradeStatus);
  return getTableStages(upgradeStatus)
    .map(({ stage, label, param }) => ({
      label,
      param,
      count: tableEips.filter(eip => getInclusionStage(eip, forkName) === stage).length,
    }))
    .filter(({ count }) => count > 0);
};

/** Every stage with EIPs except Declined; all of them when Declined is the only one. */
export const getDefaultStages = (available: InclusionStage[]): Set<InclusionStage> => {
  const undecided = available.filter(stage => stage !== 'Declined for Inclusion');
  return new Set(undecided.length > 0 ? undecided : available);
};

/** Reads the `stage` query parameter; absent or unrecognised means the defaults. */
export const parseStageParam = (
  param: string | null,
  available: InclusionStage[]
): Set<InclusionStage> => {
  if (param === null) return getDefaultStages(available);
  const picked = param
    .split(',')
    .map(token => Object.values(STAGES).find(s => s.param === token)?.stage)
    .filter((stage): stage is InclusionStage => !!stage && available.includes(stage));
  return picked.length > 0 || param === '' ? new Set(picked) : getDefaultStages(available);
};

/** The `stage` parameter for a selection, or null when it equals the defaults. */
export const serializeStageParam = (
  selected: Set<InclusionStage>,
  available: InclusionStage[]
): string | null => {
  const defaults = getDefaultStages(available);
  const ordered = available.filter(stage => selected.has(stage));
  if (ordered.length === defaults.size && ordered.every(stage => defaults.has(stage))) return null;
  return ordered.map(stage => getTableStage(stage)!.param).join(',');
};

/**
 * The stage a stage anchor (`#scheduled-for-inclusion`) names. Such links circulate in
 * call chats and docs, so the page answers them by filtering the table to that stage.
 */
export const getStageFromSectionHash = (hash: string): InclusionStage | null =>
  PLANNING_STAGES.find(s => `#${s.stage.toLowerCase().replace(/\s+/g, '-')}` === hash)?.stage ?? null;

/** Whether an EIP matches the table's search box: number ("7702", "EIP-7702") or either title. */
export const matchesEipQuery = (eip: EIP, query: string): boolean => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return `${getProposalPrefix(eip)}-${eip.id} ${eip.title} ${getLaymanTitle(eip)}`
    .toLowerCase()
    .includes(needle);
};

export type HeadlinerOutcome =
  | 'selected'
  | 'selected-then-declined'
  | 'withdrawn'
  | 'not-selected'
  | 'under-consideration';

/**
 * Where a headliner candidate ended up. `selecting` is true while the fork is still
 * choosing, when an unselected candidate has no outcome yet.
 */
export const getHeadlinerOutcome = (eip: EIP, forkName: string, selecting: boolean): HeadlinerOutcome => {
  const stage = getInclusionStage(eip, forkName);
  if (isHeadliner(eip, forkName)) {
    return stage === 'Declined for Inclusion' ? 'selected-then-declined' : 'selected';
  }
  if (stage === 'Withdrawn') return 'withdrawn';
  return selecting ? 'under-consideration' : 'not-selected';
};

const OUTCOME_RANK: Record<HeadlinerOutcome, number> = {
  selected: 0,
  'selected-then-declined': 1,
  'under-consideration': 2,
  'not-selected': 3,
  withdrawn: 4,
};

/** A fork's headliner candidates: selected ones first, then by layer (EL, CL), then number. */
export const getHeadlinerCandidates = (eips: EIP[], forkName: string, selecting: boolean): EIP[] =>
  eips
    .filter(eip => wasHeadlinerCandidate(eip, forkName))
    .sort((a, b) => {
      const byOutcome =
        OUTCOME_RANK[getHeadlinerOutcome(a, forkName, selecting)] -
        OUTCOME_RANK[getHeadlinerOutcome(b, forkName, selecting)];
      if (byOutcome !== 0) return byOutcome;
      const byLayer = sortByLayer({ layer: getEipLayer(a) }, { layer: getEipLayer(b) });
      return byLayer !== 0 ? byLayer : a.id - b.id;
    });
