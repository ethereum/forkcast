/**
 * Parse a devnet spec's goals: the top-level bullets of its `## Goals` section,
 * or of `## Testing focus`, the heading most specs use for the same list. Goals
 * wins when a spec has both.
 *
 * Bullets stay markdown. An indented non-bullet line continues the bullet above
 * it; nested bullets are dropped. The list ends at the next heading or `:::` block.
 * HackMD emoji shortcodes (`:hourglass:`) are status marks for the spec's authors,
 * not prose, so they are dropped.
 */

const HEADINGS = ['Goals', 'Testing focus'];

// A shortcode stands alone between spaces or punctuation, so `image:tag` and
// `a:b:c` inside a code span are left alone.
const SHORTCODE = /(^|\s+):[a-z0-9_+-]+:(?=$|\s|[.,;)])/g;

const clean = (text) => text.replace(SHORTCODE, '').replace(/\s+/g, ' ').trim();

/** @returns {{ heading: string, items: string[] } | null} */
export function parseGoals(md) {
  const lines = md.split(/\r?\n/);
  for (const heading of HEADINGS) {
    const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading}\\s*$`, 'i').test(l.trim()));
    if (start === -1) continue;

    const items = [];
    let inNestedBullet = false;
    for (const line of lines.slice(start + 1)) {
      if (/^#{1,6}\s/.test(line) || line.trim().startsWith(':::')) break;
      const bullet = line.match(/^[-*]\s+(.*)$/);
      if (bullet) {
        items.push(bullet[1]);
        inNestedBullet = false;
      } else if (/^\s+[-*]\s/.test(line)) {
        inNestedBullet = true;
      } else if (!line.trim()) {
        inNestedBullet = false;
      } else if (items.length && !inNestedBullet && /^\s+\S/.test(line)) {
        items[items.length - 1] += ` ${line}`;
      }
    }
    const cleaned = items.map(clean).filter(Boolean);
    if (cleaned.length) return { heading, items: cleaned };
  }
  return null;
}
