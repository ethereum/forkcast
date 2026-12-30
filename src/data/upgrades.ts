import { ClientTeamPerspective } from '../types/eip';
import type { MacroPhase } from '../types/timeline';

export interface ActivationDetails {
  blockNumber: number;
  epochNumber: number;
  slotNumber: number;
}

/**
 * The upgrade's mascot, per the EIP-8066 process. `name` is the animal, which
 * is not always the emoji's own — Dencun's blobfish has no emoji of its own.
 *
 * The forks predating EIP-8066 were picked informally. The panda and the owl
 * come from the naming-schemes thread that started the convention:
 * https://ethereum-magicians.org/t/rfc-post-merge-network-upgrade-naming-schemes/11977
 */
export interface UpgradeMascot {
  emoji: string;
  name: string;
  /** Where the animal came from, when it isn't self-evident. */
  note?: string;
  /** What `note` is drawn from. The mascot links here instead of to EIP-8066. */
  source?: { url: string; label: string };
}

export interface NetworkUpgrade {
  id: string;
  path: string;
  name: string;
  description: string;
  /** Earlier names people still search for, in every spelling: search doesn't fold accents. */
  formerNames?: string[];
  tagline: string;
  status: 'Live' | 'Upcoming' | 'Planning' | 'Research';
  activationDate?: string;
  /**
   * Working estimate of mainnet activation, as 'YYYY-MM-DD'. A planning
   * assumption, never an announced date — `/schedule` seeds its sandbox from it
   * and `/cadence` plots it, so it lives here rather than in either page to stop
   * the two drifting apart.
   */
  projectedActivation?: string;
  disabled: boolean;
  metaEipLink?: string;
  clientTeamPerspectives?: ClientTeamPerspective[];
  activationDetails?: ActivationDetails;
  macroPhaseOverride?: MacroPhase;
  highlights?: string;
  externalLink?: string;
  mascot?: UpgradeMascot;
  /** The EIPs it shipped, for an upgrade without a page; the EIP data has the rest. */
  includedEips?: number[];
}

