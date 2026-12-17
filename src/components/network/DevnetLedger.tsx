import { Link } from '../navigation';
import FoldedSection, { Disclosure } from './FoldedSection';
import {
  currentState,
  type DevnetPhase,
  entriesById,
  freshVerdictLines,
  newestFirst,
  supersededBy,
  verdictGroups,
} from '../../domain/networks/devnetLedger';
import type {
  DevnetLedger as Ledger,
  DevnetLedgerEntry,
  DevnetLedgerEvidence,
  DevnetLedgerKind,
  DevnetLedgerSource,
  DevnetLedgerStatus,
  DevnetVerdictLabel,
  DevnetVerdictLine,
} from '../../types/devnet-ledger';

const KIND_LABELS: Record<DevnetLedgerKind, string> = {
  scope: 'Scope',
  timeline: 'Timeline',
  deferral: 'Deferral',
  blocker: 'Blocker',
  open_question: 'Open question',
};

const STATUS_LABELS: Record<DevnetLedgerStatus, string> = {
  proposed: 'Proposed',
  stated: 'Stated',
  happened: 'Happened',
};

const STATUS_TITLES: Record<DevnetLedgerStatus, string> = {
  proposed: 'One person suggested this',
  stated: 'The source reports this as decided or planned',
  happened: 'The source reports this as having occurred',
};

const STATUS_STYLES: Record<DevnetLedgerStatus, string> = {
  proposed: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  stated: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  happened: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
};

const SOURCE_LABELS: Record<DevnetLedgerSource, string> = {
  call: 'Call',
  spec: 'Spec',
  discord: 'Discord',
};

const SOURCE_STYLES: Record<DevnetLedgerSource, string> = {
  call: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  spec: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  discord: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
};

const VERDICT_LABELS: Record<DevnetVerdictLabel, string> = {
  timeline: 'Timeline',
  scope: 'Scope',
  deferred: 'Deferred',
  open: 'Open',
};

const LINK = 'underline decoration-1 underline-offset-2 hover:text-slate-900 dark:hover:text-slate-200';

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

const entryAnchor = (id: string) => `ledger-${id}`;

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Evidence({ item }: { item: DevnetLedgerEvidence }) {
  const external = !item.url.startsWith('/');
  return (
    <li className="border-l-2 border-slate-200 dark:border-slate-700 pl-3">
      <blockquote className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
        “{item.quote}”
      </blockquote>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400 break-words">
        <span className={`px-1.5 py-0.5 rounded font-medium ${SOURCE_STYLES[item.source]}`}>
          {SOURCE_LABELS[item.source]}
        </span>
        <span>
          {item.author}, {item.where} ·{' '}
          <a
            href={item.url}
            className={LINK}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            source
          </a>
        </span>
      </p>
    </li>
  );
}

function LedgerEntry({
  entry,
  replacement,
  anchored,
}: {
  entry: DevnetLedgerEntry;
  replacement: DevnetLedgerEntry | undefined;
  /** Give the row an id to link to. Only one list on the page may, since ids must be unique. */
  anchored: boolean;
}) {
  return (
    <li id={anchored ? entryAnchor(entry.id) : undefined} className="py-4 scroll-mt-24">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <time dateTime={entry.date} className="font-mono text-slate-600 dark:text-slate-400">
          {formatDate(entry.date)}
        </time>
        <span className="font-medium text-slate-700 dark:text-slate-300">
          {KIND_LABELS[entry.kind]}
        </span>
        <span
          title={STATUS_TITLES[entry.status]}
          className={`px-2 py-0.5 rounded font-medium ${STATUS_STYLES[entry.status]}`}
        >
          {STATUS_LABELS[entry.status]}
        </span>
        {entry.eips.map((eip) => (
          <Link
            key={eip}
            to={`/eips/${eip}`}
            className="text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 font-medium transition-colors"
          >
            EIP-{eip}
          </Link>
        ))}
      </div>

      <p
        className={`mt-1.5 text-sm ${
          replacement
            ? 'line-through decoration-slate-400 text-slate-500 dark:text-slate-400'
            : 'text-slate-900 dark:text-slate-100'
        }`}
      >
        {entry.claim}
      </p>
      {replacement && (
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Superseded on{' '}
          <a href={`#${entryAnchor(replacement.id)}`} className={LINK}>
            {formatDate(replacement.date)}
          </a>
        </p>
      )}

      <ul className="mt-2 space-y-2">
        {entry.evidence.map((item) => (
          <Evidence key={`${item.url}-${item.quote}`} item={item} />
        ))}
      </ul>
    </li>
  );
}

function EntryList({
  entries,
  replaced,
}: {
  entries: DevnetLedgerEntry[];
  /** Pass for the history list, which marks superseded entries and carries the anchors. */
  replaced?: Map<string, DevnetLedgerEntry>;
}) {
  return (
    <ol className="divide-y divide-slate-200 dark:divide-slate-800">
      {entries.map((entry) => (
        <LedgerEntry
          key={entry.id}
          entry={entry}
          replacement={replaced?.get(entry.id)}
          anchored={replaced !== undefined}
        />
      ))}
    </ol>
  );
}

