/** A chunk of a brief's prose: plain text, text that links somewhere, or emphasised text. */
export interface BriefSegment {
  text: string;
  /** Absent on plain prose. */
  href?: string;
  /** Whether the link leaves the site, and so should open in a new tab. */
  external?: boolean;
  /** Set on text written `*like this*`. */
  emphasis?: true;
}

/** `[label](url)`, or `*emphasis*` with no space just inside the asterisks. */
const MARKUP = /\[([^\]]+)\]\(([^)]+)\)|\*([^\s*](?:[^*]*[^\s*])?)\*/g;

/** How the page opens a link: in the app, in a new tab, or in a mail client. */
export type LinkKind = 'internal' | 'external' | 'mail';

/**
 * Which of those a URL is, or null where the page will not render it at all.
 *
 * Three shapes qualify: a site-relative path, an http(s) URL, and a mailto address. A
 * protocol-relative `//host` is rejected even though it starts with a slash, since it
 * reads as a path but leaves the site.
 */
export function linkKind(url: string): LinkKind | null {
  if (/^https?:\/\//i.test(url)) return 'external';
  if (/^mailto:[^\s@]+@[^\s@.]+\.[^\s@]+$/i.test(url)) return 'mail';
  if (url.startsWith('/') && !url.startsWith('//')) return 'internal';
  return null;
}

/**
 * The same question for a link inside the prose, where a mailto does not qualify: an
 * address belongs in a call to action, which says what the mail is for before it is sent.
 */
function classify(url: string): { external: boolean } | null {
  const kind = linkKind(url);
  if (kind === null || kind === 'mail') return null;
  return { external: kind === 'external' };
}

/**
 * Split a brief's prose into text, links and emphasis.
 *
 * A link the page won't render keeps its text and loses its href, so a mistyped URL — or a
 * scheme like `javascript:` — degrades to prose rather than to something clickable.
 *
 * A URL is read up to its first `)`, as markdown's own shorthand is: one containing a
 * bracket ends early and is rejected, leaving the remainder as prose. No URL worth putting
 * in a brief needs one.
 */
export function parseBriefText(text: string): BriefSegment[] {
  const segments: BriefSegment[] = [];
  let last = 0;

  MARKUP.lastIndex = 0;
  for (let match = MARKUP.exec(text); match !== null; match = MARKUP.exec(text)) {
    const [whole, label, url, emphasised] = match;
    if (match.index > last) segments.push({ text: text.slice(last, match.index) });

    if (emphasised) {
      segments.push({ text: emphasised, emphasis: true });
    } else {
      const kind = classify(url.trim());
      segments.push(kind ? { text: label, href: url.trim(), external: kind.external } : { text: label });
    }
    last = match.index + whole.length;
  }

  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments;
}
