import type { ReactNode } from 'react';

// Each kind of disclosure rotates its marker off its own `<details>`, so one
// nested in another does not turn when the outer one opens.
const ROTATE = {
  fold: 'group-open/fold:rotate-90',
  item: 'group-open/item:rotate-90',
} as const;

/** The one expand marker the network pages use, sized to the text beside it. */
export function Chevron({ of, className = '' }: { of: keyof typeof ROTATE; className?: string }) {
  const size = of === 'fold' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className={`${size} shrink-0 transition-transform ${ROTATE[of]} ${className}`}
      fill="currentColor"
    >
      <path d="M7 5l6 5-6 5V5z" />
    </svg>
  );
}

/** A link-styled toggle for content inside a section ("15 done", "Show yaml"). */
export function Disclosure({
  label,
  defaultOpen = false,
  className = '',
  children,
}: {
  label: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className={`group/item ${className}`}>
      <summary className="inline-flex items-center gap-1.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm font-medium text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300">
        <Chevron of="item" />
        {label}
      </summary>
      {children}
    </details>
  );
}

/**
 * A section folded under its heading: one row that opens onto its content.
 * Rows stack into a ruled list; the first of a run draws the rule above itself
 * and takes the gap from whatever precedes it. `hint` is a few words beside
 * the heading on what is inside.
 */
export default function FoldedSection({
  id,
  title,
  hint,
  defaultOpen = false,
  children,
}: {
  id?: string;
  title: ReactNode;
  hint?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className="group/fold scroll-mt-24 border-b border-slate-200 dark:border-slate-700 [:not(details)+&]:mt-8 [:not(details)+&]:border-t"
    >
      <summary className="flex items-center gap-2 py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <Chevron of="fold" className="text-slate-600 dark:text-slate-400" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        {hint && <span className="text-xs text-slate-600 dark:text-slate-400">{hint}</span>}
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}
