import React from 'react';
import { Link } from '../navigation';
import { getCallBreakoutKinds, getCallTypeBadgeLabel, isOneOffCall, type Call } from '../../data/calls';
import { breakoutLabels, mainSessionIncludesElBreakout, type BreakoutKind } from '../../data/breakouts';

const sessionLabel = (kind: string) => breakoutLabels[kind as BreakoutKind] ?? kind.toUpperCase();

/**
 * Every session pill on a card shares one width, so a breakout's pill sits directly under the
 * main row's EL segment and each label starts where the call title does.
 */
const sessionWidth = (kinds: string[]) => (kinds.some(kind => sessionLabel(kind).length > 2) ? 'w-12' : 'w-8');

/** A call's series pill, with an EL segment when the EL breakout is part of the main recording. */
export const CallSeriesBadge: React.FC<{ call: Call; colors: string }> = ({ call, colors }) => {
  const kinds = getCallBreakoutKinds(call);
  return (
    <span className={`inline-flex flex-shrink-0 overflow-hidden rounded-full text-xs font-medium ${colors}`}>
      <span className="min-w-[3.5rem] px-2 py-0.5 text-center">
        {isOneOffCall(call.type) ? '1-OFF' : getCallTypeBadgeLabel(call.type)}
      </span>
      {mainSessionIncludesElBreakout(call.breakouts ?? [], kinds) && (
        <span
          className={`hidden ${sessionWidth(kinds)} border-l border-white py-0.5 text-center sm:block dark:border-slate-800`}
          title="Includes the EL breakout"
        >
          EL
        </span>
      )}
    </span>
  );
};

interface CallBreakoutRowsProps {
  call: Call;
  /** The series pill's colours. */
  colors: string;
  /** Side padding, matching the call's own row above. */
  inset: string;
  /** The mark at the end of each row, matching the call's own row above. */
  arrow: React.ReactNode;
}

/** A row per breakout, hanging by a tree line from the `CallSeriesBadge` of the call's row above. */
export const CallBreakoutRows: React.FC<CallBreakoutRowsProps> = ({ call, colors, inset, arrow }) => {
  const kinds = getCallBreakoutKinds(call);
  return kinds.map((kind, index) => {
    const label = sessionLabel(kind);
    const isFirst = index === 0;
    const isLast = index === kinds.length - 1;
    return (
      <Link
        key={kind}
        to={`/calls/${call.path}?breakout=${kind}`}
        className={`group flex items-center justify-between gap-3 ${inset} py-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40 ${isFirst ? '-mt-1' : ''} ${isLast ? 'pb-3' : ''}`}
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
            <span className={`${sessionWidth(kinds)} rounded-full py-0.5 text-center text-xs font-medium ${colors}`}>
              {label}
            </span>
          </span>
          <div className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">
            {label} breakout
          </div>
        </div>
        {arrow}
      </Link>
    );
  });
};
