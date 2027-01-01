#!/usr/bin/env node
/**
 * Scrape a devnet spec from HackMD and output structured JSON.
 * Usage: node scripts/scrape-devnet-spec.mjs bal-devnet-3
 */

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import {
  legacyDevnetId,
  renameDevnetSeries,
  renameDevnetSeriesDeep,
} from './lib/devnet-renames.mjs';
import { keepTimestampIfUnchanged } from './lib/stable-timestamp.mjs';
import { parseGoals } from './lib/devnet-goals.mjs';
import {
  componentTableEips,
  eipTableDetails,
  parseSpecSections,
  scopeTableEips,
  withoutSummaryTables,
} from './lib/devnet-spec-sections.mjs';
import { devnetOnPage, isFrozenSpec, isOtherDevnetsSpec, specSlugs } from './lib/devnet-spec-pages.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUTPUT_DIR = join(ROOT, 'src/data/devnets');
// The whole page as typed blocks, one file per devnet so a page loads only its own.
const SECTIONS_DIR = join(ROOT, 'src/data/devnet-spec-sections');

const rawId = process.argv[2];
if (!rawId) {
  console.error('Usage: node scripts/scrape-devnet-spec.mjs <devnet-id>');
  process.exit(1);
}
// A renamed series is scraped under its current name whichever name is passed, so
// the HackMD slug, the written filename and the spec's own id can never disagree.
const id = renameDevnetSeries(rawId);
if (id !== rawId) {
  console.log(`${rawId} is now ${id}`);
}
if (!/^[a-z0-9-]+$/.test(id)) {
  console.error(`Invalid devnet id: ${id}`);
  process.exit(1);
}
if (isFrozenSpec(id)) {
  console.error(`${id} has finished and its stored spec is final; see lib/devnet-spec-pages.mjs`);
  process.exit(1);
}

const NETWORKS_URL =
  'https://ethpandaops-platform-production-cartographoor.ams3.digitaloceanspaces.com/networks.json';

/**
 * Whether a page holds a spec. A page someone reserved but has not written is
 * not one: turning it down keeps it out of the data, and stops the series probe
 * in scrape-all-devnet-specs.mjs from counting it as a discovered devnet.
 */
const isWritten = (md) =>
  parseSameSpecAs(md) !== null ||
  parseSpecSections(md).some(
    (section) => section.heading !== '' || section.blocks.some((block) => block.type !== 'prose'),
  );

/**
 * The spec's markdown from the first of its pages that has it, and when it was last edited: HackMD sends the note's own
 * edit time as Last-Modified, which does not move on a re-fetch.
 */
