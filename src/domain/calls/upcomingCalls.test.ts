import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchUpcomingCallsIfAvailable,
  isUpcomingCallStillRelevant,
  createUpcomingWatchPagePredicate,
  hasUpcomingVideo,
  getUpcomingCallDisplayName,
  isPqaiCommunityCall,
  type UpcomingCall,
} from './upcomingCalls';
import {
  resolveUpcomingCallSchedule,
  resolveUpcomingCallSeries,
  resolveUpcomingCallType,
  resolveUpcomingCallNumber,
  parseUpcomingCallFromIssue,
  extractYouTubeUrl,
  oneOffSeriesTopic,
} from './upcomingCallParsing';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('resolveUpcomingCallSchedule', () => {
  it('parses date and time from the body UTC Date & Time section', () => {
    const body = `### UTC Date & Time

[March 11, 2026, 15:00 UTC](https://savvytime.com/converter/utc/mar-11-2026/3pm)`;

    expect(resolveUpcomingCallSchedule(body)).toEqual({
      date: '2026-03-11',
      startTimeUtc: '2026-03-11T15:00:00Z'
    });
  });

  it('requires the body to be present', () => {
    expect(resolveUpcomingCallSchedule()).toBeUndefined();
  });

  it('requires the UTC Date & Time section in the body', () => {
    const legacyBody = `## E. Schedule / Next Steps

- **Next call**: February 18, 2026 (Wednesday)`;

    expect(resolveUpcomingCallSchedule(legacyBody)).toBeUndefined();
    expect(resolveUpcomingCallSchedule('Agenda only')).toBeUndefined();
  });

  it('tracks call-series time changes from the body', () => {
    const body = `### UTC Date & Time

[April 14, 2026, 12:00 UTC](https://savvytime.com/converter/utc/apr-14-2026/12pm)

**Bi-weekly, Tuesdays @ 12:00 UTC** [NEW TIME]`;

    expect(resolveUpcomingCallSchedule(body)).toEqual({
      date: '2026-04-14',
      startTimeUtc: '2026-04-14T12:00:00Z'
    });
  });

  it('uses the date from the body section (not the title)', () => {
    const body = `### UTC Date & Time

[March 5, 2026, 14:00 UTC](https://savvytime.com/converter/utc/mar-5-2026/2pm)`;

    expect(resolveUpcomingCallSchedule(body)).toEqual({
      date: '2026-03-05',
      startTimeUtc: '2026-03-05T14:00:00Z'
    });
  });

  it('rejects an unparseable date in the section', () => {
    const body = `### UTC Date & Time

[Smarch 5, 2026, 14:00 UTC](https://example.com)`;

    expect(resolveUpcomingCallSchedule(body)).toBeUndefined();
  });
});

describe('resolveUpcomingCallSeries', () => {
  it('normalizes the call series from the body', () => {
    const body = `### Call Series

All Wallet Devs`;

    expect(resolveUpcomingCallSeries(body)).toBe('all wallet devs');
  });
});

describe('resolveUpcomingCallType', () => {
  it('prefers the body call series for PQ Interop issues', () => {
    const body = `### Call Series

PQ Interop`;

    expect(
      resolveUpcomingCallType('Post-Quantum (PQ) Interop #34, April 8, 2026', body)
    ).toBe('pqi');
  });

  it('maps All Wallet Devs from the body call series', () => {
    const body = `### Call Series

All Wallet Devs`;

    expect(
      resolveUpcomingCallType('AllWalletDevs #39, April 15, 2026', body)
    ).toBe('awd');
  });

  it('resolves EIP process series before broader title checks claim an EIP they mention', () => {
    expect(resolveUpcomingCallType('EIP Editing Office Hour #121, EIP-7928 review, Dec 1, 2026')).toBe('eipoh');
    expect(resolveUpcomingCallType('EIPIP Meeting #133: FOCIL process follow-up, Dec 16, 2026')).toBe('eipip');
  });

  it('falls back to the title when the body series is missing', () => {
    expect(resolveUpcomingCallType('FOCIL Breakout #32, April 07, 2026')).toBe('focil');
  });

  it('maps SSZ Engine API from the body call series', () => {
    const body = `### Call Series

SSZ Engine API`;

    expect(
      resolveUpcomingCallType('SSZ Engine API #2, July 11, 2026', body)
    ).toBe('ssz');
  });

  it('maps PQ-EL Breakout from the body call series, and from the title alone', () => {
    const body = `### Call Series

PQ-EL Breakout`;

    expect(resolveUpcomingCallType('PQ-EL Breakout #1, December 8, 2026', body)).toBe('pqel');
    expect(resolveUpcomingCallType('PQ-EL Breakout #1, December 8, 2026')).toBe('pqel');
    expect(resolveUpcomingCallType('PQ-CL Breakout #7, December 4, 2026')).toBe('pqcl');
  });
});

