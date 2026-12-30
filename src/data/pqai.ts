// PQAI, by stakeholder view.
//
// Job to be done: "As an Ethereum stakeholder I want to know the plan for the
// PQAI transition: what is scheduled for the next upgrades and what comes
// later; then how I can prepare: join a call, build against the
// specifications, test on a devnet/testnet." Each stakeholder group gets its
// own view of that answer. The page covers protocol scope only.
//
// PQAI = making all the cryptography the Ethereum protocol relies on resilient
// against quantum computers and against math breakthroughs, AI-assisted or
// not. That covers all the cryptography used at the CL, EL and App Layer.
//
// Only the curation lives here. EIP titles, statuses, forum threads and calls
// are read from Forkcast data at render time.
//
// Shape: one PqaiView per stakeholder, holding what differs between them
// (goals, scope, devnets, resources, EIP list).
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

export const PQAI_DEFAULT_VIEW: PqaiStakeholderKey = 'walletDevs';

/** When the curation below was last brought up to date with the calls, as YYYY-MM-DD. Bump it with every content update. */
export const PQAI_LAST_UPDATED = '2026-12-30';

/**
 * `next` is scheduled for the view's `fork`; `open` is proposed for it and not
 * decided; `later` is expected in a follow-on upgrade.
 */
export type PqaiHorizon = 'next' | 'open' | 'later';

export interface PqaiDirectionItem {
  horizon: PqaiHorizon;
  /** A few words naming the change, shown as the card's heading. */
  title: string;
  text: string;
  /** The proposals the text describes. */
  eips: number[];
  /** A caveat or the latest call outcome, shown beneath the text. */
  note?: string;
}

/** Something to build or benchmark against: a specification or an analysis repository. */
export interface PqaiResource {
  label: string;
  href: string;
  note?: string;
}

export interface PqaiEip {
  id: number;
  role: string;
}

export interface PqaiView {
  /** The upgrade this stakeholder's nearest changes ship in, as a `forkName` in the EIP data. */
  fork: string;
  /** `fork` as written in prose. */
  forkLabel: string;
  goals: string[];
  /** What the EIPs in scope would change, for this stakeholder. */
  direction: PqaiDirectionItem[];
  directionSub: string;
  /**
   * The devnets this stakeholder can act on, nearest first, as Forkcast network
   * ids. Nothing about a devnet is written here: the page links to its /networks
   * page and to the spec URL in `src/data/devnets`.
   */
  steps: string[];
  /** Call types this stakeholder would join. */
  callTypes: string[];
  callNote?: string;
  /** Specifications and repositories this stakeholder can build against now. */
  resources: PqaiResource[];
  eips: PqaiEip[];
}

const HEGOTA_DEVNETS = ['hegota-devnet-0', 'hegota-devnet-1'];

const SPEC_FREEZE_NOTE = 'The Bogotá spec freeze is targeted for the interop on 2027-01-16 to 18; bigger features were to be settled by 2026-12-29 (ACDE #252).';

const LEAN_SPHINCS_RESOURCE: PqaiResource = {
  label: 'leanSPHINCS repository',
  href: 'https://github.com/ethereum/lean-sphincs',
  note: 'The current parameters, at 160-bit security; signing can already be benchmarked against them, though they may still change before they are locked down. hegota-devnet-1 runs them; hegota-devnet-0 runs the earlier 144-bit parameters.',
};

const OTHER_VERIFIERS: PqaiDirectionItem = {
  horizon: 'open',
  title: 'Native verifiers for other signature schemes',
  text: 'A PROOF frame can name either a contract or a native verifier, built into the protocol at a reserved address, to check a signature. Native verifiers for schemes other than leanSPHINCS are proposed: SLH-DSA (EIP-8562), with ML-DSA-44 and P-384/P-521 as drafts. They are proposed for Bogotá and out by default.',
  eips: [8562],
  note: 'ACDE #251 left the final decision to a later call; ACDE #252 did not take it up.',
};

const KECCAK_OPCODE: PqaiDirectionItem = {
  horizon: 'open',
  title: 'A Keccak-f opcode',
  text: 'A Keccak-f[1600] permutation opcode would make Keccak-based signature schemes, such as SLH-DSA, cheaper to verify in contract code, at any security level.',
  eips: [8563],
  note: 'Default in for Hegotá but not yet scheduled, pending its EIP and implementation (ACDE #251).',
};

