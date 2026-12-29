import React from 'react';
import { Link } from '../navigation';
import { ActivationDetails } from '../../data/upgrades';
import { getUpgradeTimeline, hasOverview } from '../../domain/upgrades/summary';
import { useAnalytics } from '../../hooks/useAnalytics';
import { PanelHeader, UpgradeTimeline } from './UpgradeTimeline';

interface OverviewSectionProps {
  forkName: string;
  status: string;
  activationDate?: string;
  activationDetails?: ActivationDetails;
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

const StatusText: React.FC<OverviewSectionProps> = ({ forkName, status, activationDate, activationDetails }) => {
  const { trackLinkClick } = useAnalytics();
  const fork = forkName.toLowerCase();

  if (fork === 'heze') {
    return (
      <Lede headline="Formerly Hegotá">
        Hegotá was split on <Link to="/calls/acde/252" className={linkClass}>ACDE 252</Link> (December 29). Heze keeps{' '}
        <a href="#eip-8483" className={linkClass}>post-quantum key registration</a>, a step in the{' '}
        <Link to="/pqai" className={linkClass}>PQAI transition</Link>, and two smaller consensus-layer
        changes. <Link to="/upgrade/izar" className={linkClass}>Izar</Link> follows, then{' '}
        <Link to="/upgrade/bogota" className={linkClass}>Bogotá</Link> with Frame Transactions.
      </Lede>
    );
  }

  if (fork === 'izar') {
    return (
      <Lede headline="Post-quantum consensus">
        <a href="#eip-8558" className={linkClass}>PQ-Orbit</a> is the headliner, an interim step until leanVM is
        ready. Izar follows <Link to="/upgrade/heze" className={linkClass}>Heze</Link>, where validators register
        their post-quantum keys.
      </Lede>
    );
  }

  if (fork === 'bogota') {
    return (
      <Lede headline="Split from Hegotá">
        <Link to="/calls/acde/252" className={linkClass}>ACDE 252</Link> moved <a href="#eip-8141" className={linkClass}>Frame Transaction</a> and the other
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
                  <Link to="/eips/2780" className={linkClass}>EIP-2780</Link>; estimate gas per transfer.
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
 * that. Tinted because it is the page's one dated, changing block, set apart from the
 * reference material below; purple is the page's "now" colour. The tint is
 * mixed into the page colour rather than laid over it, so the panel is opaque and hides
 * the `ZoomConnector` lines that run behind it.
 */
export const OverviewSection: React.FC<OverviewSectionProps> = props => {
  const showStatus = hasOverview(props.forkName, props.status, props.activationDetails);
  const showTimeline = !!getUpgradeTimeline(props.forkName);
  if (!showStatus && !showTimeline) return null;

  return (
    <section
      id="overview"
      aria-label="Status"
      data-zoom-target=""
      className="rounded-lg border border-purple-300 dark:border-purple-800 shadow-sm dark:shadow-none bg-[color-mix(in_oklab,var(--color-purple-50)_60%,var(--color-slate-50))] dark:bg-[color-mix(in_oklab,var(--color-purple-950)_20%,var(--color-slate-900))] px-4 py-3.5 sm:px-5"
    >
      <div className={showStatus && showTimeline ? 'grid gap-3.5 lg:grid-cols-[3fr_2fr] lg:gap-0' : undefined}>
        {showStatus && (
          <div role="group" aria-labelledby="overview-status-label" className="lg:pr-6">
            <PanelHeader id="overview-status-label" label="Status" />
            <div className="space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <StatusText {...props} />
            </div>
          </div>
        )}
        {showTimeline && (
          <div className={showStatus ? 'lg:border-l lg:border-purple-200/60 lg:dark:border-purple-900/50 lg:pl-6' : undefined}>
            <UpgradeTimeline forkName={props.forkName} column={showStatus} />
          </div>
        )}
      </div>
    </section>
  );
};
