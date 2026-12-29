import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from './navigation';
import { eipsData } from '../data/eips';
import { getPendingProposalsForFork } from '../data/pending-proposals';
import { useAnalytics } from '../hooks/useAnalytics';
import { ClientTeamPerspective, InclusionStage } from '../types';
import {
  getInclusionStage,
  getEipIdFromHash,
} from '../utils';
import { getUpgradeStatusColor } from '../utils/colors';
import {
  getHeadlinerCandidates,
  getStageFromSectionHash,
  getTableEips,
  getTableStages,
  parseStageParam,
  serializeStageParam
} from '../domain/eips/upgradeEipTable';
import { getUpgradeTimeline, hasOverview } from '../domain/upgrades/summary';
import { ActivationDetails, shortUpgradeName } from '../data/upgrades';
import { UpgradeMascot } from './ui';
import { EipDrawer } from './eip/EipDrawer';
import {
  NetworkUpgradeTimeline,
  OverviewSection,
  ZoomConnector,
  HeadlinerProposals,
  SectionHeading,
  UpgradeEipTable
} from './network-upgrade';

type LayerFilter = 'all' | 'EL' | 'CL';

// Upgrade page display modes control which sections are visible.
// headlinerSelection hides the EIP table and treats headliner candidates as still undecided.
type UpgradePageMode = 'default' | 'headlinerSelection';

/** Upgrades still in planning, whose pages show champions and headliner proposals. */
const PLANNED_FORKS = new Set(['heze', 'izar', 'bogota']);

const getUpgradePageMode = (forkName: string): UpgradePageMode => {
  // Keep per-fork mode overrides as data so future forks can opt into a mode in one place.
  const upgradePageModeByFork: Partial<Record<string, UpgradePageMode>> = {};
  return upgradePageModeByFork[forkName.toLowerCase()] ?? 'default';
};

const ANCHOR_SCROLL_GAP = 24;

const getAnchorScrollOffset = () => {
  const stickyHeader = document.querySelector('header.sticky');
  if (!(stickyHeader instanceof HTMLElement)) {
    return 80;
  }

  return stickyHeader.getBoundingClientRect().height + ANCHOR_SCROLL_GAP;
};

const scrollToElement = (element: HTMLElement, behavior: ScrollBehavior = 'smooth') => {
  const top = element.getBoundingClientRect().top + window.scrollY - getAnchorScrollOffset();
  window.scrollTo({ top, behavior });
};

interface PublicNetworkUpgradePageProps {
  forkName: string;
  displayName: string;
  description: string;
  status: string;
  activationDate?: string;
  metaEipLink?: string;
  clientTeamPerspectives?: ClientTeamPerspective[];
  activationDetails?: ActivationDetails;
  /** Id in `networkUpgrades`, to show that upgrade's mascot beside the title. */
  mascotUpgradeId?: string;
  /** When true, omit the standalone "All Network Upgrades" back-link for embedding inside a layout. */
  embedded?: boolean;
  /** When true, also omit the header section (title, description, meta-eip link). */
  skipHeader?: boolean;
}

