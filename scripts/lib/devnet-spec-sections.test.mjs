import { describe, expect, it } from 'vitest';
import {
  componentTableEips,
  eipTableDetails,
  parseSpecSections,
  scopeTableEips,
  splitTableRow,
  withoutSummaryTables,
} from './devnet-spec-sections.mjs';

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

describe('componentTableEips', () => {
  const table = (header, ...rows) => parseSpecSections([header, ...rows].join('\n'));

  it('reads the rows whose component is an EIP, whatever columns follow', () => {
    const rows = [
      '| leanVM | `v0.24.0` | @other |',
      '| Orbit EIP | [EIP-8558](https://e.org/8558) at `92808c50` | @someone |',
      '| Attester slashings | off, see [EIP-8560](https://e.org/8560) | @other |',
    ];
    const expected = [{ number: 8558, url: 'https://e.org/8558' }];
    expect(
      componentTableEips(table('| Component | Target | Owner |', '|-|-|-|', ...rows)),
    ).toEqual(expected);
    expect(
      componentTableEips(
        table('| Component | Target |', '|-|-|', ...rows.map((row) => row.replace(/ @\w+ \|$/, ''))),
      ),
    ).toEqual(expected);
  });
});

describe('scopeTableEips', () => {
  const scope = (...rows) =>
    parseSpecSections(['## Scope', '| Layer | EIPs | Target |', '|-|-|-|', ...rows].join('\n'));

  it("reads every EIP in a layer's cell, and the other layers that mention it", () => {
    const eips = scopeTableEips(
      scope(
        '| CL (Heze) | [EIP-8483](https://e.org/8483) PQ registrations, [EIP-8365](https://e.org/8365) no new `0x00` validators | v1 |',
        '| EL (Bogota) | Amsterdam + EIP-8483 only. No EIP-8141 | v4 |',
      ),
    );
    expect(eips).toEqual([
      { number: 8483, url: 'https://e.org/8483', label: 'PQ registrations', layer: 'CL + EL' },
      { number: 8365, url: 'https://e.org/8365', label: 'no new `0x00` validators', layer: 'CL' },
    ]);
  });

  it('leaves out a layer whose row excludes the EIP', () => {
    const eips = scopeTableEips(
      scope(
        '| CL | [EIP-1](https://e.org/1) a, [EIP-2](https://e.org/2) b | v1 |',
        '| EL | [EIP-3](https://e.org/3) c. No EIP-1, EIP-2 or [EIP-4](https://e.org/4) | v1 |',
      ),
    );
    expect(eips.map((eip) => [eip.number, eip.layer])).toEqual([[1, 'CL'], [2, 'CL'], [3, 'EL']]);
  });

  it.each(['Excludes', 'removed:', 'without the', 'dropped'])('reads "%s" as leaving an EIP out', (word) => {
    const eips = scopeTableEips(scope(`| EL | [EIP-1](https://e.org/1) a; ${word} [EIP-2](https://e.org/2) | v1 |`));
    expect(eips.map((eip) => eip.number)).toEqual([1]);
  });

  it.each([
    ['CL + EL', 'CL + EL'],
    ['**CL**', 'CL'],
    ['Execution', 'EL'],
  ])('reads the layer cell %s', (cell, layer) => {
    expect(scopeTableEips(scope(`| ${cell} | [EIP-1](https://e.org/1) a | v1 |`))[0].layer).toBe(layer);
  });

  it('can be cut from a page, leaving its other tables', () => {
    const list = ['| EIP | Title |', '|-|-|', '| [EIP-1](https://e.org/1) | One |'];
    const table = ['| Layer | EIPs |', '|-|-|', '| CL | [EIP-1](https://e.org/1) a |'];
    expect(withoutSummaryTables([...table, '', ...list].join('\n'))).toBe(['', ...list].join('\n'));
  });

  it('finds nothing in a table with a row per EIP', () => {
    expect(scopeTableEips(parseSpecSections(SPEC))).toEqual([]);
  });
});
