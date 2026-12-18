import { describe, expect, it } from 'vitest';
import {
  getEipIdFromHash,
  getHeadlinerMark,
  getInclusionStageSortRank,
  getSpecificationUrl,
  getStageAbbreviation,
  getSummaryDescription,
  isPendingEip,
} from './eip';
import type { EIP } from '../types';

const makeEip = (overrides: Partial<EIP> = {}): EIP => ({
  id: 1,
  title: 'EIP-1: Example',
  status: 'Draft',
  description: 'Fallback description',
  author: 'Example Author',
  type: 'Standards Track',
  createdDate: '2026-01-01',
  forkRelationships: [],
  ...overrides,
});

describe('getSummaryDescription', () => {
  it('returns the EIP description', () => {
    const eip = makeEip({
      description: 'The EIP description',
      laymanDescription: 'Reader-friendly summary',
    });

    expect(getSummaryDescription(eip)).toBe('The EIP description');
  });
});

describe('pending EIP pull request', () => {
  it('uses the explicit pending pull request as the specification URL', () => {
    const eip = makeEip({
      pendingPullRequest: {
        number: 11726,
        url: 'https://github.com/ethereum/EIPs/pull/11726',
      },
    });

    expect(isPendingEip(eip)).toBe(true);
    expect(getSpecificationUrl(eip)).toBe(
      'https://github.com/ethereum/EIPs/pull/11726',
    );
  });

  it('keeps canonical EIP URLs separate from pending pull request state', () => {
    const eip = makeEip({ id: 8141, title: 'EIP-8141: Frame Transactions' });

    expect(isPendingEip(eip)).toBe(false);
    expect(getSpecificationUrl(eip)).toBe(
      'https://eips.ethereum.org/EIPS/eip-8141',
    );
  });
});

describe('inclusion stage labels', () => {
  it('uses shared labels and ordering for inclusion stages', () => {
    expect(getStageAbbreviation('Scheduled for Inclusion')).toBe('SFI');
    expect(getStageAbbreviation('Considered for Inclusion')).toBe('CFI');
    expect(getStageAbbreviation('Proposed for Inclusion')).toBe('PFI');
    expect(getStageAbbreviation('Included')).toBe('Included');
    expect(getInclusionStageSortRank('Scheduled for Inclusion')).toBeLessThan(
      getInclusionStageSortRank('Proposed for Inclusion')
    );
  });
});

describe('getEipIdFromHash', () => {
  it('parses EIP anchor hashes', () => {
    expect(getEipIdFromHash('#eip-8011')).toBe(8011);
  });

  it('ignores non-EIP hashes', () => {
    expect(getEipIdFromHash('#declined-for-inclusion')).toBeNull();
    expect(getEipIdFromHash('eip-8011')).toBeNull();
    expect(getEipIdFromHash('#eip-8011-extra')).toBeNull();
  });

  it('ignores unsafe EIP numbers', () => {
    expect(getEipIdFromHash('#eip-9007199254740993')).toBeNull();
  });
});

describe('getHeadlinerMark', () => {
  const headliner = (
    forkName: string,
    status: 'Scheduled' | 'Considered' | 'Included' | 'Declined' | 'Withdrawn',
    isHeadliner = true
  ) =>
    makeEip({
      forkRelationships: [
        { forkName, isHeadliner, statusHistory: [{ status, call: null, date: null }] },
      ],
    });

  it('returns null for a non-headliner', () => {
    expect(getHeadlinerMark(headliner('Hegota', 'Scheduled', false), 'Hegota')).toBeNull();
  });

  it('marks every headliner with a filled star outside Glamsterdam', () => {
    expect(getHeadlinerMark(headliner('Hegota', 'Considered'), 'Hegota')?.symbol).toBe('★');
  });

  it('keeps a selected headliner filled once it is included in Glamsterdam', () => {
    expect(getHeadlinerMark(headliner('Glamsterdam', 'Included'), 'Glamsterdam')).toEqual({
      symbol: '★',
      label: 'Selected headliner feature',
    });
  });

  it('labels a declined or withdrawn headliner in Glamsterdam as declined, not proposed', () => {
    for (const status of ['Declined', 'Withdrawn'] as const) {
      expect(getHeadlinerMark(headliner('Glamsterdam', status), 'Glamsterdam')).toEqual({
        symbol: '☆',
        label: 'Declined headliner feature',
      });
    }
  });

  it('distinguishes selected from proposed headliners in Glamsterdam', () => {
    expect(getHeadlinerMark(headliner('Glamsterdam', 'Scheduled'), 'Glamsterdam')?.symbol).toBe('★');
    expect(getHeadlinerMark(headliner('Glamsterdam', 'Considered'), 'Glamsterdam')?.symbol).toBe('☆');
  });
});
