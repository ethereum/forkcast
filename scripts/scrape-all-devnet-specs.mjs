#!/usr/bin/env node
/**
 * Re-scrape all known devnet specs from HackMD.
 * Reads existing JSON files in src/data/devnets/ to determine which IDs to scrape,
 * probes for the next devnets in each series, then looks for specs of any series
 * that is running but has none here. The first devnet of a series still being
 * planned has to be added by hand.
 * Tolerates 404s (not all devnets have HackMD specs).
 */

import { readdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { highestBySeries, probeSeries, untrackedDevnets } from './lib/devnet-discovery.mjs';
import { isFrozenSpec } from './lib/devnet-spec-pages.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEVNETS_DIR = join(__dirname, '..', 'src/data/devnets');
const SCRAPER = join(__dirname, 'scrape-devnet-spec.mjs');
const NETWORKS_URL =
  'https://ethpandaops-platform-production-cartographoor.ams3.digitaloceanspaces.com/networks.json';

function scrape(id, { quiet = false } = {}) {
  execFileSync('node', [SCRAPER, id], {
    stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
}

const files = readdirSync(DEVNETS_DIR).filter((f) => f.endsWith('.json'));
const ids = new Set(files.map((f) => f.replace('.json', '')).filter((id) => !isFrozenSpec(id)));

// --- Phase 1: scrape all known IDs ---
console.log(`Scraping ${ids.size} known devnet specs...\n`);

let succeeded = 0;
let failed = 0;

for (const id of ids) {
  try {
    scrape(id);
    succeeded++;
  } catch {
    console.warn(`  ⚠ Skipped ${id} (no HackMD spec found)\n`);
    failed++;
  }
}

// --- Phase 2: probe each series for the devnets that come next ---
const tryScrape = (id) => {
  console.log(`Probing for ${id}...`);
  try {
    scrape(id, { quiet: true });
    console.log(`  ✓ Discovered ${id}`);
    return true;
  } catch {
    return false;
  }
};

const found = [];
for (const [series, highest] of highestBySeries(ids)) {
  found.push(...probeSeries(series, highest, ids, tryScrape));
}

// --- Phase 3: take up series that are running but have no spec here yet ---
try {
  const res = await fetch(NETWORKS_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { networks } = await res.json();
  const started = untrackedDevnets(networks, ids).filter(tryScrape);
  found.push(...started);
  for (const [series, highest] of highestBySeries(started)) {
    found.push(...probeSeries(series, highest, new Set(started), tryScrape));
  }
} catch (error) {
  console.warn(`  ⚠ Could not check for new series: ${error.message}`);
}

console.log(
  `\nDone: ${succeeded} updated, ${failed} skipped, ${found.length} newly discovered`,
);