async function fetchMarkdown() {
  const problems = [];
  for (const slug of specSlugs(id)) {
    const sourceUrl = `https://notes.ethereum.org/@ethpandaops/${slug}`;
    const downloadUrl = `${sourceUrl}/download`;
    console.log(`Fetching ${downloadUrl}`);
    const res = await fetch(downloadUrl);
    if (res.status === 404) {
      problems.push(`HTTP 404 fetching ${downloadUrl}`);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${downloadUrl}`);
    const md = await res.text();
    if (!isWritten(md)) {
      problems.push(`${sourceUrl} has no content yet`);
      continue;
    }
    const eipNumbers = parseEips(md, parseSpecSections(md)).map((eip) => eip.number);
    if (isOtherDevnetsSpec(id, slug, eipNumbers)) {
      problems.push(`${sourceUrl} describes another devnet`);
      continue;
    }
    const modified = Date.parse(res.headers.get('last-modified') ?? '');
    return {
      md,
      sourceUrl,
      // A page under another devnet's name is headed with that name.
      title: slug === id ? null : id,
      editedAt: Number.isNaN(modified) ? null : new Date(modified).toISOString(),
    };
  }
  throw new Error(`${id}: ${problems.join('; ')}`);
}

/**
 * Fetch genesis time (unix seconds) from the cartographoor networks.json. A
 * renamed devnet is also looked up under its pre-rename key, which is what
 * cartographoor still publishes it as.
 */
async function fetchGenesisTime() {
  try {
    const res = await fetch(NETWORKS_URL);
    if (!res.ok) return null;
    const data = await res.json();
    const legacyId = legacyDevnetId(id);
    const entry = data.networks?.[id] ?? (legacyId ? data.networks?.[legacyId] : null);
    return entry?.genesisConfig?.genesisTime ?? null;
  } catch {
    return null;
  }
}

function parseTitle(md) {
  const match = md.match(/^# (.+)$/m);
  return match ? match[1].trim().replace(/\s+spec$/i, '') : id;
}

function parseAnnouncements(md) {
  const announcements = [];
  const infoBlockRegex = /:::(?:info|success|warning)\n([\s\S]*?):::/g;
  let match;
  while ((match = infoBlockRegex.exec(md)) !== null) {
    let text = match[1].trim();
    // Strip leading emoji shortcodes like :mega:, :exclamation:, etc.
    text = text.replace(/^:[a-z_]+:\s*/i, '');
    // Strip leading unicode emoji (❗, 📢, ✅, etc.)
    // eslint-disable-next-line no-misleading-character-class -- range deliberately spans variation selectors
    text = text.replace(/^[\u{2000}-\u{3300}\u{FE00}-\u{FEFF}\u{1F000}-\u{1FFFF}]\s*/u, '');
    if (text) announcements.push(text);
  }
  return announcements;
}

function parseStatusCell(text) {
  const t = text.trim();
  if (t.includes(':up:') || t.includes('🆙')) return 'updated';
  if ((t.includes(':new:') || t.includes('🆕')) && /optional/i.test(t))
    return 'new_optional';
  if (t.includes(':new:') || t.includes('🆕')) return 'new';
  if (/^optional$/i.test(t)) return 'optional';
  if (t.includes(':exclamation:') || t.includes('❗')) {
    if (/required/i.test(t)) return 'required';
  }
  return null;
}

const cleanEipTitle = (title) =>
  title
    .trim()
    .replace(/\s*:[a-z_]+:\s*/gi, ' ')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function parseEipTable(md) {
  // Find the EIP list table - look for rows with [EIP-NNNN](url)
  // Supports two layouts:
  //   A) | [EIP-NNNN](url) | title | status |        (shortcodes after title)
  //   A') | [EIP-NNNN](url) [`spec@commit`](url) | title | status |  (extra link column after EIP link)
  //   B) | status_emoji | [EIP-NNNN](url) | title |  (emoji before EIP link)
  const eips = [];
  const rowRegex =
    /\|([^[\n]*?)\[EIP-(\d+)\]\((https?:\/\/[^\s)]+)\)([^|\n]*)\s*\|\s*([^|\n]+)[^\S\n]*(?:\|[^\S\n]*([^|\n]*))?/g;
  let match;
  while ((match = rowRegex.exec(md)) !== null) {
    const [, preEip, numberStr, url, , title, postTitle] = match;
    const status = parseStatusCell(preEip) || (postTitle ? parseStatusCell(postTitle) : null);

    eips.push({
      number: parseInt(numberStr, 10),
      title: cleanEipTitle(title),
      status,
      url: url.trim(),
    });
  }
  return eips;
}

/**
 * Fill in what the row regex above cannot see, from the table read by column
 * heading: a Layer column, a Status column that is not the one right after the
 * title, the EIP commit the devnet pins, and the rest of a title the regex cut
 * at an escaped bar. A table without those headings leaves the row as it was.
 */
/** An EIP's title as Forkcast records it, without the "EIP-N:" prefix, or null for one it doesn't carry. */
function forkcastEipTitle(number) {
  const file = join(ROOT, 'src/data/eips', `${number}.json`);
  if (!existsSync(file)) return null;
  const { title } = JSON.parse(readFileSync(file, 'utf8'));
  return typeof title === 'string' ? title.replace(/^EIP-\d+:\s*/, '') : null;
}

function withTableDetails(eips, sections) {
  const details = eipTableDetails(sections);
  return eips.map((eip) => {
    const extra = details.get(eip.number);
    if (!extra) return eip;
    // Without a title column, a changes column fills the title's slot and the
    // regex parser read the change as the title, so the EIP is named from the
    // spec's own title column if it has one, else from Forkcast's data.
    if (extra.change) {
      const change = cleanEipTitle(extra.change);
      return {
        ...eip,
        title: extra.title
          ? cleanEipTitle(extra.title)
          : (forkcastEipTitle(eip.number) ?? change),
        change,
        status:
          (extra.statusCell !== undefined ? parseStatusCell(extra.statusCell) : null) ??
          (/^unchanged\b/i.test(change) ? 'unchanged' : eip.status),
        ...(extra.layer ? { layer: extra.layer } : {}),
        ...(extra.pin ? { pin: extra.pin } : {}),
      };
    }
    const named = extra.title ? cleanEipTitle(extra.title) : eip.title;
    // The regex stops at the backslash of an escaped bar, so compare without it.
    const title = named.startsWith(eip.title.replace(/\\$/, '').trimEnd()) ? named : eip.title;
    return {
      ...eip,
      title,
      status:
        (extra.statusCell !== undefined ? parseStatusCell(extra.statusCell) : null) ?? eip.status,
      ...(extra.layer ? { layer: extra.layer } : {}),
      ...(extra.pin ? { pin: extra.pin } : {}),
    };
  });
}

/**
 * The spec's EIP list: the table with a row per EIP, plus what only a per-layer
 * scope table or a component table says. Those two do not give titles, so their
 * EIPs are named from Forkcast's data where it has them.
 */
function parseEips(md, sections) {
  const scoped = scopeTableEips(sections);
  const components = componentTableEips(sections).filter(
    ({ number }) => !scoped.some((eip) => eip.number === number),
  );
  const summarized = [...scoped, ...components];
  if (summarized.length === 0) return withTableDetails(parseEipTable(md), sections);

  const rest = withoutSummaryTables(md);
  const listed = withTableDetails(parseEipTable(rest), parseSpecSections(rest));
  const layerOf = new Map(scoped.map((eip) => [eip.number, eip.layer]));
  const isListed = new Set(listed.map((eip) => eip.number));
  return [
    ...listed.map((eip) =>
      !eip.layer && layerOf.get(eip.number) ? { ...eip, layer: layerOf.get(eip.number) } : eip,
    ),
    ...summarized
      .filter((eip) => !isListed.has(eip.number))
      .map(({ number, url, label, layer }) => ({
        number,
        title: forkcastEipTitle(number) ?? (cleanEipTitle(label ?? '') || `EIP-${number}`),
        status: null,
        url,
        ...(layer ? { layer } : {}),
      })),
  ];
}

const STATUS_MAP = {
  '✅': 'supported',
  ':heavy_check_mark:': 'supported',
  '❌': 'not_supported',
  ':x:': 'not_supported',
  '🔨': 'in_progress',
  ':hammer:': 'in_progress',
  '❓': 'unknown',
  ':question:': 'unknown',
};

function parseClientMatrix(md, sectionPattern) {
  // Find the section
  const sectionIdx = md.search(sectionPattern);
  if (sectionIdx === -1) return { clients: [], matrix: [] };

  const afterSection = md.slice(sectionIdx);

  // Find the first table after the section heading
  const lines = afterSection.split('\n');
  let headerLine = null;
  let headerIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // Look for a table header line (has | and isn't a separator)
    if (line.startsWith('|') && line.includes('|') && !line.match(/^\|[\s:-]+\|/)) {
      // Check next line is separator
      const nextLine = (lines[i + 1] || '').trim();
      if (nextLine.match(/^\|[\s:\-|]+\|?$/)) {
        headerLine = line;
        headerIdx = i;
        break;
      }
    }
  }

  if (!headerLine || headerIdx === -1) return { clients: [], matrix: [] };

  // Parse header to get client names
  const headerCells = headerLine
    .split('|')
    .map((c) => c.trim())
    .filter(Boolean);
  // First cell is the EIP/Feature column, rest are client names
  const clients = headerCells.slice(1);

  // Parse data rows
  const matrix = [];
  for (let i = headerIdx + 2; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('|') || line.length < 3) break;

    const cells = line
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);
    if (cells.length < 2) break;

    // Parse label - extract EIP number from first cell
    const label = cells[0].replace(/\*\*/g, '').trim();
    const eipMatch = label.match(/(\d{4,})/);
    const eipNumber = eipMatch ? parseInt(eipMatch[1], 10) : 0;

    const support = {};
    for (let j = 0; j < clients.length; j++) {
      const cell = (cells[j + 1] || '').trim();
      support[clients[j]] = STATUS_MAP[cell] || cell || 'unknown';
    }

    matrix.push({ eipNumber, label, support });
  }

  return { clients, matrix };
}

function parseSpecLine(md, label) {
  // Match the line starting with **Label:** and find a markdown link or bare URL on it
  const lineMatch = md.match(
    new RegExp(`\\*\\*${label}:?\\*\\*([^\\n]*)`),
  );
  if (!lineMatch) return null;
  const line = lineMatch[1].trim();
  const primary = line.split(/\.\s+Current\b| — | – /i)[0].trim();

  // Try markdown link: [version](url)
  const linkMatch = primary.match(/\[`?([^`\]]+)`?\]\((https?:\/\/[^\s)]+)\)/);
  if (linkMatch) {
    return { version: linkMatch[1].trim(), url: linkMatch[2].trim() };
  }

  // Try bare URL
  const bareMatch = primary.match(/(https?:\/\/\S+)/);
  if (bareMatch) {
    const url = bareMatch[1].trim();
    const tagMatch = url.match(/\/tag\/(.+?)$/);
    const version = tagMatch ? tagMatch[1] : url;
    return { version, url };
  }

  return null;
}

function parseSpecReferences(md) {
  return {
    consensusSpecs: parseSpecLine(md, 'Consensus Specs'),
    executionSpecs: parseSpecLine(md, 'Execution Specs'),
  };
}

/**
 * Detect pages that say "same spec as [other-devnet](url)".
 * Returns the referenced devnet ID if found, otherwise null.
 * Prefers the link text over the URL slug (pages sometimes have copy-paste URL errors).
 */
function parseSameSpecAs(md) {
  const match = md.match(
    /same spec as \[([^\]]+)\]\(https?:\/\/notes\.ethereum\.org\/@[\w-]+\/([a-z0-9-]+)\)/i,
  );
  if (!match) return null;
  const linkText = match[1].trim();
  const urlSlug = match[2];
  // Use link text if it looks like a valid devnet ID, otherwise fall back to URL slug
  const referenced = /^[a-z0-9-]+-devnet-\d+$/.test(linkText) ? linkText : urlSlug;
  // The spec file it points at is stored under the renamed id.
  return renameDevnetSeries(devnetOnPage(referenced, id));
}

