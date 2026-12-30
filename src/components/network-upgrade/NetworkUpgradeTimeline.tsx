import React from 'react';
import { Link } from '../navigation';
import { shortUpgradeName } from '../../data/upgrades';
import { getCurrentStretch, getUpgradesWithPages } from '../../domain/upgrades/summary';
import { HereDot, StopDotRow, UpgradeStop } from './UpgradeStop';

interface NetworkUpgradeTimelineProps {
  currentForkName: string;
  /** The current upgrade's box is the far end of a `ZoomConnector` projection. */
  zoomed?: boolean;
}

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
  const upgrades = getUpgradesWithPages();
  const { lastLiveIndex, elapsed } = getCurrentStretch(upgrades, Date.now());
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
          const stop = (
            <UpgradeStop
              name={shortUpgradeName(upgrade.name)}
              date={upgrade.activationDate}
              live={upgrade.status === 'Live'}
              isCurrent={isCurrent}
              zoomed={zoomed}
            />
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
          <span className="absolute top-0 -translate-x-1/2" style={{ left: hereLeft }} title="We are here">
            <StopDotRow>
              <HereDot />
            </StopDotRow>
            <span className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 text-[10px] font-medium text-purple-400 whitespace-nowrap">
              we are here
            </span>
          </span>
        )}
      </div>
    </nav>
  );
};
