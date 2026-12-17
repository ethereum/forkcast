/**
 * Parse a devnet spec page into sections of typed blocks, keeping everything.
 *
 * The specs are HackMD markdown that their authors lay out differently from
 * series to series, so anything that picks out named fields will miss whatever
 * it was not written for. This keeps the page's own structure instead: each
 * `##` heading becomes a section, and its content becomes blocks the site can
 * render whether or not it knows what the section is.
 *
 *   { type: 'callout', kind, text, blocks }     a :::info / :::warning box; `blocks` is
 *                                               its text parsed the same way
 *   { type: 'prose', text }                     a paragraph
 *   { type: 'list', label, items }              bullets; `checked` on a task item
 *   { type: 'table', label, header, rows }
 *   { type: 'code', lang, text }
 *
 * Text stays markdown. A bold line or `###` heading standing alone directly
 * above a list or table is that block's `label`. Content above the first `##`
 * lands in a section with an empty heading.
 */

// A fence opens a block only when nothing closes it on the same line; a one-line
// ```snippet``` is inline code in a paragraph.
const FENCE = /^```(?!.*```)(.*)$/;
// The kind may be followed by a title, as in `:::spoiler Details`.
const CALLOUT_OPEN = /^:::(\w+)(?:\s.*)?$/;
const HEADING = /^(#{2,6})\s+(.*)$/;
const BULLET = /^(\s*)(?:[-*+]|\d+\.)\s+(.*)$/;
const TASK = /^\[([ xX])\]\s+(.*)$/;
const RULE = /^(?:\*{3,}|-{3,}|_{3,})$/;
const TABLE_DIVIDER = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;
// A line that is nothing but bold text, with the colon inside or outside it.
const LABEL = /^\*\*([^*]+?):?\*\*:?$/;

/** Split a table row on its cell bars, leaving escaped bars (`\|`) inside cells. */
export function splitTableRow(line) {
  const cells = line.trim().split(/(?<!\\)\|/);
  if (cells[0].trim() === '') cells.shift();
  if (cells.length && cells.at(-1).trim() === '') cells.pop();
  return cells.map((cell) => cell.replace(/\\\|/g, '|').trim());
}

function parseList(lines, start) {
  const items = [];
  let baseIndent = 0;
  let i = start;
  for (; i < lines.length; i += 1) {
    const line = lines[i];
    const bullet = BULLET.exec(line);
    // The first bullet sets the list's indent; one indented further is nested.
    if (bullet && (items.length === 0 || bullet[1].length < baseIndent + 2)) {
      if (items.length === 0) baseIndent = bullet[1].length;
      const task = TASK.exec(bullet[2]);
      items.push(
        task ? { text: task[2], checked: task[1] !== ' ' } : { text: bullet[2] },
      );
    } else if (bullet && items.length) {
      // A nested bullet belongs to the item above it.
      (items.at(-1).sub ??= []).push(bullet[2]);
    } else if (items.length && /^\s+\S/.test(line)) {
      items.at(-1).text += ` ${line.trim()}`;
    } else {
      break;
    }
  }
  return { items, next: i };
}

function parseTable(lines, start) {
  let i = start;
  const rows = [];
  for (; i < lines.length && lines[i].trim().startsWith('|'); i += 1) {
    if (!TABLE_DIVIDER.test(lines[i].trim())) rows.push(splitTableRow(lines[i]));
  }
  const [header = [], ...body] = rows;
  return { header, rows: body, next: i };
}

/** @returns {{ heading: string, blocks: object[] }[]} */
export function parseSpecSections(md) {
  const lines = md.split(/\r?\n/);
  const sections = [{ heading: '', blocks: [] }];
  let label = null;
  const push = (block) => sections.at(-1).blocks.push(block);
  // A label nothing claimed was just a bold line of prose.
  const flushLabel = () => {
    if (label !== null) push({ type: 'prose', text: `**${label}**` });
    label = null;
  };

  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '' || RULE.test(trimmed) || /^#\s/.test(trimmed)) {
      i += 1;
      continue;
    }

    const heading = HEADING.exec(trimmed);
    if (heading) {
      flushLabel();
      if (heading[1].length === 2) sections.push({ heading: heading[2].trim(), blocks: [] });
      else label = heading[2].trim();
      i += 1;
      continue;
    }

    const fence = FENCE.exec(trimmed);
    if (fence) {
      flushLabel();
      const end = lines.findIndex((l, at) => at > i && l.trim().startsWith('```'));
      const stop = end === -1 ? lines.length : end;
      push({ type: 'code', lang: fence[1].trim(), text: lines.slice(i + 1, stop).join('\n') });
      i = stop + 1;
      continue;
    }

    const callout = CALLOUT_OPEN.exec(trimmed);
    if (callout) {
      flushLabel();
      const end = lines.findIndex((l, at) => at > i && l.trim() === ':::');
      const stop = end === -1 ? lines.length : end;
      const text = lines
        .slice(i + 1, stop)
        .join('\n')
        .trim();
      if (text) {
        const blocks = parseSpecSections(text).flatMap((section) => section.blocks);
        push({ type: 'callout', kind: callout[1], text, blocks });
      }
      i = stop + 1;
      continue;
    }

    if (trimmed.startsWith('|')) {
      const { header, rows, next } = parseTable(lines, i);
      push({ type: 'table', label, header, rows });
      label = null;
      i = next;
      continue;
    }

    if (BULLET.test(line)) {
      const { items, next } = parseList(lines, i);
      push({ type: 'list', label, items });
      label = null;
      i = next;
      continue;
    }

    const bold = LABEL.exec(trimmed);
    if (bold) {
      flushLabel();
      label = bold[1].trim();
      i += 1;
      continue;
    }

    flushLabel();
    // Every branch above has declined this line, so it is prose whatever it
    // looks like; taking it first guarantees the loop moves on.
    const paragraph = [trimmed];
    for (i += 1; i < lines.length; i += 1) {
      const text = lines[i].trim();
      if (
        text === '' ||
        HEADING.test(text) ||
        FENCE.test(text) ||
        CALLOUT_OPEN.test(text) ||
        text.startsWith('|') ||
        BULLET.test(lines[i])
      ) {
        break;
      }
      paragraph.push(text);
    }
    push({ type: 'prose', text: paragraph.join(' ') });
  }

  flushLabel();
  return sections.filter((section) => section.heading !== '' || section.blocks.length > 0);
}

