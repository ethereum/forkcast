/**
 * Single source of truth for the crawler-visible metadata of every static route.
 *
 * Each static .astro page spreads its entry onto the shared Layout
 * (`<Layout {...staticPageMetadata.pectra} />`) instead of inlining the title and
 * description, so the copy lives in one place and the `satisfies` check guarantees
 * every entry has the right shape. Per-item dynamic routes (eips/[id], calls/[type],
 * calls/[...path], networks/[id]) compute their metadata from route data in
 * getStaticPaths() and intentionally stay out of this static registry.
 */
export interface PageMetadata {
  title: string;
  description: string;
}

export const staticPageMetadata = {
  home: {
    title: 'Forkcast - Ethereum Upgrade Tracker',
    description:
      "See what's on the horizon and how it impacts you. Track Ethereum network upgrades and explore how changes affect users, developers, and the ecosystem.",
  },
  upgrades: {
    title: 'Network Upgrades - Forkcast',
    description: 'Catalog of Ethereum network upgrades - in progress, live, and historical.',
  },
  cadence: {
    title: 'Upgrade Cadence - Forkcast',
    description:
      'Every mainnet upgrade since The Merge, charted by EIPs shipped, spec volume, and the gap between forks.',
  },
  schedule: {
    title: 'ACD Planning Sandbox - Forkcast',
    description: 'Internal planning tool for ACD participants. Explore hypothetical upgrade timelines.',
  },
  agenda: {
    title: 'Agenda Planner - Forkcast',
    description:
      'Agenda planning for Ethereum AllCoreDevs facilitators. Suggested topics, open action items, deferred decisions, and EIP discussion history.',
  },
  decisions: {
    title: 'Key Decisions - Forkcast',
    description: 'Key decisions from Ethereum AllCoreDevs meetings.',
  },
  pqai: {
    title: 'PQAI Transition - Forkcast',
    description:
      'Where Ethereum\'s move to post-quantum cryptography is heading, what is decided and what is open, and what each stakeholder group can do about it.',
  },
  rank: {
    title: 'EIP Rankings - Forkcast',
    description: 'Rank and compare EIP proposals for upcoming Ethereum network upgrades.',
  },
  champions: {
    title: 'EIP Champion Guide - Forkcast',
    description:
      'How EIP champions can write the Forkcast data for their proposal: benefits, tradeoffs, stakeholder impacts, and FAQ.',
  },
  eipsIndex: {
    title: 'EIP Directory - Forkcast',
    description:
      'Browse all Ethereum Improvement Proposals tracked on Forkcast. Filter by status, network upgrade, and type.',
  },
  callsIndex: {
    title: 'Protocol Calls - Forkcast',
    description:
      'Browse Ethereum protocol development calls including AllCoreDevs Consensus, Execution, and Testing meetings.',
  },
  networksIndex: {
    title: 'Ethereum Networks - Forkcast',
    description:
      "Track Ethereum's public networks and the ethPandaOps devnets: fork schedules, blob schedules, chain IDs, and per-devnet EIP coverage.",
  },
  pectra: {
    title: 'Pectra Upgrade - Forkcast',
    description:
      'Account abstraction, validator upgrades, and 2x blob throughput - making Ethereum faster and cheaper. Live on mainnet May 7, 2025.',
  },
  fusaka: {
    title: 'Fusaka Upgrade - Forkcast',
    description:
      'PeerDAS enables nodes to specialize in storing subsets of data while maintaining security, dramatically increasing data capacity for Layer 2 networks. Live on mainnet Dec 3, 2025.',
  },
  heze: {
    title: 'Heze Upgrade - Forkcast',
    description: 'Heze network upgrade, formerly Hegotá: overview, EIP proposals, and test complexity.',
  },
  hezeClientPriority: {
    title: 'Heze Client Preferences - Forkcast',
    description: 'Aggregate view of Ethereum client team stances on EIPs proposed for Heze.',
  },
  hezeTestComplexity: {
    title: 'Heze Test Complexity - Forkcast',
    description: 'Analyze STEEL test complexity assessments for EIPs proposed for Heze.',
  },
  izar: {
    title: 'Izar Upgrade - Forkcast',
    description: 'Izar network upgrade: post-quantum consensus with PQ-Orbit (EIP-8558).',
  },
  bogota: {
    title: 'Bogotá Upgrade - Forkcast',
    description: 'Bogotá network upgrade: overview, Frame Transactions and other EIP proposals, and test complexity.',
  },
  bogotaClientPriority: {
    title: 'Bogotá Client Preferences - Forkcast',
    description: 'Aggregate view of Ethereum client team stances on EIPs proposed for Bogotá.',
  },
  bogotaTestComplexity: {
    title: 'Bogotá Test Complexity - Forkcast',
    description: 'Analyze STEEL test complexity assessments for EIPs proposed for Bogotá.',
  },
  glamsterdam: {
    title: 'Glamsterdam Upgrade - Forkcast',
    description:
      'Enhancing Ethereum with Block-level Access Lists and ePBS for big efficiency and scalability gains.',
  },
  glamsterdamStakeholders: {
    title: 'Glamsterdam by Stakeholder - Forkcast',
    description:
      'EIPs relevant to app developers, wallet devs, L2s, and other stakeholders in the Glamsterdam upgrade.',
  },
  glamsterdamDevnetInclusion: {
    title: 'Glamsterdam Devnet Inclusion - Forkcast',
    description: 'Devnet inclusion status for EIPs proposed for the Glamsterdam network upgrade.',
  },
  glamsterdamClientPriority: {
    title: 'Glamsterdam Client Preferences - Forkcast',
    description: 'Aggregate view of Ethereum client team stances on EIPs proposed for Glamsterdam.',
  },
  glamsterdamTestComplexity: {
    title: 'Glamsterdam Test Complexity - Forkcast',
    description: 'Analyze STEEL test complexity assessments for EIPs proposed for Glamsterdam.',
  },
} satisfies Record<string, PageMetadata>;

/**
 * Where each entry above actually lives. Global search needs a href per page, and
 * the `satisfies` constraint makes it impossible to add page metadata without
 * also declaring the route it belongs to.
 */
export const staticPageRoutes = {
  home: '/',
  upgrades: '/upgrades',
  cadence: '/cadence',
  schedule: '/schedule',
  agenda: '/agenda',
  decisions: '/decisions',
  pqai: '/pqai',
  rank: '/rank',
  champions: '/champions',
  eipsIndex: '/eips',
  callsIndex: '/calls',
  networksIndex: '/networks',
  pectra: '/upgrade/pectra',
  fusaka: '/upgrade/fusaka',
  heze: '/upgrade/heze',
  hezeClientPriority: '/upgrade/heze/client-priority',
  hezeTestComplexity: '/upgrade/heze/test-complexity',
  izar: '/upgrade/izar',
  bogota: '/upgrade/bogota',
  bogotaClientPriority: '/upgrade/bogota/client-priority',
  bogotaTestComplexity: '/upgrade/bogota/test-complexity',
  glamsterdam: '/upgrade/glamsterdam',
  glamsterdamStakeholders: '/upgrade/glamsterdam/stakeholders',
  glamsterdamDevnetInclusion: '/upgrade/glamsterdam/devnet-inclusion',
  glamsterdamClientPriority: '/upgrade/glamsterdam/client-priority',
  glamsterdamTestComplexity: '/upgrade/glamsterdam/test-complexity',
} satisfies Record<keyof typeof staticPageMetadata, string>;