describe('isUpcomingCallStillRelevant', () => {
  it('keeps same-local-day calls visible for viewers west of UTC', () => {
    expect(
      isUpcomingCallStillRelevant({
        date: '2026-01-06',
        startTimeUtc: '2026-01-06T14:00:00Z',
      }, new Date('2026-01-07T01:30:00Z'), 'America/New_York')
    ).toBe(true);
    expect(
      isUpcomingCallStillRelevant({
        date: '2026-01-06',
        startTimeUtc: '2026-01-06T14:00:00Z',
      }, new Date('2026-01-07T01:30:00Z'), 'UTC')
    ).toBe(false);
  });
});

describe('resolveUpcomingCallNumber', () => {
  it('zero-pads the first #number in the title to match the emitted call path', () => {
    expect(resolveUpcomingCallNumber('FOCIL Breakout #22, October 21, 2025')).toBe('022');
    expect(resolveUpcomingCallNumber('All Core Devs - Consensus (ACDC) #166, October 2, 2025')).toBe('166');
  });

  it('returns undefined when the title has no #number', () => {
    expect(resolveUpcomingCallNumber('FOCIL Breakout, October 21, 2025')).toBeUndefined();
  });
});

describe('extractYouTubeUrl', () => {
  it('extracts the watch URL from the ACDbot YouTube Live comment', () => {
    const comments = [
      { body: 'Some unrelated comment' },
      { body: '✅ **YouTube Live**: [Watch Live](https://www.youtube.com/watch?v=abc123)' },
    ];
    expect(extractYouTubeUrl(comments)).toBe('https://www.youtube.com/watch?v=abc123');
  });

  it('returns undefined when no comment carries a YouTube link', () => {
    expect(extractYouTubeUrl([{ body: 'just chatting' }, {}])).toBeUndefined();
    expect(extractYouTubeUrl([])).toBeUndefined();
  });
});

describe('hasUpcomingVideo', () => {
  it('is true only when the call has a video', () => {
    expect(hasUpcomingVideo({ youtubeUrl: 'https://youtu.be/x' })).toBe(true);
    expect(hasUpcomingVideo({ youtubeUrl: undefined })).toBe(false);
  });
});

