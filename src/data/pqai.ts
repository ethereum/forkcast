// PQAI, by stakeholder view.
//
// Job to be done: "As an Ethereum stakeholder I want to know the plan for the
// PQAI transition, its end result and its trade-offs; then the closest step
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
// differs between them (goals, end state, closest step, actions, EIP list).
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

export const PQAI_DEFAULT_VIEW: PqaiStakeholderKey = 'walletDevs';

export interface PqaiEndStateItem {
  text: string;
  eips: number[];
}

export type PqaiDecisionStatus = 'decided' | 'open';

export interface PqaiDecision {
  status: PqaiDecisionStatus;
  title: string;
  detail: string;
  /** What it costs or risks, when the item is a trade-off. */
  tradeoff?: string;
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
    detail: 'EIP-8141 is the Hegotá headliner. Dropping frames and building one post-quantum scheme into the protocol instead was rejected for lack of support.',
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
    detail: 'leanSPHINCS is what the devnet implements. Whether to also support ML-DSA is debated. The leanSPHINCS parameters are mostly frozen, with a few still open (ACDE #250).',
    tradeoff: 'leanSPHINCS is hash-based, the most conservative assumption, but not a standard. ML-DSA is a NIST standard, but verifying it in the EVM costs about 800k to 1.6M gas.',
    call: { label: 'ACDE #249', path: 'acde/249' },
  },
  {
    status: 'open',
    title: 'Whether aggregation ships in Hegotá',
    concerns: ['walletDevs', 'layer2s'],
    detail: 'Aggregation (EIP-8288) is not confirmed for Hegotá. It is being tried separately, on daisugi-devnet-0.',
    tradeoff: 'Without it, every transaction carries its full signature.',
    call: { label: 'ACDT #105', path: 'acdt/105' },
  },
  {
    status: 'open',
    title: 'Whether the ecrecover restriction ships in Hegotá',
    concerns: ['walletDevs', 'appDevs', 'layer2s'],
    detail: 'EIP-8151 is contested. Some warn that it could lock funds and that a March date would be too short notice; others want it kept. No decision.',
    tradeoff: 'Without it, the old key of a migrated account still signs permits and orders.',
    call: { label: 'ACDE #250', path: 'acde/250' },
  },
  {
    status: 'open',
    title: 'Hegotá scope',
    concerns: ['walletDevs', 'appDevs', 'layer2s', 'toolingInfra'],
    detail: 'Still open; ACDE #250 discussed several paths and chose none. The discussion leans toward a fork limited to post-quantum work. FOCIL\'s champions withdrew their support for it as headliner and all six execution clients prefer removing it; the formal decision is for ACDC #193 on 2026-12-10. No timeline is agreed: views ranged from the end of Q1 2027 to May or June. Final scope is due at ACDE on 2026-12-17.',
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
  /** Where the transition lands, for this stakeholder. */
  endState: PqaiEndStateItem[];
  endStateSub: string;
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
    'Move accounts off secp256k1, the signature scheme every EOA depends on today.',
    'Leave each account able to change how it is validated, as threats change.',
  ],
  endStateSub: 'What an account looks like once the transition is done.',
  endState: [
    {
      text: 'Account abstraction: an account\'s own code decides what makes its transaction valid. This brings no post-quantum signature by itself. It opens the door to any validation logic, which the account can change as threats change.',
      eips: [8141],
    },
    {
      text: 'An existing EOA keeps its address. It delegates to wallet code, then adopts that code for good; from then on its ECDSA key can no longer send transactions.',
      eips: [7702, 8298],
    },
    {
      text: 'The retired key also stops working inside contracts: ecrecover no longer returns the address of an account that has moved to code.',
      eips: [8151],
    },
    {
      text: 'Post-quantum signatures are large. They are verified outside the EVM and aggregated into one proof per block.',
      eips: [8288],
    },
  ],
  steps: [
    {
      name: 'daisugi-devnet-0',
      status: 'Live since 2026-11-18. Experimental: data gathering, not a scheduled fork.',
      points: [
        'Frame transactions (EIP-8141) with keyed nonces (EIP-8250).',
        'Post-quantum signatures aggregated into one recursive STARK proof per block (EIP-8288).',
      ],
      links: [
        { label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/daisugi-devnet-0' },
        { label: 'Faucet', href: 'https://faucet.daisugi-devnet-0.ethpandaops.io' },
      ],
      testNote: 'Deploy against it and report what breaks, in the #pq-el channel of the Eth R&D Discord.',
    },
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
  // Frames discussion moved to ACDT (ACDT #104).
  callTypes: ['acde', 'acdt', 'pqts', 'awd'],
  callNote: 'Frames spec discussion now happens at AllCoreDevs - Testing. Hegotá scope is discussed at a post-quantum execution-layer breakout on 2026-12-08, then at ACDE on 2026-12-17.',
  reviews: [
    {
      label: 'PROOF frames (EIPs PR 12714)',
      why: 'Defines how your transactions will carry a post-quantum signature.',
      href: 'https://github.com/ethereum/EIPs/pull/12714',
    },
    {
      label: 'SETCODEFROM update (EIPs PR 12716)',
      why: 'Defines the migration step for existing accounts. Reviewers were requested at ACDT #105.',
      href: 'https://github.com/ethereum/EIPs/pull/12716',
    },
  ],
  eips: [
    { id: 8141, role: 'Validation in account code' },
    { id: 7702, role: 'Attach wallet code to an EOA' },
    { id: 8298, role: 'Adopt the code, retire the key' },
    { id: 8151, role: 'Retire the key inside contracts' },
    { id: 8288, role: 'Aggregate leanSPHINCS signatures' },
    { id: 8504, role: 'Alternative frame design, not the one on the devnet' },
  ],
};

/** The views that are written. A stakeholder without an entry shows as coming soon. */
export const pqaiViews: Partial<Record<PqaiStakeholderKey, PqaiView>> = {
  walletDevs: walletView,
};
