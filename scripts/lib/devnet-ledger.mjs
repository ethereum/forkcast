/**
 * The devnet ledger: a dated list of what has been said about one devnet's
 * scope and timeline, each entry tied to the words it rests on, plus a short
 * verdict that rests on those entries.
 *
 * The model proposes; everything here decides what survives and fills in
 * whatever can be derived rather than generated. An entry's date, authors and
 * links come from the cited source items, never from the model.
 */
export const ENTRY_KINDS = ['scope', 'timeline', 'deferral', 'blocker', 'open_question'];

/**
 * How far a claim goes. `proposed`: one person suggests it. `stated`: the
 * source itself reports it as decided or planned. `happened`: the source
 * reports an event that has occurred. There is deliberately no status for
 * agreement inferred from a discussion.
 */
export const ENTRY_STATUSES = ['proposed', 'stated', 'happened'];

export const VERDICT_LABELS = ['timeline', 'scope', 'deferred', 'open'];

export const ENTRY_SCHEMA = {
  type: 'object',
  properties: {
    entries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          kind: { type: 'string', enum: ENTRY_KINDS },
          status: { type: 'string', enum: ENTRY_STATUSES },
          claim: { type: 'string' },
          eips: { type: 'array', items: { type: 'integer' } },
          supersedes: { type: 'array', items: { type: 'string' } },
          evidence: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                item: { type: 'string' },
                quote: { type: 'string' },
              },
              required: ['item', 'quote'],
              additionalProperties: false,
            },
          },
        },
        required: ['key', 'kind', 'status', 'claim', 'eips', 'supersedes', 'evidence'],
        additionalProperties: false,
      },
    },
  },
  required: ['entries'],
  additionalProperties: false,
};

export const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string', enum: VERDICT_LABELS },
          text: { type: 'string' },
          entries: { type: 'array', items: { type: 'string' } },
        },
        required: ['label', 'text', 'entries'],
        additionalProperties: false,
      },
    },
  },
  required: ['lines'],
  additionalProperties: false,
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Collapse whitespace runs, for comparing a quote against its source. */
const collapseWhitespace = (value) => value.replace(/\s+/g, ' ').trim();

/** Whether `quote` appears verbatim in the source item, ignoring whitespace runs. */
export function quoteAppearsIn(quote, item) {
  const needle = collapseWhitespace(quote);
  return needle !== '' && collapseWhitespace(item.content).includes(needle);
}

/** Number the source items `s1…sN` so the model can cite them without copying links. */
export function labelItems(items) {
  return new Map(items.map((item, index) => [`s${index + 1}`, item]));
}

/**
 * The material the model reads: one labelled block per source item. The
 * weekday is spelled out because sources say "Friday" and the reader needs the
 * date.
 */
export function renderItems(labelled) {
  return [...labelled]
    .map(([label, item]) => {
      const weekday = WEEKDAYS[new Date(item.createdAt).getUTCDay()];
      const when = `${weekday} ${item.createdAt.slice(0, 16)}`;
      return `[${label}] ${item.source} | ${when} | ${item.where} | ${item.author}\n${item.content}`;
    })
    .join('\n\n');
}

function nextEntryId(date, taken) {
  for (let n = 1; ; n += 1) {
    const id = `${date}-${String(n).padStart(2, '0')}`;
    if (!taken.has(id)) return id;
  }
}

/**
 * Turn the model's proposed entries into ledger entries, dropping what can't be
 * verified. Returns the accepted entries and a reason for each rejection.
 *
 * - Evidence must cite a source item that was actually shown, with a quote that
 *   appears in it verbatim. Evidence failing either is removed; an entry left
 *   with none is rejected.
 * - An EIP number is kept only if it appears in a cited item.
 * - Each `supersedes` reference must resolve to an existing entry or one
 *   accepted earlier in this batch; the rest are dropped.
 */
