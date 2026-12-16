import { describe, expect, it } from 'vitest';
import type { NetworkEntry } from '../../types/networks';
import { currentDevnets, forkGroupOf, pastDevnets, type IndexSpec } from './networksIndex';

const network = (status: NetworkEntry['status'], extra: Partial<NetworkEntry> = {}) =>
  ({ status, ...extra }) as NetworkEntry;

const genesis = (iso: string) => Date.parse(`${iso}T11:00:00Z`) / 1000;

const networks: Record<string, NetworkEntry> = {
  mainnet: network('active'),
  'hegota-devnet-0': network('active', {
    genesisConfig: { genesisTime: genesis('2026-12-14') } as NetworkEntry['genesisConfig'],
    serviceUrls: { dora: 'https://dora.example', jsonRpc: 'https://rpc.example' },
  }),
  'glamsterdam-devnet-8': network('active'),
  'glamsterdam-devnet-11': network('inactive'),
  'pq-devnet-4': network('inactive'),
  'glamsterdam-msf-1': network('inactive'),
};

const specs: IndexSpec[] = [
  { id: 'hegota-devnet-0', sourceUrl: 'https://spec/0', announcements: [] },
  { id: 'hegota-devnet-1', sourceUrl: 'https://spec/1', announcements: ['Launch target: Friday 2026-12-18'] },
  { id: 'pq-devnet-5', sourceUrl: 'https://spec/pq5', announcements: ['target launch date: TBD'] },
  { id: 'glamsterdam-devnet-7', sourceUrl: 'https://spec/g7', announcements: [], genesisTime: genesis('2026-07-30') },
  { id: 'daisugi-devnet-0', sourceUrl: 'https://spec/d0', announcements: [] },
];

describe('forkGroupOf', () => {
  it('puts a headliner series with its fork and the rest under Other', () => {
    expect(forkGroupOf('heze')).toBe('Hegotá');
    expect(forkGroupOf('bal')).toBe('Glamsterdam');
    expect(forkGroupOf('pq')).toBe('Other');
  });
});

describe('currentDevnets', () => {
  const rows = currentDevnets({
    networks,
    specs,
    publicDevnets: new Set(['glamsterdam-devnet-8']),
    today: '2026-12-16',
  });

  it('lists running devnets, then planned ones, leaving public testnets out', () => {
    expect(rows.map((r) => [r.id, r.status, r.date])).toEqual([
      ['hegota-devnet-0', 'live', '2026-12-14'],
      ['hegota-devnet-1', 'upcoming', '2026-12-18'],
      ['pq-devnet-5', 'upcoming', null],
    ]);
  });

  it('carries the quick links each devnet has', () => {
    expect(rows[0].links).toEqual({
      dora: 'https://dora.example',
      rpc: 'https://rpc.example',
      spec: 'https://spec/0',
    });
    expect(rows[1].links).toEqual({ dora: undefined, rpc: undefined, spec: 'https://spec/1' });
  });

  it('drops a target date that has passed', () => {
    const late = currentDevnets({ networks, specs, publicDevnets: new Set(), today: '2026-12-20' });
    expect(late.find((r) => r.id === 'hegota-devnet-1')?.date).toBeNull();
  });

  it('leaves a series the snapshot has never listed to the archive', () => {
    expect(rows.some((r) => r.id === 'daisugi-devnet-0')).toBe(false);
  });
});

describe('pastDevnets', () => {
  const groups = pastDevnets({
    networks,
    specs,
    exclude: new Set(['hegota-devnet-0', 'hegota-devnet-1', 'pq-devnet-5', 'glamsterdam-devnet-8']),
  });

  it('groups what is left by fork and series, newest first, devnets before shadow forks', () => {
    expect(groups.map((g) => [g.label, g.count])).toEqual([
      ['Glamsterdam', 3],
      ['Other', 2],
    ]);
    expect(groups[0].series).toEqual([
      {
        series: 'glamsterdam',
        devnets: [
          { id: 'glamsterdam-devnet-11', date: null },
          { id: 'glamsterdam-devnet-7', date: '2026-07-30' },
          { id: 'glamsterdam-msf-1', date: null },
        ],
      },
    ]);
    expect(groups[1].series.map((s) => s.series)).toEqual(['daisugi', 'pq']);
  });
});