describe('createUpcomingWatchPagePredicate', () => {
  const upcomingCall = (call: Partial<UpcomingCall> & Pick<UpcomingCall, 'type' | 'number'>): UpcomingCall => ({
    title: `${call.type} ${call.number}`,
    date: '2026-03-11',
    githubUrl: `https://github.com/ethereum/pm/issues/${call.issueNumber ?? 1}`,
    issueNumber: call.issueNumber ?? 1,
    ...call,
  });

  it('is true only for calls that had a video in the build-time snapshot', () => {
    const hasWatchPage = createUpcomingWatchPagePredicate([
      upcomingCall({ type: 'acdc', number: '166', youtubeUrl: 'https://youtu.be/x' }),
      upcomingCall({ type: 'acde', number: '222' }),
    ]);

    expect(hasWatchPage({ type: 'acdc', number: '166' })).toBe(true);
    expect(hasWatchPage({ type: 'acde', number: '222' })).toBe(false);
    expect(hasWatchPage({ type: 'acdt', number: '082' })).toBe(false);
  });

  it('does not treat a live-fetched video as proof that a static route exists', () => {
    const hasWatchPage = createUpcomingWatchPagePredicate([]);

    expect(hasWatchPage({ type: 'acdc', number: '166' })).toBe(false);
  });

  it('never gives a listing-only series a watch page, even with a video', () => {
    const hasWatchPage = createUpcomingWatchPagePredicate([
      upcomingCall({ type: 'eipoh', number: '120', youtubeUrl: 'https://youtu.be/x' }),
      upcomingCall({ type: 'eipip', number: '133', youtubeUrl: 'https://youtu.be/y' }),
    ]);

    expect(hasWatchPage({ type: 'eipoh', number: '120' })).toBe(false);
    expect(hasWatchPage({ type: 'eipip', number: '133' })).toBe(false);
  });
});

