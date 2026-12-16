import { useEffect, type ReactNode } from 'react';
import { Link } from '../navigation';
import FoldedSection, { Chevron, Disclosure } from './FoldedSection';
import {
  isChecklist,
  isExclusionList,
  isSettled,
  isTrackerTable,
  pullRequestItem,
  sectionAnchor,
  sectionHint,
  sectionKind,
  splitLead,
  splitEipTitle,
  emojiShortcodes,
  focusList,
  hasScopeTable,
  isPullRequestList,
  type DroppedEip,
  type PullRequestState,
} from '../../domain/networks/specSections';
import { renderSpecInline } from '../../utils/specMarkdown';
import type { DevnetSpec, DevnetSpecEip } from '../../types';
import type { SpecBlock, SpecListItem, SpecSection } from '../../types/devnet-spec-sections';

const H2 = 'text-xl font-bold text-slate-900 dark:text-slate-100 mb-4';
const H3 = 'text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2';
const BODY = 'text-sm text-slate-700 dark:text-slate-300';
const MUTED = 'text-slate-600 dark:text-slate-400';
const EIP_LINK =
  'text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 font-medium transition-colors';

const inline = (text: string) => renderSpecInline(emojiShortcodes(text));

const STATE_STYLES: Record<PullRequestState, string> = {
  merged: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  open: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  closed: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  declined: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
};

const EIP_STATUS: Record<string, { label: string; style: string }> = {
  new: { label: 'New', style: STATE_STYLES.merged },
  updated: { label: 'Updated', style: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
  new_optional: { label: 'New, optional', style: STATE_STYLES.merged },
  optional: { label: 'Optional', style: STATE_STYLES.draft },
  required: { label: 'Required', style: STATE_STYLES.open },
};

function Badge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${className}`}>
      {children}
    </span>
  );
}

/**
 * What the devnet is for, in the spec's own bullets. Drawn after the scope,
 * ahead of the folded spec sections, since it frames what they track. Each
 * bullet shows its opening phrase and opens onto the rest, so the list reads
 * as a handful of lines.
 */
function SpecFocus({ sections }: { sections: SpecSection[] }) {
  const focus = focusList(sections);
  if (!focus) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-3">
        {inline(focus.section.heading)}
      </h2>
      <ul className={`space-y-1.5 ${BODY}`}>
        {focus.block.items.map((item) => {
          const { lead, detail } = splitLead(item.text);
          if (!lead || !detail) {
            return (
              <li key={item.text} className="pl-5">
                {inline(lead ? `**${lead}**` : detail)}
              </li>
            );
          }
          return (
            <li key={item.text}>
              <details className="group/item">
                <summary className="flex items-center gap-1.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <Chevron of="item" className={MUTED} />
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {inline(lead)}
                  </span>
                </summary>
                <p className={`mt-1 pl-5 ${MUTED}`}>{inline(detail)}</p>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Layer, Change and Pinned at are left out of narrow screens, which keep the
// EIP and its title; the change badge moves under the title there.
const WIDE_ONLY = 'hidden sm:table-cell';

function ScopeRow({ eip, columns }: { eip: DevnetSpecEip; columns: { layer: boolean; status: boolean; pin: boolean } }) {
  const { name, detail } = splitEipTitle(eip.title);
  const status = eip.status ? EIP_STATUS[eip.status] : undefined;
  return (
    <tr className="border-b border-slate-100 dark:border-slate-800 align-top">
      <td className="py-2 pr-4 whitespace-nowrap">
        <Link to={`/eips/${eip.number}`} className={EIP_LINK}>
          EIP-{eip.number}
        </Link>
      </td>
      <td className={`py-2 pr-4 sm:min-w-[14rem] ${BODY}`}>
        {detail ? (
          <details className="group/item">
            <summary className="flex items-start gap-1.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <Chevron of="item" className={`mt-[3px] ${MUTED}`} />
              <span>{inline(name)}</span>
            </summary>
            <p className={`mt-1 pl-5 text-xs ${MUTED}`}>{inline(detail)}</p>
          </details>
        ) : (
          <span className="block pl-5">{inline(name)}</span>
        )}
        {status && (
          <div className="mt-1 pl-5 sm:hidden">
            <Badge className={status.style}>{status.label}</Badge>
          </div>
        )}
      </td>
      {columns.layer && (
        <td className={`${WIDE_ONLY} py-2 pr-4 whitespace-nowrap ${BODY}`}>{eip.layer}</td>
      )}
      {columns.status && (
        <td className={`${WIDE_ONLY} py-2 pr-4`}>
          {status && <Badge className={status.style}>{status.label}</Badge>}
        </td>
      )}
      {columns.pin && (
        <td className={`${WIDE_ONLY} py-2 whitespace-nowrap`}>
          {eip.pin && (
            <a
              href={eip.pin.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-mono text-xs underline decoration-1 underline-offset-2 ${MUTED}`}
            >
              {eip.pin.commit.slice(0, 8)}
            </a>
          )}
        </td>
      )}
    </tr>
  );
}

