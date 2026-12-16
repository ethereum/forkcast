import type { DevnetSpecSections, SpecSection } from '../types/devnet-spec-sections';

// Not eager: a spec's full text is several times its summary, and a page wants only its own.
const loaders = import.meta.glob<{ default: DevnetSpecSections }>('./devnet-spec-sections/*.json');

/** The whole spec page for a devnet as typed blocks, or `null` when it was never scraped that way. */
export async function loadSpecSections(id: string): Promise<SpecSection[] | null> {
  const load = loaders[`./devnet-spec-sections/${id}.json`];
  return load ? (await load()).default.sections : null;
}
