import React from 'react';
import { Link } from '../navigation';
import { ClientTeamPerspective, EIP } from '../../types';
import type { PendingProposal } from '../../data/pending-proposals';
import { ALL_CLIENT_TEAMS } from '../../constants/client-teams';
import { getEipLayer, getHeadlinerDiscussionLink, getLaymanTitle, getProposalPrefix } from '../../utils';
import { getHeadlinerOutcome, HeadlinerOutcome } from '../../domain/eips/upgradeEipTable';
import { isClickForRowContent } from '../../utils/rowClick';
import { Tooltip } from '../ui';
import { EipTitleText, ExternalLinkIcon, LayerBadge, SectionHeading, TableFrame, TableHead, Th } from './EipTableParts';

interface HeadlinerProposalsProps {
  forkName: string;
  /** Candidates in display order (`getHeadlinerCandidates`). */
  candidates: EIP[];
  pendingProposals: PendingProposal[];
  perspectives?: ClientTeamPerspective[];
  /** True while the fork is still choosing its headliners. */
  selecting: boolean;
  open: boolean;
  onToggle: () => void;
  /** EIPs that also have a row in the EIP table, whose `eip-N` id that row holds. */
  tableEipIds: Set<number>;
  onOpenDrawer: (eipId: number) => (event: React.MouseEvent) => void;
  handleExternalLinkClick: (linkType: string, url: string) => void;
  targetEipId?: number | null;
}

const OUTCOMES: Record<HeadlinerOutcome, { label: string; className: string }> = {
  selected: {
    label: 'Selected',
    className: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  },
  'selected-then-declined': {
    label: 'Selected, later declined',
    className: 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300',
  },
  'under-consideration': {
    label: 'Under consideration',
    className: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300',
  },
  'not-selected': {
    label: 'Not selected',
    className: 'text-slate-500 dark:text-slate-400',
  },
  withdrawn: {
    label: 'Withdrawn',
    className: 'text-slate-500 dark:text-slate-400',
  },
};

