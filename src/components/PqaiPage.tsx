import React, { useEffect, useState } from 'react';
import { EIP } from '../types/eip';
import { eipById } from '../data/eips';
import { getDevnetSpec } from '../data/devnet-specs';
import { getDevnetDate } from '../domain/networks/devnetDates';
import { getCallTypeName } from '../data/calls';
import { mentionCallKey, mentionCallsForEip, MentionCall } from '../data/eipMentions';
import {
  fetchUpcomingCallsIfAvailable,
  isPqaiCommunityCall,
  upcomingCalls as upcomingCallsSnapshot,
  type UpcomingCall,
} from '../domain/calls/upcomingCalls';
import { getInclusionStage, getLaymanTitle, getSpecificationUrl, isHeadliner } from '../utils/eip';
import { getStageAbbreviation } from '../utils';
import { getInclusionStageColor } from '../utils/colors';
import { getTodayDateString } from '../utils/localDate';
import { formatDate, parseDate } from '../utils/date';
import { useAnalytics } from '../hooks/useAnalytics';
import {
  PQAI_DEFAULT_VIEW,
  PQAI_FORK,
  PQAI_FORK_LABEL,
  PQAI_LAST_UPDATED,
  PqaiDecisionStatus,
  PqaiHorizon,
  PqaiStakeholderKey,
  pqaiDecisions,
  pqaiStakeholders,
  pqaiViews,
} from '../data/pqai';
import { EipLinkWithTooltip } from './call/KeyDecisionsSection';
import { EipDrawerProvider } from './eip/EipDrawerProvider';
import { Link, useSearchParams } from './navigation';
import { UpgradeStageBadge } from './ui';

/** Fork badges as on the EIP index: latest fork first, earlier ones muted. */
const ForkBadges: React.FC<{ eip: EIP }> = ({ eip }) => {
  if (eip.forkRelationships.length === 0) {
    return <span className="text-xs text-slate-400 dark:text-slate-400">Not proposed for a fork</span>;
  }
  return (
    <>
      {[...eip.forkRelationships].reverse().map((fork, index) => (
        <UpgradeStageBadge
          key={fork.forkName}
          forkName={fork.forkName}
          stage={getInclusionStage(eip, fork.forkName)}
          muted={index > 0}
        />
      ))}
      {isHeadliner(eip, PQAI_FORK) && (
        <span className="text-xs text-slate-500 dark:text-slate-400">headliner</span>
      )}
    </>
  );
};

/** A YYYY-MM-DD date as the day it falls on, e.g. "Friday, December 11". */
const formatDay = (isoDate: string): string =>
  parseDate(isoDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** How a devnet's EIPs are grouped in the Test box. An EIP with no `layer` set lands in Other. */
const DEVNET_EIP_LAYERS: { label: string; matches: (layer: EIP['layer']) => boolean }[] = [
  { label: 'EL', matches: (layer) => layer === 'EL' },
  { label: 'CL', matches: (layer) => layer === 'CL' },
  { label: 'Other', matches: (layer) => layer !== 'EL' && layer !== 'CL' },
];

/** An EIP link with its stage for `PQAI_FORK`, when it has one. */
const EipStageChip: React.FC<{ id: number }> = ({ id }) => {
  const eip = eipById.get(id);
  const stage = eip ? getInclusionStage(eip, PQAI_FORK) : 'Unknown';
  return (
    <span className="inline-flex items-center overflow-hidden rounded text-xs font-medium ring-1 ring-slate-200 dark:ring-slate-600">
      <span className="bg-white px-2 py-0.5 dark:bg-slate-800">
        <EipLinkWithTooltip eipId={id} eipMap={eipById} />
      </span>
      {stage !== 'Unknown' && (
        <span className={`px-2 py-0.5 ${getInclusionStageColor(stage)}`}>{getStageAbbreviation(stage)}</span>
      )}
    </span>
  );
};

const HORIZONS: { horizon: PqaiHorizon; label: string }[] = [
  { horizon: 'next', label: `Proposed for ${PQAI_FORK_LABEL}` },
  { horizon: 'later', label: 'Expected in a later upgrade' },
];

const DECISION_TONE: Record<PqaiDecisionStatus, string> = {
  decided: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300',
  open: 'bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300',
};

interface RelevantCall {
  call: MentionCall;
  eips: number[];
}

/** Calls that discussed any of the EIPs, newest first, with the EIPs each one touched. */
const relevantCalls = (eipIds: number[]): RelevantCall[] => {
  const byKey = new Map<string, RelevantCall>();
  for (const id of eipIds) {
    for (const call of mentionCallsForEip(id)) {
      const key = mentionCallKey(call);
      const entry = byKey.get(key) ?? { call, eips: [] };
      entry.eips.push(id);
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()].sort((a, b) => b.call.date.localeCompare(a.call.date));
};

const callLabel = (call: MentionCall): string =>
  call.name ??
  `${getCallTypeName(call.type)} #${Number(call.number)}${call.breakout ? ` (${call.breakout.toUpperCase()} breakout)` : ''}`;

const CALLS_SHOWN = 6;

const mutedLinkClass =
  'text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-300 transition-colors';

const linkClass =
  'font-medium text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300';

/** An external link reported to analytics, as elsewhere in Forkcast. */
const ExternalLink: React.FC<{ href: string; linkType: string; className: string; children: React.ReactNode }> = ({
  href,
  linkType,
  className,
  children,
}) => {
  const { trackLinkClick } = useAnalytics();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackLinkClick(linkType, href)}
      className={className}
    >
      {children}
    </a>
  );
};

