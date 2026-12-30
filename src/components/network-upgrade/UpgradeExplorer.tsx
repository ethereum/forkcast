import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Link, toHref, useLocation, useNavigate } from '../navigation';
import { shortUpgradeName, type NetworkUpgrade } from '../../data/upgrades';
import { chunkRows, getForkStops, getHistoryUrl, getIncludedEips, type ForkStop } from '../../domain/upgrades/forkStops';
import { getCurrentStretch, getMacroTimeline } from '../../domain/upgrades/summary';
import { getUpgradeStatusColor } from '../../utils/colors';
import { EipLink } from '../eip/EipLink';
import { UpgradeMascot } from '../ui';
import { UpgradePhaseMarks } from '../ui/UpgradePhaseMarks';
import { OverviewSection } from './OverviewSection';
import { HereDot, stopDotClass, UpgradeStop, type StopTone } from './UpgradeStop';
import { PanelHeader } from './UpgradeTimeline';
import { ZoomConnector } from './ZoomConnector';
import { ZoomPanel } from './ZoomPanel';

/** How many of an upgrade's EIPs sit at each stage, keyed by upgrade id. */
type UpgradeEipCounts = Record<string, { label: string; param: string; count: number }[]>;

export interface UpgradeExplorerProps {
  eipCounts: UpgradeEipCounts;
  /** Titles of the EIPs that the forks without a page list in their panels. */
  eipTitles: Record<number, string>;
}

// Tailwind's `md`, below which a row has no room for its stops.
const WIDE_QUERY = '(min-width: 768px)';

const subscribeWide = (onChange: () => void) => {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

const useIsWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE_QUERY).matches, () => true);

const PanelTitle: React.FC<{
  name: string;
  path?: string;
  mascotId?: string;
  status: string;
  tagline: string;
  badge?: { label: string; className: string };
}> = ({
  name,
  path,
  mascotId,
  status,
  tagline,
  badge,
}) => (
  <div className="mb-4">
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xl font-medium text-slate-900 dark:text-slate-100">
        {path ? (
          <Link to={path} className="hover:text-purple-700 dark:hover:text-purple-300 transition-colors">
            {name}
          </Link>
        ) : (
          name
        )}
        {mascotId && <UpgradeMascot upgradeId={mascotId} size="text-xl" />}
        {badge && (
          <span className={`px-2 py-0.5 text-[11px] font-medium rounded ${badge.className}`}>
            {badge.label}
          </span>
        )}
      </h2>
      <span className={`px-2.5 py-0.5 text-xs font-medium rounded ${getUpgradeStatusColor(status)}`}>{status}</span>
    </div>
    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{tagline}</p>
  </div>
);

const panelLinkClass =
  'text-xs font-medium text-purple-700 hover:text-purple-900 dark:text-purple-300 dark:hover:text-purple-200 transition-colors';

const externalLink = (href: string, label: string) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={panelLinkClass}>
    {label} ↗
  </a>
);

const eipLink = (id: number) => (
  <EipLink eipId={id} className={panelLinkClass}>
    Open EIP-{id} →
  </EipLink>
);

/** What a fork without a page here has to say for itself. */
const describeStop = (stop: ForkStop): { tagline: string; description: string; links: React.ReactNode } => {
  switch (stop.kind) {
    case 'bpo':
      return {
        tagline: stop.bpo.tagline,
        description: '',
        links: eipLink(stop.bpo.metaEipId),
      };
    case 'soft':
      return {
        tagline: stop.soft.tagline,
        description: stop.status === 'Live' ? stop.soft.description : `${stop.soft.beforehand} ${stop.soft.description}`,
        links: (
          <>
            {externalLink(stop.soft.releasesUrl, 'Check client releases')}
            {eipLink(stop.soft.eipId)}
          </>
        ),
      };
    case 'history':
    case 'upgrade': {
      const links = externalLink(getHistoryUrl(stop.id), 'Read more on ethereum.org');
      return stop.kind === 'history'
        ? { tagline: stop.fork.tagline, description: stop.fork.description, links }
        : // An upgrade's description restates its tagline and explains its name.
          { tagline: stop.upgrade.tagline, description: '', links };
    }
  }
};

