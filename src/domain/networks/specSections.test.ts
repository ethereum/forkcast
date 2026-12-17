import { describe, expect, it } from 'vitest';
import type { SpecSection } from '../../types/devnet-spec-sections';
import {
  emojiShortcodes,
  focusList,
  droppedEips,
  hasClientSupport,
  parseExclusionLine,
  previousSpecIds,
  sectionHint,
  isChecklist,
  isPullRequestList,
  pullRequestItem,
  sectionAnchor,
  sectionKind,
  splitLead,
  splitEipTitle,
  stripShortcodes,
} from './specSections';

describe('sectionKind', () => {
  it('recognises the EIP list and the client support sections', () => {
    expect(sectionKind('EIP List for hegota-devnet-0')).toBe('eips');
    expect(sectionKind('Execution Layer Client Support')).toBe('elClients');
    expect(sectionKind('Consensus Layer Support')).toBe('clClients');
    expect(sectionKind('Spec PRs & Dependencies')).toBe('other');
    expect(sectionKind('EIP-8483 system contracts')).toBe('other');
  });
});

describe('sectionAnchor', () => {
  it('slugs a heading', () => {
    expect(sectionAnchor('Spec PRs & Dependencies')).toBe('spec-spec-prs-dependencies');
  });
});

describe('stripShortcodes', () => {
  it('drops emoji shortcodes and leaves image tags alone', () => {
    expect(stripShortcodes('Merged :heavy_check_mark: (`ethpandaops/geth:hegota-devnet-0`)')).toBe(
      'Merged (`ethpandaops/geth:hegota-devnet-0`)',
    );
  });
});

describe('emojiShortcodes', () => {
  it('draws status shortcodes as emoji and drops decorative ones', () => {
    expect(emojiShortcodes(':heavy_check_mark:')).toBe('✅');
    expect(emojiShortcodes(':mega: launch on `geth:devnet-0` :hammer:')).toBe('launch on `geth:devnet-0` 🔨');
  });
});

describe('pullRequestItem', () => {
  it('lifts the state word that follows the link', () => {
    expect(
      pullRequestItem('[PR-5927 - Remove EIP-7805](https://example.org/5927) Merged :heavy_check_mark:'),
    ).toEqual({ state: 'merged', text: '[PR-5927 - Remove EIP-7805](https://example.org/5927)' });
    expect(pullRequestItem('[PR-12858 - Ban](https://example.org/12858) Declined for `devnet-0`')).toEqual({
      state: 'declined',
      text: '[PR-12858 - Ban](https://example.org/12858) Declined for `devnet-0`',
    });
    expect(pullRequestItem('[sys-asm#60 - Add](https://example.org/60) Open :exclamation: (`fa4dbd6`)')).toEqual(
      { state: 'open', text: '[sys-asm#60 - Add](https://example.org/60) (`fa4dbd6`)' },
    );
  });

  it('leaves an item without a stated state as it is', () => {
    expect(pullRequestItem('No PR yet: `go-eth2-client` bump').state).toBeNull();
    expect(pullRequestItem('[`eips/bogota`](https://example.org) (`272840d7`): merged spec').state).toBeNull();
  });
});

describe('splitEipTitle', () => {
  it('leaves a short title whole', () => {
    expect(splitEipTitle('Disallow new `0x00` validators')).toEqual({
      name: 'Disallow new `0x00` validators',
      detail: null,
    });
  });

  it('separates the name from appended detail at a colon or parenthesis', () => {
    const detail = 'unaggregated `leanSPHINCS` per the pinned release, with a 36B public key and more';
    expect(splitEipTitle(`Frame Transaction: ${detail}`)).toEqual({ name: 'Frame Transaction', detail });
    expect(splitEipTitle(`Post-Quantum Material Registration (${detail})`)).toEqual({
      name: 'Post-Quantum Material Registration',
      detail,
    });
  });
});

