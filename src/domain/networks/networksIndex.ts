import type { NetworkEntry } from '../../types/networks';
import { parseDevnetLaunchDate } from './devnetDates';
import { parseNetworkKey, shadowForkLabel } from './networkKeys';

/**
 * The forks devnet series are grouped under, in display order. A headliner's
 * feature series (heze for FOCIL, bogota for Frame Transactions) sits with its
 * fork, since its devnets are how that fork's payload gets tested. A series no
 * fork claims falls under "Other".
 */
export const FORK_GROUPS: readonly { label: string; series: readonly string[] }[] = [
  { label: 'Bogotá', series: ['bogota'] },
  { label: 'Heze', series: ['hegota', 'heze'] },
  { label: 'Glamsterdam', series: ['glamsterdam', 'bal', 'epbs'] },
  { label: 'Fusaka', series: ['fusaka', 'peerdas', 'eof', 'berlinterop'] },
  { label: 'Pectra', series: ['pectra', 'mekong'] },
  { label: 'Dencun', series: ['dencun'] },
];

export const OTHER_GROUP = 'Other';

/** The fork a devnet series is grouped under. */
export function forkGroupOf(series: string): string {
  return FORK_GROUPS.find((group) => group.series.includes(series))?.label ?? OTHER_GROUP;
}

/** What the index needs from a scraped devnet spec. */
export interface IndexSpec {
  id: string;
  sourceUrl?: string;
  announcements: readonly string[];
  genesisTime?: number;
}

export interface CurrentDevnet {
  id: string;
  series: string;
  group: string;
  status: 'live' | 'upcoming';
  /** Launch date when live; target date when upcoming and the spec names one. YYYY-MM-DD. */
  date: string | null;
  /** "Mainnet shadow fork" and the like, for a network that is not a devnet proper. */
  shadowFork: string | null;
  links: { dora?: string; rpc?: string; spec?: string };
}

const isoFromUnix = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);

/** The highest devnet number the snapshot has ever listed for each series, running or not. */
function highestDeployed(networks: Record<string, NetworkEntry>): Map<string, number> {
  const highest = new Map<string, number>();
  for (const key of Object.keys(networks)) {
    const parsed = parseNetworkKey(key);
    if (!parsed || parsed.kind !== 'devnet') continue;
    highest.set(parsed.categoryKey, Math.max(highest.get(parsed.categoryKey) ?? -1, parsed.version));
  }
  return highest;
}

/**
 * The devnets running now and those planned next, live first (newest launch
 * first), then upcoming (soonest target first, undated last).
 *
 * A network is running when the snapshot lists it as active. A devnet is
 * upcoming when it has a spec and its number is beyond any its series has
 * deployed; a series the snapshot has never listed gives no way to tell
 * planned from finished, so its specs are left to the archive. Devnets run as
 * public testnets (`publicDevnets`) are listed with the public networks instead.
 */
export function currentDevnets({
  networks,
  specs,
  publicDevnets,
  today,
}: {
  networks: Record<string, NetworkEntry>;
  specs: readonly IndexSpec[];
  publicDevnets: ReadonlySet<string>;
  today: string;
}): CurrentDevnet[] {
  const specById = new Map(specs.map((spec) => [spec.id, spec]));
  const row = (id: string, series: string, status: CurrentDevnet['status'], date: string | null) => {
    const entry = networks[id];
    return {
      id,
      series,
      group: forkGroupOf(series),
      status,
      date,
      shadowFork: shadowForkLabel(id),
      links: {
        dora: entry?.serviceUrls?.dora,
        rpc: entry?.serviceUrls?.jsonRpc,
        spec: specById.get(id)?.sourceUrl,
      },
    };
  };

  const live: CurrentDevnet[] = [];
  for (const [id, entry] of Object.entries(networks)) {
    const parsed = parseNetworkKey(id);
    if (!parsed || entry.status !== 'active' || publicDevnets.has(id)) continue;
    const genesis = entry.genesisConfig?.genesisTime ?? specById.get(id)?.genesisTime;
    live.push(row(id, parsed.categoryKey, 'live', genesis ? isoFromUnix(genesis) : null));
  }

  const deployed = highestDeployed(networks);
  const upcoming: CurrentDevnet[] = [];
  for (const spec of specs) {
    const parsed = parseNetworkKey(spec.id);
    if (!parsed || parsed.kind !== 'devnet' || !deployed.has(parsed.categoryKey)) continue;
    if (parsed.version <= (deployed.get(parsed.categoryKey) ?? -1)) continue;
    const target = parseDevnetLaunchDate(spec.announcements);
    upcoming.push(row(spec.id, parsed.categoryKey, 'upcoming', target && target >= today ? target : null));
  }

  live.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  upcoming.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  return [...live, ...upcoming];
}

export interface ArchivedDevnet {
  id: string;
  /** When it launched, YYYY-MM-DD, where that is known. */
  date: string | null;
}

export interface ArchiveSeries {
  series: string;
  /** Newest first. */
  devnets: ArchivedDevnet[];
}

export interface ArchiveGroup {
  label: string;
  count: number;
  series: ArchiveSeries[];
}

/**
 * Every devnet with a page that is not running or upcoming, grouped by fork
 * and series, newest first. A devnet has a page if the snapshot has ever
 * listed it or Forkcast holds its spec.
 */
export function pastDevnets({
  networks,
  specs,
  exclude,
}: {
  networks: Record<string, NetworkEntry>;
  specs: readonly IndexSpec[];
  exclude: ReadonlySet<string>;
}): ArchiveGroup[] {
  const genesisById = new Map(
    specs.filter((spec) => spec.genesisTime).map((spec) => [spec.id, spec.genesisTime as number]),
  );
  const bySeries = new Map<string, { id: string; version: number; kind: string }[]>();
  for (const id of new Set([...Object.keys(networks), ...specs.map((spec) => spec.id)])) {
    const parsed = parseNetworkKey(id);
    if (!parsed || exclude.has(id)) continue;
    bySeries.set(parsed.categoryKey, [
      ...(bySeries.get(parsed.categoryKey) ?? []),
      { id, version: parsed.version, kind: parsed.kind },
    ]);
  }

  const groups = [...FORK_GROUPS.map((group) => group.label), OTHER_GROUP].map((label) => {
    const series = [...bySeries.keys()]
      .filter((key) => forkGroupOf(key) === label)
      .sort((a, b) => {
        // Within a fork the fork's own series leads, then its feature series in listed order.
        const order = FORK_GROUPS.find((group) => group.label === label)?.series ?? [];
        const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
        return rank(a) - rank(b) || a.localeCompare(b);
      })
      .map((key) => ({
        series: key,
        devnets: (bySeries.get(key) ?? [])
          // Devnets before shadow forks, each newest first.
          .sort((a, b) => Number(a.kind !== 'devnet') - Number(b.kind !== 'devnet') || b.version - a.version)
          .map(({ id }) => {
            const genesis = genesisById.get(id);
            return { id, date: genesis ? isoFromUnix(genesis) : null };
          }),
      }));
    return { label, series, count: series.reduce((sum, s) => sum + s.devnets.length, 0) };
  });
  return groups.filter((group) => group.count > 0);
}
