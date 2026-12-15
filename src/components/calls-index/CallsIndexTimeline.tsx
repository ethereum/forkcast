import { Link } from '../navigation';
import { callTypeNames, getCallBreakoutKinds, getCallTypeBadgeLabel, isOneOffCall, type Call, type CallType } from '../../data/calls';
import { breakoutLabels, mainSessionIncludesElBreakout, type BreakoutKind } from '../../data/breakouts';
import { hasUpcomingWatchPage, UNNAMED_ONE_OFF_LABEL } from '../../domain/calls/upcomingCalls';
import { type TimelineEvent } from '../../data/events';
import {
  getItemCalendarDate,
  getTimelineItemKey,
  isEventItem,
  isUpcomingCallItem,
  type DateSectionId,
  type TimelineDateSection,
  type TimelineItem
} from '../../domain/calls/timeline';

const CALL_TYPE_BORDER_COLORS: Record<CallType, string> = {
  acdc: 'border-l-blue-500 dark:border-l-blue-400',
  acde: 'border-l-sky-500 dark:border-l-sky-400',
  acdt: 'border-l-cyan-500 dark:border-l-cyan-400',
  epbs: 'border-l-amber-500 dark:border-l-amber-400',
  bal: 'border-l-red-500 dark:border-l-red-400',
  focil: 'border-l-orange-500 dark:border-l-orange-400',
  price: 'border-l-rose-500 dark:border-l-rose-400',
  tli: 'border-l-pink-500 dark:border-l-pink-400',
  pqts: 'border-l-yellow-500 dark:border-l-yellow-400',
  rpc: 'border-l-violet-500 dark:border-l-violet-400',
  zkevm: 'border-l-fuchsia-500 dark:border-l-fuchsia-400',
  etm: 'border-l-purple-500 dark:border-l-purple-400',
  awd: 'border-l-stone-500 dark:border-l-stone-400',
  pqi: 'border-l-emerald-500 dark:border-l-emerald-400',
  fcr: 'border-l-teal-500 dark:border-l-teal-400',
  aa: 'border-l-indigo-500 dark:border-l-indigo-400',
  p2p: 'border-l-green-500 dark:border-l-green-400',
  ssz: 'border-l-zinc-500 dark:border-l-zinc-400',
  ethproofs: 'border-l-lime-500 dark:border-l-lime-400',
  pqcl: 'border-l-neutral-500 dark:border-l-neutral-400',
  pqel: 'border-l-neutral-500 dark:border-l-neutral-400',
  pqai: 'border-l-neutral-500 dark:border-l-neutral-400',
  eipip: 'border-l-gray-500 dark:border-l-gray-400',
  eipoh: 'border-l-gray-500 dark:border-l-gray-400'
};

const CALL_TYPE_BADGE_COLORS: Record<CallType, string> = {
  acdc: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
  acde: 'bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300',
  acdt: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300',
  epbs: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300',
  bal: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300',
  focil: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300',
  price: 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300',
  tli: 'bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300',
  pqts: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300',
  rpc: 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300',
  zkevm: 'bg-fuchsia-100 dark:bg-fuchsia-900/30 text-fuchsia-700 dark:text-fuchsia-300',
  etm: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300',
  awd: 'bg-stone-100 dark:bg-stone-900/30 text-stone-700 dark:text-stone-300',
  pqi: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300',
  fcr: 'bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300',
  aa: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300',
  p2p: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300',
  ssz: 'bg-zinc-100 dark:bg-zinc-900/30 text-zinc-700 dark:text-zinc-300',
  ethproofs: 'bg-lime-100 dark:bg-lime-900/30 text-lime-700 dark:text-lime-300',
  pqcl: 'bg-neutral-100 dark:bg-neutral-900/30 text-neutral-700 dark:text-neutral-300',
  pqel: 'bg-neutral-100 dark:bg-neutral-900/30 text-neutral-700 dark:text-neutral-300',
  pqai: 'bg-neutral-100 dark:bg-neutral-900/30 text-neutral-700 dark:text-neutral-300',
  eipip: 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300',
  eipoh: 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300'
};

const FALLBACK_BORDER_COLOR = 'border-l-slate-400 dark:border-l-slate-500';
const FALLBACK_BADGE_COLOR = 'bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300';

const EVENT_CARD_STYLES = {
  mainnet: 'border-emerald-300/90 bg-emerald-50/70 dark:border-emerald-700/70 dark:bg-emerald-950/20',
  testnet: 'border-teal-300/90 bg-teal-50/70 dark:border-teal-700/70 dark:bg-teal-950/20',
  milestone: 'border-blue-300/90 bg-blue-50/70 dark:border-blue-700/70 dark:bg-blue-950/20',
  announcement: 'border-purple-300/90 bg-purple-50/70 dark:border-purple-700/70 dark:bg-purple-950/20',
  devnet: 'border-orange-300/90 bg-orange-50/70 dark:border-orange-700/70 dark:bg-orange-950/20'
} satisfies Record<TimelineEvent['category'], string>;

