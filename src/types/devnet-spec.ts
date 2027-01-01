export type EipDevnetStatus =
  | 'updated'
  | 'unchanged'
  | 'new'
  | 'new_optional'
  | 'optional'
  | 'required'
  | null;
export type ClientSupportStatus =
  | 'supported'
  | 'not_supported'
  | 'in_progress'
  | 'unknown'
  | string;

export interface DevnetSpecEip {
  number: number;
  title: string;
  status: EipDevnetStatus;
  url: string;
  /** How the EIP differs from the series' previous devnet, when the spec describes it that way. */
  change?: string;
  /** The spec's Layer column as written ("EL", "CL", "CL + EL"), when its table has one. */
  layer?: string;
  /** The EIP commit the devnet is pinned to, when the spec links one. */
  pin?: { commit: string; url: string };
}

export interface ClientSupportRow {
  eipNumber: number;
  label: string;
  support: Record<string, ClientSupportStatus>;
}

export interface ClientSupportMatrix {
  clients: string[];
  matrix: ClientSupportRow[];
}

export interface SpecReference {
  version: string;
  url: string;
}

export interface DevnetSpec {
  id: string;
  title: string;
  /** The upstream spec page; absent when that page now describes another devnet. */
  sourceUrl?: string;
  /** When the scraped content last changed (not bumped by no-op re-scrapes). */
  scrapedAt: string;
  /** When the spec page itself was last edited, as HackMD reports it. */
  editedAt?: string;
  /** When set, this devnet reuses the spec of another devnet (by ID). */
  sameSpecAs?: string;
  /** Unix timestamp (seconds) of the devnet genesis, from cartographoor. */
  genesisTime?: number;
  announcements: string[];
  eips: DevnetSpecEip[];
  elClientSupport: ClientSupportMatrix;
  clClientSupport: ClientSupportMatrix;
  /** The spec's Goals (or Testing focus) bullets as markdown, when it has that section. */
  goals?: { heading: string; items: string[] };
  specReferences: {
    consensusSpecs: SpecReference | null;
    executionSpecs: SpecReference | null;
  };
}