export const networkUpgrades: NetworkUpgrade[] = [
  {
    id: 'the-merge',
    path: '/upgrade/the-merge',
    name: 'The Merge',
    description: 'Transition to Proof of Stake, replacing energy-intensive proof-of-work mining with a more sustainable consensus mechanism.',
    tagline: 'Transition to Proof of Stake.',
    includedEips: [3675, 4399],
    status: 'Live',
    activationDate: 'Sep 15, 2022',
    disabled: true,
    externalLink: 'https://ethereum.org/roadmap/merge/',
    mascot: { emoji: '🐼', name: 'Panda', note: 'From the fusion-dance meme: a black bear (execution) and a white bear (consensus) merging into one.' }
  },
  {
    id: 'shapella',
    path: '/upgrade/shapella',
    name: 'Shapella Upgrade',
    description: 'Major upgrade enabling staking withdrawals, allowing validators to withdraw their staked ETH for the first time since the Beacon Chain launch. Named after the combination of "Shanghai" (execution layer upgrade, named after Devcon II location) and "Capella" (consensus layer upgrade, named after a star).',
    tagline: 'Enabling staking withdrawals and completing the transition to proof-of-stake.',
    includedEips: [3651, 3855, 3860, 4895, 6049],
    status: 'Live',
    activationDate: 'Apr 12, 2023',
    disabled: true,
    highlights: 'Staking withdrawals (EIP-4895)',
    externalLink: 'https://eips.ethereum.org/EIPS/eip-7568',
    mascot: { emoji: '🦉', name: 'Owl', note: 'A pun on the headline feature: withdrawals → withdrOWLs.' }
  },
  {
    id: 'dencun',
    path: '/upgrade/dencun',
    name: 'Dencun Upgrade',
    description: 'Major upgrade introducing proto-danksharding (EIP-4844) for Layer 2 scaling via blob transactions. Named after the combination of "Deneb" (consensus layer upgrade, named after a star) and "Cancun" (execution layer upgrade, named after Devcon III location).',
    tagline: 'Proto-danksharding brings cheaper Layer 2 transactions through blob data.',
    includedEips: [1153, 4788, 4844, 5656, 6780, 7044, 7045, 7514, 7516],
    status: 'Live',
    activationDate: 'Mar 13, 2024',
    disabled: true,
    highlights: 'Proto-danksharding / blobs (EIP-4844)',
    externalLink: 'https://eips.ethereum.org/EIPS/eip-7569',
    mascot: { emoji: '🐡', name: 'Blobfish', note: 'For the blobs. Unicode has no blobfish, so the blowfish stands in.' }
  },
  {
    id: 'pectra',
    path: '/upgrade/pectra',
    name: 'Pectra Upgrade',
    description: 'Major upgrade introducing account abstraction (enabling smart contract functionality for regular accounts), validator experience improvements (higher balance limits, faster deposits, better exit controls), and blob scaling (doubled throughput for Layer 2 data). Named after the combination of "Prague" (execution layer upgrade, named after Devcon IV location) and "Electra" (consensus layer upgrade, named after a star in Taurus).',
    tagline: 'Account abstraction, validator upgrades, and 2x blob throughput - making Ethereum faster and cheaper.',
    status: 'Live',
    activationDate: 'May 7, 2025',
    disabled: false,
    highlights: 'Account abstraction (EIP-7702), staker upgrades, blob scaling',
    metaEipLink: 'https://ethereum-magicians.org/t/pectra-network-upgrade-meta-thread/16809',
    activationDetails: {
      blockNumber: 22431084,
      epochNumber: 364032,
      slotNumber: 11649024
    },
    mascot: { emoji: '🦒', name: 'Giraffe', note: 'Adopted at the Nyota interop week in Kenya.', source: { url: 'https://blog.ethereum.org/2024/05/22/nyota-interop-recap', label: 'Interop recap' } }
  },
  {
    id: 'fusaka',
    path: '/upgrade/fusaka',
    name: 'Fusaka Upgrade',
    description: 'Major improvements to Ethereum\'s scalability and user experience, including PeerDAS for enhanced data availability. Named after the combination of "Fulu" (consensus layer upgrade, named after a star) and "Osaka" (execution layer upgrade, named after a Devcon location).',
    tagline: 'PeerDAS enables nodes to specialize in storing data subsets, increasing capacity for Layer 2 networks.',
    status: 'Live',
    activationDate: 'Dec 3, 2025',
    disabled: false,
    highlights: 'PeerDAS (EIP-7594), gas limit increase, introduce BPOs',
    activationDetails: {
      blockNumber: 23935694,
      epochNumber: 411392,
      slotNumber: 13164544
    },
    mascot: { emoji: '🦓', name: 'Zebra', note: "Stripes for PeerDAS's data columns." }
  },
  {
    id: 'glamsterdam',
    path: '/upgrade/glamsterdam',
    name: 'Glamsterdam Upgrade',
    description: 'Major network upgrade featuring Block-level Access Lists and ePBS. Named after the combination of "Amsterdam" (execution layer upgrade, named after the previous Devconnect location) and "Gloas" (consensus layer upgrade, named after a star).',
    tagline: 'ePBS (EIP-7732) and Block-Level Access Lists (EIP-7928)',
    status: 'Upcoming',
    activationDate: 'Jan 26, 2027',
    projectedActivation: '2027-01-26',
    disabled: false,
    metaEipLink: 'https://ethereum-magicians.org/t/eip-7773-glamsterdam-network-upgrade-meta-thread/21195',
    // The only mascot written into a hardfork meta EIP so far: EIP-7773#mascot.
    mascot: { emoji: '🐻‍❄️', name: 'Polar bear', note: 'From the Soldøgn interop, held in Longyearbyen, Svalbard, above the Arctic Circle.', source: { url: 'https://blog.ethereum.org/2026/05/02/soldogn-interop-recap', label: 'Interop recap' } },
    clientTeamPerspectives: [
      {
        teamName: 'Besu',
        teamType: 'EL',
        headlinerBlogPostUrl: 'https://hackmd.io/@RoboCopsGoneMad/Ski-5cHLge',
        candidateBlogPostUrl: 'https://hackmd.io/@RoboCopsGoneMad/GlamTiers'
      },
      {
        teamName: 'Erigon',
        teamType: 'EL',
        headlinerBlogPostUrl: 'https://hackmd.io/@erigon/Glamsterdam_Headliners_View',
        candidateBlogPostUrl: 'https://github.com/erigontech/erigon/wiki/Glamsterdam-PFI-stand'
      },
      {
        teamName: 'Geth',
        teamType: 'EL',
        headlinerBlogPostUrl: 'https://github.com/ethereum/pm/issues/1610#issuecomment-3073521193',
        candidateBlogPostUrl: 'https://notes.ethereum.org/@fjl/geth-glamsterdam-eip-ranking'
      },
      {
        teamName: 'Grandine',
        teamType: 'CL',
        headlinerBlogPostUrl: 'https://github.com/ethereum/pm/issues/1610#issuecomment-3078680887',
        candidateBlogPostUrl: 'https://github.com/ethereum/pm/issues/1790#issuecomment-3528064777'
      },
      {
        teamName: 'Lighthouse',
        teamType: 'CL',
        headlinerBlogPostUrl: 'https://blog.sigmaprime.io/glamsterdam-headliner.html',
        candidateBlogPostUrl: 'https://blog.sigmaprime.io/glamsterdam-eip-preferences.html'
      },
      {
        teamName: 'Lodestar',
        teamType: 'CL',
        headlinerBlogPostUrl: 'https://blog.chainsafe.io/lodestars-glamsterdam-headliner-vision/',
        candidateBlogPostUrl: 'https://blog.chainsafe.io/lodestar-glamsterdam-upgrade-proposal/'
      },
      {
        teamName: 'Nethermind',
        teamType: 'EL',
        headlinerBlogPostUrl: 'https://hackmd.io/@nethermindclient/Syqj3VUUxg',
        candidateBlogPostUrl: 'https://x.com/URozmej/status/1986040895578296825'
      },
      {
        teamName: 'Nimbus',
        teamType: 'CL',
        headlinerBlogPostUrl: 'https://notes.status.im/MJFCsbS0RTaDZYMMapR1ng?view',
        candidateBlogPostUrl: 'https://notes.status.im/s/6-ZIuquGe'
      },
      {
        teamName: 'Prysm',
        teamType: 'CL',
        headlinerBlogPostUrl: 'https://hackmd.io/@tchain/prysm-glamsterdam-headliner',
        candidateBlogPostUrl: 'https://github.com/ethereum/pm/issues/1790#issuecomment-3524246616'
      },
      {
        teamName: 'Reth',
        teamType: 'EL',
        headlinerBlogPostUrl: 'https://hackmd.io/@ZPrq5kalQqSX-138YNSJUQ/H1JafRXLle',
        candidateBlogPostUrl: 'https://hackmd.io/@jenpaff/S1bj9gqkbe'
      },
      {
        teamName: 'Teku',
        teamType: 'CL',
        headlinerBlogPostUrl: 'https://hackmd.io/@teku/SJeW2JULlx',
        candidateBlogPostUrl: 'https://hackmd.io/KUFN0UIMRgCLheMVzFmN5A'
      }
    ]
  },
  {
    id: 'heze',
    path: '/upgrade/heze',
    name: 'Heze Upgrade',
    description: 'Future network upgrade, formerly planned as Hegotá, that lets validators register post-quantum keys ahead of the switch to post-quantum consensus. Named after its consensus layer upgrade, a star. A small execution layer upgrade, not yet named, ships with it for key registration (EIP-8483).',
    formerNames: ['Hegotá', 'Hegota'],
    tagline: 'Post-quantum key registration for validators (EIP-8483)',
    status: 'Planning',
    activationDate: 'Q1 2027',
    disabled: false,
    metaEipLink: 'https://ethereum-magicians.org/t/eip-8081-hegota-network-upgrade-meta-thread/26876'
  },
  {
    id: 'izar',
    path: '/upgrade/izar',
    name: 'Izar Upgrade',
    description: 'Future network upgrade that follows Heze and moves Ethereum consensus to post-quantum signatures with PQ-Orbit (EIP-8558). Named after its consensus layer upgrade, a star.',
    tagline: 'Post-quantum consensus with PQ-Orbit (EIP-8558)',
    status: 'Planning',
    activationDate: 'Q1 2027',
    disabled: false,
    macroPhaseOverride: 'scoping'
  },
  {
    id: 'bogota',
    path: '/upgrade/bogota',
    name: 'Bogotá Upgrade',
    description: 'Future network upgrade that follows Izar, featuring Frame Transactions (EIP-8141). Named for now after its execution layer upgrade, itself named after a Devcon location. Its consensus layer upgrade will take the name of a star starting with J, not yet chosen.',
    formerNames: ['Hegotá', 'Hegota'],
    tagline: 'Frame Transactions (EIP-8141)',
    status: 'Planning',
    activationDate: 'Q2 2027',
    disabled: false,
    macroPhaseOverride: 'scoping'
  }
];

