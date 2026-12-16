import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSpecInline } from './specMarkdown';

const html = (text: string) => renderToStaticMarkup(<>{renderSpecInline(text)}</>);

describe('renderSpecInline', () => {
  it('renders a code span inside a link label', () => {
    const out = html('see [`v1.7.0`](https://example.org/v1) now');
    expect(out).toContain('href="https://example.org/v1"');
    expect(out).toMatch(/<a[^>]*><code[^>]*>v1\.7\.0<\/code><\/a>/);
  });

  it('renders bold, italics and strikethrough, nested as written', () => {
    expect(html('**EIP-1** is *optional*, ~~dynamic~~ static')).toBe(
      '<strong>EIP-1</strong> is <em>optional</em>, <s>dynamic</s> static',
    );
    expect(html('**a `b` c**')).toMatch(/<strong>a <code[^>]*>b<\/code> c<\/strong>/);
  });

  it('leaves arithmetic asterisks and code contents alone', () => {
    expect(html('2 * 3 * 4')).toBe('2 * 3 * 4');
    expect(html('`2**256-2`')).toMatch(/<code[^>]*>2\*\*256-2<\/code>/);
  });

  it('links a bare URL without its trailing punctuation', () => {
    expect(html('at https://example.org/a.')).toMatch(/href="https:\/\/example\.org\/a"[^>]*>https:\/\/example\.org\/a<\/a>\.$/);
  });

  it('shows only the label of a link that is not http', () => {
    expect(html('see [contracts](#system-contracts)')).toBe('see <span>contracts</span>');
  });
});