/** The bullets nested under a list item, however that item itself is drawn. */
function SubItems({ sub }: { sub: string[] | undefined }) {
  if (!sub) return null;
  return (
    <ul className="mt-1 list-disc pl-5 space-y-1 marker:text-slate-400">
      {sub.map((text) => (
        <li key={text}>{inline(text)}</li>
      ))}
    </ul>
  );
}

function PlainList({ items }: { items: SpecListItem[] }) {
  return (
    <ul className={`list-disc pl-5 space-y-1.5 marker:text-slate-400 ${BODY}`}>
      {items.map((item) => (
        <li key={item.text}>
          {inline(item.text)}
          <SubItems sub={item.sub} />
        </li>
      ))}
    </ul>
  );
}

// A task list this long is a launch checklist, where what is left matters and
// what is done is noise. A shorter one is read whole.
const LONG_CHECKLIST = 6;

/** A task list. A long one shows what is left and keeps what is done behind a disclosure. */
function Checklist({ items }: { items: SpecListItem[] }) {
  const collapseDone = items.length >= LONG_CHECKLIST;
  const open = collapseDone ? items.filter((item) => !item.checked) : items;
  const done = collapseDone ? items.filter((item) => item.checked) : [];
  const row = (item: SpecListItem) => (
    <li key={item.text} className="flex gap-2">
      <span aria-hidden className={item.checked ? 'text-green-600 dark:text-green-400' : MUTED}>
        {item.checked ? '✓' : '○'}
      </span>
      <span>
        <span className="sr-only">{item.checked ? 'Done: ' : 'Not done: '}</span>
        {inline(item.text)}
        <SubItems sub={item.sub} />
      </span>
    </li>
  );
  return (
    <div className={BODY}>
      {open.length > 0 ? (
        <ul className="space-y-1.5">{open.map(row)}</ul>
      ) : (
        <p className={MUTED}>Nothing outstanding.</p>
      )}
      {done.length > 0 && (
        <Disclosure className="mt-2" label={`${done.length} done`}>
          <ul className="mt-2 space-y-1.5">{done.map(row)}</ul>
        </Disclosure>
      )}
    </div>
  );
}

