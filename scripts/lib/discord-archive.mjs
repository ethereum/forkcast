/**
 * Reading ethereum/eth-rnd-archive, the hourly export of the Eth R&D Discord.
 *
 * Layout: `{channel}/YYYY-MM-DD.json` holds one day of a channel, and
 * `{channel}/_threads/{thread}/YYYY-MM-DD.json` one day of a thread under it.
 * Forum posts are exported as top-level channel directories named after their
 * first words. Messages carry no id, so one is identified here by its file,
 * timestamp and author, and cited by the lines it occupies in that file.
 */
import fs from 'node:fs';
import path from 'node:path';

export const ARCHIVE_REPO = 'ethereum/eth-rnd-archive';

const DAY_FILE = /^\d{4}-\d{2}-\d{2}\.json$/;
const SKIPPED_DIRS = new Set(['.git', '.github', 'attachments']);
// Automated feeds (alert relays, commit hooks). Nothing in them is a person
// agreeing to anything.
const BOT_CATEGORY = 'bots';

/** Lowercase with diacritics removed, so "Hegotá" and "hegota" compare equal. */
export function normalizeText(value) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/**
 * Line span of each top-level object in a day file, 1-indexed and inclusive.
 * Returns `null` when the file isn't laid out as the exporter writes it (a
 * two-space-indented array of objects), since a guessed span would cite the
 * wrong message.
 */
export function messageLineSpans(fileText, messageCount) {
  const lines = fileText.split('\n');
  const starts = [];
  const ends = [];
  lines.forEach((line, index) => {
    if (line === '  {') starts.push(index + 1);
    else if (line === '  }' || line === '  },') ends.push(index + 1);
  });
  if (starts.length !== messageCount || ends.length !== messageCount) return null;
  return starts.map((start, i) => ({ start, end: ends[i] }));
}

/** Split an archive-relative day-file path into its channel and thread. */
export function parseDayFilePath(relPath) {
  const parts = relPath.split('/');
  const file = parts.at(-1);
  if (!DAY_FILE.test(file)) return null;
  const date = file.slice(0, 10);
  if (parts.length === 2) return { channel: parts[0], thread: null, date };
  if (parts.length === 4 && parts[1] === '_threads') {
    return { channel: parts[0], thread: parts[2], date };
  }
  return null;
}

/** Turn one day file's text into message records. */
export function parseDayFile(relPath, fileText) {
  const location = parseDayFilePath(relPath);
  if (!location) return [];
  const raw = JSON.parse(fileText);
  if (!Array.isArray(raw)) return [];
  const spans = messageLineSpans(fileText, raw.length);

  return raw
    .map((message, index) => ({
      id: `${relPath}#${message.created_at}#${message.author}`,
      path: relPath,
      channel: location.channel,
      thread: location.thread,
      author: message.author,
      category: message.category,
      content: message.content ?? '',
      createdAt: message.created_at,
      lines: spans ? spans[index] : null,
    }))
    .filter((message) => message.category !== BOT_CATEGORY && message.content.trim() !== '');
}

function* walkDayFiles(dir, rel = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIPPED_DIRS.has(entry.name)) continue;
      yield* walkDayFiles(path.join(dir, entry.name), rel ? `${rel}/${entry.name}` : entry.name);
    } else if (rel && DAY_FILE.test(entry.name)) {
      yield `${rel}/${entry.name}`;
    }
  }
}

/**
 * Every message in a local checkout of the archive, oldest first. `after` is an
 * ISO timestamp; only messages created later than it are returned.
 */
export function loadArchiveMessages(archiveDir, { after = null } = {}) {
  const afterDate = after ? after.slice(0, 10) : null;
  const messages = [];
  for (const relPath of walkDayFiles(archiveDir)) {
    if (afterDate && path.basename(relPath).slice(0, 10) < afterDate) continue;
    const text = fs.readFileSync(path.join(archiveDir, relPath), 'utf-8');
    messages.push(...parseDayFile(relPath, text));
  }
  return messages
    .filter((message) => !after || new Date(message.createdAt) > new Date(after))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

/** `hegota-devnet-0` → `{ series: 'hegota', number: 0 }`. */
export function parseDevnetId(devnetId) {
  const match = /^([a-z0-9]+)-devnet-(\d+)$/.exec(devnetId);
  if (!match) throw new Error(`Not a devnet id: ${devnetId}`);
  return { series: match[1], number: Number(match[2]) };
}

/**
 * Matches any mention of a series' devnets: "hegota-devnet-0", "Hegotá devnet
 * 1", "hegota devnets", "hegota_devnet". Run it against normalized text.
 */
export function seriesPattern(series) {
  return new RegExp(`(?<![a-z0-9])${series}[-_ ]?devnets?(?![a-z])`);
}

/**
 * Messages relevant to a devnet series: those that name the series' devnets,
 * plus every message in a thread or forum post whose title does. The second
 * rule is what keeps replies that only say "devnet-0", or nothing at all about
 * which devnet they mean.
 *
 * Routing is by series rather than by number because a decision about one
 * devnet is routinely phrased as a deferral to the next.
 */
export function routeToSeries(messages, series) {
  const pattern = seriesPattern(series);
  return messages.filter(
    (message) =>
      pattern.test(normalizeText(message.content)) ||
      pattern.test(normalizeText(message.thread ?? message.channel)),
  );
}

/** Permanent link to a message: the archive file at a fixed commit, at its lines. */
export function messagePermalink(commit, message) {
  const encodedPath = message.path.split('/').map(encodeURIComponent).join('/');
  const anchor = message.lines ? `#L${message.lines.start}-L${message.lines.end}` : '';
  return `https://github.com/${ARCHIVE_REPO}/blob/${commit}/${encodedPath}${anchor}`;
}
