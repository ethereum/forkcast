// PQAI, by stakeholder view.
//
// Job to be done: "As an Ethereum stakeholder I want to know the plan for the
// PQAI transition, where it is heading and its trade-offs; then the closest step
// and what I can do about it: join a call, comment on a spec, test on a
// devnet." Each stakeholder group gets its own view of that answer.
//
// PQAI = making all the cryptography the Ethereum protocol relies on resilient
// against quantum computers and against math breakthroughs, AI-assisted or
// not. That covers all the cryptography used at the CL, EL and App Layer.
//
// Only the curation lives here. EIP titles, statuses, forum threads and calls
// are read from Forkcast data at render time.
//
// Shape: one list of decisions shared by every view, each tagged with the
// stakeholders it concerns; and one PqaiView per stakeholder, holding what
// differs between them (goals, direction, closest step, actions, EIP list).
// Only the wallet view is written. Adding a view is adding an entry to
// `pqaiViews`; the page needs no change.

import type { EIP } from '../types/eip';

/** Forkcast's own stakeholder keys, as on the upgrade stakeholder pages. */
export type PqaiStakeholderKey = Extract<
  keyof NonNullable<EIP['stakeholderImpacts']>,
  'walletDevs' | 'appDevs' | 'endUsers' | 'layer2s' | 'stakersNodes' | 'toolingInfra'
>;

export interface PqaiStakeholder {
  key: PqaiStakeholderKey;
  label: string;
  /** Who else the group covers, when the label does not say it. */
  covers?: string;
}

export const pqaiStakeholders: PqaiStakeholder[] = [
  { key: 'walletDevs', label: 'Wallet Developers' },
  { key: 'appDevs', label: 'App Developers' },
  { key: 'endUsers', label: 'End Users' },
  { key: 'layer2s', label: 'Layer 2s' },
  { key: 'stakersNodes', label: 'Stakers & Node Operators' },
  { key: 'toolingInfra', label: 'Tooling & Infrastructure', covers: 'Custodians, HSM vendors, MPC providers' },
];

export const PQAI_FORK = 'Hegota';

/** `PQAI_FORK` as written in prose. */
export const PQAI_FORK_LABEL = 'Hegotá';

export const PQAI_DEFAULT_VIEW: PqaiStakeholderKey = 'walletDevs';

/** `next` is proposed for `PQAI_FORK`; `later` is expected in a follow-on upgrade. */
export type PqaiHorizon = 'next' | 'later';

export interface PqaiDirectionItem {
  horizon: PqaiHorizon;
  /** A few words naming the change, shown as the card's heading. */
  title: string;
  text: string;
  /** The proposals the text describes. */
  eips: number[];
  /** Competing proposals for the same piece. */
  alternatives?: number[];
  /** A caveat on whether this piece ships, shown beneath the text. */
  note?: string;
}

export type PqaiDecisionStatus = 'decided' | 'open';

export interface PqaiDecision {
  status: PqaiDecisionStatus;
  title: string;
  detail: string;
  /** The stakeholder views that show this item. */
  concerns: PqaiStakeholderKey[];
  /** The call the item comes from, as a Forkcast call path. */
  call: { label: string; path: string };
}

/** Shared by every view. The `concerns` tags beyond wallets are a first pass. */
export const pqaiDecisions: PqaiDecision[] = [
  {
    status: 'decided',
    title: 'Frame transactions are the vehicle',
    concerns: ['walletDevs', 'appDevs', 'layer2s', 'toolingInfra'],
    detail: 'EIP-8141 is the Hegotá headliner (ACDE #245). At ACDE #249, replacing frames with a single built-in post-quantum transaction type was dropped for lack of support.',
    call: { label: 'ACDE #249', path: 'acde/249' },
  },
  {
    status: 'decided',
    title: 'PROOF frames carry the signature, on the next devnet',
    concerns: ['walletDevs', 'toolingInfra'],
    detail: 'Of four designs for carrying post-quantum signatures in a frame transaction, the PROOF frame was selected for bogota-devnet-3, with leanSPHINCS, unaggregated.',
    call: { label: 'ACDT #105', path: 'acdt/105' },
  },
  {
    status: 'open',
    title: 'Which signature scheme',
    concerns: ['walletDevs', 'toolingInfra'],
    detail: 'leanSPHINCS is what the devnet implements; its parameters are mostly frozen (ACDE #250). An ML-DSA precompile was declined, but whether to also offer ML-DSA is still debated.',
    call: { label: 'ACDE #249', path: 'acde/249' },
  },
  {
    status: 'open',
    title: 'Whether aggregation ships in Hegotá',
    concerns: ['walletDevs', 'layer2s'],
    detail: 'Aggregation (EIP-8288) is not expected for Hegotá.',
    call: { label: 'ACDT #105', path: 'acdt/105' },
  },
  {
    status: 'open',
    title: 'Whether SETCODEFROM ships in Hegotá',
    concerns: ['walletDevs', 'appDevs', 'toolingInfra'],
    detail: 'SETCODEFROM (EIP-8298), or an alternative such as EIP-7851, is the biggest open question for a minimal Hegotá scope. It stays on bogota-devnet-3 for practical reasons, not as a decision for the fork.',
    call: { label: 'ACDE #250', path: 'acde/250' },
  },
  {
    status: 'open',
    title: 'Whether the ecrecover restriction ships in Hegotá',
    concerns: ['walletDevs', 'appDevs', 'layer2s'],
    detail: 'EIP-8151 is contested. Some warn that it could lock funds and that a March date would be too short notice; others want it kept, since it only applies once an account adopts code. No decision.',
    call: { label: 'ACDE #250', path: 'acde/250' },
  },
  {
    status: 'open',
    title: 'Hegotá scope',
    concerns: ['walletDevs', 'appDevs', 'layer2s', 'toolingInfra'],
    detail: 'Still open; ACDE #250 discussed several paths and chose none. The discussion leans toward a fork limited to post-quantum work. FOCIL\'s champions withdrew their support for it as headliner and all six execution clients prefer removing it; the formal decision is for ACDC #193 on 2026-12-10. No timeline is agreed: views ranged from the end of Q1 2027 to mid-2027. Final scope is due at ACDE on 2026-12-17.',
    call: { label: 'ACDE #250', path: 'acde/250' },
  },
];