const EIP_LINK = /\[EIP-(\d+)\]\(https?:\/\/[^\s)]+\)/;
const PIN_LINK = /\[`?spec@([0-9a-f]{6,40})`?\]\((https?:\/\/[^\s)]+)\)/i;

const columnOf = (header, pattern) => header.findIndex((cell) => pattern.test(cell));

/**
 * What a spec's EIP table says about each EIP beyond its number, read by column
 * heading: the full title, the layer, the raw status cell, and the EIP commit
 * the devnet is pinned to. Only columns the table actually has are returned.
 *
 * @returns {Map<number, { title?: string, layer?: string, statusCell?: string, pin?: { commit: string, url: string } }>}
 */
export function eipTableDetails(sections) {
  const details = new Map();
  for (const section of sections) {
    for (const block of section.blocks) {
      if (block.type !== 'table') continue;
      const eipColumn = block.rows.length
        ? block.rows[0].findIndex((cell) => EIP_LINK.test(cell))
        : -1;
      if (eipColumn === -1) continue;
      const titleColumn = columnOf(block.header, /^title$/i);
      // Some specs describe each EIP by how it differs from the previous devnet
      // ("Changes vs. `hegota-devnet-0`") and never name it. Only an EIP list
      // does this, keyed by the EIP in its first column; a comparison table led
      // by a "Change" column is something else.
      const changeColumn = eipColumn === 0 ? columnOf(block.header, /^changes?\b/i) : -1;
      const layerColumn = columnOf(block.header, /^layer$/i);
      const statusColumn = columnOf(block.header, /^status$/i);

      for (const row of block.rows) {
        const eip = EIP_LINK.exec(row[eipColumn] ?? '');
        if (!eip) continue;
        const entry = {};
        if (titleColumn !== -1 && row[titleColumn]) entry.title = row[titleColumn];
        if (changeColumn !== -1 && row[changeColumn]) entry.change = row[changeColumn];
        if (layerColumn !== -1 && row[layerColumn]) entry.layer = row[layerColumn];
        if (statusColumn !== -1) entry.statusCell = row[statusColumn] ?? '';
        const pin = PIN_LINK.exec(row[eipColumn]);
        if (pin) entry.pin = { commit: pin[1], url: pin[2] };
        // The EIP list comes first; a later table that links the same EIP (a client
        // matrix, say) adds only what the list did not give.
        details.set(Number(eip[1]), { ...entry, ...details.get(Number(eip[1])) });
      }
    }
  }
  return details;
}
