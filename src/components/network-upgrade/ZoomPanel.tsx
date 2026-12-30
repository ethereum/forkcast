import React from 'react';

/**
 * The near end of a `ZoomConnector` projection. Tinted because it is the page's one dated,
 * changing block; purple is the page's "now" colour. The tint is mixed into the page
 * colour rather than laid over it, so the panel is opaque and hides the connector lines
 * that run behind it.
 */
export const ZoomPanel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section
    id="overview"
    aria-label="Status"
    data-zoom-target=""
    className="rounded-lg border border-purple-300 dark:border-purple-800 shadow-sm dark:shadow-none bg-[color-mix(in_oklab,var(--color-purple-50)_60%,var(--color-slate-50))] dark:bg-[color-mix(in_oklab,var(--color-purple-950)_20%,var(--color-slate-900))] px-4 py-3.5 sm:px-5"
  >
    {children}
  </section>
);