const PublicNetworkUpgradePage: React.FC<PublicNetworkUpgradePageProps> = ({
  forkName,
  displayName,
  description,
  status,
  activationDate,
  metaEipLink,
  clientTeamPerspectives,
  activationDetails,
  mascotUpgradeId,
  embedded = false,
  skipHeader = false
}) => {
  // Determine display mode for this upgrade page
  const pageMode = getUpgradePageMode(forkName);
  const isGlamsterdam = forkName.toLowerCase() === 'glamsterdam';
  const isPlanned = PLANNED_FORKS.has(forkName.toLowerCase());
  const showLayerFilter = isGlamsterdam || forkName.toLowerCase() === 'heze';
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const layerParam = searchParams.get('layer');
  const layerFilter: LayerFilter =
    showLayerFilter && (layerParam === 'EL' || layerParam === 'CL') ? layerParam : 'all';
  const searchQuery = searchParams.get('filter') ?? '';

  const [drawerEipId, setDrawerEipId] = useState<number | null>(null);
  const lastScrolledHashRef = useRef<string | null>(null);
  const { trackUpgradeView, trackLinkClick } = useAnalytics();

  const eips = useMemo(
    () => eipsData.filter(eip => eip.forkRelationships.some(fork => fork.forkName.toLowerCase() === forkName.toLowerCase())),
    [forkName]
  );
  const tableEips = useMemo(
    () => (pageMode === 'headlinerSelection' ? [] : getTableEips(eips, forkName, status)),
    [eips, forkName, status, pageMode]
  );
  const tableEipIds = useMemo(() => new Set(tableEips.map(eip => eip.id)), [tableEips]);
  const selectingHeadliners = pageMode === 'headlinerSelection';
  const headlinerCandidates = useMemo(
    () => getHeadlinerCandidates(eips, forkName, selectingHeadliners),
    [eips, forkName, selectingHeadliners]
  );
  // Past headliner races matter to few readers, so the list starts closed unless the
  // fork is still choosing or a link points into it.
  const [headlinersOpen, setHeadlinersOpen] = useState(selectingHeadliners);
  const availableStages = useMemo(
    () => getTableStages(status).map(s => s.stage).filter(stage => tableEips.some(eip => getInclusionStage(eip, forkName) === stage)),
    [status, tableEips, forkName]
  );
  const stageParam = searchParams.get('stage');
  const selectedStages = useMemo(
    () => parseStageParam(stageParam, availableStages),
    [stageParam, availableStages]
  );

  const replaceParams = (update: (params: URLSearchParams) => void, hash = location.hash) => {
    const next = new URLSearchParams(searchParams);
    update(next);
    const search = next.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '', hash }, { replace: true });
  };

  const setOrDelete = (params: URLSearchParams, key: string, value: string | null) => {
    if (value === null) params.delete(key);
    else params.set(key, value);
  };

  const handleSearchChange = (query: string) =>
    replaceParams(p => setOrDelete(p, 'filter', query.trim() ? query : null));

  const handleLayerFilterChange = (layer: LayerFilter) =>
    replaceParams(p => setOrDelete(p, 'layer', layer === 'all' ? null : layer));

  const handleStagesChange = (stages: Set<InclusionStage>, hash = location.hash) =>
    replaceParams(p => setOrDelete(p, 'stage', serializeStageParam(stages, availableStages)), hash);

  const resetFilters = () =>
    replaceParams(p => ['filter', 'layer', 'stage'].forEach(key => p.delete(key)));

  // A stage anchor (`#proposed-for-inclusion`) becomes a stage filter on the table; an
  // `#eip-N` anchor makes sure its row's stage is showing. A plain effect, not a layout
  // effect: the navigation hooks subscribe to URL changes in their own effects, and a
  // change made before they have would go unheard.
  useEffect(() => {
    const hashStage = getStageFromSectionHash(location.hash);
    if (hashStage && availableStages.includes(hashStage)) {
      handleStagesChange(new Set([hashStage]), '#eips');
      return;
    }
    const anchorEipId = getEipIdFromHash(location.hash);
    const anchorEip = anchorEipId === null ? undefined : tableEips.find(eip => eip.id === anchorEipId);
    if (anchorEip) {
      const stage = getInclusionStage(anchorEip, forkName);
      if (!selectedStages.has(stage)) handleStagesChange(new Set([...selectedStages, stage]));
    }
    const pointsIntoHeadliners =
      location.hash === '#headliner-proposals' ||
      location.hash.startsWith('#pending-') ||
      (anchorEipId !== null && !anchorEip && headlinerCandidates.some(eip => eip.id === anchorEipId));
    if (pointsIntoHeadliners) setHeadlinersOpen(true);
    // Only a new hash should re-run this; the filters it sets would otherwise loop back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.hash]);

  // Scroll to the hash target once it has rendered. Keyed on the hash alone, so later
  // filter changes don't yank the page back to it.
  useEffect(() => {
    if (!location.hash) {
      lastScrolledHashRef.current = null;
      return;
    }
    const scrollKey = `${location.pathname}${location.hash}`;
    if (lastScrolledHashRef.current === scrollKey) return;

    const element = document.getElementById(location.hash.substring(1));
    if (!element) return;

    lastScrolledHashRef.current = scrollKey;
    const frame = requestAnimationFrame(() => scrollToElement(element, 'auto'));
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash, selectedStages, headlinersOpen]);

  // Track upgrade view
  useEffect(() => {
    trackUpgradeView(forkName);
  }, [forkName, trackUpgradeView]);

  // Scroll to top when navigating to page (unless there's a hash)
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.hash]);

  const handleExternalLinkClick = (linkType: string, url: string) => {
    trackLinkClick(linkType, url);
  };

  // The EIP links stay real anchors, so keep every navigating gesture — modifier
  // clicks, middle click, "open in new tab" — and only take over the plain click.
  const openDrawer = (eipId: number) => (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    setDrawerEipId(eipId);
  };


  const content = (
      <div className="max-w-4xl mx-auto">
        {/* Header — absent when embedded under a page that draws its own */}
        {(!embedded || !skipHeader) && (
        <div className="mb-8">
          {!embedded && (
            <Link to="/upgrades" className="text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-slate-100 mb-6 inline-block text-sm font-medium">
              ← All Network Upgrades
            </Link>
          )}

          {!skipHeader && (
          <div>
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between lg:justify-start gap-3 mb-3">
                  <h1 className="text-3xl font-light text-slate-900 dark:text-slate-100 tracking-tight">
                    <span className="lg:hidden">{shortUpgradeName(displayName)}</span>
                    <span className="hidden lg:inline">{displayName}</span>
                    {mascotUpgradeId && <UpgradeMascot upgradeId={mascotUpgradeId} className="ml-2" />}
                  </h1>
                  <span className={`lg:hidden px-3 py-1 text-xs font-medium rounded ${getUpgradeStatusColor(status)}`}>
                    {status}
                  </span>
                </div>
                <p className="text-base text-slate-600 dark:text-slate-300 mb-2 leading-relaxed max-w-2xl">{description}</p>
                {metaEipLink && (
                  <div>
                    <a
                      href={metaEipLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleExternalLinkClick('meta_eip_discussion', metaEipLink)}
                      className="inline-flex items-center gap-1.5 text-sm text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 underline decoration-1 underline-offset-2 transition-colors"
                    >
                      View Meta EIP Discussion
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                  </div>
                )}
              </div>
              <div className="hidden lg:block">
                <span className={`px-3 py-1 text-xs font-medium rounded ${getUpgradeStatusColor(status)}`}>
                  {status}
                </span>
              </div>
            </div>
          </div>
          )}
        </div>
        )}

        {/* The status panel is the current upgrade's box on the strip, opened up. */}
        <ZoomConnector className="mb-8">
          <NetworkUpgradeTimeline
            currentForkName={forkName}
            zoomed={hasOverview(forkName, status, activationDetails) || !!getUpgradeTimeline(forkName)}
          />
          <OverviewSection
            forkName={forkName}
            status={status}
            activationDate={activationDate}
            activationDetails={activationDetails}
          />
        </ZoomConnector>

        <div className="space-y-8">
          {tableEips.length > 0 && (
            <section className="space-y-3" id="eips">
              <SectionHeading id="eips" title="EIPs" />
              <UpgradeEipTable
                eips={tableEips}
                forkName={forkName}
                upgradeStatus={status}
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                layerFilter={layerFilter}
                onLayerFilterChange={handleLayerFilterChange}
                showLayerFilter={showLayerFilter}
                selectedStages={selectedStages}
                onStagesChange={stages => handleStagesChange(stages)}
                onReset={resetFilters}
                showChampions={isGlamsterdam || isPlanned}
                onOpenDrawer={openDrawer}
                handleExternalLinkClick={handleExternalLinkClick}
                targetEipId={getEipIdFromHash(location.hash)}
              />
            </section>
          )}

          {(pageMode === 'headlinerSelection' || isGlamsterdam || isPlanned) && (
            <HeadlinerProposals
              forkName={forkName}
              candidates={headlinerCandidates}
              pendingProposals={getPendingProposalsForFork(forkName)}
              perspectives={clientTeamPerspectives}
              selecting={selectingHeadliners}
              open={headlinersOpen}
              onToggle={() => setHeadlinersOpen(open => !open)}
              tableEipIds={tableEipIds}
              onOpenDrawer={openDrawer}
              handleExternalLinkClick={handleExternalLinkClick}
              targetEipId={getEipIdFromHash(location.hash)}
            />
          )}

          {eips.length === 0 && !isPlanned && (
            <div className="text-center py-16">
              <p className="text-slate-500 dark:text-slate-400 text-sm">No improvements found for this network upgrade.</p>
            </div>
          )}
        </div>

        <EipDrawer eipId={drawerEipId} onClose={() => setDrawerEipId(null)} />
      </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6">
      {content}
    </div>
  );
};

export default PublicNetworkUpgradePage;
