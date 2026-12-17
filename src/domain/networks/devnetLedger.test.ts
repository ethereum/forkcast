import { describe, expect, it } from 'vitest';
import type { DevnetLedgerEntry } from '../../types/devnet-ledger';
import {
  currentState,
  devnetPhase,
  freshVerdictLines,
  entriesById,
  newestFirst,
  supersededBy,
  verdictGroups,
} from './devnetLedger';

const entry = (id: string, overrides: Partial<DevnetLedgerEntry> = {}): DevnetLedgerEntry => ({
  id,
  date: id.slice(0, 10),
  kind: 'scope',
  status: 'stated',
  claim: id,
  eips: [],
  supersedes: [],
  evidence: [],
  ...overrides,
});

const ids = (entries: DevnetLedgerEntry[]) => entries.map((e) => e.id);

describe('supersededBy', () => {
  it('maps each replaced entry to the one that replaced it', () => {
    const replaced = supersededBy([
      entry('2026-12-07-01'),
      entry('2026-12-07-02'),
      entry('2026-12-11-02', { supersedes: ['2026-12-07-01', '2026-12-07-02'] }),
    ]);
    expect(replaced.get('2026-12-07-01')?.id).toBe('2026-12-11-02');
    expect(replaced.get('2026-12-07-02')?.id).toBe('2026-12-11-02');
    expect(replaced.has('2026-12-11-02')).toBe(false);
  });

  it('points at the latest entry when several supersede the same one', () => {
    const replaced = supersededBy([
      entry('2026-12-14-01', { supersedes: ['2026-12-07-01'] }),
      entry('2026-12-07-01'),
      entry('2026-12-11-01', { supersedes: ['2026-12-07-01'] }),
    ]);
    expect(replaced.get('2026-12-07-01')?.id).toBe('2026-12-14-01');
  });
});

describe('newestFirst', () => {
  it('orders by date, then by position within the day', () => {
    const ordered = newestFirst([
      entry('2026-12-07-01'),
      entry('2026-12-11-02'),
      entry('2026-12-07-02'),
    ]);
    expect(ids(ordered)).toEqual(['2026-12-11-02', '2026-12-07-02', '2026-12-07-01']);
  });
});

describe('currentState', () => {
  const state = currentState([
    entry('2026-12-07-01', { claim: 'EIP-8298 in scope' }),
    entry('2026-12-07-02', { kind: 'timeline', claim: 'targeting Friday' }),
    entry('2026-12-07-03', { status: 'proposed', claim: 'withdraw EIP-8483' }),
    entry('2026-12-09-01', { claim: 'EIP-7851 replaces EIP-8298', supersedes: ['2026-12-07-01'] }),
    entry('2026-12-09-02', { kind: 'open_question', claim: 'SSZ frames?' }),
    entry('2026-12-10-01', { kind: 'blocker', claim: 'leanSPHINCS params' }),
    entry('2026-12-10-02', {
      kind: 'deferral',
      claim: 'SSZ deferred to devnet-1',
      supersedes: ['2026-12-09-02'],
    }),
    entry('2026-12-10-03', { kind: 'deferral', status: 'proposed', claim: 'defer EIP-8151 gas' }),
    entry('2026-12-14-01', {
      kind: 'timeline',
      status: 'happened',
      claim: 'launched',
      supersedes: ['2026-12-07-02', '2026-12-10-01'],
    }),
  ]);

  it('leaves out everything a later entry made out of date', () => {
    expect(ids(state.scope)).toEqual(['2026-12-09-01']);
    expect(ids(state.timeline)).toEqual(['2026-12-14-01']);
  });

  it('lists what was pushed to a later devnet on its own', () => {
    expect(ids(state.deferred)).toEqual(['2026-12-10-02']);
  });

  it('keeps an unadopted proposal open, whatever it is about', () => {
    expect(ids(state.open)).toEqual(['2026-12-10-03', '2026-12-07-03']);
  });

  it('follows the recorded standing set when the ledger has one', () => {
    const entries = [entry('2026-10-19-01', { status: 'proposed' }), entry('2026-12-14-01')];
    expect(ids(currentState(entries).open)).toEqual(['2026-10-19-01']);
    expect(ids(currentState(entries, ['2026-12-14-01']).open)).toEqual([]);
    expect(ids(currentState(entries, ['2026-12-14-01']).scope)).toEqual(['2026-12-14-01']);
  });

  it('lists a live blocker or question as open', () => {
    const open = currentState([
      entry('2026-12-09-02', { kind: 'open_question' }),
      entry('2026-12-10-01', { kind: 'blocker' }),
    ]).open;
    expect(ids(open)).toEqual(['2026-12-10-01', '2026-12-09-02']);
  });
});

