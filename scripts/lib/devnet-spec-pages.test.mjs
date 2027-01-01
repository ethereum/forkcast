import { describe, expect, it } from 'vitest';
import { devnetOnPage, isFrozenSpec, isOtherDevnetsSpec, specSlugs } from './devnet-spec-pages.mjs';

describe('devnet spec pages', () => {
  it("prefers a devnet's own page to the one it was drafted on", () => {
    expect(specSlugs('hegota-devnet-2')).toEqual(['hegota-devnet-2', 'heze-devnet-0']);
    expect(specSlugs('hegota-devnet-1')).toEqual(['hegota-devnet-1']);
  });

  it('turns down a draft page that describes the devnet it is named after', () => {
    expect(isOtherDevnetsSpec('hegota-devnet-2', 'heze-devnet-0', [7805])).toBe(true);
    expect(isOtherDevnetsSpec('hegota-devnet-2', 'heze-devnet-0', [8483, 8365])).toBe(false);
    expect(isOtherDevnetsSpec('hegota-devnet-2', 'hegota-devnet-2', [7805])).toBe(false);
  });

  it('reads a link to a draft page by who is linking', () => {
    expect(devnetOnPage('heze-devnet-0', 'hegota-devnet-3')).toBe('hegota-devnet-2');
    expect(devnetOnPage('heze-devnet-0', 'hegota-devnet-0')).toBe('heze-devnet-0');
    expect(devnetOnPage('heze-devnet-0', 'bogota-devnet-3')).toBe('heze-devnet-0');
    expect(devnetOnPage('heze-devnet-2', 'hegota-devnet-3')).toBe('heze-devnet-2');
  });

  it('freezes the FOCIL devnets only', () => {
    expect(isFrozenSpec('heze-devnet-0')).toBe(true);
    expect(isFrozenSpec('hegota-devnet-2')).toBe(false);
  });
});
