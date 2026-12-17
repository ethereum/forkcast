/**
 * The three places a devnet's scope and timeline get talked about, each turned
 * into the same shape so the ledger can cite any of them:
 *
 *   - `call`: what a speaker said on an ACD call or breakout, from its transcript
 *   - `spec`: the ethPandaOps devnet spec, as scraped into src/data/devnets/
 *   - `discord`: a message in the Eth R&D Discord archive
 *
 * A source item is `{ source, author, createdAt, where, content, url }`; one
 * from a call also carries `callKey`, naming the transcript it came from.
 * `createdAt` is a full timestamp for Discord and a bare date for the others;
 * `url` is absolute, or root-relative for a Forkcast call page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { messagePermalink, normalizeText, routeToSeries, seriesPattern } from './discord-archive.mjs';

const CALL_DIR = /^(\d{4}-\d{2}-\d{2})_(\d+)$/;
const GENERIC_DEVNET = /dev ?nets?/;
// How many speaker turns to keep around one that mentions a devnet, so a reply
// that never names the devnet still arrives with what it answers.
const TURNS_BEFORE = 1;
const TURNS_AFTER = 4;

const toSeconds = (timestamp) => {
  const [h, m, s] = timestamp.split(':').map(Number);
  return h * 3600 + m * 60 + s;
};

const toTimestamp = (seconds) =>
  [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), Math.floor(seconds % 60)]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

/** Where a Discord message was posted, as Discord shows it. */
export function discordLocation(message) {
  return message.thread ? `#${message.channel} › ${message.thread}` : `#${message.channel}`;
}

/** Discord messages about a devnet series, as source items. */
export function discordItems(messages, series, commit) {
  return routeToSeries(messages, series).map((message) => ({
    source: 'discord',
    author: message.author,
    createdAt: message.createdAt,
    where: discordLocation(message),
    content: message.content,
    url: messagePermalink(commit, message),
  }));
}

/** Parse a WebVTT transcript whose cues read `Speaker: text`. */
export function parseVtt(text) {
  const cues = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/).filter(Boolean);
    const timing = lines.findIndex((line) => line.includes('-->'));
    if (timing === -1) continue;
    const body = lines.slice(timing + 1).join(' ');
    const speaker = /^([^:]{1,60}): (.*)$/.exec(body);
    cues.push({
      start: toSeconds(lines[timing].split(' --> ')[0]),
      speaker: speaker ? speaker[1] : null,
      text: speaker ? speaker[2] : body,
    });
  }
  return cues;
}

/** Join consecutive cues from one speaker into a single turn, timed at its first cue. */
export function speakerTurns(cues) {
  const turns = [];
  for (const cue of cues) {
    const last = turns.at(-1);
    if (last && last.speaker === cue.speaker) last.text += ` ${cue.text}`;
    else turns.push({ ...cue });
  }
  return turns;
}

/**
 * The turns of a call that concern a devnet series: every stretch of
 * conversation around a devnet mention, kept only if the series is named
 * somewhere in it. A stretch that talks about "devnet zero" throughout but
 * names the series once is kept whole.
 */
export function devnetTurns(turns, series) {
  const named = seriesPattern(series);
  const keep = new Array(turns.length).fill(false);
  turns.forEach((turn, index) => {
    if (!GENERIC_DEVNET.test(normalizeText(turn.text))) return;
    const from = Math.max(0, index - TURNS_BEFORE);
    const to = Math.min(turns.length - 1, index + TURNS_AFTER);
    for (let i = from; i <= to; i += 1) keep[i] = true;
  });

  const selected = [];
  let stretch = [];
  const flush = () => {
    if (stretch.some((turn) => named.test(normalizeText(turn.text)))) selected.push(...stretch);
    stretch = [];
  };
  turns.forEach((turn, index) => {
    if (keep[index]) stretch.push(turn);
    else flush();
  });
  flush();
  return selected;
}

/**
 * A call's transcripts: the main session and any bundled breakout, each with
 * the sync offsets that map its transcript clock onto its video.
 */