function EntryGroup({ title, entries }: { title: string; entries: DevnetLedgerEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="mt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
        {title}
      </h3>
      <EntryList entries={entries} />
    </div>
  );
}

function VerdictLines({ ledger, lines }: { ledger: Ledger; lines: DevnetVerdictLine[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700">
      {verdictGroups(lines).map(({ label, items }) => (
        <div key={label} className="px-4 py-3 sm:flex sm:gap-4">
          <h3 className="shrink-0 sm:w-20 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 sm:pt-0.5">
            {VERDICT_LABELS[label]}
          </h3>
          <ul className="mt-1 sm:mt-0 min-w-0 flex-1 list-disc pl-5 space-y-2 marker:text-slate-400">
            {items.map((item) => {
              const cited = entriesById(ledger.entries, item.entries);
              return (
                <li key={item.text}>
                  <details className="group">
                    <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm text-slate-900 dark:text-slate-100">
                      {item.text}{' '}
                      <span className="whitespace-nowrap text-xs font-medium text-purple-600 dark:text-purple-400">
                        <span className="group-open:hidden">{count(cited.length, 'source')}</span>
                        <span className="hidden group-open:inline">Hide</span>
                      </span>
                    </summary>
                    <EntryList entries={cited} />
                  </details>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Provenance({ ledger }: { ledger: Ledger }) {
  return (
    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
      Generated from ACD call transcripts, the ethPandaOps spec and the Eth R&amp;D Discord. Not
      reviewed. Expand any item for the quote and a link to its source.
      {ledger.verdict && ` Updated ${formatDate(ledger.verdict.generated)}.`}
    </p>
  );
}

function History({ ledger, label }: { ledger: Ledger; label: string }) {
  return (
    <Disclosure label={`${label} (${ledger.entries.length})`}>
      <EntryList entries={newestFirst(ledger.entries)} replaced={supersededBy(ledger.entries)} />
    </Disclosure>
  );
}

/**
 * What ACD calls, the ethPandaOps spec and the Eth R&D Discord say about a
 * devnet, for a core dev who wants the answer first.
 *
 * Until the devnet has a spec, this is the only place its scope and dates are
 * gathered, so it leads with a verdict of bullet points, each opening onto the
 * entries it rests on.
 *
 * Once the spec has content (`specUpdatedAt` is its last change), the spec is
 * the reference. The ledger then shows only the items that rest on a call or a
 * Discord message newer than the spec, and keeps the rest as a folded record of
 * how the scope was reached. `part` draws one of those two on its own, so the
 * page can put the newer items by the scope and the record at its foot.
 */
export default function DevnetLedger({
  ledger,
  phase,
  specUpdatedAt,
  part = 'all',
}: {
  ledger: Ledger;
  phase: DevnetPhase;
  specUpdatedAt?: string;
  part?: 'all' | 'fresh' | 'history';
}) {
  if (ledger.entries.length === 0) return null;
  const verdictLines = ledger.verdict?.lines ?? [];

  if (specUpdatedAt !== undefined || phase !== 'upcoming') {
    const fresh =
      specUpdatedAt !== undefined
        ? freshVerdictLines(verdictLines, ledger.entries, specUpdatedAt)
        : verdictLines.filter((line) => line.label === 'deferred' || line.label === 'open');
    const shown = phase === 'ended' ? [] : fresh;
    return (
      <>
        {part !== 'history' && shown.length > 0 && (
          <section className="mt-8">
            {specUpdatedAt !== undefined && (
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-1">
                Since the spec was updated
              </h2>
            )}
            {specUpdatedAt !== undefined && (
              <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
                From calls and the Eth R&amp;D Discord after {formatDate(specUpdatedAt.slice(0, 10))}. The spec
                remains the reference until it reflects these.
              </p>
            )}
            <VerdictLines ledger={ledger} lines={shown} />
            <Provenance ledger={ledger} />
          </section>
        )}
        {part !== 'fresh' && (
        <FoldedSection
          title="Scope history"
          hint={count(ledger.entries.length, 'entry', 'entries')}
        >
          <EntryList
            entries={newestFirst(ledger.entries)}
            replaced={supersededBy(ledger.entries)}
          />
          <Provenance ledger={ledger} />
        </FoldedSection>
        )}
      </>
    );
  }

  const state = currentState(ledger.entries, ledger.verdict?.standing);
  const liveCount =
    state.scope.length + state.timeline.length + state.deferred.length + state.open.length;

  return (
    <section className="mb-8">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
        Status
      </h2>
      <VerdictLines ledger={ledger} lines={verdictLines} />
      <Provenance ledger={ledger} />

      <Disclosure
        className="mt-3"
        defaultOpen={verdictLines.length === 0}
        label={`All current items (${liveCount})`}
      >
        <EntryGroup title="Scope" entries={state.scope} />
        <EntryGroup title="Timeline" entries={state.timeline} />
        <EntryGroup title="Deferred" entries={state.deferred} />
        <EntryGroup title="Open questions and proposals" entries={state.open} />
      </Disclosure>
      <div className="mt-2">
        <History ledger={ledger} label="Full history" />
      </div>
    </section>
  );
}
