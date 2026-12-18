import { describe, expect, it } from 'vitest';
import type { TimelinePhase } from '../../types/timeline';
import { activationTime, getCurrentPhaseIndex, getUpgradeTimeline, hasOverview, shareElapsed } from './summary';

const phases = (...statuses: TimelinePhase['status'][]): TimelinePhase[] =>
  statuses.map((status, i) => ({ id: String(i), title: `P${i}`, dateRange: '', description: '', status }));

describe('getCurrentPhaseIndex', () => {
  it('picks the furthest-along phase in progress', () => {
    expect(getCurrentPhaseIndex(phases('completed', 'in-progress', 'in-progress', 'upcoming'))).toBe(2);
  });

  it('falls back to the next upcoming phase between phases', () => {
    expect(getCurrentPhaseIndex(phases('completed', 'completed', 'upcoming', 'upcoming'))).toBe(2);
  });

  it('has no current phase once everything is complete', () => {
    expect(getCurrentPhaseIndex(phases('completed', 'completed'))).toBe(-1);
  });
});

describe('summary availability', () => {
  it('knows which forks have a timeline', () => {
    expect(getUpgradeTimeline('Hegota')).toBeDefined();
    expect(getUpgradeTimeline('Dencun')).toBeUndefined();
  });

  it('shows an overview for a noted fork or a live upgrade with activation details', () => {
    expect(hasOverview('Hegota', 'Planning')).toBe(true);
    expect(hasOverview('Dencun', 'Live')).toBe(false);
    expect(hasOverview('Dencun', 'Live', { blockNumber: 1, epochNumber: 1, slotNumber: 1 } as never)).toBe(true);
  });
});

describe('activationTime', () => {
  it('prefers the ISO projected date', () => {
    expect(activationTime({ activationDate: 'TBD', projectedActivation: '2027-01-26' })).toBe(Date.UTC(2027, 0, 26));
  });

  it('reads a display date that names a day', () => {
    expect(activationTime({ activationDate: 'Dec 3, 2025' })).toBe(Date.UTC(2025, 11, 3));
  });

  it('treats a bare year or TBD as unknown', () => {
    expect(activationTime({ activationDate: '2027' })).toBeNull();
    expect(activationTime({ activationDate: 'TBD' })).toBeNull();
  });
});

describe('shareElapsed', () => {
  it('is the share of the span that has passed, clamped to [0, 1]', () => {
    expect(shareElapsed(0, 100, 25)).toBe(0.25);
    expect(shareElapsed(0, 100, -5)).toBe(0);
    expect(shareElapsed(0, 100, 150)).toBe(1);
  });

  it('is null without both ends', () => {
    expect(shareElapsed(null, 100, 50)).toBeNull();
    expect(shareElapsed(0, null, 50)).toBeNull();
  });
});
