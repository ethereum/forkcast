import React from 'react';
import { Link } from '../navigation';
import { EIP, InclusionStage } from '../../types';
import {
  getEipLayer,
  getForkRelationship,
  getHeadlinerDiscussionLink,
  getHeadlinerMark,
  getInclusionStage,
  getLaymanTitle,
  getProposalPrefix,
} from '../../utils';
import { getInclusionStageColor } from '../../utils/colors';
import { getTableStage, getTableStages, matchesEipQuery } from '../../domain/eips/upgradeEipTable';
import { SegmentedControl, Tooltip } from '../ui';
import { isClickForRowContent } from '../../utils/rowClick';
import { EipTitleText, ExternalLinkIcon, LayerBadge, TableFrame, TableHead, Th } from './EipTableParts';

type LayerFilter = 'all' | 'EL' | 'CL';

interface UpgradeEipTableProps {
  /** Every EIP the table can show, in display order (`getTableEips`). */
  eips: EIP[];
  forkName: string;
  upgradeStatus: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  layerFilter: LayerFilter;
  onLayerFilterChange: (filter: LayerFilter) => void;
  showLayerFilter: boolean;
  selectedStages: Set<InclusionStage>;
  onStagesChange: (stages: Set<InclusionStage>) => void;
  /** Restores the default search, layer and stage filters. */
  onReset: () => void;
  showChampions: boolean;
  /** Opens an EIP in the drawer; the handler itself leaves modifier and middle clicks alone. */
  onOpenDrawer: (eipId: number) => (event: React.MouseEvent) => void;
  handleExternalLinkClick: (linkType: string, url: string) => void;
  /** The EIP the URL hash points at, highlighted. */
  targetEipId?: number | null;
}

const LAYER_OPTIONS = [
  { value: 'all', label: 'All layers' },
  { value: 'EL', label: 'EL', title: 'Execution Layer' },
  { value: 'CL', label: 'CL', title: 'Consensus Layer' },
] as const;