describe('list kinds', () => {
  it('tells a task list from a plain one', () => {
    expect(isChecklist([{ text: 'a', checked: true }])).toBe(true);
    expect(isChecklist([{ text: 'a' }])).toBe(false);
  });

  it('recognises a pull-request list by its items, and never a task list', () => {
    expect(isPullRequestList([{ text: '[PR-9](https://example.org/9) Open' }])).toBe(true);
    expect(isPullRequestList([{ text: 'Fork transition' }, { text: 'Sync' }])).toBe(false);
    expect(
      isPullRequestList([{ text: '[tests](https://example.org/t) Merged', checked: true }]),
    ).toBe(false);
  });
});

describe('hasClientSupport', () => {
  it('finds a client matrix in its own section or under a tracker sub-heading', () => {
    const tracker: SpecSection = {
      heading: 'Client readiness',
      blocks: [{ type: 'table', label: 'Implementation tracker EL', header: ['EIP'], rows: [] }],
    };
    expect(hasClientSupport([tracker], 'elClients')).toBe(true);
    expect(hasClientSupport([tracker], 'clClients')).toBe(false);
    expect(hasClientSupport([{ heading: 'Consensus Layer Support', blocks: [] }], 'clClients')).toBe(
      true,
    );
  });
});

describe('parseExclusionLine', () => {
  it('reads each EIP with the reason in its parentheses', () => {
    const line =
      '**EL:** EIP-8298 (`SETCODEFROM`; dropped in favour of EIP-7851), EIP-7906 (Transaction Assertions), EIP-7668, EIP-8288 (STARK aggregation; separate devnet series).';
    expect(parseExclusionLine(line)).toEqual({
      group: 'EL',
      eips: [
        { number: 8298, note: '`SETCODEFROM`; dropped in favour of EIP-7851' },
        { number: 7906, note: 'Transaction Assertions' },
        { number: 7668, note: null },
        { number: 8288, note: 'STARK aggregation; separate devnet series' },
      ],
      rest: null,
    });
  });

  it('keeps commas and links inside a reason together', () => {
    const line =
      '**CL:** EIP-7805 (FOCIL; removed in [specs#5927](https://example.org/5927), formal removal later), EIP-8198 (Quick Slots; DFI)';
    expect(parseExclusionLine(line)?.eips).toEqual([
      {
        number: 7805,
        note: 'FOCIL; removed in [specs#5927](https://example.org/5927), formal removal later',
      },
      { number: 8198, note: 'Quick Slots; DFI' },
    ]);
  });

  it('hands back the prose that follows the EIPs untouched', () => {
    const line =
      '**CL:** EIP-8334, EIP-8411. Additional candidates going to ACDC: churn increase (unchanged), new deposits, and cap proposals.';
    expect(parseExclusionLine(line)).toEqual({
      group: 'CL',
      eips: [
        { number: 8334, note: null },
        { number: 8411, note: null },
      ],
      rest: 'Additional candidates going to ACDC: churn increase (unchanged), new deposits, and cap proposals.',
    });
  });

  it('declines a line that does not open with an EIP', () => {
    expect(parseExclusionLine('Everything from the previous devnet.')).toBeNull();
    expect(parseExclusionLine('**CL:** nothing dropped')).toBeNull();
  });
});

describe('droppedEips', () => {
  const sections: SpecSection[] = [
    {
      heading: 'EIP List',
      blocks: [
        {
          type: 'list',
          label: 'Out of scope for `x-devnet-0`',
          items: [
            { text: '**CL:** EIP-7805 (FOCIL; removed from Heze), EIP-8198 (Quick Slots; DFI)' },
            { text: '**EL:** EIP-8298 (dropped in favour of EIP-7851), EIP-7906, EIP-7668' },
          ],
        },
      ],
    },
    {
      heading: 'Local Testing',
      blocks: [
        {
          type: 'prose',
          text: 'Previous EL devnet spec: https://notes.ethereum.org/@ethpandaops/bogota-devnet-2 (`bogota-devnet-3` skipped) Previous Heze devnet spec (FOCIL): https://notes.ethereum.org/@ethpandaops/heze-devnet-2',
        },
        {
          type: 'prose',
          text: 'Previous devnet: https://notes.ethereum.org/@ethpandaops/pq-devnet-4 · Related: [orb-devnet-1](https://notes.ethereum.org/@ethpandaops/orb-devnet-1)',
        },
      ],
    },
  ];

  it('reads the predecessors a spec names, and not other specs it links', () => {
    expect(previousSpecIds(sections)).toEqual(['bogota-devnet-2', 'heze-devnet-2', 'pq-devnet-4']);
  });

  it('keeps only what a predecessor ran, with the reason the spec gives', () => {
    const previous = [
      { id: 'bogota-devnet-2', eips: [8141, 8298, 7906] },
      { id: 'heze-devnet-2', eips: [8015, 7805] },
    ];
    expect(droppedEips([8141, 8015, 7851], sections, previous)).toEqual([
      { number: 7906, from: 'bogota-devnet-2', note: null },
      { number: 8298, from: 'bogota-devnet-2', note: 'dropped in favour of EIP-7851' },
      { number: 7805, from: 'heze-devnet-2', note: 'FOCIL; removed from Heze' },
    ]);
  });

  it('reports nothing for a spec that lists no EIPs of its own', () => {
    expect(droppedEips([], sections, [{ id: 'pq-devnet-4', eips: [8529] }])).toEqual([]);
  });
});

