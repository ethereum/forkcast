export type DevnetLedgerKind = 'scope' | 'timeline' | 'deferral' | 'blocker' | 'open_question';

/**
 * How far a claim goes: one person suggesting it, a source reporting it as
 * decided or planned, or a source reporting an event that has occurred.
 */
export type DevnetLedgerStatus = 'proposed' | 'stated' | 'happened';

/** An ACD call or breakout transcript, the ethPandaOps devnet spec, or the Eth R&D Discord. */
export type DevnetLedgerSource = 'call' | 'spec' | 'discord';

export interface DevnetLedgerEvidence {
  source: DevnetLedgerSource;
  author: string;
  /** A full timestamp for Discord, a bare date for calls and the spec. */
  createdAt: string;
  /** Where it was said: a channel and thread, a call and time, or a spec section. */
  where: string;
  /** Verbatim passage from the source. */
  quote: string;
  /** Absolute, or root-relative for a Forkcast call page. */
  url: string;
}

export interface DevnetLedgerEntry {
  id: string;
  date: string;
  kind: DevnetLedgerKind;
  status: DevnetLedgerStatus;
  claim: string;
  eips: number[];
  /** Ids of the earlier entries this one makes out of date. */
  supersedes: string[];
  evidence: DevnetLedgerEvidence[];
}

export type DevnetVerdictLabel = 'timeline' | 'scope' | 'deferred' | 'open';

/** One bullet of the verdict. A label can carry several. */
export interface DevnetVerdictLine {
  label: DevnetVerdictLabel;
  text: string;
  /** Ids of the entries the item rests on. */
  entries: string[];
}

export interface DevnetLedger {
  devnet: string;
  /** How far each source has been read. */
  cursors: {
    discord: string | null;
    spec: string | null;
    /** The earliest call date read, and the transcripts already taken in. */
    calls: { since: string | null; done: string[] };
  };
  verdict: {
    generated: string;
    /** Ids of the entries that described the devnet when the verdict was written. */
    standing: string[];
    lines: DevnetVerdictLine[];
  } | null;
  entries: DevnetLedgerEntry[];
}