export function acceptEntries(proposed, { labelled, existingEntries }) {
  const accepted = [];
  const rejected = [];
  const existingIds = new Set(existingEntries.map((entry) => entry.id));
  const takenIds = new Set(existingIds);
  const idByKey = new Map();

  for (const candidate of proposed) {
    const evidence = [];
    for (const cited of candidate.evidence) {
      const item = labelled.get(cited.item);
      if (!item) {
        rejected.push({ claim: candidate.claim, reason: `cites unknown item ${cited.item}` });
      } else if (!quoteAppearsIn(cited.quote, item)) {
        rejected.push({
          claim: candidate.claim,
          reason: `quote not found in ${cited.item}: "${cited.quote}"`,
        });
      } else {
        evidence.push({ item, quote: cited.quote });
      }
    }
    if (evidence.length === 0) {
      rejected.push({ claim: candidate.claim, reason: 'no verifiable evidence' });
      continue;
    }

    evidence.sort((a, b) => a.item.createdAt.localeCompare(b.item.createdAt));
    const citedText = evidence.map(({ item }) => item.content).join('\n');
    const date = evidence[0].item.createdAt.slice(0, 10);
    const id = nextEntryId(date, takenIds);
    takenIds.add(id);
    idByKey.set(candidate.key, id);

    const supersedes = candidate.supersedes
      .map((ref) => idByKey.get(ref) ?? (existingIds.has(ref) ? ref : null))
      .filter((ref) => ref !== null && ref !== id);

    accepted.push({
      id,
      date,
      kind: candidate.kind,
      status: candidate.status,
      claim: candidate.claim,
      eips: [...new Set(candidate.eips)]
        .filter((eip) => new RegExp(`(?<!\\d)${eip}(?!\\d)`).test(citedText))
        .sort((a, b) => a - b),
      supersedes: [...new Set(supersedes)].sort(),
      evidence: evidence.map(({ item, quote }) => ({
        source: item.source,
        author: item.author,
        createdAt: item.createdAt,
        where: item.where,
        quote,
        url: item.url,
      })),
    });
  }

  return { accepted, rejected };
}

/** The entries nothing later has made out of date. */
export function liveEntries(entries) {
  const superseded = new Set(entries.flatMap((entry) => entry.supersedes));
  return entries.filter((entry) => !superseded.has(entry.id));
}

/** How long a proposal, open question or blocker is carried without anything following it up. */
export const UNSETTLED_SHELF_LIFE_DAYS = 30;

const isUnsettled = (entry) =>
  entry.status === 'proposed' || entry.kind === 'open_question' || entry.kind === 'blocker';

/**
 * The entries that describe the devnet as of `asOf` (YYYY-MM-DD): those nothing
 * has made out of date, minus unsettled ones that have gone quiet. A proposal
 * nobody picked up is rarely withdrawn out loud, so nothing ever supersedes
 * it; it lapses instead. Something reported as decided or done does not lapse.
 */
export function standingEntries(entries, asOf) {
  const cutoff = new Date(`${asOf}T00:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - UNSETTLED_SHELF_LIFE_DAYS);
  const oldest = cutoff.toISOString().slice(0, 10);
  return liveEntries(entries).filter((entry) => !isUnsettled(entry) || entry.date >= oldest);
}

/**
 * Keep the verdict items that rest on the standing entries. An item citing
 * nothing, or only entries that are unknown or no longer standing, is dropped:
 * the verdict may summarise the ledger but not add to it. A label can carry
 * several items; they come out grouped in label order.
 */
export function acceptVerdict(lines, standing) {
  const live = new Set(standing.map((entry) => entry.id));
  const kept = lines
    .map((line) => ({ ...line, entries: [...new Set(line.entries)].filter((id) => live.has(id)) }))
    .filter((line) => line.entries.length > 0 && line.text.trim() !== '');
  return VERDICT_LABELS.flatMap((label) => kept.filter((line) => line.label === label));
}

/** Split source items into batches that each fit one request. */
export function batchItems(items, maxChars) {
  const batches = [];
  let current = [];
  let size = 0;
  for (const item of items) {
    const length = item.content.length + 200;
    if (current.length > 0 && size + length > maxChars) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(item);
    size += length;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}