/**
 * A blob-parameter-only fork (EIP-7892). A BPO changes the blob schedule and
 * nothing else, so there is no scope to track and no `/upgrade/{id}` page to
 * build — its meta EIP is the whole specification, and that is what it links to.
 * Kept out of `networkUpgrades` so the schedule, cadence and API projections
 * built from that list keep meaning "major upgrade".
 */
export interface BpoUpgrade {
  id: string;
  name: string;
  /** Meta EIP recording the activation time and the parameters it set. */
  metaEipId: number;
  /** Display text, in the same shape as `NetworkUpgrade.activationDate`. */
  activationDate: string;
  tagline: string;
  /** Blobs per block, before and after. */
  blobTarget: [number, number];
  blobMax: [number, number];
}

export const bpoUpgrades: BpoUpgrade[] = [
  {
    id: 'bpo1',
    name: 'BPO1',
    metaEipId: 8134,
    activationDate: 'Dec 9, 2025',
    tagline: 'The first increase in blob capacity outside a major upgrade',
    blobTarget: [6, 10],
    blobMax: [9, 15]
  },
  {
    id: 'bpo2',
    name: 'BPO2',
    metaEipId: 8135,
    activationDate: 'Jan 7, 2026',
    tagline: 'The second increase in blob capacity outside a major upgrade',
    blobTarget: [10, 14],
    blobMax: [15, 21]
  }
];

