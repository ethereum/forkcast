import type {
  DevnetLedgerEntry,
  DevnetVerdictLabel,
  DevnetVerdictLine,
} from '../../types/devnet-ledger';

/** Maps an entry's id to the latest entry that made it out of date. */
export function supersededBy(entries: readonly DevnetLedgerEntry[]): Map<string, DevnetLedgerEntry> {
  const replaced = new Map<string, DevnetLedgerEntry>();
  for (const entry of [...entries].sort((a, b) => a.id.localeCompare(b.id))) {
    for (const id of entry.supersedes) replaced.set(id, entry);
  }
  return replaced;
}

/** Newest first; entries on the same day keep the order they were recorded in, reversed. */
export function newestFirst(entries: readonly DevnetLedgerEntry[]): DevnetLedgerEntry[] {
  return [...entries].sort((a, b) => b.id.localeCompare(a.id));
}

export interface DevnetLedgerState {
  /** What has been reported as decided or planned for the devnet's contents. */
  scope: DevnetLedgerEntry[];
  /** Dates and events reported as planned or having occurred. */
  timeline: DevnetLedgerEntry[];
  /** What was reported as pushed out of this devnet to a later devnet, call or date. */
  deferred: DevnetLedgerEntry[];
  /** Everything not settled: open questions, blockers, and unadopted proposals. */
  open: DevnetLedgerEntry[];
}

/**
 * Where the devnet stands: the standing entries, newest first, split by
 * whether they report something as settled. A proposal counts as open whatever
 * it is about, since one person suggesting a scope change or a deferral is not
 * yet either.
 *
 * `standing` is the set the ledger recorded when its verdict was written, so
 * the list agrees with the verdict above it. Without one, every entry nothing
 * has superseded counts.
 */
export function currentState(
  entries: readonly DevnetLedgerEntry[],
  standing?: readonly string[],
): DevnetLedgerState {
  const replaced = supersededBy(entries);
  const keep = standing ? new Set(standing) : null;
  const live = newestFirst(entries).filter((entry) =>
    keep ? keep.has(entry.id) : !replaced.has(entry.id),
  );
  const settled = (entry: DevnetLedgerEntry) =>
    entry.status !== 'proposed' &&
    (entry.kind === 'scope' || entry.kind === 'timeline' || entry.kind === 'deferral');

  return {
    scope: live.filter((entry) => settled(entry) && entry.kind === 'scope'),
    timeline: live.filter((entry) => settled(entry) && entry.kind === 'timeline'),
    deferred: live.filter((entry) => settled(entry) && entry.kind === 'deferral'),
    open: live.filter((entry) => !settled(entry)),
  };
}

/** The entries a verdict line rests on, in the order it cites them. */
export function entriesById(
  entries: readonly DevnetLedgerEntry[],
  ids: readonly string[],
): DevnetLedgerEntry[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Verdict items gathered under their labels, keeping the order they were written in. */
export function verdictGroups(
  lines: readonly DevnetVerdictLine[],
): { label: DevnetVerdictLabel; items: DevnetVerdictLine[] }[] {
  const groups = new Map<DevnetVerdictLabel, DevnetVerdictLine[]>();
  for (const line of lines) {
    groups.set(line.label, [...(groups.get(line.label) ?? []), line]);
  }
  return [...groups].map(([label, items]) => ({ label, items }));
}

export type DevnetPhase = 'upcoming' | 'live' | 'ended';

/**
 * Where a devnet is in its life. Until launch the ledger is the only place its
 * scope and dates are gathered; once it runs, its spec is the final word and
 * the ledger is only the record of how that was reached.
 *
 * `genesisTime` is in unix seconds. A devnet the network snapshot has never
 * listed and whose spec carries no genesis time reads as upcoming.
 */
export function devnetPhase({
  networkStatus,
  genesisTime,
  now,
}: {
  networkStatus: 'active' | 'inactive' | 'unknown' | undefined;
  genesisTime: number | undefined;
  now: number;
}): DevnetPhase {
  if (networkStatus === 'inactive') return 'ended';
  if (networkStatus === 'active') return 'live';
  return genesisTime !== undefined && genesisTime * 1000 <= now ? 'live' : 'upcoming';
}

/**
 * The verdict items that rest on something said in a call or on Discord after
 * `after`, the spec's last edit. The spec is the reference for its devnet, so the
 * ledger adds to it only what is newer. A Discord message is compared to the
 * minute; a call carries only its date, so a call on the day the spec was edited
 * counts as newer, since the edit may have come before it.
 */
export function freshVerdictLines(
  lines: readonly DevnetVerdictLine[],
  entries: readonly DevnetLedgerEntry[],
  after: string,
): DevnetVerdictLine[] {
  const cutoff = Date.parse(after);
  const cutoffDay = after.slice(0, 10);
  const newer = (item: DevnetLedgerEntry['evidence'][number]) => {
    if (item.source === 'spec') return false;
    if (item.source === 'call') return item.createdAt.slice(0, 10) >= cutoffDay;
    return Date.parse(item.createdAt) > cutoff;
  };
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const fresh = (id: string) => byId.get(id)?.evidence.some(newer) ?? false;
  return lines.filter((line) => line.entries.some(fresh));
}
