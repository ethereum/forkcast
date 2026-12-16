import { describe, expect, it } from 'vitest';
import { ledgerTargets } from './ledger-targets.mjs';

const networks = {
  'hegota-devnet-0': { status: 'active' },
  'pq-devnet-3': { status: 'inactive' },
  'pq-devnet-4': { status: 'inactive' },
  'frames-devnet-2': { status: 'inactive' },
};
const spec = (id, canceled = false) => ({ id, canceled });

describe('ledgerTargets', () => {
  it('includes a spec numbered beyond anything its series has deployed', () => {
    const targets = ledgerTargets({
      specs: [spec('hegota-devnet-0'), spec('hegota-devnet-1'), spec('pq-devnet-4'), spec('pq-devnet-5')],
      networks,
      ledgerIds: [],
    });
    expect(targets).toEqual(['hegota-devnet-1', 'pq-devnet-5']);
  });

  it('stops analysing a devnet whose status is anything but active', () => {
    const targets = ledgerTargets({
      specs: [spec('pq-devnet-0')],
      networks: { ...networks, 'pq-devnet-0': { status: 'unknown' } },
      ledgerIds: ['pq-devnet-0'],
    });
    expect(targets).toEqual([]);
  });

  it('keeps a devnet that already has a ledger until it is torn down', () => {
    const targets = ledgerTargets({
      specs: [spec('hegota-devnet-0'), spec('pq-devnet-4')],
      networks,
      ledgerIds: ['hegota-devnet-0', 'pq-devnet-4'],
    });
    expect(targets).toEqual(['hegota-devnet-0']);
  });

  it('leaves out a cancelled devnet, even one with a ledger', () => {
    const targets = ledgerTargets({
      specs: [spec('bogota-devnet-3', true)],
      networks,
      ledgerIds: ['bogota-devnet-3'],
    });
    expect(targets).toEqual([]);
  });

  it('reads a renamed series under its current name', () => {
    expect(
      ledgerTargets({ specs: [spec('bogota-devnet-2'), spec('bogota-devnet-4')], networks, ledgerIds: [] }),
    ).toEqual(['bogota-devnet-4']);
  });

  it('leaves a series the snapshot has never listed alone', () => {
    expect(ledgerTargets({ specs: [spec('daisugi-devnet-0')], networks, ledgerIds: [] })).toEqual([]);
  });
});
