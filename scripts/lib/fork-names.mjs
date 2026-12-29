/**
 * Forks that were later split or renamed, as the lowercased names their EIPs are filed
 * under now. Call artifacts and Hardfork Meta EIPs keep the name used at the time.
 */
const SUCCESSORS = {
  hegota: ['heze', 'bogota'],
};

const normalize = (name) =>
  name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Whether `recorded`, a fork as named in a source, covers the fork `current`. */
export function coversFork(recorded, current) {
  const from = normalize(recorded);
  const to = normalize(current);
  return from === to || (SUCCESSORS[from]?.includes(to) ?? false);
}
