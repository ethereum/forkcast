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
// Every stakeholder listed has a view. End users are left out on purpose:
// they have nothing to follow or do here, their wallet carries the migration. Adding a view is adding an entry to
// `pqaiViews`; the page needs no change.

import type { EIP } from '../types/eip';

/** Forkcast's own stakeholder keys, as on the upgrade stakeholder pages. */
export type PqaiStakeholderKey = Extract<
  keyof NonNullable<EIP['stakeholderImpacts']>,
  'walletDevs' | 'appDevs' | 'layer2s' | 'stakersNodes' | 'toolingInfra'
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
  { key: 'layer2s', label: 'Layer 2s' },
  { key: 'stakersNodes', label: 'Stakers & Node Operators' },
  { key: 'toolingInfra', label: 'Tooling & Infrastructure', covers: 'Custodians, HSM vendors, MPC providers' },
];

export const PQAI_FORK = 'Hegota';

/** `PQAI_FORK` as written in prose. */
export const PQAI_FORK_LABEL = 'Hegotá';

export const PQAI_DEFAULT_VIEW: PqaiStakeholderKey = 'walletDevs';

/** When the curation below was last brought up to date with the calls, as YYYY-MM-DD. Bump it with every content update. */
export const PQAI_LAST_UPDATED = '2026-12-10';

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
    detail: 'Of four designs for carrying post-quantum signatures in a frame transaction, the PROOF frame was selected for the next devnet, with leanSPHINCS, unaggregated.',
    call: { label: 'ACDT #105', path: 'acdt/105' },
  },
  {
    status: 'open',
    title: 'Which signature scheme',
    concerns: ['walletDevs', 'toolingInfra'],
    detail: 'leanSPHINCS is what the devnets implement. Its parameters were set on 2026-12-09, published with a Lean 4 specification in ethereum/lean-sphincs, and its first audit began the same day; the scheme may still change if the audit finds a security issue. Signatures are 5,646 bytes at 143-bit security. Adding a NIST scheme (SLH-DSA or ML-DSA) to the minimal fork was raised and met pushback; no change was made.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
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
    title: 'Which migration mechanism ships in Hegotá',
    concerns: ['walletDevs', 'appDevs', 'toolingInfra'],
    detail: 'At PQ-EL Breakout #1, SETSELFDELEGATE (EIP-7851) replaced SETCODEFROM (EIP-8298) as the candidate, with no veto. Its inclusion in Hegotá still has to be ratified at an All Core Devs call. A ban on reaching SETSELFDELEGATE through DELEGATECALL (EIPs PR 12858) is not in hegota-devnet-0 and is open for ecosystem input before the next devnet.',
    call: { label: 'PQ-EL #1', path: 'pqel/001' },
  },
  {
    status: 'open',
    title: 'Whether the ecrecover restriction ships in Hegotá',
    concerns: ['walletDevs', 'appDevs', 'layer2s'],
    detail: 'EIP-8151 stays in the devnet scope; whether it ships is open. An analysis presented at ACDT #106 warned that it would break non-upgradeable contracts that hold value, through calls that hardcode the gas for ecrecover and through the changed return value. The gas repricing is the confirmed problem; the return behaviour may be adjustable. Two changes to the EIP are proposed. A way for a migrated account to authorize single signatures (EIPs PR 12862) was accepted into hegota-devnet-0 at PQ-EL Breakout #1, unless clients object within 24 hours. A lower gas cost for calls that hardcode it (EIPs PR 12854) was not decided.',
    call: { label: 'PQ-EL #1', path: 'pqel/001' },
  },
  {
    status: 'open',
    title: 'Hegotá scope',
    concerns: ['walletDevs', 'appDevs', 'layer2s', 'toolingInfra'],
    detail: 'Still open. At ACDT #106 there was broad support for limiting the next devnets to what the post-quantum transition needs: on the execution side frames (EIP-8141), a migration mechanism (EIP-7851, which replaced EIP-8298 at PQ-EL Breakout #1) and the ecrecover change (EIP-8151); on the consensus side pre-registration (EIP-8483). The first joint devnet, hegota-devnet-0, has that scope and targets 2026-12-11; bogota-devnet-3 is cancelled. FOCIL (EIP-7805) was declined for Hegotá at ACDC #193. Fork timing was debated without agreement, from the end of Q1 2027 to May or June. Final scope is due at ACDE on 2026-12-17 (PQ-EL #1).',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'decided',
    title: 'Registration is signed by the withdrawal credentials',
    concerns: ['stakersNodes'],
    detail: 'In the PQ-CL breakout\'s design, post-quantum material is registered by the execution address in the withdrawal credentials; signing with the validator key was rejected. EIP-8483 restricts registration to 0x02 validators; at PQ-CL #8 that was questioned, since Lido\'s permissionless CSM validators are 0x01.',
    call: { label: 'PQ-CL #1', path: 'pqcl/001' },
  },
  {
    status: 'decided',
    title: 'Validators that do not register are exited at the switch',
    concerns: ['stakersNodes'],
    detail: 'In the breakout\'s design, an unregistered validator is exited when consensus moves to post-quantum signatures, with a withdrawal delay of 16,384 epochs.',
    call: { label: 'PQ-CL #2', path: 'pqcl/002' },
  },
  {
    status: 'decided',
    title: 'Single-layer XMSS on the devnets',
    concerns: ['stakersNodes'],
    detail: 'From devnet 3 on, the devnets use a single-layer XMSS tree with a 2^32 lifetime; the two-layer design is dropped. Slot-indexed leaf checks are removed, so DVT operators may use their own leaf counters.',
    call: { label: 'PQ-CL #7', path: 'pqcl/007' },
  },
  {
    status: 'open',
    title: 'XMSS signature parameters',
    concerns: ['stakersNodes'],
    detail: 'A freeze of leanXMSS, at least of its shape, was aimed for 2026-12-08, with a release (PQ-CL #8). The spec is at 144-bit security, with a single-layer tree (ACDT #106).',
    call: { label: 'PQ-CL #8', path: 'pqcl/008' },
  },
  {
    status: 'decided',
    title: 'Consensus-side Hegotá scope',
    concerns: ['stakersNodes'],
    detail: 'ACDC #193 went through the consensus-side EIPs. Scheduled for Hegotá: post-quantum material registration (EIP-8483, moved straight from proposed to scheduled), no new 0x00 validators (EIP-8365; deposits to 0x00 credentials after the fork are burnt) and removal of the deposit and eth1 data fields (EIP-8015, which stays scheduled). Declined: FOCIL (EIP-7805), bundled attestation propagation (EIP-8334), the reduced block retention window (EIP-8383) and fast execution payload broadcast (EIP-8411). The custom sweep threshold (EIP-8148) stays considered, pending a decision on the fate of 0x01 validators.',
    call: { label: 'ACDC #193', path: 'acdc/193' },
  },
  {
    status: 'open',
    title: 'Which consensus design, and when it ships',
    concerns: ['stakersNodes'],
    detail: 'At ACDC #193 the fast path first proposed at PQ-CL #8 was presented as PQ-Orbit, an alternative to post-quantum Gasper that removes the leanVM dependency: no aggregation, a core of about 4,000 to 8,000 largest-stake validators attesting, and an orbit of other validators rotated in every epoch. All validators would still propose blocks. The presentation ruled out post-quantum decoupled consensus for the near term. No decision was made: post-quantum Gasper and PQ-Orbit both remain open, with spec and devnet work continuing. The next ACDC is on 2026-12-22.',
    call: { label: 'ACDC #193', path: 'acdc/193' },
  },
  {
    status: 'open',
    title: 'Whether gossipsub can carry the proofs',
    concerns: ['stakersNodes'],
    detail: 'Three alternative ways to propagate aggregation proofs are being compared against gossipsub, by simulation and on the devnets.',
    call: { label: 'PQ-CL #6', path: 'pqcl/006' },
  },
  {
    status: 'open',
    title: 'Whether Glamsterdam keeps its consolidation limits',
    concerns: ['stakersNodes'],
    detail: 'The CL session agreed not to raise the consolidation churn in Glamsterdam, a way to move stake to 0x02 validators faster; it is deferred to Hegotá or to the pre-registration path. The joint session deferred the formal decision.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'open',
    title: 'Whether to disable slashings',
    concerns: ['stakersNodes'],
    detail: 'ACDC #193 agreed in principle to limit or disable attester slashings by soft fork, shipped as a default-on flag in Glamsterdam releases, on the concern that one broken BLS key could be used to forge a slashing of the whole validator set. Proposer slashings are unaffected. The cap (0, 512 or another number) is to be decided before the end of the year, and an EIP is to be written.',
    call: { label: 'ACDC #193', path: 'acdc/193' },
  },
  {
    status: 'decided',
    title: 'Hash-based signatures for L1 accounts',
    concerns: ['toolingInfra'],
    detail: 'The signatures breakout remains committed to hash-based signatures for L1. Falcon is tracked for ecosystem awareness only.',
    call: { label: 'PQTS #18', path: 'pqts/018' },
  },
  {
    status: 'decided',
    title: 'No signature-verification precompile',
    concerns: ['appDevs', 'toolingInfra'],
    detail: 'No cryptographic precompile (ML-DSA, Falcon) is to be shipped. The ML-DSA precompile, EIP-8355, was declined for Hegotá at ACDE #247.',
    call: { label: 'PQTS #14', path: 'pqts/014' },
  },
  {
    status: 'decided',
    title: 'leanSPHINCS key lifetime',
    concerns: ['toolingInfra'],
    detail: 'How many signatures one key can produce. The parameters set on 2026-12-09 allow 340,000 signatures per key for standard users and 32,610,000 for automated users. A larger lifetime costs performance on constrained hardware and in MPC signing. The parameters are under audit and may still change for security reasons.',
    call: { label: 'PQTS #18', path: 'pqts/018' },
  },
  {
    status: 'open',
    title: 'JSON-RPC for frame transactions',
    concerns: ['toolingInfra'],
    detail: 'Library feedback at the frames breakout: the JSON-RPC for frame transactions is underspecified, with gas estimation, transaction filling and simulation missing. RPC behaviour was later reported as inconsistent across clients (Frame Transaction Breakout #7).',
    call: { label: 'Frame Transaction Breakout #5', path: 'aa/005' },
  },
  {
    status: 'open',
    title: 'How contracts with hardcoded ecrecover are upgraded',
    concerns: ['appDevs'],
    detail: 'No call has settled this. An analysis presented at ACDT #106 warned that EIP-8151 would break non-upgradeable contracts that hold value, where they hardcode the gas for ecrecover or rely on its return value. At PQ-EL Breakout #1, a way for a migrated account to authorize single signatures (EIPs PR 12862) went into hegota-devnet-0 unless clients object; a lower gas cost for calls that hardcode it (EIPs PR 12854) is undecided.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'open',
    title: 'Blobs still use KZG',
    concerns: ['layer2s'],
    detail: 'On the post-quantum consensus devnets, blobs still use KZG proofs, which are not hash-based.',
    call: { label: 'PQ-CL #6', path: 'pqcl/006' },
  },
];

