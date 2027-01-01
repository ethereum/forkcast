import { useEffect, useCallback, useState, type ReactNode } from 'react';
import { Link, useNavigate } from './navigation';
import { getDevnetSpec, getDevnetSeriesSiblings } from '../data/devnet-specs';
import { getDevnetLedger } from '../data/devnet-ledgers';
import DevnetLedger from './network/DevnetLedger';
import { devnetPhase } from '../domain/networks/devnetLedger';
import { loadSpecSections } from '../data/devnet-spec-sections';
import {
  droppedEips,
  hasClientSupport,
  hasScopeTable,
  previousSpecIds,
} from '../domain/networks/specSections';
import { SpecNotes, SpecSections } from './network/DevnetSpecView';
import type { SpecSection } from '../types/devnet-spec-sections';
import { getNetworkEntry, getNetworkMetadata, isPublicNetworkKey } from '../domain/networks/networks';
import { getPromotedDevnet } from '../domain/networks/promotedDevnets';
import { buildForkRows, getExecutionGenesisTimestamp, type ForkRow } from '../domain/networks/forkSchedule';
import { parseMarkdownLinks, parseMarkdownBold, parseMarkdownCode, containsMarkdownTable, parseMarkdownTable } from '../utils/markdown';
import type {
  DevnetSpec,
  ClientSupportMatrix,
  ClientSupportStatus,
  EipDevnetStatus,
} from '../types';
import type { BlobScheduleEntry, NetworkEntry, NetworkMetadataLink } from '../types/networks';
import { parseNetworkKey, shadowForkLabel } from '../domain/networks/networkKeys';

/** Extract category key from a network id, e.g. "bal-devnet-3" → "bal" */
function parseCategoryKey(id: string): string {
  return parseNetworkKey(id)?.categoryKey ?? id;
}

/**
 * What this network is, where the id alone doesn't say it: the network a shadow
 * fork copies, and whether cartographoor still reports the network as running.
 * A torn-down network keeps its page, so the state has to be on it.
 */