const VOUCH: PqaiDirectionItem = {
  horizon: 'open',
  title: 'Vouch for a signature',
  text: 'An account with code could approve single signatures for ecrecover through a new VOUCH instruction. A vouch would last for the transaction, across its frames, and be readable only through ecrecover.',
  eips: [8565],
  note: 'Added to hegota-devnet-1, where it replaces the vouching previously specified in EIP-8151; the design space remains open until the spec freeze (ACDT #108).',
};

const AGGREGATION: PqaiDirectionItem = {
  horizon: 'later',
  title: 'One proof per block',
  text: 'The signatures in a block would be aggregated into one proof, so transactions would no longer each carry a full post-quantum signature.',
  eips: [8288],
  note: 'Not expected for Hegotá (ACDT #105).',
};

const walletView: PqaiView = {
  fork: 'Bogota',
  forkLabel: 'Bogotá',
  goals: [
    'Prepare a path for users to switch from an existing EOA to a frame account.',
    'Prepare for frame accounts that sign with a post-quantum signature algorithm.',
  ],
  directionSub: 'What the Bogotá EIPs make possible for an account.',
  direction: [
    {
      horizon: 'next',
      title: 'Validation in account code, with a post-quantum signature',
      text: 'An account\'s own code would decide what makes its transaction valid, so the account could change its validation logic as threats change. leanSPHINCS, a hash-based scheme, is what the devnets implement. The signature would ride in its own frame and be verified outside the EVM. Each transaction would carry its full signature: 6,772 bytes at 160-bit security, against 65 bytes for ECDSA.',
      eips: [8141],
      note: 'The design of the default account, a simple account any user can delegate to, is still open (ACDE #252). In the current EIP-8141 text it does not answer ERC-1271 calls; a proposed change would add that and move its keys into a keystore (EIP-8571). The transaction signature hash becomes 40 bytes (ACDE #251). The signature hash and transaction hash will use SSZ tree hashing, with the RLP encoding unchanged (ACDE #252); hegota-devnet-1 still uses a linear hash.',
    },
    {
      horizon: 'next',
      title: 'Keep your address, retire the key',
      text: 'An existing EOA would keep its address. It would delegate to deployed wallet code and permanently retire its ECDSA key; the wallet code could change the delegation later.',
      eips: [7851],
    },
    {
      horizon: 'next',
      title: 'Retired key stops working with ecrecover',
      text: 'ecrecover would no longer return the address of an account that has adopted regular code; a 7702 delegation alone does not count. Contracts that authorize through ecrecover would stop accepting the old key.',
      eips: [8151],
      note: 'If EIP-8565 is included, an account could still vouch for a specific signature, and ecrecover would return its address for the rest of that transaction. ACDE #251 recorded notable wallet and app impact on flows that rely only on ecrecover, and asked affected wallets and apps to review and reach out early.',
    },
    VOUCH,
    OTHER_VERIFIERS,
    KECCAK_OPCODE,
    AGGREGATION,
  ],
  steps: HEGOTA_DEVNETS,
  callTypes: ['acde', 'acdc', 'acdt', 'pqel', 'pqts', 'awd'],
  callNote: SPEC_FREEZE_NOTE,
  resources: [
    LEAN_SPHINCS_RESOURCE,
    {
      label: 'lean-account repository',
      href: 'https://github.com/kassandraoftroy/lean-account',
      note: 'An experimental draft of the canonical post-quantum account that the EF, Ethlabs and wallet teams are building, so wallets have one simple, audited account to integrate. Discussed in #pq-wallets on the Eth R&D Discord.',
    },
  ],
  eips: [
    { id: 8141, role: 'Validation in account code' },
    { id: 7851, role: 'Delegate to wallet code, retire the key' },
    { id: 8151, role: 'Retire the key for ecrecover' },
    { id: 8565, role: 'Vouch for single signatures for ecrecover' },
    { id: 8562, role: 'Native verifiers for other schemes in PROOF frames' },
    { id: 8563, role: 'Keccak-f permutation opcode' },
    { id: 8288, role: 'Aggregate post-quantum signatures into one proof per block' },
  ],
};

