import { describe, expect, it } from 'vitest';
import {
  messageLineSpans,
  messagePermalink,
  parseDayFile,
  parseDayFilePath,
  routeToSeries,
} from './discord-archive.mjs';
import {
  callUrl,
  devnetTurns,
  discordItems,
  hasSyncOffsets,
  parseVtt,
  speakerTurns,
  specItems,
} from './devnet-sources.mjs';
import {
  acceptEntries,
  acceptVerdict,
  batchItems,
  labelItems,
  liveEntries,
  standingEntries,
  quoteAppearsIn,
} from './devnet-ledger.mjs';

const dayFile = (messages) => JSON.stringify(messages, null, 2);

const raw = (overrides = {}) => ({
  author: 'alice',
  category: 'Testing',
  parent: '',
  content: 'hello',
  created_at: '2026-12-07T15:40:00.000000+00:00',
  attachments: [],
  ...overrides,
});

describe('parseDayFilePath', () => {
  it('reads a channel day file', () => {
    expect(parseDayFilePath('allcoredevs/2026-12-07.json')).toEqual({
      channel: 'allcoredevs',
      thread: null,
      date: '2026-12-07',
    });
  });

  it('reads a thread day file', () => {
    expect(parseDayFilePath('interop-_/_threads/hegota-devnet-0/2026-12-10.json')).toEqual({
      channel: 'interop-_',
      thread: 'hegota-devnet-0',
      date: '2026-12-10',
    });
  });

  it('rejects anything else', () => {
    expect(parseDayFilePath('README.md')).toBeNull();
    expect(parseDayFilePath('allcoredevs/attachments/2026-12-07.json')).toBeNull();
  });
});

describe('parseDayFile', () => {
  const text = dayFile([
    raw({ content: 'first' }),
    raw({ content: 'second', attachments: [{ type: 'image/png', origin_name: 'a.png', content: 'ff' }] }),
    raw({ content: 'alert', category: 'bots' }),
    raw({ content: '' }),
  ]);
  const messages = parseDayFile('allcoredevs/2026-12-07.json', text);

  it('drops bot feeds and empty messages', () => {
    expect(messages.map((m) => m.content)).toEqual(['first', 'second']);
  });

  it('records the lines each message occupies', () => {
    const lines = text.split('\n');
    for (const message of messages) {
      const block = lines.slice(message.lines.start - 1, message.lines.end).join('\n');
      expect(JSON.parse(block.replace(/,$/, '')).content).toBe(message.content);
    }
  });

  it('gives up on line spans when the layout is not the exporter’s', () => {
    expect(messageLineSpans(JSON.stringify([raw()]), 1)).toBeNull();
  });
});

describe('routeToSeries', () => {
  const message = (content, where = {}) => ({ content, channel: 'interop-_', thread: null, ...where });

  it('matches the series however the devnet is written', () => {
    const hits = routeToSeries(
      [
        message('`hegota-devnet-0` is frozen'),
        message('Hegotá devnet 1 on Friday'),
        message('hegota devnets'),
        message('bogota-devnet-3 is skipped'),
        message('the Hegota fork scope'),
      ],
      'hegota',
    );
    expect(hits).toHaveLength(3);
  });

  it('keeps every message in a thread titled for the series', () => {
    const hits = routeToSeries(
      [
        message('aiming for Friday', { thread: 'hegota-devnet-0' }),
        message('for devnet-0?', { thread: 'Thread for Hegota-devnet 1' }),
        message('aiming for Friday', { thread: 'pq-devnet-2 readiness' }),
        message('scoping', { channel: 'Just_pushed__hegota-devnet-0___mirror' }),
      ],
      'hegota',
    );
    expect(hits).toHaveLength(3);
  });

  it('does not match a longer series name', () => {
    expect(routeToSeries([message('notpq-devnet-1')], 'pq')).toHaveLength(0);
  });
});

describe('messagePermalink', () => {
  it('pins the commit, encodes the path and anchors the lines', () => {
    const url = messagePermalink('abc123', {
      path: 'allcoredevs/_threads/hegota devnets/2026-12-07.json',
      lines: { start: 12, end: 19 },
    });
    expect(url).toBe(
      'https://github.com/ethereum/eth-rnd-archive/blob/abc123/allcoredevs/_threads/hegota%20devnets/2026-12-07.json#L12-L19',
    );
  });
});

describe('quoteAppearsIn', () => {
  const item = { content: 'no `bogota-devnet-3`,\n  instead immediately `hegota-devnet-0`' };

  it('accepts a verbatim passage across whitespace differences', () => {
    expect(quoteAppearsIn('no `bogota-devnet-3`, instead immediately', item)).toBe(true);
  });

  it('rejects a paraphrase and an empty quote', () => {
    expect(quoteAppearsIn('skip bogota-devnet-3', item)).toBe(false);
    expect(quoteAppearsIn('  ', item)).toBe(false);
  });
});

