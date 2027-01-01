import type { SpecBlock, SpecListItem, SpecSection } from '../../types/devnet-spec-sections';
import { devnetOnPage } from '../../../scripts/lib/devnet-spec-pages.mjs';

type ListBlock = Extract<SpecBlock, { type: 'list' }>;

export type SpecSectionKind = 'eips' | 'elClients' | 'clClients' | 'other';

/** What a section is for, from its heading. Anything unrecognised renders as written. */
export function sectionKind(heading: string): SpecSectionKind {
  if (/\bEIP list\b|^EIPs?$/i.test(heading)) return 'eips';
  if (/execution layer (client )?support/i.test(heading)) return 'elClients';
  if (/consensus layer (client )?support/i.test(heading)) return 'clClients';
  return 'other';
}

/** A stable fragment id for a section heading. */
export function sectionAnchor(heading: string): string {
  return `spec-${heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;
}

// A shortcode stands alone between spaces or punctuation, so `image:tag` is left alone.
const SHORTCODE = /(^|\s):([a-z0-9_+-]+):(?=$|\s|[.,;)|])/g;

// The shortcodes spec authors use as status marks, which HackMD draws as emoji.
const EMOJI: Record<string, string> = {
  heavy_check_mark: '✅',
  white_check_mark: '✅',
  x: '❌',
  hammer: '🔨',
  question: '❓',
  exclamation: '❗',
  warning: '⚠️',
  hourglass: '⏳',
  new: '🆕',
  up: '🆙',
  sparkles: '✨',
  information_source: 'ℹ️',
};

const tidy = (text: string) => text.replace(/\s{2,}/g, ' ').trim();

/** Drop emoji shortcodes such as `:heavy_check_mark:`. */
export function stripShortcodes(text: string): string {
  return tidy(text.replace(SHORTCODE, '$1'));
}

/** Turn the status shortcodes into the emoji they stand for, and drop the decorative rest. */
export function emojiShortcodes(text: string): string {
  return tidy(text.replace(SHORTCODE, (_, space: string, name: string) => space + (EMOJI[name] ?? '')));
}

export type PullRequestState = 'merged' | 'open' | 'draft' | 'closed' | 'declined';

const STATE_AFTER_LINK = /(\]\([^)]*\))\s+(Merged|Open|Draft|Closed|Declined)\b/i;
// The word is redundant beside a badge only when it stands alone; in "Declined
// for devnet-0" it starts a phrase the text needs.
const BARE_STATE_AFTER_LINK = /(\]\([^)]*\))\s+(?:Merged|Open|Draft|Closed|Declined)(?=$|\s*\()/i;

/**
 * The state a spec gives a pull request, which it writes as a word straight
 * after the link ("[PR-1 - Title](url) Merged"). Returns the item's text with
 * that word removed where it stands alone, since the state is shown as a badge.
 */
export function pullRequestItem(text: string): { state: PullRequestState | null; text: string } {
  const cleaned = stripShortcodes(text);
  const match = STATE_AFTER_LINK.exec(cleaned);
  if (!match) return { state: null, text: cleaned };
  return {
    state: match[2].toLowerCase() as PullRequestState,
    text: stripShortcodes(cleaned.replace(BARE_STATE_AFTER_LINK, '$1')),
  };
}

/** Whether a pull request is still waiting on a merge. */
export const isOpen = (state: PullRequestState | null) => state === 'open' || state === 'draft';

/** Whether a pull request needs no further attention. */
export const isSettled = (state: PullRequestState | null) => state === 'merged' || state === 'closed';

/** Whether every item of a list is a task item. */
export const isChecklist = (items: readonly SpecListItem[]) =>
  items.length > 0 && items.every((item) => item.checked !== undefined);

/** Whether a list names what the devnet leaves out. */
export const isExclusionList = (block: ListBlock) =>
  /out of scope|excluded|not included/i.test(block.label ?? '');

export interface ExclusionGroup {
  /** The group the spec gives the line, usually a layer ("CL", "EL"). */
  group: string | null;
  eips: { number: number; note: string | null }[];
  /** Whatever follows the EIPs on the line, as markdown. */
  rest: string | null;
}

/** Split on commas that are not inside parentheses or brackets. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
    else if (char === ',' && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim());
}

/** The index of the parenthesis closing the one at `open`, or -1. */
function closingParen(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')' && (depth -= 1) === 0) return i;
  }
  return -1;
}

/**
 * Read one line of a spec's out-of-scope list ("**CL:** EIP-7805 (FOCIL; …),
 * EIP-8198 (Quick Slots)") into its EIPs and the reason given for each. The
 * list is written as prose, so this takes the run of EIPs the line opens with
 * and hands back the remainder untouched. Returns null for a line that does
 * not open with an EIP, which is then shown as written.
 */
export function parseExclusionLine(text: string): ExclusionGroup | null {
  const labelled = /^\*\*([^*]+?):?\*\*:?\s*(.*)$/s.exec(text.trim());
  const group = labelled ? labelled[1].trim() : null;
  const segments = splitTopLevel(labelled ? labelled[2] : text.trim());

  const eips: ExclusionGroup['eips'] = [];
  let rest: string | null = null;
  for (const [index, segment] of segments.entries()) {
    const eip = /^EIP-(\d+)\b\s*(.*)$/s.exec(segment);
    if (!eip) {
      rest = segments.slice(index).join(', ');
      break;
    }
    let tail = eip[2];
    let note: string | null = null;
    const close = tail.startsWith('(') ? closingParen(tail, 0) : -1;
    if (close !== -1) {
      note = tail.slice(1, close).trim();
      tail = tail.slice(close + 1);
    }
    eips.push({ number: Number(eip[1]), note });

    // Anything left on the segment starts the prose that follows the EIPs.
    const after = tail.replace(/^[.;]\s*/, '').trim();
    if (after !== '') {
      rest = [after, ...segments.slice(index + 1)].join(', ');
      break;
    }
  }
  return eips.length > 0 ? { group, eips, rest: rest || null } : null;
}

const PREVIOUS_SPEC = /Previous[^.]*?notes\.ethereum\.org\/@ethpandaops\/([a-z0-9]+-devnet-\d+)/gi;

/**
 * The devnets a spec names as its predecessors, in the "Previous devnet spec:"
 * lines authors close a page with. A joint devnet names one per layer. `id` is
 * the devnet whose spec this is.
 */
export function previousSpecIds(sections: readonly SpecSection[], id?: string): string[] {
  const ids = sections
    .flatMap((section) => section.blocks)
    .filter((block) => block.type === 'prose')
    .flatMap((block) => [...block.text.matchAll(PREVIOUS_SPEC)].map((match) => devnetOnPage(match[1], id)));
  return [...new Set(ids)];
}

export interface DroppedEip {
  number: number;
  /** The predecessor devnet that ran it. */
  from: string;
  /** The spec's stated reason, when its out-of-scope list gives one. */
  note: string | null;
}

/**
 * The EIPs a devnet's predecessors ran that it does not: the ones that were
 * actually on the table for it and left out. A spec's own out-of-scope list
 * is much longer, naming everything proposed for the fork, so it is used here
 * only for the reason it gives each of these.
 *
 * A devnet whose spec lists no EIPs has nothing to compare, and returns none.
 */
export function droppedEips(
  currentEips: readonly number[],
  sections: readonly SpecSection[],
  previous: readonly { id: string; eips: readonly number[] }[],
): DroppedEip[] {
  if (currentEips.length === 0) return [];
  const current = new Set(currentEips);
  const reasons = new Map(
    sections
      .flatMap((section) => section.blocks)
      .filter((block): block is ListBlock => block.type === 'list' && isExclusionList(block))
      .flatMap((block) => block.items)
      .flatMap((item) => parseExclusionLine(item.text)?.eips ?? [])
      .map((eip) => [eip.number, eip.note] as const),
  );

  const seen = new Set<number>();
  const dropped: DroppedEip[] = [];
  for (const spec of previous) {
    for (const number of [...spec.eips].sort((a, b) => a - b)) {
      if (current.has(number) || seen.has(number)) continue;
      seen.add(number);
      dropped.push({ number, from: spec.id, note: reasons.get(number) ?? null });
    }
  }
  return dropped;
}

/**
 * Split a spec's EIP title into the name and the devnet-specific detail its
 * author appended, at the first colon or opening parenthesis. A title short
 * enough to read at a glance is left whole.
 */
export function splitEipTitle(title: string): { name: string; detail: string | null } {
  if (title.length <= 80) return { name: title, detail: null };
  const cut = title.search(/: | \(/);
  if (cut < 8) return { name: title, detail: null };
  const rest = title.slice(cut).replace(/^: /, '').trim();
  const wrapped = /^\((.*)\)$/.exec(rest);
  return { name: title.slice(0, cut).trim(), detail: wrapped ? wrapped[1] : rest };
}

/**
 * What a reader gains by opening a section, said in a few words beside its
 * heading: pull requests still waiting on a merge, checklist items left. Null
 * for a section that tracks neither.
 */
export function sectionHint(section: SpecSection): string | null {
  const lists = section.blocks.filter((block): block is ListBlock => block.type === 'list');
  const hints: string[] = [];

  const pulls = lists
    .filter((block) => isPullRequestList(block.items) && !isToolingList(block))
    .flatMap((block) => block.items)
    .map((item) => pullRequestItem(item.text).state);
  if (pulls.length > 0) {
    const open = pulls.filter(isOpen).length;
    hints.push(open === 0 ? 'none open' : `${open} open`);
  }

  const tasks = lists.filter((block) => isChecklist(block.items)).flatMap((block) => block.items);
  if (tasks.length > 0) {
    const left = tasks.filter((item) => !item.checked).length;
    hints.push(left === 0 ? 'all done' : `${left} left`);
  }
  return hints.length > 0 ? hints.join(' · ') : null;
}

/**
 * Whether a list is one of pull requests: most of its items give a link and
 * then its state. A task list is not one even when its items do, since it is
 * read and drawn as a checklist.
 */
export const isPullRequestList = (items: readonly SpecListItem[]) =>
  items.length > 0 &&
  !isChecklist(items) &&
  items.filter((item) => pullRequestItem(item.text).state !== null).length * 2 >= items.length;

// A spec tracks the tools around a devnet (explorers, generators) beside the
// specs it runs. Only the latter say whether the devnet's definition is settled.
const isToolingList = (block: ListBlock) => /tooling/i.test(block.label ?? '');

const TRACKER_LABEL = {
  elClients: /implementation tracker EL/i,
  clClients: /implementation tracker CL/i,
} as const;

export type ClientLayerKind = keyof typeof TRACKER_LABEL;

/** Whether a table is a client support matrix kept under an "Implementation tracker" sub-heading. */
export const isTrackerTable = (block: SpecBlock, kind: ClientLayerKind) =>
  block.type === 'table' && TRACKER_LABEL[kind].test(block.label ?? '');

/**
 * Whether the spec has a place for a layer's client support matrix: a section
 * of its own, or a tracker table inside another section.
 */
export const hasClientSupport = (sections: readonly SpecSection[], kind: ClientLayerKind) =>
  sections.some(
    (section) =>
      sectionKind(section.heading) === kind ||
      section.blocks.some((block) => isTrackerTable(block, kind)),
  );

/**
 * The list in which a spec says what its devnet is for: the first plain list
 * of its "Testing focus" or "Goals" section. Returned with its section, since
 * the page lifts the list to the top and leaves the rest of the section where
 * it was.
 */
export function focusList(
  sections: readonly SpecSection[],
): { section: SpecSection; block: ListBlock } | undefined {
  for (const section of sections) {
    if (!/^(testing focus|goals)$/i.test(section.heading.trim())) continue;
    const block = section.blocks.find(
      (candidate): candidate is ListBlock =>
        candidate.type === 'list' &&
        candidate.label === null &&
        !isChecklist(candidate.items) &&
        !isPullRequestList(candidate.items),
    );
    if (block) return { section, block };
  }
  return undefined;
}

/**
 * Split a bullet that opens with a bold phrase ("**Fork transition:** all
 * clients through…") into that phrase and what follows. A bullet without one
 * has no lead and is read whole.
 */
export function splitLead(text: string): { lead: string | null; detail: string } {
  const match = /^\*\*(.+?)\*\*:?\s*([\s\S]*)$/.exec(text.trim());
  if (!match) return { lead: null, detail: text.trim() };
  return { lead: match[1].replace(/:$/, '').trim(), detail: match[2].trim() };
}

/** Whether the page draws a scope table: the spec lists EIPs and has a section recognised as its EIP list. */
export const hasScopeTable = (eipCount: number, sections: readonly SpecSection[]) =>
  eipCount > 0 && sections.some((section) => sectionKind(section.heading) === 'eips');