const EVENT_DOT_STYLES = {
  mainnet: 'bg-emerald-500 dark:bg-emerald-400',
  testnet: 'bg-teal-500 dark:bg-teal-400',
  milestone: 'bg-blue-500 dark:bg-blue-400',
  announcement: 'bg-purple-500 dark:bg-purple-400',
  devnet: 'bg-orange-500 dark:bg-orange-400'
} satisfies Record<TimelineEvent['category'], string>;

const SECTION_STYLES: Record<
  DateSectionId,
  {
    label: string;
    shellClasses: string;
    pillClasses: string;
    placeholderClasses: string;
  }
> = {
  today: {
    label: 'Today',
    shellClasses: 'rounded-lg border border-amber-200/70 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/10',
    pillClasses: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
    placeholderClasses: 'border-amber-300/80 bg-white/70 text-slate-600 dark:border-amber-800 dark:bg-slate-900/40 dark:text-slate-300'
  },
  future: {
    label: 'Upcoming',
    shellClasses: 'rounded-lg border border-emerald-200/70 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/10',
    pillClasses: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
    placeholderClasses: 'border-emerald-300/80 bg-white/70 text-slate-600 dark:border-emerald-800 dark:bg-slate-900/40 dark:text-slate-300'
  },
  previous: {
    label: 'Previous',
    shellClasses: 'rounded-lg border border-slate-200 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-900/40',
    pillClasses: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    placeholderClasses: 'border-slate-300/80 bg-white/70 text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300'
  }
};