export interface PqaiLink {
  label: string;
  href: string;
}

export interface PqaiReview {
  label: string;
  why?: string;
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
  testNote?: string;
}

export interface PqaiView {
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

const SIGNING_HASH_REVIEW: PqaiReview = {
  label: 'SSZ tree hashes for the EIP-8141 signing hash (EIPs PR 12845)',
  why: 'Whether the next devnet adopts it, as standard SHA-256 SSZ, goes to an async decision on Discord on 2026-12-09 (PQ-EL #1).',
  href: 'https://github.com/ethereum/EIPs/pull/12845',
};

const walletView: PqaiView = {
  goals: [
    'Move accounts off ECDSA over secp256k1, the signature scheme every EOA depends on today.',
    'Leave each account able to change how it is validated, as threats change.',
  ],
  directionSub: 'What the EIPs under discussion would change for an account.',
  direction: [
    {
      horizon: 'next',
      title: 'Validation in account code, with a post-quantum signature',
      text: 'An account\'s own code would decide what makes its transaction valid, so the account could change its validation logic as threats change. leanSPHINCS, a hash-based scheme, is the main candidate; its parameters are set and under audit. The signature would ride in its own frame and be verified outside the EVM. Each transaction would carry its full signature: about 5.6 KB, against 65 bytes for ECDSA.',
      eips: [8141],
    },
    {
      horizon: 'next',
      title: 'Keep your address, retire the key',
      text: 'An existing EOA would keep its address. It would delegate to deployed wallet code and permanently retire its ECDSA key; the wallet code could change the delegation later.',
      eips: [7851],
      note: 'EIP-7851 replaced SETCODEFROM (EIP-8298) in the devnet scope at PQ-EL Breakout #1. Final scope is due at ACDE on 2026-12-17.',
    },
    {
      horizon: 'next',
      title: 'Retired key stops working with ecrecover',
      text: 'ecrecover would no longer return the address of an account that has adopted regular code; a 7702 delegation alone does not count. Contracts that authorize through ecrecover would stop accepting the old key.',
      eips: [8151],
      note: 'Core devs pushed back at ACDE #250: a fast fork may not give apps that rely on ecrecover time to adapt.',
    },
    {
      horizon: 'later',
      title: 'One proof per block',
      text: 'The signatures in a block would be aggregated into one proof, so transactions would no longer each carry a full post-quantum signature.',
      eips: [8288],
      note: 'Not expected for Hegotá (ACDT #105).',
    },
  ],
  steps: [
    {
      name: 'hegota-devnet-0',
      status: 'Targeting 2026-12-11.',
      points: [
        'Frame transactions that carry a leanSPHINCS signature in a PROOF frame.',
        'An EOA migrating to post-quantum wallet code with SETSELFDELEGATE (EIP-7851).',
        'The ecrecover change (EIP-8151).',
      ],
      links: [{ label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/hegota-devnet-0' }],
      testNote: 'Build and sign a PROOF frame transaction against it once it launches.',
    },
  ],
  callTypes: ['acde', 'acdt', 'pqel', 'pqts', 'awd'],
  callNote: 'Final Hegotá scope is due at ACDE on 2026-12-17. The next PQ-EL Breakout is on 2026-12-15.',
  reviews: [
    SIGNING_HASH_REVIEW,
    {
      label: 'SETSELFDELEGATE, EIP-7851 (forum thread)',
      href: 'https://ethereum-magicians.org/t/eip-7851-code-controlled-eoa-delegation/22344',
    },
  ],
  eips: [
    { id: 8141, role: 'Validation in account code' },
    { id: 7851, role: 'Delegate to wallet code, retire the key' },
    { id: 8151, role: 'Retire the key for ecrecover' },
    { id: 8288, role: 'Aggregate post-quantum signatures into one proof per block' },
  ],
};

const stakersView: PqaiView = {
  goals: [
    'Replace the BLS signatures validators sign with by hash-based ones (XMSS).',
    'Let validators register their post-quantum material before the switch.',
  ],
  directionSub: 'What the EIPs under discussion would change for a validator.',
  direction: [
    {
      horizon: 'next',
      title: 'Register post-quantum material',
      text: 'The execution address in a validator\'s withdrawal credentials would commit post-quantum material for that validator: a leanXMSS public key, with a proof of possession, and 32 bytes intended for VRF data. The material would stay unused until a later fork.',
      eips: [8483],
      alternatives: [8450],
    },
    {
      horizon: 'later',
      title: 'Consensus signatures move to XMSS',
      text: 'Validators that registered would switch to their XMSS keys; those that did not would be exited. XMSS has no native aggregation, so STARK proofs would replace aggregate signatures.',
      eips: [8530],
      note: 'When this ships was discussed without a decision (PQ-CL #6).',
    },
  ],
  steps: [
    {
      name: 'pq-devnet-2',
      status: 'Launched 2026-12-08.',
      points: [
        'Post-quantum from genesis: 65,536 validators on 182 nodes.',
        'Keys derived from the mnemonic (ERC-8517), in the new keystore format (ERC-8519).',
        'Committee counts rotate, to measure how proofs propagate.',
      ],
      links: [{ label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/pq-devnet-2' }],
    },
    {
      name: 'pq-devnet-3',
      status: 'Draft scope. Launch date to be set.',
      points: [
        'Single-layer XMSS.',
        'Post-quantum consensus built on top of Heze.',
      ],
      links: [{ label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/pq-devnet-3' }],
    },
  ],
  callTypes: ['pqcl', 'acdc', 'acdt'],
  callNote: 'The next PQ-CL Breakout is on 2026-12-11. The next ACDC is on 2026-12-22.',
  reviews: [
    {
      label: 'EIP-8483, material registration (forum thread)',
      href: 'https://ethereum-magicians.org/t/eip-8483-post-quantum-material-registration/30186',
    },
  ],
  eips: [
    { id: 8483, role: 'Register post-quantum material' },
    { id: 8530, role: 'Switch consensus signatures to XMSS' },
    { id: 8450, role: 'Alternative registry design, in the beacon state' },
  ],
};


const HEGOTA_DEVNET_0_SPEC: PqaiLink = {
  label: 'Devnet spec',
  href: 'https://notes.ethereum.org/@ethpandaops/hegota-devnet-0',
};

const toolingView: PqaiView = {
  goals: [
    'Sign, carry and display transactions whose signatures are post-quantum.',
  ],
  directionSub: 'What the EIPs under discussion would change for signers, libraries, explorers and indexers.',
  direction: [
    {
      horizon: 'next',
      title: 'A new transaction format, with larger signatures',
      text: 'Frame transactions would be a new transaction type with per-frame receipts. Block explorers and indexers would need to parse both. Each transaction would carry its full leanSPHINCS signature: about 5.6 KB, against 65 bytes for ECDSA. The parameters are set and under audit.',
      eips: [8141],
      note: 'PQTS #19 noted a transaction service whose signature limit is under 5 KB.',
    },
  ],
  steps: [
    {
      name: 'hegota-devnet-0',
      status: 'Targeting 2026-12-11.',
      points: [
        'Frame transactions that carry a leanSPHINCS signature in a PROOF frame.',
        'An EOA migrating to post-quantum wallet code, end to end (EIP-7851 with EIP-8151).',
      ],
      links: [HEGOTA_DEVNET_0_SPEC],
    },
  ],
  callTypes: ['pqts', 'pqel', 'rpc', 'acdt'],
  callNote: 'Final Hegotá scope is due at ACDE on 2026-12-17. The next PQ-EL Breakout is on 2026-12-15.',
  reviews: [
    SIGNING_HASH_REVIEW,
  ],
  eips: [
    { id: 8141, role: 'New transaction type and receipts' },
    { id: 8288, role: 'Aggregate post-quantum signatures into one proof per block' },
  ],
};

const appView: PqaiView = {
  goals: [
    'Move away from secp256k1.',
    'Find an upgrade path for contracts that have ecrecover hardcoded.',
  ],
  directionSub: 'The question for contracts, and the proposals on the table.',
  direction: [
    {
      horizon: 'next',
      title: 'Accounts validated by their own code',
      text: 'An account\'s own code would decide what makes its transaction valid.',
      eips: [8141],
    },
    {
      horizon: 'next',
      title: 'Restricting ecrecover for migrated accounts',
      text: 'One proposal: ecrecover would stop returning the address of an account that has adopted code. A contract whose only authorisation path is ecrecover, an immutable permit implementation for example, would stop accepting that account.',
      eips: [8151],
      note: 'Contested at ACDE #250, with no decision. An opt-in variant was raised at the same call.',
    },
  ],
  steps: [
    {
      name: 'hegota-devnet-0',
      status: 'Targeting 2026-12-11.',
      points: [
        'An EOA migrating to post-quantum wallet code, end to end (EIP-7851 with EIP-8151).',
        'EIP-8151 is on this devnet to be tried. That is not a decision for the fork.',
      ],
      links: [HEGOTA_DEVNET_0_SPEC],
    },
  ],
  callTypes: ['acde', 'pqel', 'acdt'],
  callNote: 'Final Hegotá scope is due at ACDE on 2026-12-17. The next PQ-EL Breakout is on 2026-12-15.',
  reviews: [
    {
      label: 'EIP-8151, ecrecover restriction (forum thread)',
      href: 'https://ethereum-magicians.org/t/eip-8151-account-code-restricted-ecrecover/27690',
    },
  ],
  eips: [
    { id: 8141, role: 'Validation in account code' },
    { id: 8151, role: 'Restrict ecrecover for accounts that adopted code' },
    { id: 7851, role: 'How an account moves to wallet code' },
  ],
};

const layer2View: PqaiView = {
  goals: [
    'Move blob commitments away from KZG.',
    'Keep accounts interoperable between L1 and L2 for users.',
  ],
  directionSub: 'What the EIPs under discussion would change for a rollup.',
  direction: [
    {
      horizon: 'next',
      title: 'Frame transactions on a rollup',
      text: 'A rollup could adopt the same transaction type as L1, so that an account is validated the same way on both layers. Without aggregation, each transaction would carry its full post-quantum signature, several kilobytes against 65 bytes for ECDSA.',
      eips: [8141],
      note: 'The signature size was raised at ACDE #250 as a heavy cost for optimistic rollups.',
    },
    {
      horizon: 'next',
      title: 'ecrecover would depend on account state',
      text: 'Under the proposed restriction, ecrecover would read the recovered account\'s code and stop being a pure function of its inputs. A fault proof system that takes the result from the L1 precompile could be wrong when L1 and L2 state differ; an L2 adopting the EIP would apply the check against its own state.',
      eips: [8151],
      note: 'Contested at ACDE #250, with no decision.',
    },
    {
      horizon: 'later',
      title: 'One proof per block',
      text: 'The signatures in a block would be aggregated into one proof, so transactions would no longer each carry a full post-quantum signature.',
      eips: [8288],
      note: 'Not expected for Hegotá (ACDT #105).',
    },
  ],
  steps: [
    {
      name: 'hegota-devnet-0',
      status: 'Targeting 2026-12-11.',
      points: [
        'Frame transactions that carry a leanSPHINCS signature in a PROOF frame.',
        'EIP-8151 is on this devnet to be tried. That is not a decision for the fork.',
      ],
      links: [HEGOTA_DEVNET_0_SPEC],
    },
  ],
  callTypes: ['acde', 'pqel', 'acdt'],
  callNote: 'Final Hegotá scope is due at ACDE on 2026-12-17. The next PQ-EL Breakout is on 2026-12-15.',
  reviews: [
    {
      label: 'EIP-8151, ecrecover restriction (forum thread)',
      href: 'https://ethereum-magicians.org/t/eip-8151-account-code-restricted-ecrecover/27690',
    },
  ],
  eips: [
    { id: 8141, role: 'Frame transactions' },
    { id: 8151, role: 'Restrict ecrecover for accounts that adopted code' },
    { id: 8288, role: 'Aggregate post-quantum signatures into one proof per block' },
  ],
};

/** The views that are written. A stakeholder without an entry shows as coming soon. */
export const pqaiViews: Partial<Record<PqaiStakeholderKey, PqaiView>> = {
  walletDevs: walletView,
  appDevs: appView,
  layer2s: layer2View,
  stakersNodes: stakersView,
  toolingInfra: toolingView,
};