/**
 * A coordinated client release that makes mainnet stricter about which blocks it accepts,
 * shipped on its own between major upgrades. Like a BPO it has no `/upgrade/{id}` page and
 * stays out of `networkUpgrades`; its EIP is the page it links to.
 */
export interface SoftFork {
  id: string;
  name: string;
  eipId: number;
  /** Display text, in the same shape as `NetworkUpgrade.activationDate`. */
  activationDate: string;
  /** When it takes effect, as an ISO timestamp. It counts as live from then on. */
  activatesAt: string;
  tagline: string;
  description: string;
  /** What to do about it, shown until it activates. */
  beforehand: string;
  releasesUrl: string;
}

export const softForks: SoftFork[] = [
  {
    id: 'slashing-pause',
    name: 'Slashing pause',
    eipId: 8560,
    activationDate: 'Jan 7, 2027',
    activatesAt: '2027-01-07T06:27:00Z',
    tagline: 'Temporarily disables attester slashings during the move to post-quantum signatures (EIP-8560)',
    description:
      "Mainnet rejects blocks that contain an attester slashing, so a break in today's signatures can't be used to slash honest validators. Proposer slashings still apply. The pause is expected to last at least until Izar.",
    beforehand: 'Node operators: update your consensus layer client before then.',
    releasesUrl: 'https://blog.ethereum.org/2026/12/29/cl-upgrade-jan727',
  },
];

/** ethereum.org's record of every past fork, one anchor each. */
export const FORK_HISTORY_URL = 'https://ethereum.org/ethereum-forks/';

/**
 * A fork from before The Merge, or the launch of one of the two chains. History only, and
 * kept out of `networkUpgrades` for the same reason as the BPOs. Dates and summaries are
 * from `FORK_HISTORY_URL`, where each `id` is the fork's anchor.
 */
export interface HistoricalFork {
  id: string;
  name: string;
  /** UTC, in the same shape as `NetworkUpgrade.activationDate`. */
  activationDate: string;
  tagline: string;
  description: string;
  /**
   * From the fork's meta EIP where it has one, less EIP-1283, which Petersburg removed from
   * Constantinople as it activated. Absent for a fork with no EIPs.
   */
  includedEips?: number[];
}

