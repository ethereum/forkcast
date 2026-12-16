/**
 * Which devnets the ledger is kept up to date for: those still ahead of their
 * launch, and those the network snapshot lists as running. Nothing else is
 * analysed: once a devnet is torn down, or its status is anything but active
 * (the snapshot also says "unknown"), its ledger is left as it stands.
 *
 * A devnet counts as upcoming by the rule the networks index uses: it has a
 * spec, and its number is beyond the highest its series has ever deployed. A
 * series the network snapshot has never listed gives no way to tell a planned
 * devnet from a finished one, so its specs are left alone.
 */
import { renameDevnetSeries } from './devnet-renames.mjs';

const DEVNET_ID = /^(.+)-devnet-(\d+)$/;

/**
 * @param {{ specs: { id: string, canceled?: boolean }[], networks: Record<string, { status?: string }>, ledgerIds: string[] }} input
 * @returns {string[]} devnet ids, sorted
 */
export function ledgerTargets({ specs, networks, ledgerIds }) {
  // The snapshot can still list a renamed series under its old key.
  const status = new Map(
    Object.entries(networks).map(([key, entry]) => [renameDevnetSeries(key), entry.status]),
  );
  const highestDeployed = new Map();
  for (const id of status.keys()) {
    const match = DEVNET_ID.exec(id);
    if (!match) continue;
    highestDeployed.set(match[1], Math.max(highestDeployed.get(match[1]) ?? -1, Number(match[2])));
  }

  const cancelled = new Set(specs.filter((spec) => spec.canceled).map((spec) => spec.id));
  const upcoming = specs
    .filter((spec) => !spec.canceled)
    .map((spec) => spec.id)
    .filter((id) => {
      const match = DEVNET_ID.exec(id);
      return (
        match && highestDeployed.has(match[1]) && Number(match[2]) > highestDeployed.get(match[1])
      );
    });
  const running = ledgerIds.filter((id) => status.get(id) === 'active' && !cancelled.has(id));

  return [...new Set([...upcoming, ...running])].sort();
}
