import React from 'react';
import { Link } from '../navigation';
import { ActivationDetails } from '../../data/upgrades';
import { getUpgradeTimeline, hasOverview } from '../../domain/upgrades/summary';
import type { TimelinePhase } from '../../types/timeline';
import { useAnalytics } from '../../hooks/useAnalytics';
import { EipLink } from '../eip/EipLink';
import { PanelHeader, PhaseList, UpgradeTimeline } from './UpgradeTimeline';
import { ZoomPanel } from './ZoomPanel';

interface OverviewSectionProps {
  forkName: string;
  status: string;
  activationDate?: string;
  activationDetails?: ActivationDetails;
  /** The upgrade's page, for the note's links into it; empty on that page itself. */
  pageHref?: string;
  /** Phases to list when the upgrade has no dated timeline of its own. */
  fallbackPhases?: TimelinePhase[];
  /** Above the status and timeline, for a page that doesn't already introduce the upgrade. */
  header?: React.ReactNode;
  /** Below the status and timeline. */
  footer?: React.ReactNode;
}

/** In running text: reads as text first, link second. */
const linkClass =
  'text-slate-900 dark:text-slate-100 underline decoration-slate-400/60 dark:decoration-slate-500 decoration-1 underline-offset-2 hover:text-purple-700 hover:decoration-purple-400 dark:hover:text-purple-300 dark:hover:decoration-purple-400 transition-colors';

/** A bold lead-in that the paragraph runs on from, so the headline costs no line of its own. */
const Lede: React.FC<{ headline: string; children?: React.ReactNode }> = ({ headline, children }) => (
  <p>
    <strong className="font-semibold text-slate-900 dark:text-slate-100">{headline}.</strong> {children}
  </p>
);

/** Notes for a particular audience, side by side where there is room: not from `lg` up, where they share the row with the timeline. */
const HeadsUp: React.FC<{ items: { audience: string; note: React.ReactNode }[] }> = ({ items }) => (
  <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-1 text-[13px]">
    {items.map(({ audience, note }) => (
      <p key={audience}>
        <span className="font-medium text-slate-900 dark:text-slate-100">{audience}:</span> {note}
      </p>
    ))}
  </div>
);

const StatusText: React.FC<OverviewSectionProps> = ({ forkName, status, activationDate, activationDetails, pageHref = '' }) => {
  const { trackLinkClick } = useAnalytics();
  const fork = forkName.toLowerCase();

  if (fork === 'heze') {
    return (
      <Lede headline="Formerly Hegotá">
        Hegotá was split on <Link to="/calls/acde/252" className={linkClass}>ACDE 252</Link> (December 29). Heze keeps{' '}
        <EipLink eipId={8483} href={`${pageHref}#eip-8483`} className={linkClass}>post-quantum key registration</EipLink>, a step in the{' '}
        <Link to="/pqai" className={linkClass}>PQAI transition</Link>, and two smaller consensus-layer
        changes. <Link to="/upgrade/izar" className={linkClass}>Izar</Link> follows, then{' '}
        <Link to="/upgrade/bogota" className={linkClass}>Bogotá</Link> with Frame Transactions.
      </Lede>
    );
  }

  if (fork === 'izar') {
    return (
      <Lede headline="Post-quantum consensus">
        <EipLink eipId={8558} href={`${pageHref}#eip-8558`} className={linkClass}>PQ-Orbit</EipLink> is the headliner, an interim step until leanVM is
        ready. Izar follows <Link to="/upgrade/heze" className={linkClass}>Heze</Link>, where validators register
        their post-quantum keys.
      </Lede>
    );
  }

  if (fork === 'bogota') {
    return (
      <Lede headline="Split from Hegotá">
        <Link to="/calls/acde/252" className={linkClass}>ACDE 252</Link> moved <EipLink eipId={8141} href={`${pageHref}#eip-8141`} className={linkClass}>Frame Transaction</EipLink> and the other
        execution-layer EIPs here, after <Link to="/upgrade/heze" className={linkClass}>Heze</Link> and{' '}
        <Link to="/upgrade/izar" className={linkClass}>Izar</Link>. The consensus-layer half of the upgrade has not
        been named yet.
      </Lede>
    );
  }

  if (fork === 'glamsterdam') {
    return (
      <>
        <Lede headline="Mainnet on January 26">
          Live on <Link to="/networks/hoodi" className={linkClass}>Hoodi</Link> since December 15.
        </Lede>
        <HeadsUp
          items={[
            {
              audience: 'Contract authors',
              note: (
                <>
                  check if{' '}
                  <a
                    href="https://blog.ethereum.org/en/2026/11/06/glamsterdam-8037-8038"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    EIP-8037/8038 affect you
                  </a>
                  .
                </>
              ),
            },
            {
              audience: 'Wallets and exchanges',
              note: (
                <>
                  a first transfer to a new address costs 204,600 gas under{' '}
                  <EipLink eipId={2780} className={linkClass}>EIP-2780</EipLink>; estimate gas per transfer.
                </>
              ),
            },
          ]}
        />
      </>
    );
  }

  if (status === 'Live' && activationDetails) {
    const source = `https://ethereum.org/ethereum-forks/#${fork}`;
    return (
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <Lede headline={`Live on mainnet${activationDate ? ` since ${activationDate}` : ''}`} />
        <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px]">
          {[
            ['Block', activationDetails.blockNumber],
            ['Epoch', activationDetails.epochNumber],
            ['Slot', activationDetails.slotNumber],
          ].map(([label, value]) => (
            <span key={label}>
              <span className="text-slate-500 dark:text-slate-400">{label}</span>{' '}
              <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">{value.toLocaleString()}</span>
            </span>
          ))}
          <a
            href={source}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackLinkClick('upgrade_status_source', source)}
            className="text-[11px] text-slate-500 hover:text-purple-700 dark:text-slate-400 dark:hover:text-purple-300 transition-colors"
          >
            ethereum.org ↗
          </a>
        </p>
      </div>
    );
  }

  return null;
};

/**
 * Where the upgrade stands: the editorial note (or where a live upgrade activated) beside
 * its phase timeline from `lg` up, the note taking the wider share, and above it below
 * that.
 */
export const OverviewSection: React.FC<OverviewSectionProps> = props => {
  const showStatus = hasOverview(props.forkName, props.status, props.activationDetails);
  const showTimeline = !!getUpgradeTimeline(props.forkName);
  const fallbackPhases = showTimeline ? undefined : props.fallbackPhases;
  const showPhases = showTimeline || !!fallbackPhases;
  if (!showStatus && !showPhases) return null;

  return (
    <ZoomPanel>
      {props.header}
      <div className={showStatus && showPhases ? 'grid gap-3.5 lg:grid-cols-[3fr_2fr] lg:gap-0' : undefined}>
        {showStatus && (
          <div role="group" aria-labelledby="overview-status-label" className="lg:pr-6">
            <PanelHeader id="overview-status-label" label="Status" />
            <div className="space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <StatusText {...props} />
            </div>
          </div>
        )}
        {showPhases && (
          <div className={showStatus ? 'lg:border-l lg:border-purple-200/60 lg:dark:border-purple-900/50 lg:pl-6' : undefined}>
            {fallbackPhases ? (
              <div role="group" aria-labelledby="overview-phases-label">
                <PanelHeader id="overview-phases-label" label="Phases" />
                <PhaseList phases={fallbackPhases} />
              </div>
            ) : (
              <UpgradeTimeline forkName={props.forkName} column={showStatus} />
            )}
          </div>
        )}
      </div>
      {props.footer}
    </ZoomPanel>
  );
};