describe('call transcripts', () => {
  const vtt = [
    'WEBVTT',
    '',
    '1',
    '00:20:00.000 --> 00:20:04.000',
    'Alice: Okay, next up.',
    '',
    '2',
    '00:20:05.000 --> 00:20:09.000',
    'Alice: Hegota devnet one, are we still on for Friday?',
    '',
    '3',
    '00:20:10.000 --> 00:20:12.000',
    'Bob: Yes, Friday works.',
    '',
    '4',
    '00:31:00.000 --> 00:31:05.000',
    'Carol: The glamsterdam devnet is stable.',
  ].join('\n');
  const turns = speakerTurns(parseVtt(vtt));

  it('joins a speaker’s consecutive cues into one turn timed at the first', () => {
    expect(turns).toHaveLength(3);
    expect(turns[0]).toMatchObject({
      speaker: 'Alice',
      start: 1200,
      text: 'Okay, next up. Hegota devnet one, are we still on for Friday?',
    });
  });

  it('keeps the conversation around a mention of the series and drops other series', () => {
    const kept = devnetTurns(turns, 'hegota');
    expect(kept.map((turn) => turn.speaker)).toEqual(['Alice', 'Bob', 'Carol']);
    const far = [...turns.slice(0, 2), ...Array.from({ length: 6 }, () => ({ text: 'ok' })), turns[2]];
    expect(devnetTurns(far, 'hegota').map((turn) => turn.speaker)).not.toContain('Carol');
  });

  it('links to the video time, on the breakout when there is one', () => {
    const sync = { transcriptStartTime: '00:13:35', videoStartTime: '00:10:35' };
    expect(callUrl({ type: 'acdt', number: '107', breakout: null, seconds: 1200, sync })).toBe(
      '/calls/acdt/107/#t=1020',
    );
    const unshifted = { transcriptStartTime: '00:00:00', videoStartTime: '00:00:00' };
    expect(
      callUrl({ type: 'acdt', number: '107', breakout: 'cl', seconds: 60, sync: unshifted }),
    ).toBe('/calls/acdt/107/?breakout=cl#t=60');
  });

  it('treats a call with empty offsets as not yet lined up with its video', () => {
    expect(hasSyncOffsets({ transcriptStartTime: null, videoStartTime: null })).toBe(false);
    expect(hasSyncOffsets(undefined)).toBe(false);
    expect(hasSyncOffsets({ transcriptStartTime: '00:13:35', videoStartTime: '00:13:35' })).toBe(
      true,
    );
  });
});

describe('specItems', () => {
  it('turns each section of the spec into a citable item', () => {
    const items = specItems({
      sourceUrl: 'https://notes.ethereum.org/@ethpandaops/hegota-devnet-1',
      scrapedAt: '2026-12-15T18:32:37.144Z',
      announcements: ['**Launch target: Friday**'],
      goals: { heading: 'Testing focus', items: ['Fork transition'] },
      eips: [{ number: 8141, title: 'Frame Transaction', status: 'updated' }],
    });
    expect(items.map((item) => item.where)).toEqual([
      'devnet spec, announcement',
      'devnet spec, Testing focus',
      'devnet spec, EIP list',
    ]);
    expect(items[2].content).toBe('EIP-8141: Frame Transaction [updated]');
    expect(items[0]).toMatchObject({ source: 'spec', createdAt: '2026-12-15' });
  });
});