export const historicalForks: HistoricalFork[] = [
  {
    id: 'frontier',
    name: 'Frontier',
    activationDate: 'Jul 30, 2015',
    tagline: "Ethereum's launch",
    description: 'A live but barebones release, meant for technical users. Blocks had a gas limit of 5,000, which gave miners and early adopters time to get set up.',
  },
  {
    id: 'frontier-thawing',
    name: 'Frontier Thawing',
    activationDate: 'Sep 7, 2015',
    tagline: 'The first fork, which made transactions possible',
    description: 'It lifted the 5,000 gas limit on blocks and set a default gas price. It also introduced the difficulty bomb, to ensure a later hard fork to proof of stake.',
  },
  {
    id: 'homestead',
    name: 'Homestead',
    activationDate: 'Mar 14, 2016',
    tagline: 'Protocol changes that made room for later upgrades',
    includedEips: [2, 7, 8],
    description: 'It brought several protocol changes, including DELEGATECALL (EIP-7), and a networking change that made further network upgrades possible.',
  },
  {
    id: 'dao-fork',
    name: 'DAO Fork',
    activationDate: 'Jul 20, 2016',
    tagline: 'Returned the funds drained in the DAO attack',
    description: 'It moved the drained ETH to a contract its owners could withdraw from. Some miners refused to fork, and their chain became Ethereum Classic.',
  },
  {
    id: 'tangerine-whistle',
    name: 'Tangerine Whistle',
    activationDate: 'Oct 18, 2016',
    tagline: 'First response to the 2016 denial-of-service attacks',
    includedEips: [150],
    description: 'It raised the gas cost of underpriced opcodes that were being used to spam the network (EIP-150).',
  },
  {
    id: 'spurious-dragon',
    name: 'Spurious Dragon',
    activationDate: 'Nov 22, 2016',
    tagline: 'Second response to the 2016 denial-of-service attacks',
    includedEips: [155, 160, 161, 170],
    description: 'It tuned opcode pricing further, allowed empty accounts to be cleared from the state, and added replay protection (EIP-155).',
  },
  {
    id: 'byzantium',
    name: 'Byzantium',
    activationDate: 'Oct 16, 2017',
    tagline: 'Lower mining rewards and new cryptography',
    includedEips: [100, 140, 196, 197, 198, 211, 214, 649, 658],
    description: 'It cut block rewards from 5 to 3 ETH, delayed the difficulty bomb by a year, and added cryptography that allows for layer 2 scaling.',
  },
  {
    id: 'constantinople',
    name: 'Constantinople',
    activationDate: 'Feb 28, 2019',
    tagline: 'Lower mining rewards and cheaper operations',
    includedEips: [145, 1014, 1052, 1234],
    description: 'It cut block rewards from 3 to 2 ETH, optimized some gas costs, and allowed interacting with addresses that have not been created yet (EIP-1014).',
  },
  {
    id: 'istanbul',
    name: 'Istanbul',
    activationDate: 'Dec 8, 2019',
    tagline: 'Cheaper proofs and calldata',
    includedEips: [152, 1108, 1344, 1884, 2028, 2200],
    description: 'It made layer 2s based on SNARKs and STARKs more performant, improved resilience to denial-of-service attacks, and added the CHAINID opcode (EIP-1344).',
  },
  {
    id: 'muir-glacier',
    name: 'Muir Glacier',
    activationDate: 'Jan 2, 2020',
    tagline: 'Delayed the difficulty bomb',
    includedEips: [2384],
    description: 'It pushed the bomb back by another 4,000,000 blocks, about 611 days (EIP-2384).',
  },
  {
    id: 'beacon-chain-genesis',
    name: 'Beacon Chain',
    activationDate: 'Dec 1, 2020',
    tagline: 'Launch of the proof-of-stake chain',
    description: 'The Beacon Chain began producing blocks once 16,384 deposits of 32 ETH had been made. It ran alongside the proof-of-work chain until The Merge.',
  },
  {
    id: 'berlin',
    name: 'Berlin',
    activationDate: 'Apr 15, 2021',
    tagline: 'Gas cost changes and new transaction types',
    includedEips: [2565, 2718, 2929, 2930],
    description: 'It optimized the gas cost of certain EVM actions, and added support for multiple transaction types (EIP-2718).',
  },
  {
    id: 'london',
    name: 'London',
    activationDate: 'Aug 5, 2021',
    tagline: 'Reformed the fee market with EIP-1559',
    includedEips: [1559, 3198, 3529, 3541, 3554],
    description: 'It split fees into a base fee and a priority fee and introduced variable-sized blocks, which made gas fees more predictable. It also changed how gas refunds work.',
  },
  {
    id: 'altair',
    name: 'Altair',
    activationDate: 'Oct 27, 2021',
    tagline: 'First scheduled upgrade of the Beacon Chain',
    description: 'It added sync committees, which enable light clients, and increased the penalties for inactivity and slashing.',
  },
  {
    id: 'arrow-glacier',
    name: 'Arrow Glacier',
    activationDate: 'Dec 9, 2021',
    tagline: 'Delayed the difficulty bomb',
    includedEips: [4345],
    description: 'It pushed the bomb back to June 2022, and changed nothing else (EIP-4345).',
  },
  {
    id: 'gray-glacier',
    name: 'Gray Glacier',
    activationDate: 'Jun 30, 2022',
    tagline: 'Delayed the difficulty bomb',
    includedEips: [5133],
    description: 'It pushed the bomb back to September 2022, and changed nothing else (EIP-5133).',
  },
  {
    id: 'bellatrix',
    name: 'Bellatrix',
    activationDate: 'Sep 6, 2022',
    tagline: 'Prepared the Beacon Chain for The Merge',
    description: 'It updated the fork choice rules for the move from proof-of-work to proof-of-stake blocks, and brought validator penalties to their full values.',
  },
];

