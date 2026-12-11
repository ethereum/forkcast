import type { DevnetSpec } from '../../types';
import type { NetworkEntry } from '../../types/networks';
import { getTodayDateString } from '../../utils/localDate';
import { getNetworkEntry } from './networks';

const LAUNCH_LINE_RE = /launch target|target launch date|launch date/i;
const ISO_DATE_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
/** ethPandaOps specs write dates day first: "08.12.2026" is 8 December. */
const DOTTED_DATE_RE = /\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/;

const isoDate = (year: string, month: string, day: string): string =>
  `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;

/**
 * The launch date a devnet spec announces, as YYYY-MM-DD, or undefined when it
 * names none ("TBD"). Reads the first announcement that talks about a launch
 * date, in either of the forms the specs use: "target launch date: 08.12.2026"
 * or "Launch target: Friday 2026-12-11".
 */
export function parseDevnetLaunchDate(announcements: readonly string[]): string | undefined {
  const line = announcements.find((a) => LAUNCH_LINE_RE.test(a));
  if (!line) return undefined;

  const iso = line.match(ISO_DATE_RE);
  if (iso) return isoDate(iso[1], iso[2], iso[3]);

  const dotted = line.match(DOTTED_DATE_RE);
  if (dotted) return isoDate(dotted[3], dotted[2], dotted[1]);

  return undefined;
}

export type DevnetDate = { kind: 'active'; date: string } | { kind: 'target'; date: string };

const unixToIsoDate = (seconds: number): string => new Date(seconds * 1000).toISOString().slice(0, 10);

/**
 * When a devnet went live (its genesis, once the networks snapshot lists it as
 * active) or, before that, the launch date its spec targets. A target that has
 * passed with no active network gives no date: the devnet may be live under a
 * name the snapshot doesn't carry, or late, and a past target reads as neither.
 */
export function getDevnetDate(
  id: string,
  spec: Pick<DevnetSpec, 'announcements' | 'genesisTime'> | undefined,
  { network = getNetworkEntry(id), today = getTodayDateString() }: { network?: NetworkEntry | null; today?: string } = {},
): DevnetDate | undefined {
  const genesis = network?.status === 'active' ? (network.genesisConfig?.genesisTime ?? spec?.genesisTime) : undefined;
  if (genesis) return { kind: 'active', date: unixToIsoDate(genesis) };

  const target = spec ? parseDevnetLaunchDate(spec.announcements) : undefined;
  return target && target >= today ? { kind: 'target', date: target } : undefined;
}
