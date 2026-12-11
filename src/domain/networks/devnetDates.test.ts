import { describe, expect, it } from 'vitest';
import type { NetworkEntry } from '../../types/networks';
import { getDevnetDate, parseDevnetLaunchDate } from './devnetDates';

describe('parseDevnetLaunchDate', () => {
  it('reads a day-first dotted date', () => {
    expect(parseDevnetLaunchDate(['pq-devnet-2 target launch date: 08.12.2026'])).toBe('2026-12-08');
  });

  it('reads an ISO date from a "Launch target" line', () => {
    expect(parseDevnetLaunchDate(['Scope notes', '**Launch target: Friday 2026-12-11** (ACDT #106)'])).toBe('2026-12-11');
  });

  it('reads a plain "launch date" line', () => {
    expect(parseDevnetLaunchDate(['pq-devnet-0 launch date: 23.11.2026'])).toBe('2026-11-23');
  });

  it('returns undefined for TBD or no launch line', () => {
    expect(parseDevnetLaunchDate(['pq-devnet-3 target launch date: TBD'])).toBeUndefined();
    expect(parseDevnetLaunchDate(['**Scope.** Single-layer XMSS'])).toBeUndefined();
  });
});

describe('getDevnetDate', () => {
  const target = { announcements: ['**Launch target: Friday 2026-12-11**'] };
  const network = (status: string, genesisTime?: number) =>
    ({ status, genesisConfig: { genesisTime } }) as unknown as NetworkEntry;

  it('prefers the genesis of an active network over the spec target', () => {
    expect(getDevnetDate('x', target, { network: network('active', 1796896800), today: '2026-12-01' })).toEqual({
      kind: 'active',
      date: '2026-12-10',
    });
  });

  it('ignores the genesis of a network that is no longer active', () => {
    expect(getDevnetDate('x', target, { network: network('inactive', 1796896800), today: '2026-12-01' })).toEqual({
      kind: 'target',
      date: '2026-12-11',
    });
  });

  it('shows a target up to and including its day, and drops it once passed', () => {
    expect(getDevnetDate('x', target, { network: null, today: '2026-12-11' })?.kind).toBe('target');
    expect(getDevnetDate('x', target, { network: null, today: '2026-12-12' })).toBeUndefined();
  });

  it('returns undefined with neither', () => {
    expect(getDevnetDate('x', undefined, { network: null, today: '2026-12-01' })).toBeUndefined();
  });
});
