/**
 * The hand-written brief at the top of the homepage — the one thing on the site a person
 * writes rather than the data generating it.
 *
 * The byline names who is talking, so the copy itself never says "I", "my" or "we": the
 * page is not authored in the first person, and an item that slips into it reads as though
 * the site is speaking rather than the person it is bylined to.
 *
 * This is also the one place the site has a voice. Everywhere else Forkcast reports what
 * ACD decided and leaves the reading to the reader; here the point is the reading, so an
 * opinion, a joke or a guess about what matters next belongs. Don't neutralise it back into
 * house style — a brief that only restates the cards below it is worth nothing.
 *
 * It covers what is live now. A shipped fork drops off once it stops being news, however
 * much work it was.
 *
 * No em dashes. A section whose whole claim is that a person wrote it cannot carry the one
 * piece of punctuation that reads as though nobody did; `whether-report.test.ts` enforces
 * it. Full stops and semicolons do the same work.
 *
 * Publishing a new edition means editing this file: set `date` to the day you wrote it and
 * replace `items`. There is no archive; git holds the back issues.
 */

/**
 * Something the reader can go and do, as opposed to something they are being told. Kept
 * out of the prose and given its own chrome, because a brief is skimmed: an ask buried in
 * the third sentence of a paragraph is an ask nobody acts on.
 */
export interface WhetherReportAction {
  /** The ask, verb first and in a few words. It is a button's worth of text, not a clause. */
  label: string;
  /** A site path, an http(s) URL, or a `mailto:` address. */
  href: string;
}

export interface WhetherReportItem {
  /**
   * An upgrade id from `networkUpgrades`. The heading links to that upgrade's page, and is
   * named after it unless `title` says otherwise, so the link under an entry can't point
   * somewhere other than the upgrade it is about.
   */
  fork?: string;
  /**
   * The heading. On a fork item this overrides the upgrade's name, so an entry can be
   * headed for what is happening to the fork rather than just naming it, and still link to
   * the fork's page. Every item needs this or a `fork` to be headed by.
   */
  title?: string;
  /** Where the heading links on an item with no `fork`. A fork's own page always wins. */
  href?: string;
  /** One or two sentences. `[text](/path)` and `[text](https://…)` are rendered as links. */
  body: string;
  /**
   * What to do about it, if anything. Most items are news and have none; one or two is as
   * many as an item can carry before the row stops reading as a sentence with an ask after
   * it. The body still has to say why, since a label this short cannot.
   */
  actions?: WhetherReportAction[];
}

export interface WhetherReport {
  /** The day this edition was written, as YYYY-MM-DD. Shown as "Updated …". */
  date: string;
  /**
   * What the section is, in one line, under the title. Standing copy: it describes the
   * column rather than the week, so unlike `items` it rarely changes. Without it a reader
   * meeting a page of generated tables has no way to know this one block is a person
   * talking.
   */
  tagline: string;
  items: WhetherReportItem[];
}

export const whetherReport: WhetherReport = {
  date: '2026-12-04',
  tagline: 'One half-baked take on the state of protocol development.',
  items: [
    {
      title: 'Shipping Glamsterdam',
      fork: 'glamsterdam',
      body: 'Hoodi forks December 15 at 19:12 UTC. Mainnet is penciled in for January 26, locked in only once Hoodi clears without issue ([ACDE #250](/calls/acde/250)). Still shipping as-is: the [EIP-8037/8038](/calls/acdt/104) invariant breaks stay in the spec, so if you have contracts to check, now is the time.',
      actions: [
        {
          label: 'Check your contracts',
          href: 'https://blog.ethereum.org/en/2026/11/06/glamsterdam-8037-8038',
        },
        { label: 'Report a break', href: 'mailto:glamsterdam@ethereum.org' },
      ],
    },
    {
      title: 'Rescoping Hegotá',
      fork: 'hegota',
      body: "FOCIL is officially out. [ACDC #193](/calls/acdc/193) declined it along with three other CL EIPs, and scheduled the consensus side's post-quantum groundwork: [registering PQ keys](/eips/8483), [no new 0x00 validators](/eips/8365) and [dropping eth1 data](/eips/8015). The execution side settles at ACDE on December 17: [frames](/eips/8141), [SETSELFDELEGATE](/eips/7851) as the migration path, and [the ecrecover change](/eips/8151). [hegota-devnet-0](/networks/hegota-devnet-0), the first devnet with both layers, targets December 11.",
    },
    {
      title: 'PQAI',
      href: '/pqai',
      body: 'Post-quantum work now has two weekly breakout calls: [PQ-EL](/calls/pqel) for the execution layer and [PQ-CL](/calls/pqcl) for consensus. On the consensus side, [PQ-Orbit](/calls/acdc/193) is a new proposal being considered alongside the original design, PQ Gasper: quicker to ship, with fewer validators voting at a time. Ethereum also has a new home for the transition at [pq.ethereum.org](https://pq.ethereum.org), while Forkcast\'s [PQAI page](/pqai) tracks the details by role. If you build in the app layer, the first PQAI Community Call on December 15 covers what the migration means for you.',
      actions: [{ label: 'Join the community call', href: 'https://github.com/ethereum/pm/issues/2343' }],
    },
  ],
};