const OutcomeLabel: React.FC<{ outcome: HeadlinerOutcome | 'pending' }> = ({ outcome }) => {
  const { label, className } =
    outcome === 'pending'
      ? { label: 'Pending EIP', className: 'text-slate-500 dark:text-slate-400 italic' }
      : OUTCOMES[outcome];
  return <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded whitespace-nowrap ${className}`}>{label}</span>;
};

const LinkCell: React.FC<{ url: string | null; label: string; onClick: () => void }> = ({ url, label, onClick }) => (
  <td className="w-8 pr-3 py-2.5 align-top text-right">
    {url && (
      <Tooltip text={label}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClick}
          aria-label={label}
          className="inline-flex text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
        >
          <ExternalLinkIcon />
        </a>
      </Tooltip>
    )}
  </td>
);

export const HeadlinerProposals: React.FC<HeadlinerProposalsProps> = ({
  forkName,
  candidates,
  pendingProposals,
  perspectives = [],
  selecting,
  open,
  onToggle,
  tableEipIds,
  onOpenDrawer,
  handleExternalLinkClick,
  targetEipId = null,
}) => {
  const total = candidates.length + pendingProposals.length;
  if (total === 0) return null;

  const posts = ALL_CLIENT_TEAMS.flatMap(team => {
    const url = perspectives.find(p => p.teamName === team.name)?.headlinerBlogPostUrl;
    return url ? [{ ...team, url }] : [];
  });

  return (
    <section id="headliner-proposals" className="space-y-3">
      <SectionHeading
        id="headliner-proposals"
        title="Headliner Proposals"
        count={total}
        info={`Headliners are the most important features of a network upgrade. ${
          selecting ? 'These proposals are under consideration.' : 'The community considered these proposals.'
        }`}
      >
        <button
          onClick={onToggle}
          aria-expanded={open}
          aria-controls="headliner-proposals-list"
          className="ml-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          {open ? 'Hide' : 'Show'}
          <svg className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </SectionHeading>

      {open && (
        <div id="headliner-proposals-list" className="space-y-3">
          {posts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 mr-1">Client team perspectives:</span>
              {posts.map(team => (
                <a
                  key={team.name}
                  href={team.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleExternalLinkClick('client_perspective', team.url)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-purple-300 hover:text-purple-700 dark:hover:border-purple-500 dark:hover:text-purple-300 transition-colors"
                >
                  <span className={`text-[10px] font-semibold ${team.type === 'EL' ? 'text-indigo-600 dark:text-indigo-300' : 'text-teal-600 dark:text-teal-300'}`}>
                    {team.type}
                  </span>
                  {team.name}
                </a>
              ))}
            </div>
          )}

          <TableFrame>
            <TableHead>
              <Th className="hidden sm:table-cell whitespace-nowrap">EIP</Th>
              <Th>Proposal</Th>
              <Th className="hidden sm:table-cell">Layer</Th>
              <Th>Outcome</Th>
              <Th flush className="w-8 pr-3">
                <span className="sr-only">Proposal discussion</span>
              </Th>
            </TableHead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {candidates.map(eip => {
                const number = `${getProposalPrefix(eip)}-${eip.id}`;
                const discussion = getHeadlinerDiscussionLink(eip, forkName);
                // An EIP that also has a table row leaves `eip-N` to that row.
                const rowId = tableEipIds.has(eip.id) ? `headliner-eip-${eip.id}` : `eip-${eip.id}`;
                return (
                  <tr
                    key={eip.id}
                    id={rowId}
                    onClick={event => {
                      if (!isClickForRowContent(event)) onOpenDrawer(eip.id)(event);
                    }}
                    className={`cursor-pointer transition-colors ${
                      eip.id === targetEipId && !tableEipIds.has(eip.id)
                        ? 'bg-purple-50 dark:bg-purple-900/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                    }`}
                  >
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
                      <span className="sm:hidden block text-[11px] font-mono text-slate-500 dark:text-slate-400">{number}</span>
                      <Link
                        to={`/eips/${eip.id}`}
                        onClick={onOpenDrawer(eip.id)}
                        className="text-sm text-slate-900 dark:text-slate-100 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
                      >
                        <EipTitleText title={getLaymanTitle(eip)} />
                      </Link>
                    </td>
                    <td className="hidden sm:table-cell px-3 py-2.5 whitespace-nowrap align-top">
                      <LayerBadge layer={getEipLayer(eip)} />
                    </td>
                    <td className="px-3 py-2.5 align-top">
                      <OutcomeLabel outcome={getHeadlinerOutcome(eip, forkName, selecting)} />
                    </td>
                    <LinkCell
                      url={discussion}
                      label="Headliner proposal discussion"
                      onClick={() => discussion && handleExternalLinkClick('headliner_discussion', discussion)}
                    />
                  </tr>
                );
              })}
              {pendingProposals.map(proposal => (
                <tr key={proposal.id} id={`pending-${proposal.id}`}>
                  <td className="hidden sm:table-cell px-3 py-2.5 align-top text-xs text-slate-400">—</td>
                  <td className="px-3 py-2.5 align-top">
                    <span className="text-sm text-slate-900 dark:text-slate-100">{proposal.title}</span>
                  </td>
                  <td className="hidden sm:table-cell px-3 py-2.5 whitespace-nowrap align-top">
                    <LayerBadge layer={proposal.layer} />
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <OutcomeLabel outcome="pending" />
                  </td>
                  <LinkCell
                    url={proposal.forumLink}
                    label="Forum discussion"
                    onClick={() => handleExternalLinkClick('pending_proposal', proposal.forumLink)}
                  />
                </tr>
              ))}
            </tbody>
          </TableFrame>
        </div>
      )}
    </section>
  );
};