const TimelineItemCard = ({ item, sectionId }: { item: TimelineItem; sectionId: DateSectionId }) => {
  if (isEventItem(item)) {
    const eventDisplayDate = getItemCalendarDate(item);

    return (
      <div
        className={`rounded-lg border px-4 py-3 shadow-sm ${EVENT_CARD_STYLES[item.category]} ${
          sectionId === 'previous' ? 'opacity-85' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${EVENT_DOT_STYLES[item.category]}`}></div>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</div>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
                <span>{item.category}</span>
                {item.streamUrl && (
                  <a
                    href={item.streamUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whitespace-nowrap text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300 transition-colors"
                  >
                    Livestream ↗
                  </a>
                )}
              </div>
            </div>
          </div>
          <div className="flex-shrink-0 text-sm text-slate-600 dark:text-slate-400">{eventDisplayDate}</div>
        </div>
      </div>
    );
  }

  if (isUpcomingCallItem(item)) {
    const upcomingCallDisplayDate = getItemCalendarDate(item);
    const upcomingOneOff = isOneOffCall(item.type);
    const cardContent = (
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`inline-block min-w-[3.5rem] flex-shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-medium ${CALL_TYPE_BADGE_COLORS[item.type as CallType] || FALLBACK_BADGE_COLOR}`}>
            {upcomingOneOff ? '1-OFF' : getCallTypeBadgeLabel(item.type)}
          </span>
          <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {upcomingOneOff ? (
              item.name || UNNAMED_ONE_OFF_LABEL
            ) : (
              <>
                <span className="sm:hidden">Call #{item.number}</span>
                <span className="hidden sm:inline">{callTypeNames[item.type as CallType] || item.type} #{item.number}</span>
                {item.topic && <span> | {item.topic}</span>}
              </>
            )}
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-3">
          <div className="text-sm text-slate-600 dark:text-slate-400">{upcomingCallDisplayDate}</div>
          <div className="text-slate-400 transition-colors group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300">
            {hasUpcomingWatchPage(item) ? '→' : '↗'}
          </div>
        </div>
      </div>
    );

    const cardClasses = `block rounded-lg border border-slate-200 border-l-3 bg-white p-3 transition-all hover:border-slate-300 hover:shadow-md group dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:hover:shadow-slate-700/20 ${CALL_TYPE_BORDER_COLORS[item.type as CallType] || FALLBACK_BORDER_COLOR}`;
    // Link internally only to calls whose watch page the static build emitted;
    // others link out to GitHub.
    if (hasUpcomingWatchPage(item)) {
      return (
        <Link
          to={`/calls/${item.type}/${item.number}`}
          className={cardClasses}
          style={{ borderLeftStyle: 'dashed' }}
        >
          {cardContent}
        </Link>
      );
    }

    return (
      <a
        href={item.githubUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cardClasses}
        style={{ borderLeftStyle: 'dashed' }}
      >
        {cardContent}
      </a>
    );
  }

  const call = item as Call;
  const oneOff = isOneOffCall(call.type);
  const badgeColors = CALL_TYPE_BADGE_COLORS[call.type as CallType] || FALLBACK_BADGE_COLOR;
  const breakoutKinds = getCallBreakoutKinds(call);
  const includesElBreakout = mainSessionIncludesElBreakout(call.breakouts ?? [], breakoutKinds);
  // Every session pill on a card shares one width, so a breakout's pill sits directly under the
  // main row's EL segment and each label starts where the call title does.
  const sessionWidth = breakoutKinds.some(kind => (breakoutLabels[kind as BreakoutKind] ?? kind).length > 2) ? 'w-12' : 'w-8';

  return (
    <div
      className={`overflow-hidden rounded-lg border border-slate-200 border-l-4 bg-white transition-all hover:border-slate-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:hover:shadow-slate-700/20 ${CALL_TYPE_BORDER_COLORS[call.type as CallType] || FALLBACK_BORDER_COLOR}`}
    >
      <Link to={`/calls/${call.path}`} className="group block p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`inline-flex flex-shrink-0 overflow-hidden rounded-full text-xs font-medium ${badgeColors}`}>
              <span className="min-w-[3.5rem] px-2 py-0.5 text-center">
                {oneOff ? '1-OFF' : getCallTypeBadgeLabel(call.type)}
              </span>
              {includesElBreakout && (
                <span
                  className={`hidden ${sessionWidth} border-l border-white py-0.5 text-center sm:block dark:border-slate-800`}
                  title="Includes the EL breakout"
                >
                  EL
                </span>
              )}
            </span>
            <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {oneOff ? (
                call.name || call.type
              ) : (
                <>
                  <span className="sm:hidden">Call #{call.number}</span>
                  <span className="hidden sm:inline">{callTypeNames[call.type as CallType] || call.type} #{call.number}</span>
                  {call.topic && <span> | {call.topic}</span>}
                </>
              )}
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-3">
            <div className="text-sm text-slate-600 dark:text-slate-400">{call.date}</div>
            <div className="text-slate-400 transition-colors group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300">
              →
            </div>
          </div>
        </div>
      </Link>
      {breakoutKinds.map((kind, index) => {
        const label = breakoutLabels[kind as BreakoutKind] ?? kind.toUpperCase();
        const isFirst = index === 0;
        const isLast = index === breakoutKinds.length - 1;
        return (
          <Link
            key={kind}
            to={`/calls/${call.path}?breakout=${kind}`}
            className={`group flex items-center justify-between gap-3 px-3 py-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40 ${isFirst ? '-mt-1' : ''} ${isLast ? 'pb-3' : ''}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex flex-shrink-0 items-center self-stretch">
                {/* Tree line from the series badge down to each breakout. */}
                <span aria-hidden="true" className="relative -my-2 w-[3.5rem] self-stretch">
                  <span
                    className={`absolute left-7 right-1.5 bottom-1/2 rounded-bl-md border-b border-l border-slate-300 dark:border-slate-600 ${isFirst ? '-top-2' : 'top-0'}`}
                  />
                  {!isLast && (
                    <span className="absolute left-7 top-1/2 bottom-0 border-l border-slate-300 dark:border-slate-600" />
                  )}
                </span>
                <span className={`${sessionWidth} rounded-full py-0.5 text-center text-xs font-medium ${badgeColors}`}>
                  {label}
                </span>
              </span>
              <div className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">
                {label} breakout
              </div>
            </div>
            <div className="flex-shrink-0 text-slate-400 transition-colors group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300">
              →
            </div>
          </Link>
        );
      })}
    </div>
  );
};

interface CallsIndexTimelineProps {
  sections: TimelineDateSection[];
}

export const CallsIndexTimeline = ({ sections }: CallsIndexTimelineProps) => (
  <div className="space-y-6">
    {sections.map((section) => {
      const sectionStyles = SECTION_STYLES[section.id];

      return (
        <section
          key={section.id}
          aria-labelledby={`${section.id}-calls-heading`}
          className={sectionStyles.shellClasses}
        >
          <div>
            <h2
              id={`${section.id}-calls-heading`}
              className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${sectionStyles.pillClasses}`}
            >
              {sectionStyles.label}
            </h2>
          </div>

          <div className="mt-4 space-y-5">
            {section.showLoadingPlaceholder && (
              <div className={`rounded-lg border border-dashed px-4 py-3 text-sm ${sectionStyles.placeholderClasses}`}>
                Checking for calls on GitHub...
              </div>
            )}
            {section.monthGroups.map((group) => (
              <div key={`${section.id}-${group.monthLabel}`} className="space-y-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                    {group.monthLabel}
                  </h3>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800"></div>
                </div>
                <div className="space-y-3">
                  {group.items.map((item) => (
                    <div key={getTimelineItemKey(item)}>
                      <TimelineItemCard item={item} sectionId={section.id} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      );
    })}
  </div>
);