const stakersView: PqaiView = {
  fork: 'Heze',
  forkLabel: 'Heze',
  goals: [
    'Replace the BLS signatures validators sign with by hash-based ones (XMSS).',
    'Let validators register their post-quantum material before the switch.',
  ],
  directionSub: 'What the Heze EIPs would change for a validator.',
  direction: [
    {
      horizon: 'next',
      title: 'Register post-quantum material',
      text: 'The execution address in a validator\'s withdrawal credentials would commit post-quantum material for that validator: a leanXMSS public key, with a proof of possession. A registration request carries a single 80-byte field, holding either the post-quantum data or a target public key (PQ-CL #10). The registration fee was set to zero at ACDC #194; hegota-devnet-1 still charges 0.0005 ETH. The material would stay unused until a later fork.',
      eips: [8483],
      note: 'Tentative dates from ACDE #252: registration contract on 2027-01-07, Heze around 2027-01-27, with operators updating their software around 2027-01-17 to 18. Only the withdrawal address can register. An operator who does not control it can generate the key and proof, and hand over the transaction data to submit (#pq-stakers, Eth R&D Discord).',
    },
    {
      horizon: 'next',
      title: 'Generating a key takes time',
      text: 'A leanXMSS key takes about 3 hours to generate on a NUC and 4 to 5 minutes on a GPU, against milliseconds for BLS. Consolidating validators first means fewer keys to generate. Consolidations can also be requested through the registration contract, and need no post-quantum key for the validator being merged.',
      eips: [8483],
      note: 'Timings and advice from ACDE #252.',
    },
    {
      horizon: 'next',
      title: 'No new 0x00 validators',
      text: 'Deposits to 0x00 withdrawal credentials would no longer be processed after the fork; ETH deposited that way is burnt (ACDC #193).',
      eips: [8365],
      note: 'Validators still on 0x00 withdrawal credentials should change to 0x01 now. The change will not be possible after Izar, so they could not register post-quantum keys. Izar is to support every other validator, 0x01 included (ACDE #252). No rescue path is promised for 0x00 (#pq-cl, Eth R&D Discord).',
    },
    {
      horizon: 'later',
      title: 'Consensus signatures move to XMSS',
      text: 'Validators that registered would switch to their XMSS keys; those that did not would be exited. They would keep their funds, and could return once a post-quantum deposit contract ships, expected with Bogotá.',
      eips: [8530],
      note: 'The fastest target for Izar is the end of January or early February 2027; Lido called mid-February its realistic minimum (ACDE #252). Between Izar and the new deposit contract, expect no new stake to enter, including top-ups to registered validators. That plan is not final (#pq-stakers, Eth R&D Discord).',
    },
    {
      horizon: 'later',
      title: 'PQ-Orbit: a core votes every epoch, the rest are sampled',
      text: 'A core of about 7,000 seats (provisional), assigned to the largest stakers, would vote every epoch; the other validators would be sampled into an orbit. Orbit votes would not count toward fork choice or finality. Block proposals and average rewards are unchanged.',
      eips: [8558],
      note: 'Scheduled as the Izar headliner at ACDC #194, as an interim step until leanVM ships.',
    },
  ],
  steps: HEGOTA_DEVNETS,
  callTypes: ['pqcl', 'acdc', 'acdt'],
  callNote: 'Attester slashings are to be temporarily disabled on mainnet from 2027-01-07 until Izar (EIP-8560); proposer slashings are unaffected. Client developers said they may return later than Izar, or with reduced penalties at first (ACDT #109). The next ACDC is also on 2027-01-07.',
  resources: [
    {
      label: 'ethstaker-deposit-cli repository',
      href: 'https://github.com/ethstaker/ethstaker-deposit-cli',
      note: 'The key generation and registration tool. Post-quantum support is coming in the release after v1.4.0, expected in early January (ACDE #252).',
    },
    {
      label: 'leanXMSS repository',
      href: 'https://github.com/ethereum/lean-xmss',
      note: 'At 160-bit security: 2,264-byte signatures and 40-byte public keys. leanXMSS is considered frozen absent audit findings (ACDC #194). hegota-devnet-1 runs these parameters; hegota-devnet-0 runs the earlier 144-bit ones.',
    },
  ],
  eips: [
    { id: 8483, role: 'Register post-quantum material' },
    { id: 8365, role: 'Stop new 0x00 validators' },
    { id: 8530, role: 'Switch consensus signatures to XMSS' },
    { id: 8558, role: 'PQ-Orbit consensus, the Izar headliner' },
  ],
};