function NetworkBadges({ id, networkEntry }: { id: string; networkEntry: NetworkEntry | null }) {
  const shadowFork = shadowForkLabel(id);
  const retired = networkEntry?.status === 'inactive';
  if (!shadowFork && !retired) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {shadowFork && (
        <span className="px-2 py-0.5 text-xs font-medium rounded bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
          {shadowFork}
        </span>
      )}
      {retired && (
        <span className="px-2 py-0.5 text-xs font-medium rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
          No longer running
        </span>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: EipDevnetStatus }) {
  if (!status) return null;
  const styles: Record<string, string> = {
    updated:
      'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    new: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
    new_optional:
      'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
    unchanged: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  };
  const optionalStyle =
    'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400';
  if (status === 'new_optional') {
    return (
      <span className="inline-flex gap-1">
        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${styles.new}`}>
          New
        </span>
        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${optionalStyle}`}>
          Optional
        </span>
      </span>
    );
  }
  if (status === 'optional') {
    return (
      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${optionalStyle}`}>
        Optional
      </span>
    );
  }
  if (status === 'required') {
    return (
      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
        Required
      </span>
    );
  }
  const labels: Record<string, string> = {
    updated: 'Updated',
    unchanged: 'Unchanged',
    new: 'New',
  };
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

function SupportCell({ status }: { status: ClientSupportStatus }) {
  const map: Record<
    string,
    { icon: string; color: string; label: string }
  > = {
    supported: {
      icon: '✓',
      color:
        'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
      label: 'Supported',
    },
    not_supported: {
      icon: '✗',
      color: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
      label: 'Not supported',
    },
    in_progress: {
      icon: '🔨',
      color:
        'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
      label: 'In progress',
    },
    unknown: {
      icon: '?',
      color:
        'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400',
      label: 'Unknown',
    },
  };

  const entry = map[status];
  if (entry) {
    return (
      <span
        className={`inline-flex items-center justify-center w-8 h-8 rounded text-sm font-medium ${entry.color}`}
        title={entry.label}
      >
        {entry.icon}
      </span>
    );
  }

  // Non-standard value — may contain markdown links (e.g., branch/PR column)
  return (
    <span
      className="inline-block px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400 whitespace-nowrap"
      title={status}
    >
      {parseMarkdownLinks(status)}
    </span>
  );
}

function ClientMatrix({
  title,
  data,
}: {
  /** Omit where the matrix sits under a heading of its own already. */
  title?: string;
  data: ClientSupportMatrix;
}) {
  if (data.clients.length === 0) return null;

  return (
    <section className={title ? 'mt-8' : undefined}>
      {title && (
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">{title}</h2>
      )}
      <div className="overflow-x-auto -mx-4 px-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">
                EIP
              </th>
              {data.clients.map((client) => (
                <th
                  key={client}
                  className="py-2 px-2 font-medium text-slate-600 dark:text-slate-400 text-center"
                >
                  {client}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.matrix.map((row) => (
              <tr
                key={row.eipNumber}
                className="border-b border-slate-100 dark:border-slate-800"
              >
                <td className="py-2 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {row.label}
                </td>
                {data.clients.map((client) => (
                  <td key={client} className="py-2 px-2 text-center">
                    <SupportCell status={row.support[client] || 'unknown'} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// parseMarkdownCode leaves backticks inside a link's text alone, so a link
// written as [`org/repo@commit`](url) would show them literally.
const stripCodeInLinkText = (text: string) => text.replace(/\[`([^`\]]+)`\]/g, '[$1]');

const renderInline = (text: string) =>
  parseMarkdownCode(parseMarkdownLinks(stripCodeInLinkText(text)));

// Bold is split out first so a `**…**` span can wrap a link or a code span; the
// shared parsers handle bold last, after links and code have already split it.
function renderGoal(text: string): ReactNode[] {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{renderInline(part)}</strong> : <span key={i}>{renderInline(part)}</span>,
  );
}

const ICON_PATHS: Record<string, string | string[]> = {
  explorer: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  faucet: 'M12 2C12 2 6 9.5 6 14a6 6 0 0012 0c0-4.5-6-12-6-12z',
  code: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4',
  signal: 'M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.14 0M1.394 9.393c5.857-5.858 15.355-5.858 21.213 0',
  monitor: [
    'M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    'M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
  ],
  check: 'M9 12l2 3 4-6m6 3a9 9 0 11-18 0 9 9 0 0118 0z',
  sync: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  document: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  link: 'M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14',
  branch: 'M6 3v12m0 0a3 3 0 103 3 3 3 0 00-3-3zm12-6a3 3 0 10-3-3 3 3 0 003 3zm0 0a9 9 0 01-9 9',
  archive: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4',
  folder: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z',
};

function ResourceIcon({ name }: { name: string }) {
  const paths = ICON_PATHS[name] || ICON_PATHS.link;
  const pathList = Array.isArray(paths) ? paths : [paths];
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      {pathList.map((d, i) => (
        <path key={i} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
      ))}
    </svg>
  );
}

// A series' metadata links open with its headline EIPs ("EIP-8141: Frame
// Transaction"). On a page that lists the devnet's EIPs they repeat the list.
const isEipLink = (link: NetworkMetadataLink) => /^EIP-\d+\b/.test(link.title);

function ResourceLinks({ networkEntry, metadataLinks, omitEipLinks = false }: { networkEntry: NetworkEntry | null; metadataLinks: NetworkMetadataLink[] | null; omitEipLinks?: boolean }) {
  const serviceUrls = networkEntry?.serviceUrls;
  const genesisConfig = networkEntry?.genesisConfig;

  // `short` is what a phone shows, where the grid is three narrow columns.
  const links: Array<{ label: string; short?: string; url: string; icon: string }> = [];
  if (serviceUrls?.explorer) links.push({ label: 'Block Explorer', short: 'Explorer', url: serviceUrls.explorer, icon: 'explorer' });
  if (serviceUrls?.beaconExplorer) links.push({ label: 'Beacon Explorer', short: 'Beacon', url: serviceUrls.beaconExplorer, icon: 'explorer' });
  if (serviceUrls?.dora) links.push({ label: 'Explorer (Dora)', short: 'Dora', url: serviceUrls.dora, icon: 'explorer' });
  if (serviceUrls?.faucet) links.push({ label: 'Faucet', url: serviceUrls.faucet, icon: 'faucet' });
  if (serviceUrls?.jsonRpc) links.push({ label: 'JSON-RPC', url: serviceUrls.jsonRpc, icon: 'code' });
  if (serviceUrls?.beaconRpc) links.push({ label: 'Beacon API', url: serviceUrls.beaconRpc, icon: 'signal' });
  if (serviceUrls?.forkmon) links.push({ label: 'Forkmon', url: serviceUrls.forkmon, icon: 'monitor' });
  if (serviceUrls?.forky) links.push({ label: 'Forky', url: serviceUrls.forky, icon: 'branch' });
  if (serviceUrls?.tracoor) links.push({ label: 'Tracoor', url: serviceUrls.tracoor, icon: 'archive' });
  if (serviceUrls?.assertoor) links.push({ label: 'Assertoor', url: serviceUrls.assertoor, icon: 'check' });
  if (serviceUrls?.checkpointSync) links.push({ label: 'Checkpoint Sync', short: 'Checkpoint', url: serviceUrls.checkpointSync, icon: 'sync' });
  const clConfig =
    genesisConfig?.consensusLayer?.find(f => f.path.endsWith('/config.yaml')) ??
    genesisConfig?.metadata?.find(f => f.path.endsWith('/config.yaml'));
  const elGenesis = genesisConfig?.executionLayer?.find(f => f.path.endsWith('/genesis.json'));
  if (clConfig) links.push({ label: 'CL Config', url: clConfig.url, icon: 'document' });
  if (elGenesis) links.push({ label: 'EL Genesis', url: elGenesis.url, icon: 'document' });
  if (serviceUrls?.devnetSpec) links.push({ label: 'Network Config', short: 'Configs', url: serviceUrls.devnetSpec, icon: 'folder' });
  if (metadataLinks) {
    for (const link of metadataLinks) {
      if (omitEipLinks && isEipLink(link)) continue;
      links.push({ label: link.title, url: link.url, icon: 'link' });
    }
  }

  if (links.length === 0) return null;

  const grid = (
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-1">
        {links.map(({ label, short, url, icon }) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 py-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
          >
            <ResourceIcon name={icon} />
            <span className="sm:hidden">{short ?? label}</span>
            <span className="hidden sm:inline">{label}</span>
          </a>
        ))}
      </div>
  );

  return (
    <div className="mb-8">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-3">
        Resources
      </h2>
      {grid}
    </div>
  );
}