describe('acceptEntries', () => {
  const messages = parseDayFile(
    'interop-_/2026-12-11.json',
    dayFile([
      raw({
        author: 'bob',
        content: 'holding `hegota-devnet-0` launch until EIP-8141 leanSPHINCS (`#12912`) is settled',
        created_at: '2026-12-11T18:37:00.000000+00:00',
      }),
    ]),
  );
  const labelled = labelItems([
    ...discordItems(messages, 'hegota', 'abc123'),
    {
      source: 'call',
      author: 'Carol',
      createdAt: '2026-12-14',
      where: 'ACDT #107 at 00:21:21',
      content: 'Hegota devnet zero launched today.',
      url: '/calls/acdt/107/#t=1281',
    },
  ]);
  const candidate = (overrides = {}) => ({
    key: 'hold',
    kind: 'timeline',
    status: 'stated',
    claim: 'Launch is held until EIP-8141 leanSPHINCS is settled.',
    eips: [8141],
    supersedes: [],
    evidence: [{ item: 's1', quote: 'holding `hegota-devnet-0` launch until EIP-8141' }],
    ...overrides,
  });
  const launched = candidate({
    key: 'launched',
    status: 'happened',
    claim: 'hegota-devnet-0 launched.',
    eips: [],
    supersedes: ['hold'],
    evidence: [{ item: 's2', quote: 'launched today' }],
  });
  const accept = (proposed, existingEntries = []) =>
    acceptEntries(proposed, { labelled, existingEntries });

  it('derives date, author, place and link from the cited item', () => {
    const { accepted } = accept([candidate(), launched]);
    expect(accepted[0]).toMatchObject({ id: '2026-12-11-01', date: '2026-12-11', eips: [8141] });
    expect(accepted[0].evidence[0]).toMatchObject({
      source: 'discord',
      author: 'bob',
      where: '#interop-_',
    });
    expect(accepted[0].evidence[0].url).toContain('/blob/abc123/interop-_/2026-12-11.json#L');
    expect(accepted[1].evidence[0]).toMatchObject({
      source: 'call',
      where: 'ACDT #107 at 00:21:21',
      url: '/calls/acdt/107/#t=1281',
    });
  });

  it('rejects an entry whose only quote is not in the item', () => {
    const { accepted, rejected } = accept([
      candidate({ evidence: [{ item: 's1', quote: 'launch delayed to Monday' }] }),
    ]);
    expect(accepted).toHaveLength(0);
    expect(rejected.map((r) => r.reason)).toContain('no verifiable evidence');
  });

  it('rejects a citation of an item that was never shown', () => {
    const { accepted } = accept([candidate({ evidence: [{ item: 's9', quote: 'holding' }] })]);
    expect(accepted).toHaveLength(0);
  });

  it('drops an EIP the cited items never mention', () => {
    const { accepted } = accept([candidate({ eips: [8141, 7702] })]);
    expect(accepted[0].eips).toEqual([8141]);
  });

  it('resolves supersedes within the batch and against the existing ledger', () => {
    expect(accept([candidate(), launched]).accepted[1].supersedes).toEqual(['2026-12-11-01']);
    expect(
      accept(
        [candidate(), { ...launched, supersedes: ['hold', '2026-12-07-01', 'nope'] }],
        [{ id: '2026-12-07-01' }],
      ).accepted[1].supersedes,
    ).toEqual(['2026-12-07-01', '2026-12-11-01']);
    expect(accept([{ ...launched, supersedes: ['nope'] }]).accepted[0].supersedes).toEqual([]);
  });

  it('does not reuse an id already in the ledger', () => {
    const { accepted } = accept([candidate()], [{ id: '2026-12-11-01' }]);
    expect(accepted[0].id).toBe('2026-12-11-02');
  });
});

describe('acceptVerdict', () => {
  const entries = [
    { id: 'a', supersedes: [] },
    { id: 'b', supersedes: ['a'] },
  ];
  const standing = liveEntries(entries);

  it('knows which entries nothing has superseded', () => {
    expect(standing.map((entry) => entry.id)).toEqual(['b']);
  });

  it('lets a quiet proposal, question or blocker lapse, but never a decision', () => {
    const ledger = [
      { id: 'old-proposal', date: '2026-10-19', kind: 'scope', status: 'proposed', supersedes: [] },
      { id: 'old-question', date: '2026-10-19', kind: 'open_question', status: 'stated', supersedes: [] },
      { id: 'old-decision', date: '2026-10-19', kind: 'scope', status: 'stated', supersedes: [] },
      { id: 'new-proposal', date: '2026-12-08', kind: 'scope', status: 'proposed', supersedes: [] },
      { id: 'edge-blocker', date: '2026-11-16', kind: 'blocker', status: 'stated', supersedes: [] },
    ];
    expect(standingEntries(ledger, '2026-12-16').map((entry) => entry.id)).toEqual([
      'old-decision',
      'new-proposal',
      'edge-blocker',
    ]);
  });

  it('keeps an item only for the standing entries it cites', () => {
    const lines = acceptVerdict(
      [
        { label: 'timeline', text: 'Launched Dec 14.', entries: ['b', 'a', 'zzz'] },
        { label: 'scope', text: 'Contains EIP-1.', entries: ['a'] },
        { label: 'open', text: 'Nothing cited.', entries: [] },
      ],
      standing,
    );
    expect(lines).toEqual([{ label: 'timeline', text: 'Launched Dec 14.', entries: ['b'] }]);
  });

  it('groups several items per label, in label order', () => {
    const lines = acceptVerdict(
      [
        { label: 'open', text: 'SSZ frames?', entries: ['b'] },
        { label: 'scope', text: 'EIP-8141.', entries: ['b'] },
        { label: 'timeline', text: 'Friday.', entries: ['b'] },
        { label: 'scope', text: 'EIP-8483.', entries: ['b'] },
      ],
      standing,
    );
    expect(lines.map((line) => line.text)).toEqual(['Friday.', 'EIP-8141.', 'EIP-8483.', 'SSZ frames?']);
  });
});

describe('batchItems', () => {
  it('keeps every item, in order, within the size limit', () => {
    const items = Array.from({ length: 5 }, (_, i) => ({ content: 'x'.repeat(300), i }));
    const batches = batchItems(items, 1000);
    expect(batches.flat().map((m) => m.i)).toEqual([0, 1, 2, 3, 4]);
    expect(batches.length).toBeGreaterThan(1);
  });
});