function callTracks(callDir) {
  const configFile = path.join(callDir, 'config.json');
  const config = fs.existsSync(configFile) ? JSON.parse(fs.readFileSync(configFile, 'utf-8')) : {};
  const tracks = [];

  const main = ['transcript_corrected.vtt', 'transcript.vtt']
    .map((name) => path.join(callDir, name))
    .find((file) => fs.existsSync(file));
  if (main) tracks.push({ breakout: null, file: main, sync: config.sync });

  for (const [kind, breakout] of Object.entries(config.breakouts ?? {})) {
    const file = path.join(callDir, `transcript_${kind}.vtt`);
    if (fs.existsSync(file)) tracks.push({ breakout: kind, file, sync: breakout.sync });
  }
  return tracks;
}

/**
 * Whether a call's transcript has been lined up with its video. A call is synced
 * from eth/pm with empty offsets and gets them later; until then a link into it
 * would seek to the wrong moment.
 */
export const hasSyncOffsets = (sync) => Boolean(sync?.transcriptStartTime && sync?.videoStartTime);

/** Root-relative link to a call page, seeking to a transcript time. */
export function callUrl({ type, number, breakout, seconds, sync }) {
  const offset = toSeconds(sync.videoStartTime) - toSeconds(sync.transcriptStartTime);
  const query = breakout ? `?breakout=${breakout}` : '';
  return `/calls/${type}/${number}/${query}#t=${Math.max(0, Math.floor(seconds + offset))}`;
}

/**
 * What was said about a devnet series on calls, as source items, oldest first.
 *
 * `since` (YYYY-MM-DD) is the earliest call date to read. `done` holds the
 * `callKey`s already taken into the ledger; a transcript is read once, whenever
 * it turns up, so one that is synced days after a later call is not missed. A
 * transcript whose video offsets are not set yet is left for a later run.
 */
export function callItems(artifactsDir, series, { since = null, done = new Set() } = {}) {
  const items = [];
  for (const type of fs.readdirSync(artifactsDir)) {
    const typeDir = path.join(artifactsDir, type);
    if (!fs.statSync(typeDir).isDirectory()) continue;

    for (const dir of fs.readdirSync(typeDir)) {
      const match = CALL_DIR.exec(dir);
      if (!match || (since && match[1] < since)) continue;
      const [, date, number] = match;

      for (const track of callTracks(path.join(typeDir, dir))) {
        const callKey = `${type}/${dir}${track.breakout ? `#${track.breakout}` : ''}`;
        if (done.has(callKey) || !hasSyncOffsets(track.sync)) continue;
        const turns = speakerTurns(parseVtt(fs.readFileSync(track.file, 'utf-8')));
        const session = track.breakout ? ` ${track.breakout.toUpperCase()} breakout` : '';
        for (const turn of devnetTurns(turns, series)) {
          items.push({
            source: 'call',
            callKey,
            author: turn.speaker ?? 'Unknown speaker',
            createdAt: date,
            where: `${type.toUpperCase()} #${Number(number)}${session} at ${toTimestamp(turn.start)}`,
            content: turn.text,
            url: callUrl({ type, number, breakout: track.breakout, seconds: turn.start, sync: track.sync }),
          });
        }
      }
    }
  }
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** The scraped ethPandaOps spec for a devnet, as source items: one per section. */
export function specItems(spec) {
  const sections = [
    ...spec.announcements.map((text) => ['announcement', text]),
    ...(spec.goals?.items ?? []).map((text) => [spec.goals.heading, text]),
  ];
  if (spec.eips.length > 0) {
    sections.push([
      'EIP list',
      spec.eips
        .map((eip) => `EIP-${eip.number}: ${eip.title}${eip.status ? ` [${eip.status}]` : ''}`)
        .join('\n'),
    ]);
  }
  return sections.map(([section, content]) => ({
    source: 'spec',
    author: 'ethPandaOps',
    createdAt: (spec.editedAt ?? spec.scrapedAt).slice(0, 10),
    where: `devnet spec, ${section}`,
    content,
    url: spec.sourceUrl,
  }));
}
