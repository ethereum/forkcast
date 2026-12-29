import { describe, expect, it } from 'vitest';
import { generateForkProgress } from '../../components/schedule/forkDateCalculator';
import { FORK_PROGRESS_MAP } from '../../constants/timeline-phases';
import devnetLaunches from '../../data/generated/devnet-launches.json';
import type { ForkProgress } from '../../types/timeline';
import { applyDevnetLaunches, mergeKnownProgress, type DevnetLaunch } from './forkProgress';

const development = (progress: ForkProgress) =>
  progress.phases.find(phase => phase.phaseId === 'development')!;

const plan: ForkProgress = {
  forkName: 'Test',
  phases: [
    {
      phaseId: 'development',
      status: 'upcoming',
      devnets: [
        { name: 'Devnet-0', status: 'upcoming' },
        { name: 'Devnet-1', status: 'upcoming' },
      ],
    },
  ],
};

describe('applyDevnetLaunches', () => {
  it('settles launched devnets and starts the phase', () => {
    const phase = development(applyDevnetLaunches(plan, [{ version: 0, date: 'Dec 14, 2026', active: true }]));
    expect(phase.status).toBe('in-progress');
    expect(phase.devnets).toEqual([
      { name: 'Devnet-0', status: 'in-progress', date: 'Dec 14, 2026' },
      { name: 'Devnet-1', status: 'upcoming' },
    ]);
  });

  it('marks a devnet that is no longer running as completed', () => {
    const phase = development(applyDevnetLaunches(plan, [{ version: 0, date: 'Dec 14, 2026', active: false }]));
    expect(phase.devnets?.[0].status).toBe('completed');
  });

  it('adds rows for launches past the declared count, keeping them contiguous', () => {
    const phase = development(applyDevnetLaunches(plan, [{ version: 3, date: 'Mar 1, 2027', active: true }]));
    expect(phase.devnets?.map(d => d.name)).toEqual(['Devnet-0', 'Devnet-1', 'Devnet-2', 'Devnet-3']);
    expect(phase.devnets?.[3].date).toBe('Mar 1, 2027');
  });

  it('leaves the plan alone when nothing has launched', () => {
    expect(applyDevnetLaunches(plan, [])).toBe(plan);
  });
});

describe('mergeKnownProgress', () => {
  it.each(Object.entries(devnetLaunches as Record<string, DevnetLaunch[]>))(
    'shows every recorded %s launch over its projection',
    (fork, launches) => {
      // Heze's devnets run under the name it was planned as.
      const known = FORK_PROGRESS_MAP[fork === 'hegota' ? 'heze' : fork];
      const projected = generateForkProgress(fork, new Date(2030, 0, 1), {
        devnetCount: development(known).devnets?.length,
      });
      const devnets = development(mergeKnownProgress(projected, known)).devnets;
      for (const launch of launches) {
        expect(devnets?.find(d => d.name === `Devnet-${launch.version}`)).toMatchObject({
          date: launch.date,
          status: launch.active ? 'in-progress' : 'completed',
        });
      }
    },
  );

  it('projects no date for a devnet number that was skipped', () => {
    const known = applyDevnetLaunches(plan, [
      { version: 0, date: 'Dec 14, 2026', active: false },
      { version: 2, date: 'Jan 20, 2027', active: true },
    ]);
    const projected = generateForkProgress('Test', new Date(2030, 0, 1), { devnetCount: 4 });
    const devnets = development(mergeKnownProgress(projected, known)).devnets;
    expect(devnets?.[1]).toEqual({ name: 'Devnet-1', status: 'upcoming' });
    expect(devnets?.[2].date).toBe('Jan 20, 2027');
    expect(devnets?.[3].projectedDate).toBeTruthy();
  });

  it('keeps the projection for a devnet that has not launched', () => {
    const projected = generateForkProgress('Test', new Date(2030, 0, 1), { devnetCount: 2 });
    const merged = development(mergeKnownProgress(projected, plan)).devnets;
    expect(merged).toEqual(development(projected).devnets);
  });
});

describe('Heze progress', () => {
  it('names the milestones a projection would, so its column can stand without a mainnet day', () => {
    const projected = generateForkProgress('Heze', new Date(2030, 0, 1));
    const names = (progress: ForkProgress) =>
      progress.phases.flatMap(phase => [...(phase.devnets ?? []), ...(phase.testnets ?? [])].map(item => item.name));
    expect(names(FORK_PROGRESS_MAP.heze)).toEqual(names(projected));
  });

  it('declares no projected dates', () => {
    expect(JSON.stringify(FORK_PROGRESS_MAP.heze)).not.toContain('projectedDate');
  });
});
