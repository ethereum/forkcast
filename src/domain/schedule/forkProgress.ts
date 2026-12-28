import type { DevnetDetail, ForkProgress, SubstepDetail } from '../../types/timeline';

export interface DevnetLaunch {
  version: number;
  date: string;
  active: boolean;
}

const devnetName = (version: number): string => `Devnet-${version}`;

/**
 * Lay recorded devnet launches over a fork's declared plan. A launch settles its
 * devnet's date and status, and extends the list when it runs past what was declared,
 * so a launched devnet always has a row. The first launch also starts the
 * development phase.
 */
export function applyDevnetLaunches(progress: ForkProgress, launches: DevnetLaunch[]): ForkProgress {
  if (!launches.length) return progress;
  const highest = Math.max(...launches.map(launch => launch.version));

  return {
    ...progress,
    phases: progress.phases.map(phase => {
      if (phase.phaseId !== 'development' || !phase.devnets) return phase;

      const declared = phase.devnets;
      const undeclared = Array.from({ length: highest + 1 }, (_, version) => devnetName(version))
        .filter(name => !declared.some(devnet => devnet.name === name))
        .map((name): DevnetDetail => ({ name, status: 'upcoming' }));

      return {
        ...phase,
        status: phase.status === 'upcoming' ? 'in-progress' : phase.status,
        devnets: [...declared, ...undeclared].map((devnet): DevnetDetail => {
          const launch = launches.find(l => devnetName(l.version) === devnet.name);
          if (!launch) return devnet;
          return { ...devnet, status: launch.active ? 'in-progress' : 'completed', date: launch.date };
        }),
      };
    }),
  };
}

function mergeSubstep(projected: SubstepDetail, known?: SubstepDetail): SubstepDetail {
  if (known?.date) {
    return { ...projected, status: known.status, date: known.date, projectedDate: known.date };
  }
  if (known?.projectedDate) {
    return { ...projected, status: known.status, projectedDate: known.projectedDate };
  }
  // A proposed date beats the generated projection, but stays overridable in the sandbox.
  if (known?.proposedDate) {
    return { ...projected, status: known.status, proposedDate: known.proposedDate };
  }
  return projected;
}

function mergeDevnet(projected: DevnetDetail, known: DevnetDetail | undefined, skipped: boolean): DevnetDetail {
  if (known?.date) {
    return { ...projected, status: known.status, date: known.date, projectedDate: known.date };
  }
  // A later devnet has launched and this one has no record, so any projection for it
  // would be invented.
  if (skipped) return { name: projected.name, status: known?.status ?? projected.status };
  // The projection only infers status from whether the whole fork is historical, so a
  // devnet we know the state of keeps its own.
  return known ? { ...projected, status: known.status } : projected;
}

/**
 * Lay what is known about a fork over dates projected back from its mainnet target.
 * Every fork in the schedule table goes through here, so a milestone that has happened
 * reads the same way in each column.
 *
 * Substeps pair up by position because the two sources label them differently.
 */
export function mergeKnownProgress(projected: ForkProgress, known: ForkProgress): ForkProgress {
  return {
    ...projected,
    phases: projected.phases.map(phase => {
      const knownPhase = known.phases.find(p => p.phaseId === phase.phaseId);
      if (!knownPhase) return phase;
      const lastLaunched = phase.devnets?.findLastIndex(devnet =>
        knownPhase.devnets?.some(d => d.name === devnet.name && d.date)) ?? -1;
      return {
        ...phase,
        ...(phase.substeps && {
          substeps: phase.substeps.map((substep, idx) => mergeSubstep(substep, knownPhase.substeps?.[idx])),
        }),
        ...(phase.devnets && {
          devnets: phase.devnets.map((devnet, idx) =>
            mergeDevnet(devnet, knownPhase.devnets?.find(d => d.name === devnet.name), idx < lastLaunched)),
        }),
      };
    }),
  };
}
