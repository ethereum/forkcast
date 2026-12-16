import type { ReactNode } from 'react';

const INLINE =
  /\[((?:[^\]\\]|\\.)+?)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|`([^`]+)`|(https?:\/\/[^\s<>`]+[^\s<>`.,;:)\]])|~~(.+?)~~|(?<![\w*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\w*])/g;

const LINK = 'underline decoration-1 underline-offset-2 transition-colors hover:opacity-70';
const CODE =
  'px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.85em] font-mono [overflow-wrap:anywhere]';

const external = { target: '_blank', rel: 'noopener noreferrer' };

/**
 * Render the inline markdown a devnet spec uses: links, bold, italics, strikethrough,
 * code spans and bare URLs, nested as written (a link's label may hold a code span). A link
 * that is not http(s), such as an in-page anchor, renders as its label alone.
 */
export function renderSpecInline(text: string, keyPrefix = ''): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const [whole, label, href, bold, code, bareUrl, struck, italic] = match;
    const key = `${keyPrefix}${match.index}`;
    if (match.index > last) nodes.push(text.slice(last, match.index));
    if (label !== undefined) {
      const inner = renderSpecInline(label, `${key}-`);
      nodes.push(
        /^https?:\/\//i.test(href) ? (
          <a key={key} href={href} className={LINK} {...external}>
            {inner}
          </a>
        ) : (
          <span key={key}>{inner}</span>
        ),
      );
    } else if (bold !== undefined) {
      nodes.push(<strong key={key}>{renderSpecInline(bold, `${key}-`)}</strong>);
    } else if (code !== undefined) {
      nodes.push(
        <code key={key} className={CODE}>
          {code}
        </code>,
      );
    } else if (bareUrl !== undefined) {
      nodes.push(
        <a key={key} href={bareUrl} className={`${LINK} break-all`} {...external}>
          {bareUrl}
        </a>,
      );
    }
    else if (struck !== undefined) {
      nodes.push(<s key={key}>{renderSpecInline(struck, `${key}-`)}</s>);
    } else if (italic !== undefined) {
      nodes.push(<em key={key}>{renderSpecInline(italic, `${key}-`)}</em>);
    }
    last = match.index + whole.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}
