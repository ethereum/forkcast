import { describe, expect, it } from 'vitest';
import type { EIP, InclusionStage } from '../../types';
import {
  getDefaultStages,
  getHeadlinerCandidates,
  getHeadlinerOutcome,
  getStageCounts,
  getStageFromSectionHash,
  getTableEips,
  parseStageParam,
  serializeStageParam,
} from './upgradeEipTable';

type Status = EIP['forkRelationships'][number]['statusHistory'][number]['status'];

const makeEip = (id: number, status: Status, extra: Partial<EIP['forkRelationships'][number]> = {}): EIP => ({
  id,
  title: `EIP-${id}`,
  status: 'Draft',
  description: '',
  author: '',
  type: 'Standards Track',
  createdDate: '2026-01-01',
  forkRelationships: [
    { forkName: 'Hegota', statusHistory: [{ status, call: null, date: null }], ...extra },
  ],
  tradeoffs: [],
} as unknown as EIP);

const PLANNING: InclusionStage[] = ['Scheduled for Inclusion', 'Proposed for Inclusion', 'Declined for Inclusion'];

describe('getTableEips', () => {
  it('orders by stage, then headliners, then number, and drops withdrawn EIPs', () => {
    const eips = [
      makeEip(5, 'Declined'),
      makeEip(4, 'Proposed'),
      makeEip(3, 'Scheduled'),
      makeEip(9, 'Scheduled', { isHeadliner: true }),
      makeEip(7, 'Withdrawn'),
    ];
    expect(getTableEips(eips, 'Hegota', 'Planning').map(e => e.id)).toEqual([9, 3, 4, 5]);
  });

  it('shows only Included and Declined for a live upgrade', () => {
    const eips = [makeEip(1, 'Included'), makeEip(2, 'Scheduled'), makeEip(3, 'Declined')];
    expect(getTableEips(eips, 'Hegota', 'Live').map(e => e.id)).toEqual([1, 3]);
  });
});

describe('getStageCounts', () => {
  it('counts in display order, skipping empty stages and withdrawn EIPs', () => {
    const eips = [makeEip(1, 'Declined'), makeEip(2, 'Scheduled'), makeEip(3, 'Scheduled'), makeEip(4, 'Withdrawn')];
    expect(getStageCounts(eips, 'Hegota', 'Planning')).toEqual([
      { label: 'Scheduled', param: 'sfi', count: 2 },
      { label: 'Declined', param: 'dfi', count: 1 },
    ]);
  });
});

describe('stage parameter', () => {
  it('defaults to every stage but Declined', () => {
    expect([...getDefaultStages(PLANNING)]).toEqual(['Scheduled for Inclusion', 'Proposed for Inclusion']);
    expect([...parseStageParam(null, PLANNING)]).toEqual(['Scheduled for Inclusion', 'Proposed for Inclusion']);
  });

  it('falls back to Declined when it is all there is', () => {
    expect([...getDefaultStages(['Declined for Inclusion'])]).toEqual(['Declined for Inclusion']);
  });

  it('round-trips a selection and omits the defaults', () => {
    const picked = parseStageParam('dfi,sfi', PLANNING);
    expect([...picked].sort()).toEqual(['Declined for Inclusion', 'Scheduled for Inclusion']);
    expect(serializeStageParam(picked, PLANNING)).toBe('sfi,dfi');
    expect(serializeStageParam(getDefaultStages(PLANNING), PLANNING)).toBeNull();
  });

  it('ignores unknown tokens and stages without EIPs', () => {
    expect([...parseStageParam('cfi,bogus', PLANNING)]).toEqual(['Scheduled for Inclusion', 'Proposed for Inclusion']);
  });

  it('keeps an explicitly empty selection', () => {
    expect(parseStageParam('', PLANNING).size).toBe(0);
    expect(serializeStageParam(new Set(), PLANNING)).toBe('');
  });
});

describe('getStageFromSectionHash', () => {
  it('maps a stage anchor to its stage', () => {
    expect(getStageFromSectionHash('#proposed-for-inclusion')).toBe('Proposed for Inclusion');
    expect(getStageFromSectionHash('#eip-7702')).toBeNull();
  });
});

describe('headliner candidates', () => {
  const candidate = (id: number, status: Status, isHeadliner = false, layer?: 'EL' | 'CL') => ({
    ...makeEip(id, status, { wasHeadlinerCandidate: true, isHeadliner }),
    layer,
  }) as EIP;

  it('names each outcome', () => {
    expect(getHeadlinerOutcome(candidate(1, 'Scheduled', true), 'Hegota', false)).toBe('selected');
    expect(getHeadlinerOutcome(candidate(2, 'Declined', true), 'Hegota', false)).toBe('selected-then-declined');
    expect(getHeadlinerOutcome(candidate(3, 'Withdrawn'), 'Hegota', false)).toBe('withdrawn');
    expect(getHeadlinerOutcome(candidate(4, 'Declined'), 'Hegota', false)).toBe('not-selected');
    expect(getHeadlinerOutcome(candidate(5, 'Proposed'), 'Hegota', true)).toBe('under-consideration');
  });

  it('lists selected candidates first, then by layer and number', () => {
    const eips = [
      candidate(9, 'Declined', false, 'CL'),
      candidate(8, 'Declined', false, 'EL'),
      candidate(7, 'Declined', true, 'CL'),
      candidate(6, 'Scheduled', true, 'CL'),
      makeEip(5, 'Scheduled'),
    ];
    expect(getHeadlinerCandidates(eips, 'Hegota', false).map(e => e.id)).toEqual([6, 7, 8, 9]);
  });
});