describe('entriesById', () => {
  it('returns the cited entries in citation order, skipping unknown ids', () => {
    const entries = [entry('2026-12-07-01'), entry('2026-12-11-02')];
    expect(ids(entriesById(entries, ['2026-12-11-02', 'missing', '2026-12-07-01']))).toEqual([
      '2026-12-11-02',
      '2026-12-07-01',
    ]);
  });
});

describe('devnetPhase', () => {
  const now = Date.UTC(2026, 11, 16);
  const launched = Date.UTC(2026, 11, 14) / 1000;
  const planned = Date.UTC(2026, 11, 18) / 1000;

  it('is upcoming until the devnet is listed or its genesis has passed', () => {
    expect(devnetPhase({ networkStatus: undefined, genesisTime: undefined, now })).toBe('upcoming');
    expect(devnetPhase({ networkStatus: 'unknown', genesisTime: planned, now })).toBe('upcoming');
  });

  it('is live once the network is active or genesis has passed', () => {
    expect(devnetPhase({ networkStatus: 'active', genesisTime: undefined, now })).toBe('live');
    expect(devnetPhase({ networkStatus: undefined, genesisTime: launched, now })).toBe('live');
  });

  it('is ended once the network is torn down, whatever its genesis', () => {
    expect(devnetPhase({ networkStatus: 'inactive', genesisTime: launched, now })).toBe('ended');
  });
});

describe('verdictGroups', () => {
  it('gathers items under their labels in the order written', () => {
    const groups = verdictGroups([
      { label: 'timeline', text: 'Friday', entries: ['a'] },
      { label: 'scope', text: 'EIP-8141', entries: ['a'] },
      { label: 'scope', text: 'EIP-8483', entries: ['b'] },
    ]);
    expect(groups.map((g) => [g.label, g.items.map((i) => i.text)])).toEqual([
      ['timeline', ['Friday']],
      ['scope', ['EIP-8141', 'EIP-8483']],
    ]);
  });
});

describe('freshVerdictLines', () => {
  const evidence = (source: 'call' | 'spec' | 'discord', createdAt: string) => ({
    source,
    author: 'x',
    createdAt,
    where: 'x',
    quote: 'x',
    url: 'x',
  });
  const entry = (id: string, ...items: ReturnType<typeof evidence>[]) => ({
    id,
    date: items[0].createdAt.slice(0, 10),
    kind: 'scope' as const,
    status: 'stated' as const,
    claim: id,
    eips: [],
    supersedes: [],
    evidence: items,
  });
  const entries = [
    entry('old-discord', evidence('discord', '2026-12-16T11:00:00Z')),
    entry('new-discord', evidence('discord', '2026-12-17T18:00:00Z')),
    entry('same-day-call', evidence('call', '2026-12-17')),
    entry('next-day-call', evidence('call', '2026-12-18')),
    entry('new-spec', evidence('spec', '2026-12-18')),
  ];
  const line = (id: string) => ({ label: 'open' as const, text: id, entries: [id] });
  const after = '2026-12-17T15:55:33Z';

  it('keeps items resting on Discord after the edit, or a call on or after its day', () => {
    const lines = entries.map((e) => line(e.id));
    expect(freshVerdictLines(lines, entries, after).map((l) => l.text)).toEqual([
      'new-discord',
      'same-day-call',
      'next-day-call',
    ]);
  });

  it('keeps an item when any one of its entries is fresh', () => {
    const mixed = { label: 'scope' as const, text: 'mixed', entries: ['old-discord', 'new-discord'] };
    expect(freshVerdictLines([mixed], entries, after)).toEqual([mixed]);
  });
});