export const getUpgradeById = (id: string): NetworkUpgrade | undefined => {
  return networkUpgrades.find(upgrade => upgrade.id === id);
};

/**
 * The name without its trailing "Upgrade", for lists and timelines that already
 * sit under a heading saying these are upgrades. `name` itself stays intact for
 * page titles and share cards, where the word is the only context a reader has.
 */
export const shortUpgradeName = (name: string): string => name.replace(/ Upgrade$/, '');

// Forks that have a public `/upgrade/{id}` page. Historical forks (e.g. Dencun,
// Shapella) have no page, so link sites should render them as plain text rather
// than linking to a route the static build doesn't emit (which would 404).
const FORKS_WITH_PUBLIC_PAGE = new Set(['pectra', 'fusaka', 'glamsterdam', 'heze', 'izar', 'bogota']);

// Client-facing data (cartographoor fork schedules, client release notes) names
// forks per layer. Forkcast talks in combined upgrade names, so each layer fork
// maps to the upgrade it belongs to.
const FORK_NAME_ALIASES: Record<string, string> = {
  bellatrix: 'the-merge',
  paris: 'the-merge',
  capella: 'shapella',
  shanghai: 'shapella',
  deneb: 'dencun',
  cancun: 'dencun',
  electra: 'pectra',
  prague: 'pectra',
  fulu: 'fusaka',
  osaka: 'fusaka',
  gloas: 'glamsterdam',
  amsterdam: 'glamsterdam',
  heze: 'heze',
  izar: 'izar',
  bogota: 'bogota',
  // The name Heze and Bogotá were planned under as one upgrade.
  hegota: 'heze',
};

const COMBINED_UPGRADE_IDS = new Set(Object.values(FORK_NAME_ALIASES));

/**
 * The combined upgrade a layer fork belongs to ("fulu" -> "fusaka"), or null when
 * the fork predates combined naming ("altair", "london").
 */
export const getCombinedUpgradeName = (forkName: string): string | null => {
  const id = forkName.toLowerCase();
  if (COMBINED_UPGRADE_IDS.has(id)) return id;
  return FORK_NAME_ALIASES[id] ?? null;
};

/** Whether a name is one layer's fork ("fulu", "heze") rather than only a combined upgrade ("fusaka"). */
export const isLayerFork = (forkName: string): boolean => {
  const id = forkName.toLowerCase();
  return id in FORK_NAME_ALIASES && id !== 'hegota';
};

/** Returns the `/upgrade/{id}` path for a fork, or null when it has no public page. */
export const getUpgradePagePath = (forkName: string): string | null => {
  const id = getCombinedUpgradeName(forkName) ?? forkName.toLowerCase();
  return FORKS_WITH_PUBLIC_PAGE.has(id) ? `/upgrade/${id}` : null;
};