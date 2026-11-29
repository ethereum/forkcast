import { describe, expect, it } from 'vitest';
import { parseGoals } from './devnet-goals.mjs';

describe('parseGoals', () => {
  it('reads the top-level bullets under ## Goals', () => {
    const md = `# pq-devnet-1 spec

## Goals

- **One leanVM release**: every client on bindings v0.19.x.
- **Staggered aggregators** ([\`consensus-specs@4595f0fc\`](https://github.com/x)): take turns.

## Pinned versions

- not a goal
`;
    expect(parseGoals(md)).toEqual({
      heading: 'Goals',
      items: [
        '**One leanVM release**: every client on bindings v0.19.x.',
        '**Staggered aggregators** ([`consensus-specs@4595f0fc`](https://github.com/x)): take turns.',
      ],
    });
  });

  it('falls back to ## Testing focus, ending at a subheading', () => {
    const md = `## Testing focus

- **Interop**: every pair of clients finalizes together.

### Specs & Tests

- [ ] v1.7.0-beta.5
`;
    expect(parseGoals(md)).toEqual({
      heading: 'Testing focus',
      items: ['**Interop**: every pair of clients finalizes together.'],
    });
  });

  it('prefers Goals when a spec has both', () => {
    const md = '## Testing focus\n\n- focus\n\n## Goals\n\n- goal\n';
    expect(parseGoals(md)?.heading).toBe('Goals');
  });

  it('joins continuation lines and drops nested bullets', () => {
    const md = '## Goals\n\n- first line\n  continues here\n  - nested\n- second\n';
    expect(parseGoals(md)?.items).toEqual(['first line continues here', 'second']);
  });

  it('stops at a ::: block', () => {
    const md = '## Goals\n\n- goal\n\n:::info\n- not a goal\n:::\n';
    expect(parseGoals(md)?.items).toEqual(['goal']);
  });

  it('returns null without a goals section, or with an empty one', () => {
    expect(parseGoals('## Local testing\n\n- run it\n')).toBeNull();
    expect(parseGoals('## Goals\n\nTBD\n\n## Next\n')).toBeNull();
  });

  it('reads a spec with CRLF line endings', () => {
    const md = '## Goals\r\n\r\n- first\r\n- second\r\n\r\n## Next\r\n';
    expect(parseGoals(md)?.items).toEqual(['first', 'second']);
  });

  it('drops emoji shortcodes but keeps colons inside code', () => {
    const md =
      '## Goals\n\n- **Censorship**: verify IL-forced txs land :hourglass:\n- image `ethpandaops/teku:pq-devnet-0` :heavy_check_mark:.\n';
    expect(parseGoals(md)?.items).toEqual([
      '**Censorship**: verify IL-forced txs land',
      'image `ethpandaops/teku:pq-devnet-0`.',
    ]);
  });
});