describe('sectionHint', () => {
  const list = (label: string | null, items: SpecSection['blocks'][number] extends infer B
    ? B extends { type: 'list'; items: infer I }
      ? I
      : never
    : never): SpecSection['blocks'][number] => ({ type: 'list', label, items });

  it('counts open pull requests, leaving tooling out', () => {
    const section: SpecSection = {
      heading: 'Spec PRs & Dependencies',
      blocks: [
        list('Specs', [
          { text: '[PR-1](https://example.org/1) Merged' },
          { text: '[PR-2](https://example.org/2) Open' },
        ]),
        list('Tooling', [{ text: '[dora#1](https://example.org/d) Open' }]),
      ],
    };
    expect(sectionHint(section)).toBe('1 open');
  });

  it('counts checklist items left', () => {
    const section: SpecSection = {
      heading: 'Pre-launch Checklist',
      blocks: [
        list(null, [
          { text: 'a', checked: true },
          { text: 'b', checked: false },
        ]),
      ],
    };
    expect(sectionHint(section)).toBe('1 left');
    expect(sectionHint({ heading: 'Done', blocks: [list(null, [{ text: 'a', checked: true }])] })).toBe(
      'all done',
    );
  });

  it('says nothing for a section that tracks neither', () => {
    expect(sectionHint({ heading: 'Testing Focus', blocks: [list(null, [{ text: 'Fork transition' }])] })).toBeNull();
  });
});

describe('focusList', () => {
  const focus: SpecSection = {
    heading: 'Testing focus',
    blocks: [
      { type: 'list', label: null, items: [{ text: '**Fork transition** (primary goal): all clients' }] },
      { type: 'list', label: 'EIPs', items: [{ text: '[PR-1](https://example.org/1) Open' }] },
    ],
  };

  it('takes the first plain list of the Testing focus or Goals section', () => {
    expect(focusList([focus])?.block.items).toHaveLength(1);
    expect(focusList([{ ...focus, heading: 'Goals' }])?.section.heading).toBe('Goals');
  });

  it('finds none in other sections, or in a focus section holding only tracked lists', () => {
    expect(focusList([{ ...focus, heading: 'Local testing' }])).toBeUndefined();
    expect(focusList([{ heading: 'Testing focus', blocks: [focus.blocks[1]] }])).toBeUndefined();
  });
});

describe('splitLead', () => {
  it('separates a bold opening phrase from what follows, colon inside or out', () => {
    expect(splitLead('**EIP-8483 (CL + EL end-to-end):** Validator registration.')).toEqual({
      lead: 'EIP-8483 (CL + EL end-to-end)',
      detail: 'Validator registration.',
    });
    expect(splitLead('**Fork transition** (primary goal): all clients')).toEqual({
      lead: 'Fork transition',
      detail: '(primary goal): all clients',
    });
  });

  it('reads a bullet without one whole', () => {
    expect(splitLead('Clean activation across pairings.')).toEqual({
      lead: null,
      detail: 'Clean activation across pairings.',
    });
  });
});

