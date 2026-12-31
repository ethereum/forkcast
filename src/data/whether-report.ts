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
  /** One or two sentences. `[text](/path)` and `[text](https://…)` are rendered as links, `*text*` as italics. */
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
  date: '2026-12-29',
  tagline: 'One half-baked take on the state of protocol development.',
  items: [
    {
      title: 'Pausing attester slashings',
      href: '/eips/8560',
      body: 'Node operators: update your Consensus Layer client before January 7 at 06:27 UTC. From then on, mainnet temporarily rejects attester slashings ([EIP-8560](/eips/8560)), so a break in today\'s signatures can\'t be used to slash honest validators. It\'s a stopgap for the PQAI transition, and ships ahead of Glamsterdam. Proposer slashings stay on, so don\'t run your keys in two places. Not an invitation to misbehave: this just disables *automatic* slashings ([ACDT #109](/calls/acdt/109)).',
      actions: [{ label: 'Check client releases', href: 'https://blog.ethereum.org/2026/12/29/cl-upgrade-jan727' }],
    },
    {
      title: 'Shipping Glamsterdam',
      fork: 'glamsterdam',
      body: 'Hoodi forked December 15. Mainnet is confirmed for January 26 ([ACDE #251](/calls/acde/251)). Contract authors: check if the [EIP-8037/8038](/calls/acdt/104) gas changes affect you.',
      actions: [
        {
          label: 'Check your contracts',
          href: 'https://blog.ethereum.org/en/2026/11/06/glamsterdam-8037-8038',
        }
      ],
    },
    {
      title: 'Splitting up Hegotá',
      fork: 'heze',
      body: '[ACDE #252](/calls/acde/252) moved the Consensus Layer work ahead of Frame Transactions. Heze goes first with post-quantum key registration ([EIP-8483](/eips/8483)) and two small Consensus Layer changes. [Izar](/upgrade/izar) follows with [PQ-Orbit](/eips/8558). [Bogotá](/upgrade/bogota) comes after that with [Frame Transactions](/eips/8141) and most of the Execution Layer work. The targets are Q1 2027 for Heze and Izar, and Q2 for Bogotá.',
    },
  ],
};