/** Pull requests: those still moving show, merged and closed ones sit behind a disclosure. */
function PullRequestList({ items }: { items: SpecListItem[] }) {
  const parsed = items.map((item) => ({ ...pullRequestItem(item.text), sub: item.sub }));
  const moving = parsed.filter((item) => !isSettled(item.state));
  const settled = parsed.filter((item) => isSettled(item.state));
  const row = (item: (typeof parsed)[number]) => (
    <li key={item.text} className="flex items-start gap-2">
      {item.state && (
        <Badge className={`${STATE_STYLES[item.state]} mt-0.5 capitalize`}>{item.state}</Badge>
      )}
      <span className="min-w-0 break-words">
        {renderSpecInline(item.text)}
        <SubItems sub={item.sub} />
      </span>
    </li>
  );
  return (
    <div className={BODY}>
      {moving.length > 0 && <ul className="space-y-1.5">{moving.map(row)}</ul>}
      {settled.length > 0 && (
        <Disclosure
          className={moving.length > 0 ? 'mt-2' : ''}
          label={`${settled.length} merged or closed`}
        >
          <ul className="mt-2 space-y-1.5">{settled.map(row)}</ul>
        </Disclosure>
      )}
    </div>
  );
}

function Block({ block }: { block: SpecBlock }) {
  switch (block.type) {
    case 'callout':
      return null;
    case 'prose':
      return <p className={BODY}>{inline(block.text)}</p>;
    case 'code':
      return (
        <Disclosure label={`Show ${block.lang || 'code'} (${block.text.split('\n').length} lines)`}>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-100 dark:bg-slate-800 p-3 text-xs text-slate-800 dark:text-slate-200">
            {block.text}
          </pre>
        </Disclosure>
      );
    case 'table':
      return (
        <div>
          {block.label && <h3 className={H3}>{inline(block.label)}</h3>}
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  {block.header.map((cell) => (
                    <th key={cell} className={`text-left py-2 pr-4 font-medium ${MUTED}`}>
                      {inline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row) => (
                  <tr key={row.join('|')} className="border-b border-slate-100 dark:border-slate-800 align-top">
                    {row.map((cell, i) => (
                      <td key={`${i}-${cell}`} className={`py-2 pr-4 ${BODY}`}>
                        {inline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    case 'list':
      return (
        <div>
          {block.label && <h3 className={H3}>{inline(block.label)}</h3>}
          {isChecklist(block.items) ? (
            <Checklist items={block.items} />
          ) : isPullRequestList(block.items) ? (
            <PullRequestList items={block.items} />
          ) : (
            <PlainList items={block.items} />
          )}
        </div>
      );
  }
}

/**
 * The EIPs the devnets before this one ran that it does not, grouped by the
 * devnet that ran them, with the spec's reason for each, or the EIP's title
 * where the spec gives none.
 */
function Dropped({
  dropped,
  eipTitles,
}: {
  dropped: DroppedEip[];
  eipTitles: Record<string, string>;
}) {
  if (dropped.length === 0) return null;
  const groups = new Map<string, DroppedEip[]>();
  for (const eip of dropped) groups.set(eip.from, [...(groups.get(eip.from) ?? []), eip]);

  return (
    <div className="mt-8">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-2">
        Dropped since the previous devnets
      </h3>
      <div className="space-y-3">
        {[...groups].map(([from, eips]) => (
          <div key={from}>
            <p className={`mb-1 text-xs ${MUTED}`}>
              From{' '}
              <Link to={`/networks/${from}`} className="underline decoration-1 underline-offset-2">
                {from}
              </Link>
            </p>
            <ul className={`space-y-1 ${BODY}`}>
              {eips.map((eip) => (
                <li key={eip.number} className="flex gap-3">
                  <Link to={`/eips/${eip.number}`} className={`${EIP_LINK} shrink-0 w-20`}>
                    EIP-{eip.number}
                  </Link>
                  <span className="min-w-0">
                    {eip.note ? inline(eip.note) : eipTitles[eip.number]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The EIPs the devnet runs, then everything else the spec puts in that
 * section. The spec's out-of-scope list names every EIP proposed for the fork
 * and is left to the spec; `dropped`, the part of it a predecessor actually
 * ran, is shown in its place. The table's own legend is dropped too, since the
 * Change column spells its marks out.
 */
function ScopeSection({
  spec,
  section,
  dropped,
  eipTitles,
}: {
  spec: DevnetSpec;
  section: SpecSection;
  dropped: DroppedEip[];
  eipTitles: Record<string, string>;
}) {
  const columns = {
    layer: spec.eips.some((eip) => eip.layer),
    status: spec.eips.some((eip) => eip.status),
    pin: spec.eips.some((eip) => eip.pin),
  };
  const eipTable = section.blocks.findIndex((block) => block.type === 'table');
  // A note directly under the table ("Pins match …") is about the table, so it
  // is drawn as its caption.
  const caption = section.blocks[eipTable + 1];
  const captionText = caption?.type === 'prose' ? caption.text : null;
  const rest = section.blocks.filter(
    (block, i) =>
      i !== eipTable &&
      !(captionText !== null && i === eipTable + 1) &&
      block.type !== 'callout' &&
      !(block.type === 'list' && (/^key$/i.test(block.label ?? '') || isExclusionList(block))),
  );

  return (
    <section id={sectionAnchor(section.heading)} className="mt-8 scroll-mt-24">
      <h2 className={H2}>Scope</h2>
      <div className="overflow-x-auto -mx-4 px-4">
        <table className="w-full text-sm">
          {captionText && (
            <caption className={`caption-bottom pt-2 text-left text-xs ${MUTED}`}>
              {inline(captionText)}
            </caption>
          )}
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700">
              <th className={`text-left py-2 pr-4 font-medium ${MUTED}`}>EIP</th>
              <th className={`text-left py-2 pr-4 pl-5 font-medium ${MUTED}`}>Title</th>
              {columns.layer && (
                <th className={`${WIDE_ONLY} text-left py-2 pr-4 font-medium ${MUTED}`}>Layer</th>
              )}
              {columns.status && (
                <th className={`${WIDE_ONLY} text-left py-2 pr-4 font-medium ${MUTED}`}>Change</th>
              )}
              {columns.pin && (
                <th className={`${WIDE_ONLY} text-left py-2 font-medium ${MUTED}`}>Pinned at</th>
              )}
            </tr>
          </thead>
          <tbody>
            {spec.eips.map((eip) => (
              <ScopeRow key={eip.number} eip={eip} columns={columns} />
            ))}
          </tbody>
        </table>
      </div>
      {rest.map((block, i) => {
        if (block.type === 'prose') {
          return (
            <p key={i} className={`mt-3 text-xs ${MUTED}`}>
              {inline(block.text)}
            </p>
          );
        }
        return (
          <div key={i} className="mt-6">
            <Block block={block} />
          </div>
        );
      })}
      <Dropped dropped={dropped} eipTitles={eipTitles} />
    </section>
  );
}

const CALLOUT_STYLES: Record<string, string> = {
  warning:
    'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200',
  danger: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200',
  success:
    'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-900 dark:text-green-200',
  info: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200',
};

type Callout = Extract<SpecBlock, { type: 'callout' }>;

/** A note's content: its parsed blocks, or its text for a file scraped before notes were parsed. */
function CalloutBody({ callout }: { callout: Callout }) {
  if (!callout.blocks) return <p>{inline(callout.text)}</p>;
  return (
    <div className="space-y-3 [&_p]:text-inherit [&_td]:text-inherit [&_li]:text-inherit">
      {callout.blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </div>
  );
}

/**
 * The boxed notes a spec opens with. Before launch they are the latest word on
 * the devnet and lead the page; once it runs they are mostly launch-week
 * status, so they are kept but folded away.
 */
export function SpecNotes({ sections, collapsed }: { sections: SpecSection[]; collapsed: boolean }) {
  const callouts = sections
    .flatMap((section) => section.blocks)
    .filter((block): block is Callout => block.type === 'callout');
  if (callouts.length === 0) return null;

  const notes = (
    <div className="space-y-2">
      {callouts.map((callout) => (
        <div
          key={callout.text}
          className={`rounded-lg border px-4 py-3 text-sm ${CALLOUT_STYLES[callout.kind] ?? CALLOUT_STYLES.info}`}
        >
          <CalloutBody callout={callout} />
        </div>
      ))}
    </div>
  );
  if (!collapsed) return <div className="mb-8">{notes}</div>;
  return (
    <FoldedSection title="Notes at the top of the spec" hint={callouts.length}>
      {notes}
    </FoldedSection>
  );
}

/**
 * A devnet spec page, section by section. The EIP list gets a view of its own
 * and stays in view. Every other section is folded under its heading, with a
 * few words on what is inside where that can be counted, and renders as its
 * author laid it out, so a section this code has never seen still appears.
 *
 * `clientSupport` holds the matrices the page has parsed. Each replaces the
 * table it was parsed from: the first table of its own section, or a tracker
 * table inside another. `dropped` is what the previous devnets ran and this one does not, and
 * `eipTitles` names those of them the spec gives no reason for.
 */
export function SpecSections({
  spec,
  sections,
  clientSupport,
  dropped,
  eipTitles,
}: {
  spec: DevnetSpec;
  sections: SpecSection[];
  clientSupport: { elClients?: ReactNode; clClients?: ReactNode };
  dropped: DroppedEip[];
  eipTitles: Record<string, string>;
}) {
  const hasScope = hasScopeTable(spec.eips.length, sections);
  // Drawn by `SpecFocus` after the scope; the rest of its section stays where it was.
  const lifted = focusList(sections)?.block;
  // The scope table is what a page leads with. A spec without one would be a
  // column of closed headings, so its first section stands open in its place.
  const openByDefault = hasScope ? undefined : sections.find((section) => section.heading !== '');

  // A shared link to a folded section opens it.
  useEffect(() => {
    const openTarget = () => {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (target instanceof HTMLDetailsElement) {
        target.open = true;
        target.scrollIntoView();
      }
    };
    openTarget();
    window.addEventListener('hashchange', openTarget);
    return () => window.removeEventListener('hashchange', openTarget);
  }, [sections]);

  return (
    <>
      {!hasScope && <SpecFocus sections={sections} />}
      {sections.map((section) => {
        const kind = sectionKind(section.heading);
        if (kind === 'eips' && spec.eips.length > 0) {
          return (
            <div key={section.heading}>
              <ScopeSection
                spec={spec}
                section={section}
                dropped={dropped}
                eipTitles={eipTitles}
              />
              <SpecFocus sections={sections} />
            </div>
          );
        }

        const matrix = kind === 'elClients' || kind === 'clClients' ? clientSupport[kind] : undefined;
        const firstTable = section.blocks.findIndex((block) => block.type === 'table');
        const blocks = section.blocks.filter(
          (block, i) =>
            block.type !== 'callout' && block !== lifted && !(matrix && i === firstTable),
        );
        if (blocks.length === 0 && !matrix) return null;

        const body = (
          <div className="space-y-4">
            {matrix}
            {blocks.map((block, i) => {
              const tracked = (['elClients', 'clClients'] as const).find(
                (layer) => clientSupport[layer] && isTrackerTable(block, layer),
              );
              return tracked ? (
                <div key={i}>
                  {block.type === 'table' && block.label && <h3 className={H3}>{inline(block.label)}</h3>}
                  {clientSupport[tracked]}
                </div>
              ) : (
                <Block key={i} block={block} />
              );
            })}
          </div>
        );

        // Text the spec opens with, above its first heading, has no title to fold under.
        if (section.heading === '') {
          return (
            <div key="intro" className="mt-8">
              {body}
            </div>
          );
        }

        return (
          <FoldedSection
            key={section.heading}
            id={sectionAnchor(section.heading)}
            title={inline(section.heading)}
            hint={sectionHint(section)}
            defaultOpen={section === openByDefault}
          >
            {body}
          </FoldedSection>
        );
      })}
    </>
  );
}