export interface PqaiLink {
  label: string;
  href: string;
}

export interface PqaiReview {
  label: string;
  why: string;
  href: string;
}

export interface PqaiEip {
  id: number;
  role: string;
}

export interface PqaiStep {
  /** A Forkcast network id, linked to its /networks page. */
  name: string;
  status: string;
  points: string[];
  links: PqaiLink[];
  /** What to do with it, shown under its links in the Test box. */
  testNote: string;
}

export interface PqaiView {
  /** Completes "This view keeps what concerns ...". */
  audience: string;
  goals: string[];
  /** What the EIPs under discussion would change, for this stakeholder. */
  direction: PqaiDirectionItem[];
  directionSub: string;
  /** The milestones this stakeholder can act on, nearest first. */
  steps: PqaiStep[];
  /** Call types this stakeholder would join. */
  callTypes: string[];
  callNote?: string;
  /** Open spec changes worth this stakeholder's review. */
  reviews: PqaiReview[];
  eips: PqaiEip[];
}

const walletView: PqaiView = {
  audience: 'a wallet team',
  goals: [
    'Move accounts off ECDSA over secp256k1, the signature scheme every EOA depends on today.',
    'Leave each account able to change how it is validated, as threats change.',
  ],
  directionSub: 'What the EIPs under discussion would change for an account.',
  direction: [
    {
      horizon: 'next',
      title: 'Validation in account code',
      text: 'An account\'s own code would decide what makes its transaction valid, so the account could change its validation logic as threats change.',
      eips: [8141],
    },
    {
      horizon: 'next',
      title: 'Keep your address, retire the key',
      text: 'An existing EOA would keep its address. Through delegated migration code, it would adopt deployed wallet code as its own; from then on its ECDSA key could never again send transactions.',
      eips: [8298],
      alternatives: [7851],
    },
    {
      horizon: 'next',
      title: 'Retired key stops working with ecrecover',
      text: 'ecrecover would no longer return the address of an account that has adopted regular code; a 7702 delegation alone does not count. Contracts that authorize through ecrecover would stop accepting the old key.',
      eips: [8151],
      note: 'Core devs pushed back at ACDE #250: a fast fork may not give apps that rely on ecrecover time to adapt.',
    },
    {
      horizon: 'next',
      title: 'Post-quantum signatures in a PROOF frame',
      text: 'leanSPHINCS, a hash-based scheme, is the main candidate; its parameters are being finalised. The signature would ride in its own frame and be verified outside the EVM. Each transaction would carry its full signature: about 7.7 KB, against 65 bytes for ECDSA.',
      eips: [8141],
    },
    {
      horizon: 'later',
      title: 'One proof per block',
      text: 'The signatures in a block would be aggregated into one proof, so transactions would no longer each carry a full post-quantum signature.',
      eips: [8288],
    },
  ],
  steps: [
    {
      name: 'bogota-devnet-3',
      status: 'Targeting 2026-12-07, scope unchanged.',
      points: [
        'Frame transactions that carry a leanSPHINCS signature in a PROOF frame.',
        'An EOA migrating to post-quantum wallet code, end to end (EIP-8298 with EIP-8151).',
        'A breaking update to SETCODEFROM: the code change takes effect at the end of the transaction or frame.',
      ],
      links: [{ label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/bogota-devnet-3' }],
      testNote: 'Build and sign a PROOF frame transaction against it once it launches.',
    },
  ],
  callTypes: ['acde', 'acdt', 'pqel', 'pqts', 'awd'],
  callNote: 'Frames spec discussion now happens at AllCoreDevs - Testing. Final Hegotá scope is due at ACDE on 2026-12-17.',
  reviews: [
    {
      label: 'PROOF frames in EIP-8141 (EIPs PR 12714, draft)',
      why: 'Defines how your transactions would carry a post-quantum signature. Its title names EIP-7906, but most of the change is to EIP-8141.',
      href: 'https://github.com/ethereum/EIPs/pull/12714',
    },
    {
      label: 'SETCODEFROM, EIP-8298 (forum thread)',
      why: 'The migration step for existing accounts, and the biggest open question for a minimal Hegotá scope. Its latest update (PR 12716) was merged on 2026-12-04.',
      href: 'https://ethereum-magicians.org/t/eip-8298-setcodefrom-code-reuse-instruction/28779',
    },
  ],
  eips: [
    { id: 8141, role: 'Validation in account code' },
    { id: 8298, role: 'Adopt the code, retire the key' },
    { id: 8151, role: 'Retire the key for ecrecover' },
    { id: 8288, role: 'Aggregate post-quantum signatures into one proof per block' },
    { id: 7851, role: 'Alternative to EIP-8298; declined, raised again at ACDE #250' },
  ],
};

/** The views that are written. A stakeholder without an entry shows as coming soon. */
export const pqaiViews: Partial<Record<PqaiStakeholderKey, PqaiView>> = {
  walletDevs: walletView,
};
