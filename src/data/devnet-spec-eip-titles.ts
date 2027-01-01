import { eipById } from './eips';
import { getDevnetSpec } from './devnet-specs';
import { droppedEips, previousSpecIds } from '../domain/networks/specSections';
import type { DevnetSpecSections } from '../types/devnet-spec-sections';

const files = import.meta.glob<{ default: DevnetSpecSections }>('./devnet-spec-sections/*.json', {
  eager: true,
});

/**
 * Titles for the EIPs a devnet dropped from its predecessors without its spec
 * saying why, so the page can say what each one is.
 *
 * For the build only: this reads the whole EIP dataset, which a network page
 * must not ship. The page that calls it passes the few titles down as a prop.
 */
export function specEipTitles(id: string): Record<string, string> {
  const sections = files[`./devnet-spec-sections/${id}.json`]?.default.sections ?? [];
  const spec = getDevnetSpec(id);
  if (!spec) return {};

  const previous = previousSpecIds(sections, id).flatMap((previousId) => {
    const previousSpec = getDevnetSpec(previousId);
    return previousSpec
      ? [{ id: previousId, eips: previousSpec.eips.map((eip) => eip.number) }]
      : [];
  });
  const titles: Record<string, string> = {};
  for (const eip of droppedEips(
    spec.eips.map((e) => e.number),
    sections,
    previous,
  )) {
    const title = eipById.get(eip.number)?.title.replace(/^EIP-\d+:\s*/, '');
    if (eip.note === null && title) titles[eip.number] = title;
  }
  return titles;
}
