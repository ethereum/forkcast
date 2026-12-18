import type React from 'react';

/**
 * Whether a click on a clickable table row belongs to something inside it instead:
 * a link or button in the row, or the tail of a drag that selected text.
 */
export const isClickForRowContent = (event: React.MouseEvent): boolean =>
  !!(event.target as HTMLElement).closest('a, button') || !!window.getSelection()?.toString();