const KIND_BADGES: Partial<Record<ForkStop['kind'], { label: string; className: string }>> = {
  bpo: { label: 'Blob-parameter-only fork', className: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300' },
  soft: { label: 'Soft fork', className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
};

/** The time of day, for a soft fork, whose activation is a deadline for node operators. */
const activationText = (stop: ForkStop): string => {
  const time = stop.kind === 'soft' ? ` at ${stop.soft.activatesAt.slice(11, 16)} UTC` : '';
  return stop.status === 'Live' ? `Live on mainnet since ${stop.activationDate}` : `Activates on mainnet ${stop.activationDate}${time}`;
};

const BlobChange: React.FC<{ label: string; change: [number, number] }> = ({ label, change: [before, after] }) => (
  <div>
    <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
    <dd className="mt-0.5 text-2xl font-light tabular-nums text-slate-500 dark:text-slate-400">
      {before} <span className="text-base">→</span>{' '}
      <span className="font-medium text-slate-900 dark:text-slate-100">{after}</span>
    </dd>
  </div>
);

/** For a fork without a page here: what it did, when, and where to read more. */
const BriefPanel: React.FC<{ stop: ForkStop; eipTitles: UpgradeExplorerProps['eipTitles'] }> = ({ stop, eipTitles }) => {
  const eips = getIncludedEips(stop);
  const { tagline, description, links } = describeStop(stop);
  return (
    <ZoomPanel>
      <PanelTitle
        name={stop.name}
        mascotId={stop.kind === 'upgrade' ? stop.id : undefined}
        status={stop.status}
        tagline={tagline}
        badge={KIND_BADGES[stop.kind]}
      />
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <strong className="font-semibold text-slate-900 dark:text-slate-100">{activationText(stop)}.</strong> {description}
      </p>
      {stop.kind === 'bpo' && (
        <dl className="mt-4 flex gap-x-8 sm:gap-x-10">
          <BlobChange label="Target blobs per block" change={stop.bpo.blobTarget} />
          <BlobChange label="Max blobs per block" change={stop.bpo.blobMax} />
        </dl>
      )}
      {eips.length > 0 ? (
        <div className="mt-4" role="group" aria-labelledby="included-eips-label">
          <PanelHeader id="included-eips-label" label="EIPs">
            {links}
          </PanelHeader>
          <ul className="grid gap-x-8 gap-y-1.5 md:grid-cols-2 text-xs">
            {eips.map(id => (
              <li key={id} className="min-w-0">
                <EipLink eipId={id} title={eipTitles[id]} className="group/eip flex gap-2.5">
                  <span className="w-8 shrink-0 text-right tabular-nums text-slate-500 dark:text-slate-400">{id}</span>
                  <span className="truncate text-slate-700 dark:text-slate-200 group-hover/eip:text-purple-700 dark:group-hover/eip:text-purple-300 transition-colors">
                    {eipTitles[id]}
                  </span>
                </EipLink>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1">{links}</p>
      )}
    </ZoomPanel>
  );
};

const UpgradePanel: React.FC<{ upgrade: NetworkUpgrade; counts: UpgradeEipCounts[string] }> = ({ upgrade, counts }) => (
  <OverviewSection
    forkName={upgrade.id}
    status={upgrade.status}
    activationDate={upgrade.activationDate}
    activationDetails={upgrade.activationDetails}
    pageHref={toHref(upgrade.path)}
    fallbackPhases={getMacroTimeline(upgrade)}
    header={
      <PanelTitle
        name={shortUpgradeName(upgrade.name)}
        path={upgrade.path}
        mascotId={upgrade.id}
        status={upgrade.status}
        tagline={upgrade.tagline}
      />
    }
    footer={
      <div className="mt-4 pt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-purple-200/60 dark:border-purple-900/50 text-xs">
        <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="font-semibold uppercase tracking-wider text-[11px] text-slate-500 dark:text-slate-400">EIPs</span>
          {counts.map(({ label, param, count }) => (
            <a
              key={param}
              href={`${toHref(upgrade.path)}?stage=${param}`}
              className="text-slate-600 hover:text-purple-700 dark:text-slate-300 dark:hover:text-purple-300 transition-colors"
            >
              {label} <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">{count}</span>
            </a>
          ))}
        </span>
        <Link
          to={upgrade.path}
          className={panelLinkClass}
        >
          Open {shortUpgradeName(upgrade.name)} →
        </Link>
      </div>
    }
  />
);

/** Stops per row of the winding timeline. */
const COLUMNS = 5;

const LINE = 'border-indigo-200 dark:border-indigo-800';

const stopTone = (stop: ForkStop): StopTone => (stop.kind === 'bpo' || stop.kind === 'soft' ? stop.kind : 'major');

const phaseMarks = (stop: ForkStop, className: string) =>
  stop.kind === 'upgrade' && stop.status !== 'Live' && <UpgradePhaseMarks upgrade={stop.upgrade} className={className} />;

const stopElementId = (id: string) => `fork-${id}`;

interface TimelineProps {
  stops: ForkStop[];
  selected: ForkStop;
  onSelect: (id: string, button: HTMLElement) => void;
  panel: React.ReactNode;
}

/**
 * Every fork on one line that winds up the page: it starts at the bottom, turns back at
 * each edge, and leaves through an arrow at the top right. The picked stop is projected
 * up onto a panel above the line. The panel keeps one size, so picking another stop moves
 * nothing but the projection, and stays in view while the older rows are scrolled to.
 *
 * Each row's block is exactly as tall as the distance between its line and the next one
 * down, so a bend is a box of the block's height with a border on its outer sides.
 */
const WindingTimeline: React.FC<TimelineProps> = ({ stops, selected, onSelect, panel }) => {
  const { lastLiveIndex, elapsed } = getCurrentStretch(stops, Date.now());
  const rows = chunkRows(stops, COLUMNS);
  // Today's place in columns along the whole line, where stop n is centred on n + 0.5.
  // Kept clear of the stops either side of it.
  const here = elapsed === null ? null : lastLiveIndex + 0.7 + elapsed * 0.6;

  return (
    <ZoomConnector className="mb-12" sourceKey={selected.id}>
      {/* Tall enough for the fullest panel, so every pick gets the same box. It sticks below
          the site nav where the screen is tall enough to leave the timeline room. */}
      <div className="z-10 mb-10 grid min-h-[24rem] lg:min-h-[18.5rem] [@media(min-height:700px)]:sticky top-[4.5rem]">
        {panel}
      </div>
      <nav aria-label="Network upgrades">
        {rows
          .map((row, r) => {
            // The last row always runs rightward, into the arrow.
            const rightward = (rows.length - 1 - r) % 2 === 0;
            const isFirst = r === 0;
            const isLast = r === rows.length - 1;
            // The bend below this row, on the side where the row beneath it ends.
            const bendRight = !rightward;
            const hereShare = here !== null && Math.floor(here / COLUMNS) === r ? (here % COLUMNS) / COLUMNS : null;

            return (
              <div key={r} className={`relative pt-4 ${isFirst ? '' : 'pb-5'}`}>
                {!isFirst && (
                  <div
                    aria-hidden="true"
                    className={`absolute top-[21px] h-[calc(100%+2px)] w-8 border-y-2 ${LINE} ${
                      bendRight ? 'right-0 border-r-2 rounded-r-[2rem]' : 'left-0 border-l-2 rounded-l-[2rem]'
                    }`}
                  />
                )}

                <div aria-hidden="true" className="absolute inset-x-8 top-[21px]">
                  <div
                    className={`h-0.5 ${rightward ? 'bg-gradient-to-r' : 'bg-gradient-to-l'} ${
                      isFirst ? 'from-transparent' : 'from-indigo-200 dark:from-indigo-800'
                    } via-indigo-200 dark:via-indigo-800 via-15% ${
                      isLast ? 'to-cyan-200 dark:to-cyan-800' : 'to-indigo-200 dark:to-indigo-800'
                    }`}
                  />
                  {isLast && (
                    <svg
                      className={`absolute top-1/2 -translate-y-1/2 w-2 h-3 text-cyan-200 dark:text-cyan-800 ${
                        rightward ? 'left-full -ml-px' : 'right-full -mr-px rotate-180'
                      }`}
                      viewBox="0 0 8 12"
                      fill="currentColor"
                    >
                      <path d="M0 0 L8 6 L0 12 Z" />
                    </svg>
                  )}
                  {/* Which way time runs along this row, midway between its second and third stops. */}
                  <svg
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2.5 text-indigo-300 dark:text-indigo-600 ${
                      rightward ? 'left-2/5' : 'left-3/5 rotate-180'
                    }`}
                    viewBox="0 0 8 10"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 1 L6 5 L2 9" />
                  </svg>
                </div>

                <div className="relative mx-8 grid grid-cols-5 items-start">
                  {row.map((stop, i) => {
                    const style = { gridColumnStart: rightward ? i + 1 : COLUMNS - i, gridRowStart: 1 };
                    const isSelected = stop === selected;
                    return (
                      <button
                        key={stop.id}
                        type="button"
                        onClick={e => onSelect(stop.id, e.currentTarget)}
                        aria-pressed={isSelected}
                        style={style}
                        // The scroll margin clears the sticky panel, so tabbing to a stop never leaves it underneath.
                        className="group flex flex-col items-center justify-self-center rounded scroll-mt-20 [@media(min-height:700px)]:scroll-mt-[30rem] lg:[@media(min-height:700px)]:scroll-mt-[25rem] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple-500"
                      >
                        <UpgradeStop
                          name={stop.name}
                          date={stop.activationDate}
                          live={stop.status === 'Live'}
                          isCurrent={isSelected}
                          zoomed
                          tone={stopTone(stop)}
                          mascot={stop.kind === 'upgrade' ? stop.upgrade.mascot?.emoji : undefined}
                        >
                          {phaseMarks(stop, 'mt-1 mb-0.5 w-full')}
                        </UpgradeStop>
                      </button>
                    );
                  })}
                  {hereShare !== null && (
                    <span
                      className="absolute top-0 -translate-x-1/2"
                      style={{ left: `${(rightward ? hereShare : 1 - hereShare) * 100}%` }}
                    >
                      <HereDot />
                      <span className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 text-[10px] font-medium whitespace-nowrap text-purple-600 dark:text-purple-400">we are here</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
          .reverse()}
      </nav>
    </ZoomConnector>
  );
};

/** The same line without the bends, for phones: newest at the top, the picked stop expanding in place. */
const VerticalTimeline: React.FC<TimelineProps> = ({ stops, selected, onSelect, panel }) => {
  const { lastLiveIndex, elapsed } = getCurrentStretch(stops, Date.now());
  return (
    <ol aria-label="Network upgrades, newest first" className="mb-12">
      {stops
        .map((stop, i) => {
          const isSelected = stop === selected;
          return (
            <li key={stop.id} id={stopElementId(stop.id)} className="relative pl-6 pb-2 scroll-mt-16">
              {/* Down to the next dot, 22px into the next item. */}
              {i > 0 && <span aria-hidden="true" className="absolute left-[4.5px] top-[22px] -bottom-[22px] w-px bg-indigo-200 dark:bg-indigo-800" />}
              <span
                aria-hidden="true"
                className={`absolute left-0 top-[17px] w-2.5 h-2.5 rounded-full ${
                  isSelected ? 'bg-purple-400 dark:bg-purple-500' : stopDotClass(stopTone(stop), stop.status === 'Live')
                }`}
              />
              <button
                type="button"
                onClick={e => onSelect(stop.id, e.currentTarget)}
                aria-expanded={isSelected}
                className="w-full min-h-11 flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span className={`text-sm ${isSelected ? 'font-semibold' : 'font-medium'} text-slate-900 dark:text-slate-100`}>
                  {stop.name}
                </span>
                <span className="flex items-center gap-3">
                  {phaseMarks(stop, 'w-16')}
                  <span className="w-20 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{stop.activationDate}</span>
                </span>
              </button>
              {isSelected && panel}
              {elapsed !== null && i === lastLiveIndex + 1 && (
                <span className="mt-3 flex items-center text-[10px] font-medium text-purple-600 dark:text-purple-400">
                  <span className="absolute left-[-1px]">
                    <HereDot />
                  </span>
                  we are here
                </span>
              )}
            </li>
          );
        })
        .reverse()}
    </ol>
  );
};

/**
 * Every fork on one timeline, with the picked one opened up in a panel. The pick
 * lives in the hash (`/upgrades/#heze`), defaulting to the next fork to activate, of any kind.
 */
export const UpgradeExplorer: React.FC<UpgradeExplorerProps> = ({ eipCounts, eipTitles }) => {
  const isWide = useIsWide();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [stops] = React.useState(() => getForkStops(Date.now()));
  const nextFork = stops.find(s => s.status !== 'Live');
  const selected = stops.find(s => s.id === hash.slice(1)) ?? nextFork ?? stops[stops.length - 1];

  // On the vertical timeline the panel moves with the pick, shifting what is below it.
  // Scroll by the same amount, so the stop just picked stays under the pointer.
  const pressed = useRef<{ button: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!pressed.current) return;
    const { button, top } = pressed.current;
    pressed.current = null;
    window.scrollBy({ top: button.getBoundingClientRect().top - top, behavior: 'instant' });
  }, [selected]);

  // A link to a fork far down the vertical timeline should arrive at it. The hash can't do
  // that by itself: the stops aren't in the page until this renders.
  const arrivedAt = useRef(isWide || hash.slice(1) !== selected.id ? null : selected.id);
  useEffect(() => {
    if (arrivedAt.current) document.getElementById(stopElementId(arrivedAt.current))?.scrollIntoView({ behavior: 'instant' });
  }, []);

  const onSelect = (id: string, button: HTMLElement) => {
    if (id === selected.id) return;
    pressed.current = { button, top: button.getBoundingClientRect().top };
    navigate({ hash: id }, { replace: true });
  };

  const panel =
    selected.kind === 'upgrade' && !selected.upgrade.disabled ? (
      <UpgradePanel upgrade={selected.upgrade} counts={eipCounts[selected.id] ?? []} />
    ) : (
      <BriefPanel stop={selected} eipTitles={eipTitles} />
    );

  const Timeline = isWide ? WindingTimeline : VerticalTimeline;
  return <Timeline stops={stops} selected={selected} onSelect={onSelect} panel={panel} />;
};