describe('fetchUpcomingCallsIfAvailable', () => {
  it('returns an empty list for a successful GitHub response with no upcoming calls', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    }));

    await expect(fetchUpcomingCallsIfAvailable()).resolves.toEqual([]);
  });

  it('returns undefined when the live GitHub fetch fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
    }));

    await expect(fetchUpcomingCallsIfAvailable()).resolves.toBeUndefined();
  });

  it('sorts same-date calls by issue number for deterministic snapshots', async () => {
    const scheduledBody = (series: string) => `### Call Series

${series}

### UTC Date & Time

[January 2, 2099, 15:00 UTC](https://savvytime.com/converter/utc/jan-2-2099/3pm)`;

    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === 'https://api.github.com/repos/ethereum/pm/issues?state=open&per_page=20') {
        return {
          ok: true,
          json: async () => [
            {
              title: 'All Core Devs - Execution (ACDE) #999, January 2, 2099',
              html_url: 'https://github.com/ethereum/pm/issues/101',
              number: 101,
              body: scheduledBody('All Core Devs - Execution'),
            },
            {
              title: 'All Core Devs - Consensus (ACDC) #999, January 2, 2099',
              html_url: 'https://github.com/ethereum/pm/issues/100',
              number: 100,
              body: scheduledBody('All Core Devs - Consensus'),
            },
          ],
        };
      }

      return {
        ok: true,
        json: async () => [],
      };
    }));

    const calls = await fetchUpcomingCallsIfAvailable();

    expect(calls?.map((call) => call.issueNumber)).toEqual([100, 101]);
  });

  it('lists a listing-only series without looking up its YouTube link', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === 'https://api.github.com/repos/ethereum/pm/issues?state=open&per_page=20') {
        return {
          ok: true,
          json: async () => [
            {
              title: 'EIP Editing Office Hour (EIP + ERC ) Meeting #120, January 2, 2099',
              html_url: 'https://github.com/ethereum/pm/issues/2307',
              number: 2307,
              body: `### UTC Date & Time

January 2, 2099, 16:00 UTC`,
            },
          ],
        };
      }

      return { ok: true, json: async () => [] };
    });
    vi.stubGlobal('fetch', fetchMock);

    const calls = await fetchUpcomingCallsIfAvailable();

    expect(calls?.map((call) => call.type)).toEqual(['eipoh']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('parseUpcomingCallFromIssue', () => {
  const scheduledBody = `### Call Series

All Core Devs - Consensus

### UTC Date & Time

[October 2, 2025, 14:00 UTC](https://savvytime.com/converter/utc/oct-2-2025/2pm)`;

  it('parses a scheduled issue into an upcoming call', () => {
    expect(
      parseUpcomingCallFromIssue({
        title: 'All Core Devs - Consensus (ACDC) #166, October 2, 2025',
        html_url: 'https://github.com/ethereum/pm/issues/1700',
        number: 1700,
        body: scheduledBody,
      })
    ).toEqual({
      type: 'acdc',
      title: 'All Core Devs - Consensus (ACDC) #166, October 2, 2025',
      date: '2025-10-02',
      startTimeUtc: '2025-10-02T14:00:00Z',
      number: '166',
      githubUrl: 'https://github.com/ethereum/pm/issues/1700',
      issueNumber: 1700,
    });
  });

  it('returns null without a UTC Date & Time section', () => {
    expect(
      parseUpcomingCallFromIssue({
        title: 'All Core Devs - Consensus (ACDC) #166, October 2, 2025',
        html_url: 'https://github.com/ethereum/pm/issues/1700',
        number: 1700,
        body: 'Agenda only, no schedule yet.',
      })
    ).toBeNull();
  });

  it('returns null when neither the body series nor the title yields a known type', () => {
    expect(
      parseUpcomingCallFromIssue({
        title: 'Random community sync #5',
        html_url: 'https://github.com/ethereum/pm/issues/9001',
        number: 9001,
        body: `### UTC Date & Time

[October 2, 2025, 14:00 UTC](https://example.com)`,
      })
    ).toBeNull();
  });

  it('parses an EIPIP issue, which has no Call Series section', () => {
    expect(
      parseUpcomingCallFromIssue({
        title: 'EIPIP Meeting #132, Nov 18, 2026',
        html_url: 'https://github.com/ethereum/pm/issues/2288',
        number: 2288,
        body: `### UTC Date & Time

Nov 18, 2026, 16:00 UTC

### Agenda`,
      })
    ).toMatchObject({ type: 'eipip', date: '2026-11-18', startTimeUtc: '2026-11-18T16:00:00Z', number: '132' });
  });

  it('parses an EIP Editing Office Hour issue, which has no Call Series section', () => {
    expect(
      parseUpcomingCallFromIssue({
        title: 'EIP Editing Office Hour (EIP + ERC ) Meeting #120, November 24, 2026',
        html_url: 'https://github.com/ethereum/pm/issues/2307',
        number: 2307,
        body: `### UTC Date & Time

November 24, 2026, 16:00 UTC

### Agenda`,
      })
    ).toMatchObject({ type: 'eipoh', date: '2026-11-24', startTimeUtc: '2026-11-24T16:00:00Z', number: '120' });
  });

  it('returns null when the title has no call number', () => {
    expect(
      parseUpcomingCallFromIssue({
        title: 'All Core Devs - Consensus (ACDC), October 2, 2025',
        html_url: 'https://github.com/ethereum/pm/issues/1700',
        number: 1700,
        body: `### UTC Date & Time

[October 2, 2025, 14:00 UTC](https://example.com)`,
      })
    ).toBeNull();
  });
});

describe('parseUpcomingCallFromIssue, one-time calls', () => {
  const oneTimeBody = `### UTC Date & Time

[December 15, 2026, 14:00 UTC](https://savvytime.com/converter/utc/dec-15-2026/2pm)

### Call Series

One-time call`;
  const parse = (title: string, number = 2400) =>
    parseUpcomingCallFromIssue({
      title,
      html_url: `https://github.com/ethereum/pm/issues/${number}`,
      number,
      body: oneTimeBody,
    });

  it('files a one-time call under one-off-{issue}, named by its title without the date', () => {
    expect(parse('PQAI Community Call: Wallets, December 15, 2026')).toEqual({
      type: 'one-off-2400',
      title: 'PQAI Community Call: Wallets, December 15, 2026',
      name: 'PQAI Community Call: Wallets',
      date: '2026-12-15',
      startTimeUtc: '2026-12-15T14:00:00Z',
      number: '001',
      githubUrl: 'https://github.com/ethereum/pm/issues/2400',
      issueNumber: 2400,
    });
  });

  it('files a one-time call listed in oneOffIssueSeries under that series, its title after the colon as topic', () => {
    expect(parse('PQAI Community Call: App and Wallet Impact, December 15, 2026', 2343)).toEqual({
      type: 'pqai',
      title: 'PQAI Community Call: App and Wallet Impact, December 15, 2026',
      topic: 'App and Wallet Impact',
      date: '2026-12-15',
      startTimeUtc: '2026-12-15T14:00:00Z',
      number: '001',
      githubUrl: 'https://github.com/ethereum/pm/issues/2343',
      issueNumber: 2343,
    });
  });

  // The names and numbers the asset sync gave the past one-offs, from these issue titles.
  it.each([
    ['Headliner Breakout: EIP-8141 Frame Transaction, March 5, 2026', 'Headliner Breakout: EIP-8141 Frame Transaction', '001'],
    ['ERC-8004 Launch Day, #1, March 15, 2026', 'ERC-8004 Launch Day, #1', '001'],
    ['Headliner Breakout: EIP-8141 Frame Transaction (#2), March 25, 2026', 'Headliner Breakout: EIP-8141 Frame Transaction (#2)', '002'],
    ['Subroutines for the EVM #1,  June 30, 2026', 'Subroutines for the EVM #1', '001'],
  ])('matches the synced name and number for %s', (title, name, number) => {
    expect(parse(title)).toMatchObject({ name, number });
  });

  it.each([
    ['PQAI Community Call: Wallets December 15, 2026', 'PQAI Community Call: Wallets'],
    ['PQAI Community Call: Wallets - Dec 15, 2026', 'PQAI Community Call: Wallets'],
    ['PQAI Community Call: Wallets, Dec 15th, 2026', 'PQAI Community Call: Wallets'],
    ['December 15, 2026', 'December 15, 2026'],
    ['EIP-7702 Breakout, Session 2, 2026', 'EIP-7702 Breakout, Session 2, 2026'],
    ['EIP-7702 Breakout, Session 2, Sept 3, 2026', 'EIP-7702 Breakout, Session 2'],
  ])('strips the date from %s', (title, name) => {
    expect(parse(title)?.name).toBe(name);
  });
});

describe('oneOffSeriesTopic', () => {
  it.each([
    // issue title, and the tldr.json meeting title the asset sync reads
    ['PQAI Community Call: App and Wallet Impact, December 15, 2026', 'App and Wallet Impact'],
    ['PQAI Community Call: App and Wallet Impact - December 15, 2026', 'App and Wallet Impact'],
    ['PQAI Community Call: App and Wallet Impact', 'App and Wallet Impact'],
    ['PQAI Community Call, December 15, 2026', undefined],
    ['PQAI Community Call:', undefined],
  ])('reads the topic of %s', (title, topic) => {
    expect(oneOffSeriesTopic(title)).toBe(topic);
  });
});

describe('getUpcomingCallDisplayName', () => {
  it('labels a one-off by its name and a series call by series and number', () => {
    expect(getUpcomingCallDisplayName({ type: 'one-off-2343', number: '001', name: 'PQAI Community Call: Wallets' }, 'one-off-2343')).toBe(
      'PQAI Community Call: Wallets'
    );
    expect(getUpcomingCallDisplayName({ type: 'acdc', number: '194' }, 'AllCoreDevs - Consensus')).toBe('AllCoreDevs - Consensus #194');
    expect(getUpcomingCallDisplayName({ type: 'one-off-2400', number: '001' }, 'one-off-2400')).toBe('One-off call');
    expect(getUpcomingCallDisplayName({ type: 'pqai', number: '001', topic: 'Wallets' }, 'PQAI Community Call')).toBe(
      'PQAI Community Call #001 | Wallets'
    );
  });
});

describe('isPqaiCommunityCall', () => {
  it('matches the pqai series and one-offs named "PQAI Community Call…"', () => {
    expect(isPqaiCommunityCall({ type: 'one-off-2343', name: 'PQAI Community Call: App and Wallet Impact' })).toBe(true);
    expect(isPqaiCommunityCall({ type: 'one-off-2135', name: 'Subroutines for the EVM #1' })).toBe(false);
    expect(isPqaiCommunityCall({ type: 'pqel' })).toBe(false);
    expect(isPqaiCommunityCall({ type: 'pqai' })).toBe(true);
  });
});
