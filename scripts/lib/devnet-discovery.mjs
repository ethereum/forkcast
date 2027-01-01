/** How a scrape finds devnets Forkcast has no spec for yet. */
import { renameDevnetSeries } from './devnet-renames.mjs';
import { isFrozenSpec } from './devnet-spec-pages.mjs';

/** How many numbers past the last one found to look, since a series can skip one. */
const LOOKAHEAD = 2;

const DEVNET_ID = /^(.+-devnet)-(\d+)$/;

/** The highest number of each series among these ids: "orb-devnet" → 2. */
export function highestBySeries(ids) {
  const highest = new Map();
  for (const id of ids) {
    const match = DEVNET_ID.exec(id);
    if (!match) continue;
    highest.set(match[1], Math.max(highest.get(match[1]) ?? -1, Number(match[2])));
  }
  return highest;
}

/**
 * The listed devnets of every series that is running now and has no spec here.
 * Finished series are left out: most predate the spec pages.
 */
export function untrackedDevnets(networks, trackedIds) {
  const tracked = highestBySeries(trackedIds);
  const listed = Object.entries(networks).map(([key, entry]) => ({
    id: renameDevnetSeries(key),
    status: entry.status,
  }));
  const running = highestBySeries(
    listed.filter(({ status }) => status === 'active').map(({ id }) => id),
  );
  return listed
    .map(({ id }) => id)
    .filter((id) => {
      const series = DEVNET_ID.exec(id)?.[1];
      return running.has(series) && !tracked.has(series) && !isFrozenSpec(id);
    });
}

/**
 * Look for a series' next devnets, and for the number just below `highest` if
 * it was skipped when the series moved on and has been filled in since.
 *
 * @param {(id: string) => boolean} tryScrape
 * @returns {string[]} The ids found.
 */
export function probeSeries(series, highest, trackedIds, tryScrape) {
  const found = [];
  const probe = (number) => {
    const hit = tryScrape(`${series}-${number}`);
    if (hit) found.push(`${series}-${number}`);
    return hit;
  };
  if (highest > 0 && !trackedIds.has(`${series}-${highest - 1}`)) probe(highest - 1);
  let last = highest;
  for (let number = highest + 1; number <= last + LOOKAHEAD; number++) {
    if (probe(number)) last = number;
  }
  return found;
}
