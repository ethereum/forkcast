import React from 'react';
import { parseMarkdownCode } from '../../utils';
import { CopyLinkButton, Tooltip } from '../ui';

export const ExternalLinkIcon: React.FC = () => (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
  </svg>
);

export const LayerBadge: React.FC<{ layer: 'EL' | 'CL' | null }> = ({ layer }) => {
  if (!layer) return <span className="text-xs text-slate-400">—</span>;
  return (
    <Tooltip text={layer === 'EL' ? 'Primarily impacts Execution Layer' : 'Primarily impacts Consensus Layer'}>
      <span
        className={`inline-flex px-2 py-0.5 text-xs font-medium rounded ${
          layer === 'EL'
            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-600'
            : 'bg-teal-100 text-teal-700 dark:bg-teal-900/20 dark:text-teal-300 border border-teal-200 dark:border-teal-600'
        }`}
      >
        {layer}
      </span>
    </Tooltip>
  );
};

/** A title with its `code` spans set in mono, as EIP titles quote opcodes and fields. */
export const EipTitleText: React.FC<{ title: string }> = ({ title }) => <>{parseMarkdownCode([title])}</>;

/**
 * Column header; `className` adds per-column visibility or width. `flush` drops the
 * horizontal padding for narrow icon columns that set their own.
 */
export const Th: React.FC<{ children?: React.ReactNode; className?: string; flush?: boolean }> = ({
  children,
  className = '',
  flush = false,
}) => (
  <th className={`${flush ? '' : 'px-3'} py-2.5 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider ${className}`}>
    {children}
  </th>
);

/** The bordered, horizontally scrolling frame both upgrade-page tables sit in. */
export const TableFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded overflow-hidden">
    {/* `relative` makes the scroller the containing block of `sr-only` header labels,
        which are absolutely positioned and would otherwise escape its clip. */}
    <div className="relative overflow-x-auto">
      <table className="w-full">{children}</table>
    </div>
  </div>
);

export const TableHead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
    <tr>{children}</tr>
  </thead>
);

/**
 * Page section heading: title, optional count and hover explanation, copy-link button,
 * then any `children` (a toggle, say).
 */
export const SectionHeading: React.FC<{
  id: string;
  title: string;
  count?: number;
  info?: string;
  children?: React.ReactNode;
}> = ({ id, title, count, info, children }) => (
  <div className="flex items-center gap-2.5">
    <h2 className="text-xl font-medium text-slate-900 dark:text-slate-100">{title}</h2>
    {count !== undefined && (
      <span className="text-sm tabular-nums text-slate-400 dark:text-slate-400">{count}</span>
    )}
    {info && (
      <Tooltip text={info}>
        <span
          role="img"
          aria-label={info}
          className="inline-flex w-4 h-4 items-center justify-center rounded-full border border-slate-300 dark:border-slate-500 text-[10px] font-semibold text-slate-500 dark:text-slate-400 cursor-help"
        >
          i
        </span>
      </Tooltip>
    )}
    <CopyLinkButton sectionId={id} title={`Copy link to ${title}`} size="sm" />
    {children}
  </div>
);