const StageBadge: React.FC<{ stage: InclusionStage }> = ({ stage }) => {
  const tableStage = getTableStage(stage);
  return (
    <Tooltip text={tableStage?.description ?? stage}>
      <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded whitespace-nowrap ${getInclusionStageColor(stage)}`}>
        {tableStage?.label ?? stage}
      </span>
    </Tooltip>
  );
};

const ChampionCell: React.FC<{ eip: EIP; forkName: string }> = ({ eip, forkName }) => {
  const champions = (getForkRelationship(eip, forkName)?.champions ?? []).filter(c => c.name);
  if (champions.length === 0) {
    // A declined EIP needs no champion, so its absence is no gap worth flagging.
    if (getInclusionStage(eip, forkName) === 'Declined for Inclusion') {
      return <span className="text-xs text-slate-400">—</span>;
    }
    return <span className="text-xs text-amber-600 dark:text-amber-400/90 italic whitespace-nowrap">Not yet assigned</span>;
  }

  const names = (
    <span className="text-xs text-slate-600 dark:text-slate-300">
      {champions.map((c, i) => (
        <React.Fragment key={c.name}>
          {i > 0 && ' & '}
          <span className="whitespace-nowrap">{c.name}</span>
        </React.Fragment>
      ))}
    </span>
  );
  const withContact = champions.filter(c => c.discord || c.telegram || c.email);
  if (withContact.length === 0) return names;

  const contact = (
    <span className="block space-y-1.5 text-left">
      {withContact.map(champion => (
        <span key={champion.name} className="block">
          {champions.length > 1 && <span className="block font-medium">{champion.name}</span>}
          {champion.discord && <span className="block">Discord: <span className="font-mono">{champion.discord}</span></span>}
          {champion.telegram && <span className="block">Telegram: <span className="font-mono">{champion.telegram}</span></span>}
          {champion.email && <span className="block">Email: <span className="font-mono">{champion.email}</span></span>}
        </span>
      ))}
    </span>
  );

  return (
    <span className="inline-flex items-baseline gap-1.5">
      {names}
      <Tooltip content={contact}>
        <svg
          className="w-3.5 h-3.5 self-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-help"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          role="img"
          aria-label={`Contact ${champions.map(c => c.name).join(' or ')}`}
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      </Tooltip>
    </span>
  );
};

export const UpgradeEipTable: React.FC<UpgradeEipTableProps> = ({
  eips,
  forkName,
  upgradeStatus,
  searchQuery,
  onSearchChange,
  layerFilter,
  onLayerFilterChange,
  showLayerFilter,
  selectedStages,
  onStagesChange,
  onReset,
  showChampions,
  onOpenDrawer,
  handleExternalLinkClick,
  targetEipId = null,
}) => {
  const stageOf = (eip: EIP) => getInclusionStage(eip, forkName);

  // Search and layer narrow the chip counts; the stage chips then pick among those.
  const matching = eips.filter(
    eip =>
      (layerFilter === 'all' || getEipLayer(eip) === layerFilter) &&
      matchesEipQuery(eip, searchQuery)
  );
  const stages = getTableStages(upgradeStatus).filter(s => eips.some(eip => stageOf(eip) === s.stage));
  const rows = matching.filter(eip => selectedStages.has(stageOf(eip)));

  const showStageColumn = new Set(rows.map(stageOf)).size > 1;
  const showChampionColumn = showChampions && rows.some(eip => stageOf(eip) !== 'Declined for Inclusion');
  const showMarkColumn = rows.some(eip => getHeadlinerMark(eip, forkName));
  const discussionLinks = new Map(
    rows.flatMap(eip => {
      const link = getHeadlinerMark(eip, forkName) ? getHeadlinerDiscussionLink(eip, forkName) : null;
      return link ? [[eip.id, link] as const] : [];
    })
  );

  const toggleStage = (stage: InclusionStage) => {
    const next = new Set(selectedStages);
    if (next.has(stage)) next.delete(stage);
    else next.add(stage);
    onStagesChange(next);
  };

  const openFromRow = (eipId: number) => (event: React.MouseEvent<HTMLElement>) => {
    if (!isClickForRowContent(event)) onOpenDrawer(eipId)(event);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="relative w-full lg:w-60">
          <input
            type="search"
            placeholder="Filter by number or title…"
            aria-label="Filter EIPs"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            className="w-full px-3 py-1.5 text-base sm:text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        {showLayerFilter && (
          <SegmentedControl
            options={LAYER_OPTIONS}
            value={layerFilter}
            onChange={onLayerFilterChange}
            label="Filter by layer"
          />
        )}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by stage">
          {stages.map(({ stage, label, description }) => {
            const active = selectedStages.has(stage);
            const count = matching.filter(eip => stageOf(eip) === stage).length;
            return (
              <button
                key={stage}
                onClick={() => toggleStage(stage)}
                aria-pressed={active}
                title={description}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border transition-colors cursor-pointer ${
                  active
                    ? `${getInclusionStageColor(stage)} border-transparent`
                    : 'border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-500'
                } ${count === 0 ? 'opacity-50' : ''}`}
              >
                {label}
                <span className={active ? 'opacity-70' : 'text-slate-400'}>{count}</span>
              </button>
            );
          })}
        </div>
        <span className="ml-auto text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {rows.length} of {eips.length} EIPs
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No EIPs match these filters.{' '}
          <button
            onClick={onReset}
            className="text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 underline decoration-1 underline-offset-2"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <TableFrame>
          <TableHead>
            {showMarkColumn && (
              <Th flush className="w-6 pl-3">
                <span className="sr-only">Headliner</span>
              </Th>
            )}
            <Th className="hidden sm:table-cell whitespace-nowrap">EIP</Th>
            <Th>Title</Th>
            {showStageColumn && <Th>Stage</Th>}
            <Th className="hidden sm:table-cell">Layer</Th>
            {showChampionColumn && <Th className="hidden md:table-cell">Champion</Th>}
            {discussionLinks.size > 0 && (
              <Th flush className="w-8 pr-3">
                <span className="sr-only">Headliner proposal</span>
              </Th>
            )}
          </TableHead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
            {rows.map(eip => {
              const mark = getHeadlinerMark(eip, forkName);
              const notice = getForkRelationship(eip, forkName)?.notice;
              const discussionLink = discussionLinks.get(eip.id);
              const number = `${getProposalPrefix(eip)}-${eip.id}`;

              return (
                <tr
                  key={eip.id}
                  id={`eip-${eip.id}`}
                  onClick={openFromRow(eip.id)}
                  className={`cursor-pointer transition-colors ${
                    eip.id === targetEipId
                      ? 'bg-purple-50 dark:bg-purple-900/20'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                  }`}
                >
                  {showMarkColumn && (
                    <td className="w-6 pl-3 pr-0 py-2.5 align-top">
                      {mark && (
                        <Tooltip text={mark.label}>
                          <span className="text-purple-400 cursor-help">{mark.symbol}</span>
                        </Tooltip>
                      )}
                    </td>
                  )}
                  <td className="hidden sm:table-cell px-3 py-2.5 whitespace-nowrap align-top">
                    <Link
                      to={`/eips/${eip.id}`}
                      onClick={onOpenDrawer(eip.id)}
                      className="text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
                    >
                      {number}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    {/* Below `sm` the number column is dropped and the number sits over the title. */}
                    <span className="sm:hidden block text-[11px] font-mono text-slate-500 dark:text-slate-400">{number}</span>
                    <Link
                      to={`/eips/${eip.id}`}
                      onClick={onOpenDrawer(eip.id)}
                      className="text-sm text-slate-900 dark:text-slate-100 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
                    >
                      <EipTitleText title={getLaymanTitle(eip)} />
                    </Link>
                    {notice && (
                      <Tooltip text={notice.title} className="ml-1.5 align-[-2px]">
                        <svg
                          className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300 cursor-help"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                          aria-label={`Notice: ${notice.title}`}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                        </svg>
                      </Tooltip>
                    )}
                  </td>
                  {showStageColumn && (
                    <td className="px-3 py-2.5 align-top">
                      <StageBadge stage={getInclusionStage(eip, forkName)} />
                    </td>
                  )}
                  <td className="px-3 py-2.5 whitespace-nowrap align-top hidden sm:table-cell">
                    <LayerBadge layer={getEipLayer(eip)} />
                  </td>
                  {showChampionColumn && (
                    <td className="px-3 py-2.5 align-top hidden md:table-cell">
                      <ChampionCell eip={eip} forkName={forkName} />
                    </td>
                  )}
                  {discussionLinks.size > 0 && (
                    <td className="w-8 pr-3 py-2.5 align-top text-right">
                      {discussionLink && (
                        <Tooltip text="Headliner proposal">
                          <a
                            href={discussionLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleExternalLinkClick('headliner_discussion', discussionLink)}
                            className="inline-flex text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
                            aria-label="Headliner proposal discussion"
                          >
                            <ExternalLinkIcon />
                          </a>
                        </Tooltip>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
      )}
    </div>
  );
};