const toolingView: PqaiView = {
  fork: 'Bogota',
  forkLabel: 'Bogotá',
  goals: [
    'Prepare tooling for frame transactions: preparing, reading and signing them.',
    'Support a new post-quantum signature algorithm.',
  ],
  directionSub: 'What the Bogotá EIPs would change for signers, libraries, explorers and indexers.',
  direction: [
    {
      horizon: 'next',
      title: 'A new transaction format, with larger signatures',
      text: 'Frame transactions would be a new transaction type with per-frame receipts. Block explorers and indexers would need to parse both. Each transaction would carry its full leanSPHINCS signature: 6,772 bytes at 160-bit security, against 65 bytes for ECDSA. The transaction signature hash becomes 40 bytes; the RPC transaction hash is its 32-byte prefix (ACDE #251). Both will use SSZ tree hashing, with the RLP encoding unchanged (ACDE #252).',
      eips: [8141],
      note: 'PQTS #19 noted a transaction service whose signature limit is under 5 KB.',
    },
    OTHER_VERIFIERS,
    KECCAK_OPCODE,
  ],
  steps: HEGOTA_DEVNETS,
  callTypes: ['pqts', 'pqel', 'rpc', 'acdc', 'acdt'],
  callNote: SPEC_FREEZE_NOTE,
  resources: [LEAN_SPHINCS_RESOURCE],
  eips: [
    { id: 8141, role: 'New transaction type and receipts' },
    { id: 8562, role: 'Native verifiers for other schemes in PROOF frames' },
    { id: 8563, role: 'Keccak-f permutation opcode' },
    { id: 8288, role: 'Aggregate post-quantum signatures into one proof per block' },
  ],
};

const appView: PqaiView = {
  fork: 'Bogota',
  forkLabel: 'Bogotá',
  goals: [
    'Keep contracts usable by accounts that have retired their ECDSA key.',
    'Find an upgrade path for contracts that have ecrecover hardcoded.',
  ],
  directionSub: 'What the Bogotá EIPs would change for contracts.',
  direction: [
    {
      horizon: 'next',
      title: 'Accounts validated by their own code',
      text: 'An account\'s own code would decide what makes its transaction valid.',
      eips: [8141],
    },
    {
      horizon: 'next',
      title: 'ecrecover is restricted for migrated accounts',
      text: 'ecrecover would stop returning the address of an account that has adopted code, unless, if EIP-8565 is included, the account has vouched for that specific signature earlier in the same transaction. A contract whose only authorisation path is ecrecover, an immutable permit implementation for example, would stop accepting that account otherwise.',
      eips: [8151],
      note: 'Scheduled at ACDE #251, which urged app developers to review it for breakage.',
    },
    {
      horizon: 'next',
      title: 'SELFDESTRUCT spares the sender',
      text: 'SELFDESTRUCT would keep its current behaviour, with one exception: a frame transaction could not delete its own sender. The sender\'s nonce would be increased instead.',
      eips: [8141],
      note: 'ACDE #252 chose this over removing SELFDESTRUCT everywhere (EIP-4758), which risked stranding funds at an exchange that reuses deposit addresses. hegota-devnet-1 still runs EIP-4758, so SELFDESTRUCT behaves differently there.',
    },
    {
      horizon: 'next',
      title: 'Transient storage is cleared between frames',
      text: 'Values written with TSTORE would not carry over from one frame to the next, so a contract could not rely on them across a whole frame transaction.',
      eips: [8141],
      note: 'Not settled: a proposal would keep transient storage for the whole transaction (ACDT #109).',
    },
    VOUCH,
  ],
  steps: HEGOTA_DEVNETS,
  callTypes: ['acde', 'acdc', 'pqel', 'acdt'],
  callNote: SPEC_FREEZE_NOTE,
  resources: [
    {
      label: 'pq-chain-analysis repository',
      href: 'https://github.com/ethereum/pq-chain-analysis',
      note: 'Findings on contracts exposed to the ecrecover change, with a page for checking a contract (PQAI Community Call #1).',
    },
  ],
  eips: [
    { id: 8141, role: 'Validation in account code' },
    { id: 8151, role: 'Restrict ecrecover for accounts that adopted code' },
    { id: 8565, role: 'Vouch for single signatures for ecrecover' },
    { id: 7851, role: 'How an account moves to wallet code' },
  ],
};

const layer2View: PqaiView = {
  fork: 'Bogota',
  forkLabel: 'Bogotá',
  goals: [
    'Move blob commitments away from KZG.',
    'Keep accounts interoperable between L1 and L2 for users.',
  ],
  directionSub: 'What the Bogotá EIPs would change for a rollup.',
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
      text: 'Under the restriction, ecrecover would read the recovered account\'s code and stop being a pure function of its inputs. A fault proof system that takes the result from the L1 precompile could be wrong when L1 and L2 state differ; an L2 adopting the EIP would apply the check against its own state.',
      eips: [8151],
    },
    AGGREGATION,
  ],
  steps: HEGOTA_DEVNETS,
  callTypes: ['acde', 'acdc', 'pqel', 'acdt'],
  callNote: SPEC_FREEZE_NOTE,
  resources: [],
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