function NetworkPageLayout({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const { prev, next } = getDevnetSeriesSiblings(id);
  const navigate = useNavigate();

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft' && prev) navigate(`/networks/${prev}`);
      if (e.key === 'ArrowRight' && next) navigate(`/networks/${next}`);
    },
    [prev, next, navigate],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link
            to="/networks"
            className="text-sm text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
          >
            &larr; Back to Networks
          </Link>
          <div className="flex items-center gap-3">
            {(prev || next) && (
              <nav className="flex items-center gap-1 text-sm">
                {prev ? (
                  <Link
                    to={`/networks/${prev}`}
                    className="px-2 py-1 rounded text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                    title={prev}
                  >
                    &larr; Prev
                  </Link>
                ) : (
                  <span className="px-2 py-1 text-slate-300 dark:text-slate-600">
                    &larr; Prev
                  </span>
                )}
                <span className="text-slate-300 dark:text-slate-600">|</span>
                {next ? (
                  <Link
                    to={`/networks/${next}`}
                    className="px-2 py-1 rounded text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                    title={next}
                  >
                    Next &rarr;
                  </Link>
                ) : (
                  <span className="px-2 py-1 text-slate-300 dark:text-slate-600">
                    Next &rarr;
                  </span>
                )}
              </nav>
            )}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function SpecHeaderLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:border-purple-400 dark:hover:border-purple-500 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
    >
      {label}
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
      </svg>
    </a>
  );
}

const specEipNumbers = (spec: DevnetSpec) => spec.eips.map((eip) => eip.number);

/** The predecessor devnets a spec names, with the EIPs each ran. One with no scraped spec is skipped. */
function previousSpecs(devnetId: string, sections: SpecSection[]) {
  return previousSpecIds(sections, devnetId).flatMap((id) => {
    const previous = getDevnetSpec(id);
    return previous ? [{ id, eips: specEipNumbers(previous) }] : [];
  });
}

/**
 * The spec page as typed blocks: `undefined` while loading, `null` for a spec
 * that has only its summary, which then renders the summary's own sections.
 */