const SectionHeading: React.FC<{ children: React.ReactNode; sub?: string }> = ({ children, sub }) => (
  <div className="mb-3 mt-10">
    <h2 className="text-sm font-medium uppercase tracking-wider text-slate-500 dark:text-slate-300">{children}</h2>
    {sub && <p className="mt-1 text-xs text-slate-400 dark:text-slate-400">{sub}</p>}
  </div>
);

const ActionGroup: React.FC<{ verb: string; children: React.ReactNode }> = ({ verb, children }) => (
  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4">
    <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">{verb}</h3>
    {children}
  </div>
);

const PqaiPageInner: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { trackEvent } = useAnalytics();
  const viewParam = searchParams.get('view') as PqaiStakeholderKey | null;
  const viewKey = viewParam && pqaiViews[viewParam] ? viewParam : PQAI_DEFAULT_VIEW;
  const view = pqaiViews[viewKey]!;
  // Seeded from the build snapshot, then refreshed live, as on the calls index.
  const [upcomingCalls, setUpcomingCalls] = useState<UpcomingCall[]>(upcomingCallsSnapshot);

  useEffect(() => {
    let cancelled = false;
    fetchUpcomingCallsIfAvailable().then((live) => {
      if (!cancelled && live) setUpcomingCalls(live);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    trackEvent('PQAI View', { view: viewKey });
  }, [viewKey, trackEvent]);

  const decisions = pqaiDecisions.filter((d) => d.concerns.includes(viewKey));
  const eips = view.eips
    .map((e) => ({ ...e, eip: eipById.get(e.id) }))
    .filter((e): e is typeof e & { eip: EIP } => Boolean(e.eip));
  const calls = relevantCalls(eips.map((e) => e.id));
  const today = getTodayDateString();
  // PQAI Community Calls (the `pqai` series, or a one-off so titled) are for every stakeholder, so they list in every view.
  const nextCalls = upcomingCalls
    .filter((c) => (view.callTypes.includes(c.type) || isPqaiCommunityCall(c)) && c.date >= today)
    .map((c) => ({ href: c.githubUrl, label: c.name ?? [getCallTypeName(c.type), c.topic].filter(Boolean).join(': '), date: c.date }));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="mb-2 text-xl font-semibold text-slate-900 dark:text-slate-100">PQAI Transition</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ethereum is moving to cryptography that holds against quantum computers and AI-assisted breaks. This view
            covers where it is heading, what is still open, and what you can do about it. More on the
            transition at{' '}
            <ExternalLink href="https://pq.ethereum.org" linkType="pq_ethereum_org" className={linkClass}>
              pq.ethereum.org
            </ExternalLink>
            .
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-400">
            Last updated <time dateTime={PQAI_LAST_UPDATED}>{formatDate(parseDate(PQAI_LAST_UPDATED))}</time>
          </p>
        </div>

        {/* Stakeholder filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-slate-400 dark:text-slate-400">Viewing as</span>
          {pqaiStakeholders.map((option) => {
            const built = Boolean(pqaiViews[option.key]);
            const active = option.key === viewKey;
            return (
              <button
                key={option.key}
                type="button"
                disabled={!built}
                aria-pressed={active}
                onClick={() => setSearchParams({ view: option.key })}
                title={[option.covers, built ? null : 'Coming soon'].filter(Boolean).join('. ') || undefined}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                  active
                    ? 'bg-purple-600 dark:bg-purple-500 text-white dark:text-white'
                    : built
                      ? 'cursor-pointer bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-900/30'
                      : 'cursor-not-allowed bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400 opacity-50'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Goals */}
        <SectionHeading>Goals</SectionHeading>
        <ul className="ml-4 list-disc space-y-1">
          {view.goals.map((goal) => (
            <li key={goal} className="text-sm text-slate-700 dark:text-slate-300">
              {goal}
            </li>
          ))}
        </ul>

        {/* Current direction */}
        <SectionHeading sub={view.directionSub}>Current direction</SectionHeading>
        <div className="space-y-5">
          {HORIZONS.map(({ horizon, label }) => {
            const items = view.direction.filter((item) => item.horizon === horizon);
            if (items.length === 0) return null;
            return (
              <div key={horizon}>
                <h3 className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">{label}</h3>
                <ul className="ml-0 list-none space-y-2">
                  {items.map((item) => (
                    <li
                      key={item.title}
                      className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</h4>
                        <span className="flex flex-wrap gap-1.5">
                          {item.eips.map((id) => (
                            <EipStageChip key={id} id={id} />
                          ))}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{item.text}</p>
                      {item.note && (
                        <p className="mt-2 flex items-baseline gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span aria-hidden className="h-1.5 w-1.5 shrink-0 translate-y-[-1px] rounded-full bg-amber-500 dark:bg-amber-400" />
                          {item.note}
                        </p>
                      )}
                      {item.alternatives && item.alternatives.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>Alternative:</span>
                          {item.alternatives.map((id) => (
                            <EipStageChip key={id} id={id} />
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Decided and open */}
        <SectionHeading sub="Each item links to the call it comes from.">Decided and open</SectionHeading>
        <ul className="ml-0 list-none divide-y divide-slate-100 dark:divide-slate-800">
          {decisions.map((d) => (
            <li key={d.title} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded px-2 py-0.5 text-xs font-medium capitalize ${DECISION_TONE[d.status]}`}>
                  {d.status}
                </span>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{d.title}</span>
                <Link to={`/calls/${d.call.path}`} className={`text-xs ${linkClass}`}>
                  {d.call.label}
                </Link>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{d.detail}</p>
            </li>
          ))}
        </ul>

        {/* Actions */}
        <SectionHeading>What you can do now</SectionHeading>
        <div className="grid gap-3 sm:grid-cols-3">
          <ActionGroup verb="Join a call">
            {nextCalls.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No upcoming call listed.</p>
            ) : (
              <ul className="ml-0 list-none space-y-2">
                {nextCalls.map((c) => (
                  <li key={c.href} className="text-sm">
                    <ExternalLink href={c.href} linkType="call_agenda" className={linkClass}>
                      {c.label}
                    </ExternalLink>
                    <time dateTime={c.date} className="block text-xs text-slate-500 dark:text-slate-400">
                      {formatDay(c.date)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
            {view.callNote && <p className="mt-3 text-xs text-slate-400 dark:text-slate-400">{view.callNote}</p>}
          </ActionGroup>

          {view.reviews.length > 0 && (
            <ActionGroup verb="Comment on the spec">
              <ul className="ml-0 list-none space-y-2">
                {view.reviews.map((r) => (
                  <li key={r.href} className="text-sm">
                    <ExternalLink href={r.href} linkType="spec_pr" className={linkClass}>
                      {r.label}
                    </ExternalLink>
                    {r.why && <span className="block text-xs text-slate-500 dark:text-slate-400">{r.why}</span>}
                  </li>
                ))}
              </ul>
            </ActionGroup>
          )}

          {view.steps.length > 0 && (
            <ActionGroup verb="Test on a devnet">
              <ul className="ml-0 list-none space-y-2">
                {view.steps.map((name) => {
                  const spec = getDevnetSpec(name);
                  const devnetDate = getDevnetDate(name, spec);
                  return (
                    <li key={name} className="text-sm">
                      <Link to={`/networks/${name}`} className={`block ${linkClass}`}>
                        {name}
                      </Link>
                      {(devnetDate || spec) && (
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          {devnetDate && (
                            <>
                              {devnetDate.kind === 'active' ? 'Active since' : 'Target'}{' '}
                              <time dateTime={devnetDate.date}>{formatDay(devnetDate.date)}</time>
                            </>
                          )}
                          {devnetDate && spec && ' · '}
                          {spec && (
                            <ExternalLink href={spec.sourceUrl} linkType="devnet" className={mutedLinkClass}>
                              Devnet spec
                            </ExternalLink>
                          )}
                        </span>
                      )}
                      {spec &&
                        DEVNET_EIP_LAYERS.map(({ label, matches }) => {
                          const ids = spec.eips.map((e) => e.number).filter((n) => matches(eipById.get(n)?.layer));
                          if (ids.length === 0) return null;
                          return (
                            <span key={label} className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                              <span className="font-medium text-slate-500 dark:text-slate-400">{label}</span>
                              {ids.map((n) => (
                                <EipLinkWithTooltip key={n} eipId={n} eipMap={eipById} />
                              ))}
                            </span>
                          );
                        })}
                    </li>
                  );
                })}
              </ul>
            </ActionGroup>
          )}
        </div>

        {/* EIPs */}
        <SectionHeading sub="The forum thread is where to weigh in on each one.">EIPs</SectionHeading>
        <ul className="ml-0 list-none divide-y divide-slate-100 dark:divide-slate-800">
          {eips.map(({ id, role, eip }) => (
            <li key={id} className="flex flex-wrap items-center gap-2 py-3 text-sm">
              <EipLinkWithTooltip eipId={id} eipMap={eipById} />
              <span className="text-slate-700 dark:text-slate-300">{getLaymanTitle(eip)}</span>
              <ForkBadges eip={eip} />
              <span className="text-xs text-slate-400 dark:text-slate-400">{role}</span>
              <span className="ml-auto flex items-center gap-3">
                {eip.discussionLink && (
                  <ExternalLink href={eip.discussionLink} linkType="discussion" className={mutedLinkClass}>
                    forum
                  </ExternalLink>
                )}
                <ExternalLink href={getSpecificationUrl(eip)} linkType="specification" className={mutedLinkClass}>
                  spec
                </ExternalLink>
              </span>
            </li>
          ))}
        </ul>

        {/* Calls */}
        <SectionHeading sub={`${calls.length} calls have discussed these EIPs. The most recent:`}>Recent calls</SectionHeading>
        <ul className="ml-0 list-none divide-y divide-slate-100 dark:divide-slate-800">
          {calls.slice(0, CALLS_SHOWN).map(({ call, eips: touched }) => (
            <li key={mentionCallKey(call)} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2 text-sm">
              <span className="w-24 shrink-0 text-xs text-slate-400 dark:text-slate-400">{call.date}</span>
              <Link to={`/calls/${call.path}`} className={linkClass}>
                {callLabel(call)}
              </Link>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {[...touched].sort((a, b) => a - b).map((id) => `EIP-${id}`).join(', ')}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

/** Hosts the shared EIP drawer for the EIP links on this page. */
const PqaiPage = () => (
  <EipDrawerProvider>
    <PqaiPageInner />
  </EipDrawerProvider>
);

export default PqaiPage;
