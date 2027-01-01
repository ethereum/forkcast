/**
 * Which HackMD page holds each devnet's spec, where that is not simply the page
 * of the same name.
 *
 * `heze-devnet-0` to `-3` were the FOCIL devnets of October 2026. The spec of
 * `hegota-devnet-2` was drafted over the `heze-devnet-0` page before the devnet
 * got its name, and its client branches keep the `heze-devnet-0` name.
 */

/**
 * The page each devnet was drafted on, and an EIP (FOCIL) that only the devnet
 * the page is named after ran: a page listing it is that devnet's again.
 */
const DRAFT_PAGES = { 'hegota-devnet-2': { slug: 'heze-devnet-0', otherDevnetsEip: 7805 } };

/** Finished series whose stored specs are final, whatever their pages now hold. */
const FROZEN_SERIES = ['heze'];

/** The page slugs to try for a devnet's spec, in order: its own, then its draft's. */
export const specSlugs = (id) => (DRAFT_PAGES[id] ? [id, DRAFT_PAGES[id].slug] : [id]);

/** Whether a page with these EIPs, read for a devnet, in fact describes another one. */
export const isOtherDevnetsSpec = (id, slug, eipNumbers) =>
  slug !== id && eipNumbers.includes(DRAFT_PAGES[id]?.otherDevnetsEip);

/** Whether a devnet's stored spec is final and must not be scraped again. */
export const isFrozenSpec = (id) => FROZEN_SERIES.some((series) => id.startsWith(`${series}-devnet-`));

const splitId = (id) => {
  const match = /^(.+)-devnet-(\d+)$/.exec(id ?? '');
  return match ? { series: match[1], number: Number(match[2]) } : null;
};

/**
 * The devnet a spec means when it links the page `slug`. The devnets that follow
 * one drafted elsewhere link its draft page; any other spec means the devnet the
 * page is named after.
 *
 * @param {string} slug
 * @param {string} [readerId] The devnet whose spec has the link.
 * @returns {string}
 */
export function devnetOnPage(slug, readerId) {
  const reader = splitId(readerId);
  for (const [id, draft] of Object.entries(DRAFT_PAGES)) {
    const drafted = splitId(id);
    if (draft.slug === slug && reader?.series === drafted.series && reader.number > drafted.number) {
      return id;
    }
  }
  return slug;
}
