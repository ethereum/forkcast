import { describe, expect, it } from 'vitest';
import { probeSeries, untrackedDevnets } from './devnet-discovery.mjs';

describe('untrackedDevnets', () => {
  it('lists every devnet of a running series that has no spec', () => {
    const networks = {
      'izar-devnet-0': { status: 'inactive' },
      'izar-devnet-1': { status: 'active' },
      'orb-devnet-3': { status: 'active' },
      'pectra-devnet-6': { status: 'inactive' },
      'heze-devnet-3': { status: 'active' },
      hoodi: { status: 'active' },
    };
    expect(untrackedDevnets(networks, ['orb-devnet-2'])).toEqual(['izar-devnet-0', 'izar-devnet-1']);
  });
});

describe('probeSeries', () => {
  const probe = (highest, tracked, published) => {
    const tried = [];
    const found = probeSeries('orb-devnet', highest, new Set(tracked), (id) => {
      tried.push(id);
      return published.includes(id);
    });
    return { tried, found };
  };

  it('looks past a skipped number, and stops after two misses', () => {
    const { tried, found } = probe(2, ['orb-devnet-1', 'orb-devnet-2'], ['orb-devnet-4']);
    expect(found).toEqual(['orb-devnet-4']);
    expect(tried).toEqual(['orb-devnet-3', 'orb-devnet-4', 'orb-devnet-5', 'orb-devnet-6']);
  });

  it('goes back for a skipped number published later', () => {
    const { found } = probe(4, ['orb-devnet-2', 'orb-devnet-4'], ['orb-devnet-3']);
    expect(found).toEqual(['orb-devnet-3']);
  });
});