async function main() {
  const [{ md, sourceUrl, title, editedAt }, genesisTime] = await Promise.all([
    fetchMarkdown(),
    fetchGenesisTime(),
  ]);

  const sameSpecAs = parseSameSpecAs(md);
  const sections = sameSpecAs ? [] : parseSpecSections(md);

  let spec;
  if (sameSpecAs) {
    // This page reuses another devnet's spec — copy its data
    const refPath = join(OUTPUT_DIR, `${sameSpecAs}.json`);
    if (!existsSync(refPath)) {
      throw new Error(
        `Referenced spec ${sameSpecAs} not found at ${refPath}. Scrape it first.`,
      );
    }
    const refSpec = JSON.parse(readFileSync(refPath, 'utf-8'));
    spec = {
      id,
      title: title ?? parseTitle(md),
      sourceUrl,
      scrapedAt: new Date().toISOString(),
      sameSpecAs,
      announcements: [],
      eips: refSpec.eips,
      elClientSupport: { clients: [], matrix: [] },
      clClientSupport: { clients: [], matrix: [] },
      specReferences: refSpec.specReferences,
    };
    console.log(`  (uses same spec as ${sameSpecAs})`);
  } else {
    spec = {
      id,
      title: title ?? parseTitle(md),
      sourceUrl,
      scrapedAt: new Date().toISOString(),
      announcements: parseAnnouncements(md),
      eips: parseEips(md, sections),
      elClientSupport: parseClientMatrix(
        md,
        /## Execution Layer Client Support|### Implementation tracker EL/,
      ),
      clClientSupport: parseClientMatrix(
        md,
        /## Consensus Layer Client Support|## Consensus Layer Support|### Implementation tracker CL/,
      ),
      specReferences: parseSpecReferences(md),
    };
    const goals = parseGoals(md);
    if (goals) spec.goals = goals;
  }

  // HackMD pages still carry the pre-rename series names in their headings, links
  // and prose; the renamed slugs are the live ones, so normalise the spec. The
  // exception is specReferences: a tag like `focil-devnet@v0.3.0` belongs to an
  // ethereum-org release that kept its name, and renaming it would point the page
  // at a tag that does not exist.
  const { specReferences, ...renamable } = spec;
  spec = { ...renameDevnetSeriesDeep(renamable), specReferences };

  // Store genesis time if available (from cartographoor or previously scraped)
  if (genesisTime) {
    spec.genesisTime = genesisTime;
    // Filter "targets to launch" announcements now that we have the real date
    spec.announcements = spec.announcements.filter(
      (a) => !/targets to launch/i.test(a),
    );
    console.log(`  genesis time: ${new Date(genesisTime * 1000).toISOString()}`);
  }

  if (editedAt) spec.editedAt = editedAt;

  // Preserve flags from the existing file if present
  const outPath = join(OUTPUT_DIR, `${id}.json`);
  if (existsSync(outPath)) {
    const existing = JSON.parse(readFileSync(outPath, 'utf-8'));
    if (existing.canceled) spec.canceled = true;
    if (!spec.genesisTime && existing.genesisTime) {
      spec.genesisTime = existing.genesisTime;
    }
    if (!editedAt && existing.editedAt) spec.editedAt = existing.editedAt;
    // Don't bump scrapedAt (and trigger a commit + deploy) when nothing changed
    spec = keepTimestampIfUnchanged(spec, existing, 'scrapedAt');
  }

  if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(outPath, JSON.stringify(spec, null, 2) + '\n');
  console.log(`Wrote ${outPath}`);

  // A cancelled devnet has no page, so nothing would read its sections.
  if (sections.length > 0 && !spec.canceled) {
    const sectionsPath = join(SECTIONS_DIR, `${id}.json`);
    if (!existsSync(SECTIONS_DIR)) mkdirSync(SECTIONS_DIR, { recursive: true });
    writeFileSync(
      sectionsPath,
      JSON.stringify({ id, sections: renameDevnetSeriesDeep(sections) }, null, 2) + '\n',
    );
    console.log(`Wrote ${sectionsPath}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
