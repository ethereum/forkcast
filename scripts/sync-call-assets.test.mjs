import { afterEach, describe, expect, it, vi } from 'vitest';

import { breakoutKinds, generateConfig, normalizeManifest, updateConfig } from './sync-call-config.mjs';
import { pmAssetsBaseUrl, resolvePmSha } from './sync-call-assets.mjs';

const ZERO_SYNC = { transcriptStartTime: '00:00:00', videoStartTime: '00:00:00' };

describe('call asset sync offsets', () => {
  it('keeps livestreamed calls manual', () => {
    expect(generateConfig({ issue: 2103, videoUrl: 'https://www.youtube.com/watch?v=sample' }, 'acde').sync).toEqual({
      transcriptStartTime: null,
      videoStartTime: null,
    });
  });

  it('zero-syncs raw Zoom calls, including acdt', () => {
    expect(generateConfig({ issue: 2103, videoUrl: 'https://www.youtube.com/watch?v=sample' }, 'bal').sync).toEqual(ZERO_SYNC);
    expect(generateConfig({ issue: 2151, videoUrl: 'https://www.youtube.com/watch?v=sample' }, 'acdt').sync).toEqual(ZERO_SYNC);
  });
});

describe('bundled breakouts', () => {
  const manifest = {
    series: {
      acdt: {
        calls: [
          {
            path: 'acdt/2026-07-13_087',
            date: '2026-07-13',
            resources: {
              transcript: 'transcript.vtt',
              transcript_corrected: 'transcript_corrected.vtt',
              tldr: 'tldr.json',
              chat: 'chat.txt',
              transcript_cl: 'transcript_cl.vtt',
              chat_cl: 'chat_cl.txt',
              tldr_cl: 'tldr_cl.json',
            },
            issue: 2151,
            videoUrl: 'https://www.youtube.com/watch?v=main',
            breakoutVideoUrls: {
              cl: 'https://www.youtube.com/watch?v=breakout',
            },
          },
        ],
      },
    },
  };

  it('extracts breakout metadata from the manifest', () => {
    expect(normalizeManifest(manifest).acdt['2026-07-13_087'].breakouts).toEqual({
      cl: {
        videoUrl: 'https://www.youtube.com/watch?v=breakout',
        has_transcript: true,
        has_chat: true,
        has_tldr: true,
      },
    });
  });

  it('omits breakouts when the manifest has none', () => {
    const bare = {
      series: {
        acdt: {
          calls: [
            {
              path: 'acdt/2026-07-06_086',
              date: '2026-07-06',
              resources: { transcript: 'transcript.vtt' },
              issue: 2144,
              videoUrl: 'https://www.youtube.com/watch?v=main',
            },
          ],
        },
      },
    };

    const callData = normalizeManifest(bare).acdt['2026-07-06_086'];
    expect(callData.breakouts).toBeNull();
    expect(generateConfig(callData, 'acdt')).not.toHaveProperty('breakouts');
  });

  it('generates breakout config with zero sync', () => {
    const callData = normalizeManifest(manifest).acdt['2026-07-13_087'];

    expect(generateConfig(callData, 'acdt')).toEqual({
      issue: 2151,
      videoUrl: 'https://www.youtube.com/watch?v=main',
      sync: ZERO_SYNC,
      breakouts: {
        cl: {
          videoUrl: 'https://www.youtube.com/watch?v=breakout',
          sync: ZERO_SYNC,
        },
      },
    });
  });

  it('adds new breakouts to an existing config', () => {
    const callData = normalizeManifest(manifest).acdt['2026-07-13_087'];
    const existingConfig = {
      issue: 2151,
      videoUrl: 'https://www.youtube.com/watch?v=main',
      sync: { transcriptStartTime: '00:01:30', videoStartTime: '00:01:30' },
    };

    expect(updateConfig(existingConfig, callData)).toEqual({
      config: {
        ...existingConfig,
        breakouts: {
          cl: {
            videoUrl: 'https://www.youtube.com/watch?v=breakout',
            sync: ZERO_SYNC,
          },
        },
      },
      changed: true,
    });
  });

  it('preserves tuned breakout sync when refreshing a changed video URL', () => {
    const callData = normalizeManifest(manifest).acdt['2026-07-13_087'];
    const tunedSync = { transcriptStartTime: '00:01:47', videoStartTime: '00:01:47' };
    const existingConfig = {
      issue: 2151,
      videoUrl: 'https://www.youtube.com/watch?v=main',
      sync: ZERO_SYNC,
      breakouts: {
        cl: { videoUrl: 'https://www.youtube.com/watch?v=stale', sync: tunedSync },
      },
    };

    const { config, changed } = updateConfig(existingConfig, callData);
    expect(changed).toBe(true);
    expect(config.breakouts.cl).toEqual({
      videoUrl: 'https://www.youtube.com/watch?v=breakout',
      sync: tunedSync,
    });
  });

  it('leaves an up-to-date config unchanged', () => {
    const callData = normalizeManifest(manifest).acdt['2026-07-13_087'];
    const existingConfig = generateConfig(callData, 'acdt');

    expect(updateConfig(existingConfig, callData).changed).toBe(false);
  });
});

describe('breakoutKinds', () => {
  const config = { breakouts: { cl: { videoUrl: 'x' }, el: { videoUrl: 'y' } } };

  it('lists the kinds a config.json bundles whose artifacts exist', () => {
    expect(breakoutKinds(config, () => true)).toEqual(['cl', 'el']);
    expect(breakoutKinds(config, kind => kind === 'cl')).toEqual(['cl']);
  });

  it('is null when no listed breakout has artifacts yet', () => {
    expect(breakoutKinds(config, () => false)).toBeNull();
  });

  it('is null for a config without breakouts, or no config at all', () => {
    expect(breakoutKinds({ issue: 1 }, () => true)).toBeNull();
    expect(breakoutKinds({ breakouts: {} }, () => true)).toBeNull();
    expect(breakoutKinds(null, () => true)).toBeNull();
  });
});

describe('pm commit pinning', () => {
  const SHA = 'd146af320e508e3004dffb6ebaad255cb9f09b9e';

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function stubFetch(response) {
    const fetch = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetch);
    return fetch;
  }

  it('resolves the pm branch head to a SHA, authenticating when a token is set', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'tok');
    const fetch = stubFetch(new Response(`${SHA}\n`));

    await expect(resolvePmSha()).resolves.toBe(SHA);
    const [url, { headers }] = fetch.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/ethereum/pm/commits/master');
    expect(headers).toEqual({ Accept: 'application/vnd.github.sha', Authorization: 'Bearer tok' });
  });

  it('sends no Authorization header without a token', async () => {
    vi.stubEnv('GITHUB_TOKEN', '');
    const fetch = stubFetch(new Response(SHA));

    await resolvePmSha();
    expect(fetch.mock.calls[0][1].headers).toEqual({ Accept: 'application/vnd.github.sha' });
  });

  it('rejects a body that is not a commit SHA', async () => {
    stubFetch(new Response('{"sha":"abc"}'));
    await expect(resolvePmSha()).rejects.toThrow(/Unexpected commit SHA/);
  });

  it('rejects a failed lookup', async () => {
    stubFetch(new Response('rate limited', { status: 403 }));
    await expect(resolvePmSha()).rejects.toThrow(/403/);
  });

  it('reads assets at the commit, never the branch', () => {
    expect(pmAssetsBaseUrl(SHA)).toBe(`https://raw.githubusercontent.com/ethereum/pm/${SHA}/.github/ACDbot/artifacts`);
  });
});
