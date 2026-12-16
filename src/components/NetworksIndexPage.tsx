import React from 'react';
import { Link } from './navigation';
import FoldedSection from './network/FoldedSection';
import { useNetworks } from '../hooks/useNetworks';
import { devnetSpecs } from '../data/devnet-specs';
import { getKnownNetworkKeys, getNetworkEntry } from '../domain/networks/networks';
import {
  currentDevnets,
  pastDevnets,
  type ArchiveGroup,
  type CurrentDevnet,
} from '../domain/networks/networksIndex';
import { RETIRED_PUBLIC_NETWORKS } from '../domain/networks/retiredPublicNetworks';
import { getTodayDateString } from '../utils/localDate';
import type { NetworkEntry, PublicNetworkSummary } from '../types/networks';

const SERIES_COLORS: Record<string, string> = {
  heze: 'text-teal-600 dark:text-teal-400',
  bogota: 'text-teal-600 dark:text-teal-400',
  hegota: 'text-teal-600 dark:text-teal-400',
  bal: 'text-purple-600 dark:text-purple-400',
  epbs: 'text-purple-600 dark:text-purple-400',
  glamsterdam: 'text-purple-600 dark:text-purple-400',
  berlinterop: 'text-fuchsia-600 dark:text-fuchsia-400',
  eof: 'text-fuchsia-600 dark:text-fuchsia-400',
  fusaka: 'text-fuchsia-600 dark:text-fuchsia-400',
  peerdas: 'text-fuchsia-600 dark:text-fuchsia-400',
  pectra: 'text-indigo-600 dark:text-indigo-400',
  mekong: 'text-indigo-600 dark:text-indigo-400',
  dencun: 'text-lime-600 dark:text-lime-400',
  blob: 'text-amber-600 dark:text-amber-400',
  perf: 'text-rose-600 dark:text-rose-400',
  nft: 'text-emerald-600 dark:text-emerald-400',
  ssz: 'text-blue-600 dark:text-blue-400',
  daisugi: 'text-cyan-600 dark:text-cyan-400',
  pq: 'text-sky-600 dark:text-sky-400',
};

const seriesColor = (series: string) => SERIES_COLORS[series] ?? 'text-slate-600 dark:text-slate-400';

const H2 = 'text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3';
const MUTED = 'text-slate-600 dark:text-slate-400';
const ID_LINK =
  'font-mono text-sm font-medium text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 transition-colors';
const SMALL_LINK =
  'underline decoration-1 underline-offset-2 hover:text-slate-900 dark:hover:text-slate-200';

// The year is left off a date in the current one, which keeps the table to one
// line on a phone.
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(iso.slice(0, 4) === getTodayDateString().slice(0, 4) ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  });

function PublicNetworkTile({ network }: { network: PublicNetworkSummary }) {
  const identity =
    network.promotedLabel !== null ? network.key : `chain ${network.chainId ?? '—'}`;
  const fork = network.nextFork ?? network.latestFork;
  return (
    <Link
      to={`/networks/${network.key}`}
      className="block min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 hover:border-purple-400 dark:hover:border-purple-500 transition-colors"
    >
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-semibold capitalize text-purple-600 dark:text-purple-400">
          {network.displayName}
        </span>
        {/* Every public network but mainnet is a testnet, the promoted devnets included. */}
        {network.key !== 'mainnet' && (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
            Testnet
          </span>
        )}
      </div>
      <div className={`mt-0.5 truncate font-mono text-[11px] ${MUTED}`}>{identity}</div>
      {fork && (
        <div
          className={`truncate font-mono text-[11px] ${
            network.nextFork ? 'text-amber-600 dark:text-amber-400' : MUTED
          }`}
        >
          {network.nextFork ? `next: ${fork}` : fork}
        </div>
      )}
    </Link>
  );
}

const STATUS_STYLES: Record<CurrentDevnet['status'], string> = {
  live: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  upcoming: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
};

function dateText(row: CurrentDevnet) {
  if (row.status === 'live') return row.date ? `Since ${formatDate(row.date)}` : '—';
  return row.date ? `Target ${formatDate(row.date)}` : 'TBD';
}

