import { describe, expect, it } from 'vitest';
import { getCallBreakoutKinds, getCallNavigation, protocolCalls } from './calls';

describe('getCallNavigation', () => {
  it('uses the viewer local day instead of UTC day', () => {
    const navigation = getCallNavigation('epbs', new Date('2025-12-19T07:30:00Z'), 'America/Los_Angeles');

    expect(navigation.previous?.number).toBe('028');
    expect(navigation.next?.number).toBe('029');
  });
});

describe('getCallBreakoutKinds', () => {
  const call = (path: string, breakouts?: string[]) => ({ type: 'acdt', date: '2026-01-01', number: '000', path, breakouts });

  it('reads bundled breakouts off the call entry', () => {
    expect(getCallBreakoutKinds(call('acdt/999', ['cl']))).toEqual(['cl']);
  });

  it('includes legacy registry breakouts', () => {
    expect(getCallBreakoutKinds(call('acdt/082'))).toEqual(['el', 'cl']);
  });

  it('is empty for a call with none', () => {
    expect(getCallBreakoutKinds(call('acde/001'))).toEqual([]);
  });

  it('is populated in the generated index for bundled ACDT calls', () => {
    expect(protocolCalls.find(c => c.path === 'acdt/107')?.breakouts).toEqual(['cl']);
  });
});