function useSpecSections(id: string): SpecSection[] | null | undefined {
  const [state, setState] = useState<{ id: string; sections: SpecSection[] | null }>();
  useEffect(() => {
    let current = true;
    loadSpecSections(id)
      // A file that fails to load (a chunk gone after a deploy) leaves the
      // summary view, which needs nothing more than the spec already in hand.
      .catch(() => null)
      .then((sections) => {
        if (current) setState({ id, sections });
      });
    return () => {
      current = false;
    };
  }, [id]);
  return state?.id === id ? state.sections : undefined;
}

function DevnetSpecContent({ spec, networkEntry, metadata, eipTitles }: { spec: DevnetSpec; networkEntry: NetworkEntry | null; metadata: { links: NetworkMetadataLink[] | null; description: string } | null; eipTitles: Record<string, string> }) {
  // The scraped title is regenerated on every re-scrape, so a promoted devnet's
  // public name is curated instead.
  const promoted = getPromotedDevnet(spec.id);
  const ledger = getDevnetLedger(spec.id);
  // Before launch the ledger leads the page; afterwards the spec does, and the
  // ledger follows the EIP list as the record of how that scope was reached.
  const ledgerPhase = devnetPhase({
    networkStatus: networkEntry?.status,
    genesisTime: spec.genesisTime,
    now: Date.now(),
  });
  // A status marks how an EIP changed since the series' previous devnet, so a
  // first devnet has none and the column would be blank.
  const showEipStatus = spec.eips.some((eip) => eip.status);
  const sections = useSpecSections(spec.id);
  // With a scope table on the page, the ledger's Status follows it instead of leading.
  const scopeTable = !!sections && hasScopeTable(spec.eips.length, sections);
  // When ethPandaOps last edited the spec; an older scrape lacks the edit time.
  const specEditedAt = spec.editedAt ?? spec.scrapedAt;
  // Once the spec has content it is the reference: the ledger adds only what
  // calls and Discord said after the spec last changed, beside the scope.
  const freshLedger =
    ledger && sections && ledgerPhase !== 'ended' ? (
      <DevnetLedger ledger={ledger} phase={ledgerPhase} specUpdatedAt={specEditedAt} part="fresh" />
    ) : null;
  // A spec page that was a stub when scraped leaves nothing to show but the title.
  const specIsEmpty =
    sections === null &&
    !ledger &&
    spec.announcements.length === 0 &&
    spec.eips.length === 0 &&
    !spec.goals;

  // A matrix is drawn where the spec puts it, under the heading it has there;
  // one the section view finds no place for goes at the foot of the page, titled.
  const placed = (kind: 'elClients' | 'clClients') =>
    sections ? hasClientSupport(sections, kind) : false;
  const hasEl = spec.elClientSupport.matrix.length > 0;
  const hasCl = spec.clClientSupport.matrix.length > 0;
  const dropped = sections ? droppedEips(specEipNumbers(spec), sections, previousSpecs(spec.id, sections)) : [];
  const inlineMatrices = {
    elClients:
      hasEl && placed('elClients') ? <ClientMatrix data={spec.elClientSupport} /> : undefined,
    clClients:
      hasCl && placed('clClients') ? <ClientMatrix data={spec.clClientSupport} /> : undefined,
  };
  return (
    <NetworkPageLayout id={spec.id}>
        {/* Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {promoted?.name ?? spec.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
            {promoted && (
              <>
                <span>{promoted.label}</span>
                <span>&middot;</span>
                <span className="font-mono">{spec.id}</span>
                <span>&middot;</span>
                {networkEntry?.chainId !== undefined && (
                  <>
                    <span>Chain ID {networkEntry.chainId}</span>
                    <span>&middot;</span>
                  </>
                )}
              </>
            )}
            {spec.genesisTime && (
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Launched{' '}
                {new Date(spec.genesisTime * 1000).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            )}
            {networkEntry && (
              <SpecHeaderLink
                href={`https://ethpandaops.io/networks/${spec.id}/`}
                label="ethPandaOps Dashboard"
              />
            )}
            {spec.sourceUrl && <SpecHeaderLink href={spec.sourceUrl} label="View Specification" />}
            {/* The date the spec page last changed, kept beside the link to it so it
                can't be read as the network's or this page's. */}
            <span>
              Spec updated{' '}
              {new Date(specEditedAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>
          <NetworkBadges id={spec.id} networkEntry={networkEntry} />
        </div>

        {/* Same-spec notice */}
        {spec.sameSpecAs && (
          <div className="mb-8 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
            This devnet used the same spec as{' '}
            <Link
              to={`/networks/${spec.sameSpecAs}`}
              className="text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 font-medium transition-colors"
            >
              {spec.sameSpecAs}
            </Link>.
          </div>
        )}

        {specIsEmpty && (
          <p className="mb-8 text-sm text-slate-600 dark:text-slate-400">
            Forkcast has not picked up any content from this devnet&apos;s spec yet.{' '}
            <a
              href={spec.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-1 underline-offset-2 hover:text-slate-900 dark:hover:text-slate-200"
            >
              Read the spec on ethPandaOps
            </a>
            .
          </p>
        )}

        {/* What ethPandaOps puts first on the spec: the target, scope changes, blockers. */}
        {sections && <SpecNotes sections={sections} />}

        {/* People come to a devnet page for these links, so they sit above the spec. */}
        {sections && (
          <ResourceLinks
            networkEntry={networkEntry}
            metadataLinks={metadata?.links ?? null}
            omitEipLinks
          />
        )}

        {/* Announcements */}
        {sections === null && spec.announcements.length > 0 && (
          <section className="mb-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-sm text-blue-900 dark:text-blue-200 overflow-hidden divide-y divide-blue-200 dark:divide-blue-800">
            {spec.announcements.map((text, i) => (
              <div key={i} className="flex gap-3 px-4 py-3">
                <svg className="w-4 h-4 shrink-0 mt-0.5 text-blue-400 dark:text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>
                  {containsMarkdownTable(text)
                    ? parseMarkdownTable(text).map((node, j) =>
                        typeof node === 'string'
                          ? <span key={j}>{parseMarkdownBold(parseMarkdownLinks(node))}</span>
                          : node
                      )
                    : parseMarkdownBold(parseMarkdownLinks(text))}
                </span>
              </div>
            ))}
          </section>
        )}

        {ledger && ledgerPhase === 'upcoming' && !sections && (
          <DevnetLedger ledger={ledger} phase={ledgerPhase} />
        )}

        {/* Spec References */}
        {(spec.specReferences.consensusSpecs ||
          spec.specReferences.executionSpecs) && (
          <div className="mb-8 flex flex-wrap gap-3">
            {spec.specReferences.consensusSpecs && (
              <a
                href={spec.specReferences.consensusSpecs.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Consensus Specs
                <span className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs font-mono">
                  {spec.specReferences.consensusSpecs.version}
                </span>
              </a>
            )}
            {spec.specReferences.executionSpecs && (
              <a
                href={spec.specReferences.executionSpecs.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Execution Specs
                <span className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs font-mono">
                  {spec.specReferences.executionSpecs.version}
                </span>
              </a>
            )}
          </div>
        )}

        {sections === null && (
          <ResourceLinks
            networkEntry={networkEntry}
            metadataLinks={metadata?.links ?? null}
            omitEipLinks
          />
        )}

        {/* A promoted devnet is run as a public testnet, so it gets the same
            schedules a public network page shows. Ordinary devnets activate
            everything at genesis, where the tables say nothing. */}
        {promoted && networkEntry && (
          <>
            <ForkSchedule rows={buildForkRows(networkEntry.forks, Date.now())} />
            <BlobSchedule schedule={networkEntry.blobSchedule ?? []} />
          </>
        )}

        {sections && (
          <SpecSections
            spec={spec}
            sections={sections}
            clientSupport={inlineMatrices}
            dropped={dropped}
            eipTitles={eipTitles}
            afterScope={scopeTable ? freshLedger : undefined}
          />
        )}
        {!scopeTable && freshLedger}

        {sections === null && spec.goals && (
          <section className="mt-8">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">
              {spec.goals.heading}
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700 dark:text-slate-300 marker:text-slate-400">
              {spec.goals.items.map((item, i) => (
                <li key={i}>
                  {renderGoal(item)}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* EIP List */}
        {sections === null && spec.eips.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">
              EIP List
            </h2>
            <div className="overflow-x-auto -mx-4 px-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">
                      EIP
                    </th>
                    <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">
                      Title
                    </th>
                    {showEipStatus && (
                      <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-400">
                        Status
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {spec.eips.map((eip) => (
                    <tr
                      key={eip.number}
                      className="border-b border-slate-100 dark:border-slate-800"
                    >
                      <td className="py-2 pr-4">
                        <Link
                          to={`/eips/${eip.number}`}
                          className="text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 font-medium transition-colors"
                        >
                          EIP-{eip.number}
                        </Link>
                      </td>
                      <td className="py-2 pr-4 text-slate-700 dark:text-slate-300">
                        {parseMarkdownCode(parseMarkdownLinks(eip.title))}
                      </td>
                      {showEipStatus && (
                        <td className="py-2">
                          <StatusBadge status={eip.status} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* The record of how the scope was reached, folded at the foot. */}
        {ledger && sections && (
          <DevnetLedger
            ledger={ledger}
            phase={ledgerPhase}
            specUpdatedAt={specEditedAt}
            part="history"
          />
        )}
        {ledger && !sections && ledgerPhase !== 'upcoming' && (
          <DevnetLedger ledger={ledger} phase={ledgerPhase} />
        )}

        {hasEl && !inlineMatrices.elClients && (
          <ClientMatrix title="Execution Layer Client Support" data={spec.elClientSupport} />
        )}
        {hasCl && !inlineMatrices.clClients && (
          <ClientMatrix title="Consensus Layer Client Support" data={spec.clClientSupport} />
        )}

    </NetworkPageLayout>
  );
}

function NetworkOnlyContent({ id, networkEntry, metadata }: { id: string; networkEntry: NetworkEntry | null; metadata: { links: NetworkMetadataLink[] | null; description: string } | null }) {

  return (
    <NetworkPageLayout id={id}>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
          {id}
        </h1>
        <div className="mt-2 flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          {networkEntry && (
            <a
              href={`https://ethpandaops.io/networks/${id}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-purple-600 dark:hover:text-purple-400 transition-colors underline decoration-1 underline-offset-2"
            >
              ethPandaOps Dashboard
            </a>
          )}
        </div>
        {metadata?.description && (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            {metadata.description}
          </p>
        )}
        <NetworkBadges id={id} networkEntry={networkEntry} />
      </div>

      <ResourceLinks
        networkEntry={networkEntry}
        metadataLinks={metadata?.links ?? null}
      />
    </NetworkPageLayout>
  );
}

const formatDate = (timestamp: number) =>
  new Date(timestamp * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

function ForkSchedule({ rows }: { rows: ForkRow[] }) {
  if (rows.length === 0) return null;

  return (
    <section className="mb-8">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">Fork Schedule</h2>
      <div className="overflow-x-auto -mx-4 px-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Upgrade</th>
              <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Consensus</th>
              <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Execution</th>
              <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-400">Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.timestamp}
                className={`border-b border-slate-100 dark:border-slate-800 ${
                  row.activated ? '' : 'bg-amber-50/60 dark:bg-amber-900/10'
                }`}
              >
                <td className="py-2 pr-4 align-top">
                  {row.upgradeName ? (
                    row.upgradePath ? (
                      <Link
                        to={row.upgradePath}
                        className="font-medium capitalize text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 transition-colors"
                      >
                        {row.upgradeName}
                      </Link>
                    ) : (
                      <span className="font-medium capitalize text-slate-700 dark:text-slate-300">
                        {row.upgradeName}
                      </span>
                    )
                  ) : (
                    <span className="text-slate-400 dark:text-slate-600">&mdash;</span>
                  )}
                  {!row.activated && Object.keys(row.minClientVersions).length > 0 && (
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Minimum client versions:{' '}
                      {Object.entries(row.minClientVersions)
                        .map(([client, version]) => `${client} ${version}`)
                        .join(', ')}
                    </div>
                  )}
                </td>
                <td className="py-2 pr-4 align-top text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {row.consensus ? (
                    <>
                      <span className="capitalize">{row.consensus.name}</span>
                      {row.consensus.epoch !== undefined && (
                        <span className="ml-1.5 font-mono text-xs text-slate-400 dark:text-slate-500">
                          epoch {row.consensus.epoch.toLocaleString()}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-600">&mdash;</span>
                  )}
                </td>
                <td className="py-2 pr-4 align-top text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {row.execution ? (
                    <>
                      <span className="capitalize">{row.execution.name.replace(/_/g, ' ')}</span>
                      {row.execution.block !== undefined && (
                        <span className="ml-1.5 font-mono text-xs text-slate-400 dark:text-slate-500">
                          block {row.execution.block.toLocaleString()}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-600">&mdash;</span>
                  )}
                </td>
                <td className="py-2 align-top text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {formatDate(row.timestamp)}
                  {!row.activated && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] font-medium rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                      upcoming
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BlobSchedule({ schedule }: { schedule: BlobScheduleEntry[] }) {
  if (!schedule || schedule.length === 0) return null;

  return (
    <section className="mb-8">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">Blob Schedule</h2>
      <div className="overflow-x-auto -mx-4 px-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Epoch</th>
              <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Date</th>
              <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-400">Max blobs per block</th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((step) => (
              <tr key={step.epoch} className="border-b border-slate-100 dark:border-slate-800">
                <td className="py-2 pr-4 font-mono text-slate-700 dark:text-slate-300">
                  {step.epoch.toLocaleString()}
                </td>
                <td className="py-2 pr-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {formatDate(step.timestamp)}
                </td>
                <td className="py-2 font-mono text-slate-700 dark:text-slate-300">
                  {step.maxBlobsPerBlock}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PublicNetworkContent({ id, networkEntry }: { id: string; networkEntry: NetworkEntry }) {
  const forkRows = buildForkRows(networkEntry.forks, Date.now());
  const executionGenesis = getExecutionGenesisTimestamp(networkEntry.forks);

  return (
    <NetworkPageLayout id={id}>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 capitalize">{id}</h1>
        {networkEntry.description && (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{networkEntry.description}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
          <SpecHeaderLink href={`https://ethpandaops.io/networks/${id}/`} label="ethPandaOps Dashboard" />
          {networkEntry.chainId !== undefined && <span>Chain ID {networkEntry.chainId}</span>}
          {executionGenesis !== null && (
            <>
              <span>&middot;</span>
              <span>Genesis {formatDate(executionGenesis)}</span>
            </>
          )}
          {/* Labelled for the layer it belongs to: on mainnet this is the Beacon
              Chain launch, which postdates the execution genesis above by 5 years. */}
          {networkEntry.genesisConfig?.genesisTime && (
            <>
              <span>&middot;</span>
              <span>Beacon genesis {formatDate(networkEntry.genesisConfig.genesisTime)}</span>
            </>
          )}
        </div>
      </div>

      {id !== 'mainnet' && <ResourceLinks networkEntry={networkEntry} metadataLinks={null} />}

      <ForkSchedule rows={forkRows} />

      <BlobSchedule schedule={networkEntry.blobSchedule ?? []} />
    </NetworkPageLayout>
  );
}

export default function NetworkDetailPage({
  id,
  eipTitles = {},
}: {
  id: string;
  /** Titles the page's spec view needs, resolved at build time. See `specEipTitles`. */
  eipTitles?: Record<string, string>;
}) {
  const spec = id ? getDevnetSpec(id) : undefined;
  const networkEntry = id ? getNetworkEntry(id) : null;
  const categoryKey = id ? parseCategoryKey(id) : '';
  const metadata = categoryKey ? getNetworkMetadata(categoryKey) : null;

  // Has a scraped spec — render the full detail page
  if (spec) {
    return (
      <DevnetSpecContent
        spec={spec}
        networkEntry={networkEntry}
        metadata={metadata}
        eipTitles={eipTitles}
      />
    );
  }

  // A public network (mainnet/sepolia/hoodi) — fork + blob schedule instead of a spec
  if (networkEntry && isPublicNetworkKey(id)) {
    return <PublicNetworkContent id={id} networkEntry={networkEntry} />;
  }

  // No spec, but check if there's network data for this ID
  if (id && (networkEntry || metadata)) {
    return <NetworkOnlyContent id={id} networkEntry={networkEntry} metadata={metadata} />;
  }

  // No spec or network data for this id. getStaticPaths only emits pages for real
  // specs and active networks, so unknown ids hit Astro's 404 and never reach here.
  return null;
}
