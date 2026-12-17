import { describe, expect, it } from 'vitest';
import { eipTableDetails, parseSpecSections, splitTableRow } from './devnet-spec-sections.mjs';

const SPEC = `# example-devnet-0 spec

:::info
:mega: **Launch target: Friday**
:::

## EIP List

| EIP | Title | Layer | Status |
|-|-|:-:|:-:|
| [EIP-8141](https://eips.ethereum.org/EIPS/eip-8141) [\`spec@2a8d5a46\`](https://github.com/ethereum/EIPs/blob/2a8d5a46/EIPS/eip-8141.md) | Frame Transaction (sig over \`msg \\| pk\`) | EL | :up: |
| [EIP-8015](https://eips.ethereum.org/EIPS/eip-8015) | Remove \`deposit\` fields | CL | :new: |

**Out of scope:**
- **CL:** EIP-7805 (FOCIL)
- **EL:** EIP-8298

Pins match the release
below.

## Spec PRs

### Consensus Specs
- [PR-1 - First](https://example.org/1) Merged
  continued on the next line
- [PR-2 - Second](https://example.org/2) Open
  - a nested note

## Checklist

- [x] Specs released
- [ ] Images passing

## Local Testing

\`\`\`yaml
network_params:
  | not: a table
\`\`\`

***

Previous spec: https://example.org/prev
`;

const sections = parseSpecSections(SPEC);
const section = (heading) => sections.find((s) => s.heading === heading);

describe('splitTableRow', () => {
  it('keeps an escaped bar inside its cell', () => {
    expect(splitTableRow('| a \\| b | c |')).toEqual(['a | b', 'c']);
  });
});

describe('parseSpecSections', () => {
  it('makes a section of each second-level heading, and one for what precedes them', () => {
    expect(sections.map((s) => s.heading)).toEqual([
      '',
      'EIP List',
      'Spec PRs',
      'Checklist',
      'Local Testing',
    ]);
  });

  it('keeps a callout with its kind', () => {
    expect(section('').blocks).toEqual([
      {
        type: 'callout',
        kind: 'info',
        text: ':mega: **Launch target: Friday**',
        blocks: [{ type: 'prose', text: ':mega: **Launch target: Friday**' }],
      },
    ]);
  });

  it('parses a table inside a callout, and a callout with a title', () => {
    const [intro] = parseSpecSections(':::spoiler Addresses\n| Req | Address |\n|-|-|\n| 0x03 | 0xabc |\n:::\n');
    expect(intro.blocks[0]).toMatchObject({
      kind: 'spoiler',
      blocks: [{ type: 'table', header: ['Req', 'Address'], rows: [['0x03', '0xabc']] }],
    });
  });

  it('gets past a bullet indented under a paragraph instead of looping on it', () => {
    const [a] = parseSpecSections('## A\nSome text\n   - indented bullet\n   - another\n');
    expect(a.blocks).toEqual([
      { type: 'prose', text: 'Some text' },
      { type: 'list', label: null, items: [{ text: 'indented bullet' }, { text: 'another' }] },
    ]);
  });

  it('reads a one-line fenced snippet as prose, not as an open code block', () => {
    const parsed = parseSpecSections('## A\n```js var x```\n\n## B\ntext\n');
    expect(parsed.map((s) => s.heading)).toEqual(['A', 'B']);
    expect(parsed[0].blocks).toEqual([{ type: 'prose', text: '```js var x```' }]);
  });

  it('reads a table into header and rows', () => {
    const table = section('EIP List').blocks[0];
    expect(table.header).toEqual(['EIP', 'Title', 'Layer', 'Status']);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[0][1]).toBe('Frame Transaction (sig over `msg | pk`)');
  });

  it('labels a list with the bold line or sub-heading above it', () => {
    expect(section('EIP List').blocks[1]).toMatchObject({
      type: 'list',
      label: 'Out of scope',
      items: [{ text: '**CL:** EIP-7805 (FOCIL)' }, { text: '**EL:** EIP-8298' }],
    });
    expect(section('Spec PRs').blocks[0].label).toBe('Consensus Specs');
  });

  it('joins a wrapped paragraph and a wrapped bullet, and keeps nested bullets', () => {
    expect(section('EIP List').blocks[2]).toEqual({
      type: 'prose',
      text: 'Pins match the release below.',
    });
    expect(section('Spec PRs').blocks[0].items).toEqual([
      { text: '[PR-1 - First](https://example.org/1) Merged continued on the next line' },
      { text: '[PR-2 - Second](https://example.org/2) Open', sub: ['a nested note'] },
    ]);
  });

  it('records whether a task item is ticked', () => {
    expect(section('Checklist').blocks[0].items).toEqual([
      { text: 'Specs released', checked: true },
      { text: 'Images passing', checked: false },
    ]);
  });

  it('keeps a code block verbatim and skips rules', () => {
    expect(section('Local Testing').blocks).toEqual([
      { type: 'code', lang: 'yaml', text: 'network_params:\n  | not: a table' },
      { type: 'prose', text: 'Previous spec: https://example.org/prev' },
    ]);
  });
});

describe('eipTableDetails', () => {
  const details = eipTableDetails(sections);

  it('reads a column describing changes since the previous devnet', () => {
    const [section] = parseSpecSections(
      [
        '## EIP List',
        '| EIP | Changes vs. `hegota-devnet-0` | Layer | Status |',
        '| --- | --- | --- | --- |',
        '| [EIP-8015](https://eips.ethereum.org/EIPS/eip-8015) | Unchanged | CL | :heavy_check_mark: |',
      ].join('\n'),
    );
    expect(eipTableDetails([section]).get(8015)).toEqual({
      change: 'Unchanged',
      layer: 'CL',
      statusCell: ':heavy_check_mark:',
    });
  });

  it('ignores a comparison table that leads with a Change column', () => {
    const [section] = parseSpecSections(
      [
        '## Changes since pq-devnet-2',
        '| Change | pq-devnet-2 | pq-devnet-3 |',
        '| --- | --- | --- |',
        '| Aggregate proof transport | none | [EIP-8529](https://eips.ethereum.org/EIPS/eip-8529) |',
      ].join('\n'),
    );
    expect(eipTableDetails([section]).get(8529)).toEqual({});
  });

  it('reads layer, status and title by column heading', () => {
    expect(details.get(8015)).toEqual({
      title: 'Remove `deposit` fields',
      layer: 'CL',
      statusCell: ':new:',
    });
  });

  it('picks up the pinned EIP commit', () => {
    expect(details.get(8141).pin).toEqual({
      commit: '2a8d5a46',
      url: 'https://github.com/ethereum/EIPs/blob/2a8d5a46/EIPS/eip-8141.md',
    });
  });

  it('keeps the EIP list\'s details when a later table links the same EIP', () => {
    const both = parseSpecSections(
      [
        '## EIP List',
        '| EIP | Title | Layer |',
        '|-|-|-|',
        '| [EIP-1](https://eips.ethereum.org/EIPS/eip-1) | One | EL |',
        '## Client support',
        '| EIP | Geth |',
        '|-|-|',
        '| [EIP-1](https://eips.ethereum.org/EIPS/eip-1) | ok |',
      ].join('\n'),
    );
    expect(eipTableDetails(both).get(1)).toEqual({ title: 'One', layer: 'EL' });
  });

  it('returns only the columns a table has', () => {
    const plain = parseSpecSections(
      '## EIPs\n\n| EIP | Name |\n|-|-|\n| [EIP-1](https://eips.ethereum.org/EIPS/eip-1) | One |\n',
    );
    expect(eipTableDetails(plain).get(1)).toEqual({});
  });
});
