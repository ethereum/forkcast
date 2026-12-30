import { describe, expect, it } from 'vitest';
import { bpoUpgrades, historicalForks, networkUpgrades, softForks } from '../../data/upgrades';
import { eipsData } from '../../data/eips';
import { chunkRows, getForkStops, getIncludedEips, getUpcomingStops } from './forkStops';

describe('getForkStops', () => {
  const ids = getForkStops(Date.UTC(2026, 11, 30)).map(s => s.id);

  it('has every fork exactly once', () => {
    const expected = [...historicalForks, ...networkUpgrades, ...bpoUpgrades, ...softForks].map(u => u.id);
    expect([...ids].sort()).toEqual(expected.sort());
  });

  it('runs from Frontier through the pre-Merge forks to The Merge', () => {
    expect(ids[0]).toBe('frontier');
    expect(ids.slice(0, historicalForks.length)).toEqual(historicalForks.map(f => f.id));
    expect(ids[historicalForks.length]).toBe('the-merge');
  });

  it('slots the smaller forks in by date and leaves undated upgrades last, in data order', () => {
    expect(ids.slice(ids.indexOf('fusaka'), ids.indexOf('fusaka') + 5)).toEqual([
      'fusaka',
      'bpo1',
      'bpo2',
      'slashing-pause',
      'glamsterdam',
    ]);
    expect(ids.indexOf('heze')).toBeLessThan(ids.indexOf('izar'));
    expect(ids.indexOf('izar')).toBeLessThan(ids.indexOf('bogota'));
  });
});

describe('getUpcomingStops', () => {
  const idsAt = (iso: string) => getUpcomingStops(Date.parse(iso)).map(s => s.id);

  it('starts at the latest live upgrade and skips the smaller forks already live', () => {
    const live = networkUpgrades.filter(u => u.status === 'Live').at(-1)!.id;
    const pending = networkUpgrades.filter(u => u.status !== 'Live').map(u => u.id);
    expect(idsAt('2027-01-07T06:26:59Z')).toEqual([live, 'slashing-pause', ...pending]);
    expect(idsAt('2027-01-07T06:27:00Z')).toEqual([live, ...pending]);
  });
});

describe('soft fork status', () => {
  const statusAt = (iso: string) => getForkStops(Date.parse(iso)).find(s => s.id === 'slashing-pause')!.status;

  it('goes live at its activation time', () => {
    expect(statusAt('2027-01-07T06:26:59Z')).toBe('Upcoming');
    expect(statusAt('2027-01-07T06:27:00Z')).toBe('Live');
  });
});

describe('getIncludedEips', () => {
  it('only names EIPs that have a page to link to', () => {
    const known = new Set(eipsData.map(e => e.id));
    expect(getForkStops(0).flatMap(getIncludedEips).filter(id => !known.has(id))).toEqual([]);
  });
});

describe('chunkRows', () => {
  it('fills rows from the start and leaves the last one short', () => {
    expect(chunkRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