function CurrentTable({ rows }: { rows: CurrentDevnet[] }) {
  const th = `text-left py-2 pr-4 font-medium ${MUTED}`;
  return (
    <div className="overflow-x-auto -mx-4 px-4">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-700">
            <th className={th}>Devnet</th>
            <th className={`${th} hidden sm:table-cell`}>Fork</th>
            <th className={th}>Status</th>
            <th className={th}>Date</th>
            <th className={`${th} hidden sm:table-cell`}>Links</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const links = [
              row.links.dora && { label: 'Dora', href: row.links.dora },
              row.links.rpc && { label: 'RPC', href: row.links.rpc },
              row.links.spec && { label: 'Spec', href: row.links.spec },
            ].filter((link): link is { label: string; href: string } => Boolean(link));
            return (
              <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800 align-top">
                <td className="py-2 pr-4 whitespace-nowrap">
                  <Link to={`/networks/${row.id}`} className={ID_LINK}>
                    {row.id}
                  </Link>
                  {row.shadowFork && (
                    <div className={`text-xs ${MUTED}`}>{row.shadowFork}</div>
                  )}
                </td>
                <td className="py-2 pr-4 hidden sm:table-cell whitespace-nowrap">
                  <span className="text-slate-700 dark:text-slate-300">{row.group}</span>
                  {row.group === 'Other' && (
                    <span className={`ml-1 text-xs uppercase ${seriesColor(row.series)}`}>
                      {row.series}
                    </span>
                  )}
                </td>
                <td className="py-2 pr-4">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-xs font-medium capitalize ${STATUS_STYLES[row.status]}`}
                  >
                    {row.status}
                  </span>
                </td>
                <td className="py-2 pr-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                  {dateText(row)}
                </td>
                <td className={`py-2 hidden sm:table-cell whitespace-nowrap text-xs ${MUTED}`}>
                  {links.map((link, i) => (
                    <span key={link.label}>
                      {i > 0 && ' · '}
                      <a href={link.href} target="_blank" rel="noopener noreferrer" className={SMALL_LINK}>
                        {link.label}
                      </a>
                    </span>
                  ))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ArchiveGroupBody({ group }: { group: ArchiveGroup }) {
  return (
    <div className="space-y-4">
      {group.series.map(({ series, devnets }) => (
        <div key={series}>
          <h3 className={`mb-1.5 text-xs font-semibold uppercase tracking-wide ${seriesColor(series)}`}>
            {series}
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
            {devnets.map((devnet) => (
              <li key={devnet.id} className="flex items-baseline gap-2 min-w-0">
                <Link to={`/networks/${devnet.id}`} className={`${ID_LINK} truncate`}>
                  {devnet.id}
                </Link>
                {devnet.date && (
                  <span className={`text-xs whitespace-nowrap ${MUTED}`}>{formatDate(devnet.date)}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * The networks index, for a core dev checking what is running and what comes
 * next. Public networks lead as a single compact row, then a table of the
 * devnets running now and planned next, then every earlier devnet folded by
 * fork, so a page that outlived its network can still be found.
 */
const NetworksIndexPage: React.FC = () => {
  const { publicNetworks } = useNetworks();
  const networks: Record<string, NetworkEntry> = Object.fromEntries(
    getKnownNetworkKeys().flatMap((key) => {
      const entry = getNetworkEntry(key);
      return entry ? [[key, entry]] : [];
    }),
  );
  const specs = devnetSpecs.map((spec) => ({
    id: spec.id,
    sourceUrl: spec.sourceUrl,
    announcements: spec.announcements,
    genesisTime: spec.genesisTime,
  }));
  const publicDevnets = new Set(
    publicNetworks.filter((network) => network.promotedLabel !== null).map((network) => network.key),
  );
  const current = currentDevnets({ networks, specs, publicDevnets, today: getTodayDateString() });
  const archive = pastDevnets({
    networks,
    specs,
    exclude: new Set([...current.map((row) => row.id), ...publicDevnets]),
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Networks</h1>
          <p className={`text-sm ${MUTED}`}>
            Ethereum&apos;s public networks, plus the devnets run by the{' '}
            <a
              href="https://ethpandaops.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-purple-600 dark:text-purple-400 hover:underline"
            >
              ethPandaOps
            </a>{' '}
            team.
          </p>
        </div>

        {publicNetworks.length > 0 && (
          <section className="mb-8">
            <h2 className={H2}>Public networks</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {publicNetworks.map((network) => (
                <PublicNetworkTile key={network.key} network={network} />
              ))}
            </div>
          </section>
        )}

        <section className="mb-8">
          <h2 className={H2}>Running and upcoming devnets</h2>
          {current.length > 0 ? (
            <CurrentTable rows={current} />
          ) : (
            <p className={`text-sm ${MUTED}`}>No devnets are running or announced right now.</p>
          )}
        </section>

        <section>
          <h2 className={H2}>Past devnets</h2>
          {/* The rule above the first row; FoldedSection draws one only after other content. */}
          <div className="border-t border-slate-200 dark:border-slate-700">
          {archive.map((group) => (
            <FoldedSection
              key={group.label}
              title={group.label}
              hint={`${group.count} ${group.count === 1 ? 'devnet' : 'devnets'}`}
            >
              <ArchiveGroupBody group={group} />
            </FoldedSection>
          ))}
          <FoldedSection title="Retired public networks" hint={RETIRED_PUBLIC_NETWORKS.length}>
            <ul className="space-y-1 text-sm">
              {RETIRED_PUBLIC_NETWORKS.map((network) => (
                <li key={network.key} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {network.displayName}
                  </span>
                  <span className={`font-mono text-xs ${MUTED}`}>chain {network.chainId}</span>
                  <span className={`text-xs ${MUTED}`}>Retired {network.retired}</span>
                </li>
              ))}
            </ul>
          </FoldedSection>
          </div>
        </section>
      </div>
    </div>
  );
};

export default NetworksIndexPage;
