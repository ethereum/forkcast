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
    detail: 'leanSPHINCS is what the devnets implement. Its spec was due to soft-freeze on 2026-12-07: signatures of roughly 5.7 KB at 144-bit security, with parameters that may still be tweaked. Adding a NIST scheme (SLH-DSA or ML-DSA) to the minimal fork was raised and met pushback; no change was made.',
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
    title: 'Whether SETCODEFROM ships in Hegotá',
    concerns: ['walletDevs', 'appDevs', 'toolingInfra'],
    detail: 'The migration mechanism is still debated. Three options were presented at ACDT #106: SETCODEFROM (EIP-8298) as it is, SETCODEFROM integrated with frames, or a minimal pointer to a post-quantum key held in storage. The choice made for the devnet is not to be treated as final, and a validation round with wallets is expected afterwards. PQ-EL Breakout #1 takes it up on 2026-12-08.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'open',
    title: 'Whether the ecrecover restriction ships in Hegotá',
    concerns: ['walletDevs', 'appDevs', 'layer2s'],
    detail: 'EIP-8151 stays in the devnet scope; whether it ships is open. An analysis presented at ACDT #106 found that it would break non-upgradeable contracts that hold value, through calls that hardcode the gas for ecrecover and through the changed return value. The gas repricing is the confirmed problem; the return behaviour may be adjustable.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'open',
    title: 'Hegotá scope',
    concerns: ['walletDevs', 'appDevs', 'layer2s', 'toolingInfra'],
    detail: 'Still open. At ACDT #106 there was broad support for limiting the next devnets to what the post-quantum transition needs: on the execution side frames (EIP-8141), a migration mechanism (EIP-8298 or an alternative) and the ecrecover change (EIP-8151); on the consensus side pre-registration (EIP-8483). A first joint devnet with that scope targets 2026-12-11. FOCIL is not formally removed until ACDC #193 on 2026-12-10. Fork timing was debated without agreement, from the end of Q1 2027 to May or June. Final scope is due at ACDE on 2026-12-17.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'decided',
    title: 'Registration is signed by the withdrawal credentials',
    concerns: ['stakersNodes'],
    detail: 'In the PQ-CL breakout\'s design, post-quantum material is registered by the execution address in the withdrawal credentials; signing with the validator key was rejected. Registration is restricted to 0x02 validators (PQ-CL #2).',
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
    detail: 'The leanXMSS spec was due to soft-freeze on 2026-12-07, at 144-bit security, with a single-layer tree. Parameters may still be tweaked.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'open',
    title: 'Consensus-side Hegotá scope',
    concerns: ['stakersNodes'],
    detail: 'A minimal consensus scope was proposed at ACDT #106: pre-registration (EIP-8483), no new 0x00 withdrawal credentials, and removal of eth1 data (EIP-8015). Teams were asked to review every Hegotá EIP before ACDC #193 on 2026-12-10, where scope is to be settled.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'open',
    title: 'Which consensus design, and when it ships',
    concerns: ['stakersNodes'],
    detail: 'Post-quantum Gasper or post-quantum decoupled consensus: a decision is targeted for the end of January 2027 and depends on pq-devnet-2 measurements. When the full switch ships was discussed without a decision.',
    call: { label: 'PQ-CL #6', path: 'pqcl/006' },
  },
  {
    status: 'open',
    title: 'Whether gossipsub can carry the proofs',
    concerns: ['stakersNodes'],
    detail: 'Three alternative ways to propagate aggregation proofs are being compared against gossipsub, by simulation and on the devnets.',
    call: { label: 'PQ-CL #6', path: 'pqcl/006' },
  },
  {
    status: 'decided',
    title: 'Glamsterdam keeps its consolidation limits',
    concerns: ['stakersNodes'],
    detail: 'A further increase of the consolidation churn, to move stake to 0x02 validators faster, will not go into Glamsterdam. It is deferred to Hegotá or to the pre-registration path.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
  },
  {
    status: 'open',
    title: 'Whether to disable slashings',
    concerns: ['stakersNodes'],
    detail: 'A soft fork disabling slashings was proposed, on the concern that one broken BLS key could be used to slash others. Deferred to ACDC #193; one client has an opt-in flag in review.',
    call: { label: 'ACDT #106', path: 'acdt/106' },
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
    status: 'open',
    title: 'leanSPHINCS key lifetime',
    concerns: ['toolingInfra'],
    detail: 'How many signatures one key can produce: 2^24 and 2^30 both remain under consideration. A larger lifetime costs performance on constrained hardware and in MPC signing. Parameter decisions are wanted by the end of January 2027 (PQTS #19).',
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
    detail: 'No call has settled this. An analysis presented at ACDT #106 found that EIP-8151 would break non-upgradeable contracts that hold value, where they hardcode the gas for ecrecover or rely on its return value.',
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
  why: 'Changes what a wallet or library hashes before signing a frame transaction. ACDT #106 asked for an early decision.',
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
      text: 'leanSPHINCS, a hash-based scheme, is the main candidate; its parameters are being finalised. The signature would ride in its own frame and be verified outside the EVM. Each transaction would carry its full signature: roughly 5.7 KB, against 65 bytes for ECDSA.',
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
      status: 'Rescoped to post-quantum EIPs only on 2026-12-07. Launch waits for the test release and three client images.',
      points: [
        'Frame transactions that carry a leanSPHINCS signature in a PROOF frame.',
        'An EOA migrating to post-quantum wallet code with the revised SETCODEFROM (EIP-8298).',
        'The ecrecover change (EIP-8151).',
      ],
      links: [{ label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/bogota-devnet-3' }],
      testNote: 'Build and sign a PROOF frame transaction against it once it launches.',
    },
  ],
  callTypes: ['acde', 'acdt', 'pqel', 'pqts', 'awd'],
  callNote: 'PQ-EL Breakout #1 on 2026-12-08 covers the migration mechanism, EIP-8151 and the signing hash; wallet developers are invited. Final Hegotá scope is due at ACDE on 2026-12-17.',
  reviews: [
    SIGNING_HASH_REVIEW,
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
    },
    {
      horizon: 'later',
      title: 'Keys become stateful',
      text: 'An XMSS key is destroyed if a leaf is used twice. A keystore could no longer be treated as immutable, freely copyable and safe to restore from backup; the proposed format records where the signing state lives.',
      eips: [8310],
    },
  ],
  steps: [
    {
      name: 'pq-devnet-2',
      status: 'Targeting 2026-12-08.',
      points: [
        'Post-quantum from genesis: 65,536 validators on 182 nodes.',
        'Keys derived from the mnemonic (ERC-8517), in the new keystore format (ERC-8519).',
        'Committee counts rotate, to measure how proofs propagate.',
      ],
      links: [{ label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/pq-devnet-2' }],
      testNote: 'A short measurement devnet run by client teams. Follow its results at the PQ-CL breakout.',
    },
    {
      name: 'pq-devnet-3',
      status: 'Launch date to be set.',
      points: [
        'Single-layer XMSS.',
        'Post-quantum consensus built on top of Heze.',
      ],
      links: [{ label: 'Devnet spec', href: 'https://notes.ethereum.org/@ethpandaops/pq-devnet-3' }],
      testNote: 'Still a draft scope.',
    },
  ],
  callTypes: ['pqcl', 'acdc', 'acdt'],
  callNote: 'PQ-CL Breakout #8 is on 2026-12-08. Consensus-side Hegotá scope is due at ACDC #193 on 2026-12-10.',
  reviews: [
    {
      label: 'EIP-8483, material registration (forum thread)',
      why: 'How a validator would register its post-quantum key, and who signs the registration.',
      href: 'https://ethereum-magicians.org/t/eip-8483-post-quantum-material-registration/30186',
    },
    {
      label: 'EIP-8310, keystore for stateful keys (forum thread)',
      why: 'Changes how validator keys are stored, backed up and moved between machines.',
      href: 'https://ethereum-magicians.org/t/eip-8310-post-quantum-keystore-for-stateful-keys/28853',
    },
  ],
  eips: [
    { id: 8483, role: 'Register post-quantum material' },
    { id: 8530, role: 'Switch consensus signatures to XMSS' },
    { id: 8310, role: 'Keystore format for stateful keys' },
    { id: 8450, role: 'Alternative registry design, in the beacon state' },
  ],
};


const BOGOTA_DEVNET_3_SPEC: PqaiLink = {
  label: 'Devnet spec',
  href: 'https://notes.ethereum.org/@ethpandaops/bogota-devnet-3',
};

const toolingView: PqaiView = {
  goals: [
    'Sign, carry and display transactions whose signatures are post-quantum.',
    'Keep key handling safe as signatures grow and, for validators, keys become stateful.',
  ],
  directionSub: 'What the EIPs under discussion would change for signers, libraries, explorers and indexers.',
  direction: [
    {
      horizon: 'next',
      title: 'A new transaction format to parse',
      text: 'Frame transactions would be a new transaction type with per-frame receipts. Block explorers and indexers would need to parse both.',
      eips: [8141],
    },
    {
      horizon: 'next',
      title: 'Signatures of several kilobytes',
      text: 'Each transaction would carry its full leanSPHINCS signature: roughly 5.7 KB, against 65 bytes for ECDSA. The parameters are being finalised.',
      eips: [8141],
      note: 'PQTS #19 noted a transaction service whose signature limit is under 5 KB.',
    },
    {
      horizon: 'later',
      title: 'Validator keys become stateful',
      text: 'An XMSS key is destroyed if a leaf is used twice. The proposed keystore format adds rules for where the signing state lives, for concurrent signers and for import and export.',
      eips: [8310],
    },
  ],
  steps: [
    {
      name: 'bogota-devnet-3',
      status: 'Rescoped to post-quantum EIPs only on 2026-12-07. Launch waits for the test release and three client images.',
      points: [
        'Frame transactions that carry a leanSPHINCS signature in a PROOF frame.',
        'An EOA migrating to post-quantum wallet code, end to end (EIP-8298 with EIP-8151).',
      ],
      links: [BOGOTA_DEVNET_3_SPEC],
      testNote: 'Read frame transactions and their receipts over RPC once it launches, and report what is missing.',
    },
  ],
  callTypes: ['pqts', 'pqel', 'rpc', 'acdt'],
  callNote: 'Final Hegotá scope is due at ACDE on 2026-12-17.',
  reviews: [
    SIGNING_HASH_REVIEW,
    {
      label: 'EIP-8310, keystore for stateful keys (forum thread)',
      why: 'Changes how validator keys are stored, backed up and moved between machines.',
      href: 'https://ethereum-magicians.org/t/eip-8310-post-quantum-keystore-for-stateful-keys/28853',
    },
  ],
  eips: [
    { id: 8141, role: 'New transaction type and receipts' },
    { id: 8288, role: 'Aggregate post-quantum signatures into one proof per block' },
    { id: 8310, role: 'Keystore format for stateful keys' },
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
      text: 'An account\'s own code would decide what makes its transaction valid. A contract that checks signatures through ERC-1271 asks the account\'s code, whatever scheme it uses; a contract that calls ecrecover only ever accepts an ECDSA key.',
      eips: [8141],
    },
    {
      horizon: 'next',
      title: 'Restricting ecrecover for migrated accounts',
      text: 'One proposal: ecrecover would stop returning the address of an account that has adopted code. A contract whose only authorisation path is ecrecover, an immutable permit implementation for example, would stop accepting that account.',
      eips: [8151],
      note: 'Contested at ACDE #250, with no decision. An opt-in variant was raised at the same call.',
    },
    {
      horizon: 'later',
      title: 'A freeze with a recovery path',
      text: 'Another proposal: a freeze would reject transactions signed with secp256k1 and remove ecrecover. Contracts relying on ecrecover would have to handle empty return data.',
      eips: [8425],
      note: 'Not yet discussed at an AllCoreDevs call.',
    },
  ],
  steps: [
    {
      name: 'bogota-devnet-3',
      status: 'Rescoped to post-quantum EIPs only on 2026-12-07. Launch waits for the test release and three client images.',
      points: [
        'An EOA migrating to post-quantum wallet code, end to end (EIP-8298 with EIP-8151).',
        'EIP-8151 is on this devnet to be tried. That is not a decision for the fork.',
      ],
      links: [BOGOTA_DEVNET_3_SPEC],
      testNote: 'Run your contracts\' signature checks against an account that has adopted code, once it launches.',
    },
  ],
  callTypes: ['acde', 'pqel', 'acdt'],
  callNote: 'Final Hegotá scope is due at ACDE on 2026-12-17.',
  reviews: [
    {
      label: 'EIP-8151, ecrecover restriction (forum thread)',
      why: 'Where to say what the restriction would do to your contracts.',
      href: 'https://ethereum-magicians.org/t/eip-8151-account-code-restricted-ecrecover/27690',
    },
    {
      label: 'EIP-8425, freeze and recovery (forum thread)',
      why: 'The later step that would remove ecrecover.',
      href: 'https://ethereum-magicians.org/t/eip-8425-quantum-freeze-and-account-recovery/29770',
    },
  ],
  eips: [
    { id: 8141, role: 'Validation in account code' },
    { id: 8151, role: 'Restrict ecrecover for accounts that adopted code' },
    { id: 8298, role: 'How an account adopts code' },
    { id: 8425, role: 'Freeze and recovery' },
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
      horizon: 'later',
      title: 'Blobs without KZG',
      text: 'One proposal would replace KZG in PeerDAS with Merkle commitments and post-quantum STARK proofs.',
      eips: [8479],
      note: 'Not yet on the agenda of an AllCoreDevs call.',
    },
    {
      horizon: 'next',
      title: 'The same transaction type as L1',
      text: 'A rollup could adopt frame transactions, so that an account is validated the same way on both layers.',
      eips: [8141],
    },
    {
      horizon: 'next',
      title: 'ecrecover would depend on account state',
      text: 'Under the proposed restriction, ecrecover would read the recovered account\'s code and stop being a pure function of its inputs. A fault proof system that takes the result from the L1 precompile could be wrong when L1 and L2 state differ; an L2 adopting the EIP would apply the check against its own state.',
      eips: [8151],
      note: 'Contested at ACDE #250, with no decision.',
    },
    {
      horizon: 'next',
      title: 'A full signature in every transaction',
      text: 'Without aggregation, each transaction would carry its full post-quantum signature, several kilobytes against 65 bytes for ECDSA.',
      eips: [8141],
      note: 'Raised at ACDE #250 as a heavy cost for optimistic rollups.',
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
      status: 'Rescoped to post-quantum EIPs only on 2026-12-07. Launch waits for the test release and three client images.',
      points: [
        'Frame transactions that carry a leanSPHINCS signature in a PROOF frame.',
        'EIP-8151 is on this devnet to be tried. That is not a decision for the fork.',
      ],
      links: [BOGOTA_DEVNET_3_SPEC],
      testNote: 'See how frame transactions and the ecrecover restriction behave before deciding what to adopt.',
    },
  ],
  callTypes: ['acde', 'pqel', 'acdt'],
  callNote: 'Final Hegotá scope is due at ACDE on 2026-12-17.',
  reviews: [
    {
      label: 'EIP-8151, ecrecover restriction (forum thread)',
      why: 'Its section on cross-domain and L2 fault proof implications is the one to check.',
      href: 'https://ethereum-magicians.org/t/eip-8151-account-code-restricted-ecrecover/27690',
    },
  ],
  eips: [
    { id: 8479, role: 'Replace KZG for blobs' },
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
