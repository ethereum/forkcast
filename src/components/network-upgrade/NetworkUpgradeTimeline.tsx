import React from 'react';
import { Link } from '../navigation';
import { networkUpgrades, shortUpgradeName } from '../../data/upgrades';
import { activationTime, shareElapsed } from '../../domain/upgrades/summary';

interface NetworkUpgradeTimelineProps {
  currentForkName: string;
  /** The current upgrade's box is the far end of a `ZoomConnector` projection. */
  zoomed?: boolean;
}

/** Height of the row each stop's node sits in; the arrow runs through its middle. */
const NODE_ROW = 'h-3';

/** Keeps the "we are here" pulse clear of the dots either side of it. */
const HERE_INSET = 0.12;

/**
 * The upgrades that have pages, as stops on one arrow that fades in from the left and
 * runs off to the right: there were upgrades before these and there will be more after.
 * Each upgrade's box hangs below the arrow, and the "we are here" label sits above it,
 * so the lines a `ZoomConnector` draws down from the current box never cross the label.
 * The stops sit in equal columns; each dot says whether its upgrade is live (filled
 * green) or still to come (hollow), as on the phase timeline. "we are here" sits between
 * the last live upgrade and the next by how much of the time between them has passed.
 */
export const NetworkUpgradeTimeline: React.FC<NetworkUpgradeTimelineProps> = ({ currentForkName, zoomed = false }) => {
  const currentForkId = currentForkName.toLowerCase();
  const upgrades = networkUpgrades.filter(u => !u.disabled);
  const lastLiveIndex = upgrades.map(u => u.status).lastIndexOf('Live');
  const next = upgrades[lastLiveIndex + 1];
  const elapsed =
    lastLiveIndex >= 0 && next
      ? (shareElapsed(activationTime(upgrades[lastLiveIndex]), activationTime(next), Date.now()) ?? 0.5)
      : null;
  const hereLeft =
    elapsed === null
      ? null
      : `${((lastLiveIndex + 0.5 + HERE_INSET + elapsed * (1 - 2 * HERE_INSET)) / upgrades.length) * 100}%`;

  return (
    // pt-4 is the room the "we are here" label takes above the arrow.
    <nav aria-label="Network upgrades" className="relative mb-10 hidden sm:block pt-4">
      {/* The arrow: shaft fading in from nothing, head at the right edge. Its centre is
          the middle of the node row: pt-4 (16px) + half of h-3 (6px). */}
      <div aria-hidden="true" className="absolute inset-x-0 top-[22px] -translate-y-1/2 flex items-center">
        <div className="h-0.5 flex-1 rounded-full bg-gradient-to-r from-transparent from-0% via-indigo-200 via-[3%] to-cyan-200 dark:via-indigo-800 dark:to-cyan-800" />
        <svg className="w-2 h-3 -ml-px text-cyan-200 dark:text-cyan-800" viewBox="0 0 8 12" fill="currentColor">
          <path d="M0 0 L8 6 L0 12 Z" />
        </svg>
      </div>

      <div
        className="relative grid items-start"
        style={{ gridTemplateColumns: `repeat(${upgrades.length}, minmax(0, 1fr))` }}
      >
        {upgrades.map(upgrade => {
          const isCurrent = upgrade.id === currentForkId;
          const isSource = isCurrent && zoomed;
          const pill = (
            <span
              data-zoom-source={isSource ? '' : undefined}
              className={`flex flex-col items-center px-3 py-1 rounded border leading-tight transition-colors ${
                isSource
                  ? 'border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-[color-mix(in_oklab,var(--color-purple-950)_40%,var(--color-slate-900))]'
                  : isCurrent
                    ? 'bg-white dark:bg-slate-800 border-purple-300 dark:border-purple-600 shadow-sm ring-2 ring-purple-100 dark:ring-purple-900/40'
                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-500 shadow-sm group-hover:border-purple-300 dark:group-hover:border-purple-600 group-hover:shadow'
              }`}
            >
              <span
                className={`text-xs ${
                  isCurrent
                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                    : 'font-medium text-slate-700 dark:text-slate-200 group-hover:text-purple-700 dark:group-hover:text-purple-300'
                }`}
              >
                {shortUpgradeName(upgrade.name)}
              </span>
              <span className={`text-[11px] whitespace-nowrap ${isCurrent ? 'text-slate-600 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                {upgrade.activationDate}
              </span>
            </span>
          );

          // A dot on the arrow with the box hanging from it on a short stem.
          const stop = (
            <>
              <span className={`${NODE_ROW} flex items-center`}>
                <span
                  className={`w-2 h-2 rounded-full ${
                    isCurrent
                      ? 'bg-purple-400 dark:bg-purple-500'
                      : upgrade.status === 'Live'
                        ? 'bg-emerald-400 dark:bg-emerald-500'
                        : 'border-[1.5px] border-indigo-300 dark:border-indigo-600 bg-slate-50 dark:bg-slate-900'
                  }`}
                />
              </span>
              <span className={`w-px h-2 ${isCurrent ? 'bg-purple-300 dark:bg-purple-700' : 'bg-slate-200 dark:bg-slate-600'}`} />
              {pill}
            </>
          );

          return isCurrent || !upgrade.path ? (
            <span key={upgrade.id} className="flex flex-col items-center" aria-current={isCurrent ? 'page' : undefined}>
              {stop}
            </span>
          ) : (
            <Link key={upgrade.id} to={upgrade.path} className="group flex flex-col items-center justify-self-center">
              {stop}
            </Link>
          );
        })}

        {hereLeft && (
          <span
            className={`absolute top-0 -translate-x-1/2 ${NODE_ROW} flex items-center`}
            style={{ left: hereLeft }}
            title="We are here"
          >
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-300 dark:bg-purple-400 opacity-50" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-purple-300 dark:bg-purple-400 border-2 border-purple-200 dark:border-purple-500" />
            </span>
            <span className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 text-[10px] font-medium text-purple-400 whitespace-nowrap">
              we are here
            </span>
          </span>
        )}
      </div>
    </nav>
  );
};
