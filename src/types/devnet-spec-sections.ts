/** One bullet of a spec list. Text is markdown. */
export interface SpecListItem {
  text: string;
  /** Present on a task-list item. */
  checked?: boolean;
  /** Nested bullets under this one. */
  sub?: string[];
}

export type SpecBlock =
  | { type: 'callout'; kind: string; text: string; blocks?: SpecBlock[] }
  | { type: 'prose'; text: string }
  | { type: 'list'; label: string | null; items: SpecListItem[] }
  | { type: 'table'; label: string | null; header: string[]; rows: string[][] }
  | { type: 'code'; lang: string; text: string };

/** A `##` section of a devnet spec page. Content above the first has an empty heading. */
export interface SpecSection {
  heading: string;
  blocks: SpecBlock[];
}

export interface DevnetSpecSections {
  id: string;
  sections: SpecSection[];
}
