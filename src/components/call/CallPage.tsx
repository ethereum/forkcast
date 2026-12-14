import React, { useState, useEffect, useRef, useCallback, useMemo, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from '../navigation';
import YouTube, { YouTubeProps } from 'react-youtube';
import ChatLog from './ChatLog';
import TldrSummary from './TldrSummary';
import CallNotes, { type NotesData } from './CallNotes';
import CallEipMentions, { type EipMentionsData } from './CallEipMentions';
import CallAgenda from './CallAgenda';
import CallSearch from './CallSearch';
import { TextWithLinks } from './TextWithLinks';
import { EipDrawerProvider, useOpenEipOnClick } from '../eip/EipDrawerProvider';
import { protocolCalls, callTypeNames, isOneOffCall, type CallType } from '../../data/calls';
import { breakouts, breakoutLabels, mainSessionIncludesElBreakout, type Breakout, type BreakoutKind } from '../../data/breakouts';
import { upcomingCalls, UNNAMED_ONE_OFF_LABEL } from '../../domain/calls/upcomingCalls';
import { onOpenCallSearch } from '../../domain/calls/callSearch';
import { eipsData, eipById } from '../../data/eips';
import { EIP, ForkRelationship, KeyDecision } from '../../types/eip';
import { isSearchHotkey } from '../search/searchShortcuts';
import {
  GAP_SKIP_WAIT_SECONDS,
  computeGapSkipIntervals,
  findGapSkipTarget,
} from '../../utils/gapSkip';

// Mapping of breakout call types to their associated EIP IDs
const BREAKOUT_EIP_MAP: Record<string, number> = {
  epbs: 7732,
  bal: 7928,
  focil: 7805,
};

interface TldrData {
  meeting: string;
  highlights: { [category: string]: { timestamp: string; highlight: string }[] };
  action_items: { timestamp: string; action: string; owner: string }[];
  decisions: { timestamp: string; decision: string }[];
  targets: { timestamp: string; target: string }[];
}

interface CallData {
  type: string;
  date: string;
  number: string;
  chatContent?: string;
  transcriptContent?: string;
  videoUrl?: string;
  tldrData?: TldrData;
  notesData?: NotesData;
  eipMentions?: EipMentionsData;
  keyDecisions?: KeyDecision[];
}

interface SyncConfig {
  transcriptStartTime: string | null;
  videoStartTime: string | null;
  description?: string;
}

interface BreakoutConfig {
  videoUrl: string;
  sync?: SyncConfig;
}

interface CallConfig {
  videoUrl?: string;
  issue?: number;
  sync?: SyncConfig;
  breakouts?: Record<string, BreakoutConfig>;
}

interface ActiveBreakout {
  kind: string;
  /** Legacy registry breakouts (breakouts.ts) have chat only — no transcript, TLDR, or sync. */
  legacy: boolean;
}

interface UpcomingCallMeta {
  date: string;
  youtubeUrl?: string;
  githubUrl: string;
  issueNumber: number;
  /** A one-off's own name. */
  name?: string;
}

type LoadResult = { callData: CallData; callConfig: CallConfig | null; isUpcoming: boolean };

// Subtract nav (3.5rem) + content padding (2rem) + breathing room (1.5rem)
const DESKTOP_WORKSPACE_HEIGHT = 'clamp(40rem, calc(100vh - 7rem), 72rem)';
// Keep the collapsed summary card inside short desktop viewports, including when the announcement banner is visible.
const DESKTOP_WORKSPACE_HEIGHT_WITH_BAR = 'clamp(28rem, calc(100svh - 13.75rem), 68rem)';
const TALL_SCREEN_QUERY = '(min-height: 1000px) and (min-width: 1200px) and (max-width: 1600px)';
const SURFACE_DEEP_LINK_QUERY_KEYS = ['search', 'timestamp', 'type', 'text', 'chat', 'summary'] as const;
const SUMMARY_CONTENT_ID = 'call-summary-content';
// Declaration order is the tab order, and the first tab a call actually has — Agenda
// aside — is its default, so a call with no tldr.json opens on whatever else it has.
// Agenda leads the row because it is what the call set out to cover, but a call
// carrying any record of what happened should open on that instead.
const SUMMARY_TABS = [
  { key: 'agenda', label: 'Agenda' },
  { key: 'tldr', label: 'TL;DR' },
  { key: 'notes', label: 'Detailed Notes' },
  { key: 'eips', label: 'EIPs' },
] as const;
type SummaryTab = (typeof SUMMARY_TABS)[number]['key'];
const TRANSCRIPT_CONTENT_ID = 'call-transcript-content';
const CHAT_CONTENT_ID = 'call-chat-content';

/** Theater gives the video the whole width; reading trades video width for the transcript/chat column. */
type LayoutMode = 'theater' | 'balanced' | 'reading';
/** On desktop one sidebar pane can take the other's half; the collapsed one stays as a clickable title strip. */
type PaneFocus = 'split' | 'transcript' | 'chat';

const LAYOUT_DEFAULT = {
  header: 'max-w-[1800px] mx-auto px-4 sm:px-6 xl:px-8 2xl:px-10 py-2',
  content: 'max-w-[1800px] mx-auto px-4 sm:px-6 xl:px-8 2xl:px-10 py-4',
  grid: 'grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(22rem,0.95fr)] lg:items-start',
  videoSection: 'lg:row-span-2',
  summarySection: 'lg:col-span-2 lg:row-start-3',
  transcriptSection: 'lg:col-start-2 lg:row-start-1',
  chatSection: 'lg:col-start-2 lg:row-start-2',
};

const LAYOUT_READING = {
  ...LAYOUT_DEFAULT,
  grid: 'grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(32rem,1fr)] lg:items-start',
};

const LAYOUT_EXPANDED = {
  header: 'max-w-7xl mx-auto px-4 sm:px-6 py-2',
  content: 'max-w-7xl mx-auto px-6 py-4',
  grid: 'grid grid-cols-1 gap-4 lg:grid-cols-2',
  videoSection: 'lg:col-span-2',
  summarySection: 'lg:col-span-2',
  transcriptSection: '',
  chatSection: '',
};

/** Order is load-bearing — it becomes the button number, running from most video space to most text space. */
const LAYOUT_MODES: { mode: LayoutMode; label: string }[] = [
  { mode: 'theater', label: 'Theater' },
  { mode: 'balanced', label: 'Balanced' },
  { mode: 'reading', label: 'Reading' },
];

const LAYOUT_MODE_STORAGE_KEY = 'call-layout-mode';

const readStoredLayoutMode = (): LayoutMode => {
  const stored = localStorage.getItem(LAYOUT_MODE_STORAGE_KEY);
  return LAYOUT_MODES.some(({ mode }) => mode === stored) ? (stored as LayoutMode) : 'balanced';
};

const timestampToSeconds = (timestamp: string | null | undefined): number => {
  if (!timestamp) return 0;
  const parts = timestamp.split(':');
  if (parts.length !== 3) return 0;
  const [hours, minutes, seconds] = parts.map(p => parseFloat(p));
  return hours * 3600 + minutes * 60 + seconds;
};

const formatTimestamp = (timestamp: string): string => timestamp.split('.')[0];

const secondsToTimestamp = (totalSeconds: number): string => {
  const sign = totalSeconds < 0 ? '-' : '';
  const absSeconds = Math.abs(totalSeconds);
  const hours = Math.floor(absSeconds / 3600);
  const minutes = Math.floor((absSeconds % 3600) / 60);
  const seconds = Math.floor(absSeconds % 60);

  return `${sign}${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

const getAdjustedVideoTimeForConfig = (transcriptTimestamp: string, callConfig: CallConfig | null): number => {
  const transcriptSeconds = timestampToSeconds(formatTimestamp(transcriptTimestamp));
  if (callConfig?.sync?.transcriptStartTime && callConfig?.sync?.videoStartTime) {
    const offset = timestampToSeconds(callConfig.sync.transcriptStartTime) - timestampToSeconds(callConfig.sync.videoStartTime);
    return transcriptSeconds - offset;
  }
  return transcriptSeconds;
};

const extractYouTubeId = (url: string): string => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /^([^&\n?#]+)$/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  console.log('Could not extract YouTube ID, using:', url);
  return url;
};

const scrollEntryIntoContainer = (container: HTMLElement, entryElement: HTMLElement) => {
  const containerHeight = container.clientHeight;
  const containerRect = container.getBoundingClientRect();
  const entryRect = entryElement.getBoundingClientRect();
  const entryOffsetFromContainerTop = entryRect.top - containerRect.top + container.scrollTop;
  const targetScrollTop = entryOffsetFromContainerTop - (containerHeight * 0.1);
  const maxScroll = Math.max(0, container.scrollHeight - containerHeight);
  const finalScrollTop = Math.max(0, Math.min(targetScrollTop, maxScroll));

  container.scrollTo({
    top: finalScrollTop,
    behavior: 'smooth',
  });
};

const getPageScrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

const TranscriptStatus: React.FC<{
  status: 'pending' | 'unavailable';
  isWorkspaceView: boolean;
  message?: string;
}> = ({ status, isWorkspaceView, message }) => {
  const isPending = status === 'pending';
  const iconClasses = isPending
    ? 'text-amber-400 dark:text-amber-500'
    : 'text-slate-300 dark:text-slate-600';
  const containerClasses = `flex flex-col items-center justify-center text-center ${isWorkspaceView ? 'flex-1' : 'py-12'}`;

  return (
    <div className={containerClasses}>
      <svg className={`w-10 h-10 mb-3 ${iconClasses}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {isPending ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        )}
      </svg>
      <p className={`${isPending ? 'font-medium text-slate-700 dark:text-slate-300 mb-1' : 'text-slate-500 dark:text-slate-400'} text-sm`}>
        {isPending ? 'Transcript pending' : 'Transcript not available'}
      </p>
      {message ? <p className="text-xs text-slate-500 dark:text-slate-400">{message}</p> : null}
    </div>
  );
};

const readTextArtifact = async (path: string, isValid: (content: string) => boolean): Promise<string | undefined> => {
  const response = await fetch(`/artifacts/${path}`);
  if (!response.ok) return undefined;
  const content = await response.text();
  return isValid(content) ? content : undefined;
};

const readJsonArtifact = async <T,>(path: string, label: string): Promise<T | undefined> => {
  const response = await fetch(`/artifacts/${path}`);
  if (!response.ok) return undefined;
  try {
    return await response.json();
  } catch (error) {
    console.warn(`Failed to parse ${label}:`, error);
    return undefined;
  }
};

const isChatArtifact = (content: string) => Boolean(content.trim()) && !content.trimStart().startsWith('<!');
const isVttArtifact = (content: string) => content.trimStart().startsWith('WEBVTT');
const isPlainTextArtifact = (content: string) => Boolean(content.trim()) && !content.trimStart().startsWith('<!');

const upcomingLoadResult = (
  type: string | undefined,
  number: string | undefined,
  date: string,
  youtubeUrl: string | undefined,
  issueNumber: number,
): LoadResult => ({
  callData: {
    type: type?.toUpperCase() || '',
    date,
    number: number || '',
    videoUrl: youtubeUrl,
  },
  callConfig: { videoUrl: youtubeUrl, issue: issueNumber },
  isUpcoming: true,
});

const getArtifactPath = (callPath: string): string | null => {
  const [type, number] = callPath.split('/');
  const matchingCall = protocolCalls.find(call => call.type === type && call.number === number);
  return matchingCall ? `${type}/${matchingCall.date}_${number}` : null;
};

const loadLegacyBreakoutCallData = async (breakout: Breakout): Promise<LoadResult> => ({
  callData: {
    type: breakout.kind,
    date: '',
    number: '',
    chatContent: await readTextArtifact(`${breakout.artifactDir}/chat.txt`, isChatArtifact),
    videoUrl: breakout.videoUrl,
  },
  callConfig: null,
  isUpcoming: false,
});

// Bundled breakouts (PM pipeline, ACDT 087+): assets live alongside the parent
// call's with `_${kind}` suffixes, and video/sync come from the parent config.
const loadBundledBreakoutCallData = async (
  callPath: string,
  kind: string,
  breakoutConfig: BreakoutConfig,
  issue?: number,
): Promise<LoadResult | null> => {
  const [type, number] = callPath.split('/');
  const artifactPath = getArtifactPath(callPath);
  if (!artifactPath) return null;

  const chatContent = await readTextArtifact(`${artifactPath}/chat_${kind}.txt`, isChatArtifact);
  const transcriptContent = await readTextArtifact(`${artifactPath}/transcript_${kind}.vtt`, isVttArtifact);
  const tldrData = await readJsonArtifact<TldrData>(`${artifactPath}/tldr_${kind}.json`, `tldr_${kind}.json`);
  const notesData = await readJsonArtifact<NotesData>(`${artifactPath}/notes_${kind}.json`, `notes_${kind}.json`);
  const eipMentions = await readJsonArtifact<EipMentionsData>(
    `${artifactPath}/eip_mentions_${kind}.json`,
    `eip_mentions_${kind}.json`,
  );
  const keyDecisionsData = await readJsonArtifact<{ key_decisions?: KeyDecision[] }>(
    `${artifactPath}/key_decisions_${kind}.json`,
    `key_decisions_${kind}.json`,
  );

  return {
    callData: {
      type: type?.toUpperCase() || '',
      date: artifactPath.split('/')[1].split('_')[0],
      number: number || '',
      chatContent,
      transcriptContent,
      videoUrl: breakoutConfig.videoUrl,
      tldrData,
      notesData,
      eipMentions,
      keyDecisions: keyDecisionsData?.key_decisions,
    },
    callConfig: { videoUrl: breakoutConfig.videoUrl, issue, sync: breakoutConfig.sync },
    isUpcoming: false,
  };
};

const loadMainCallData = async (
  callPath: string,
  upcoming: UpcomingCallMeta | null,
): Promise<LoadResult | null> => {
  const [type, number] = callPath.split('/');
  const matchingCall = protocolCalls.find(call => call.type === type && call.number === number);

  if (!matchingCall) {
    // Upcoming-call watch pages: use the metadata Astro passed from the build-time
    // snapshot, falling back to the same snapshot if it wasn't provided.
    const upcomingMatch =
      upcoming ?? upcomingCalls.find(call => call.type === type && call.number === number) ?? null;
    if (upcomingMatch) {
      return upcomingLoadResult(type, number, upcomingMatch.date, upcomingMatch.youtubeUrl, upcomingMatch.issueNumber);
    }

    console.error('Call not found:', callPath);
    return null;
  }

  const artifactPath = `${type}/${matchingCall.date}_${number}`;
  const chatContent = await readTextArtifact(`${artifactPath}/chat.txt`, isChatArtifact);
  const transcriptContent =
    await readTextArtifact(`${artifactPath}/transcript_corrected.vtt`, isVttArtifact) ??
    await readTextArtifact(`${artifactPath}/transcript.vtt`, isVttArtifact);
  const tldrData = await readJsonArtifact<TldrData>(`${artifactPath}/tldr.json`, 'tldr.json');
  const notesData = await readJsonArtifact<NotesData>(`${artifactPath}/notes.json`, 'notes.json');
  const eipMentions = await readJsonArtifact<EipMentionsData>(
    `${artifactPath}/eip_mentions.json`,
    'eip_mentions.json',
  );
  const keyDecisionsData = await readJsonArtifact<{ key_decisions?: KeyDecision[] }>(
    `${artifactPath}/key_decisions.json`,
    'key_decisions.json',
  );
  const config = await readJsonArtifact<CallConfig>(`${artifactPath}/config.json`, 'config.json') ?? null;
  const videoText = config?.videoUrl
    ? undefined
    : await readTextArtifact(`${artifactPath}/video.txt`, isPlainTextArtifact);

  return {
    callData: {
      type: type?.toUpperCase() || '',
      date: matchingCall.date || '',
      number: number || '',
      chatContent,
      transcriptContent,
      videoUrl: config?.videoUrl ?? videoText?.trim() ?? 'https://www.youtube.com/watch?v=wF0gWBHZdu8',
      tldrData,
      notesData,
      eipMentions,
      keyDecisions: keyDecisionsData?.key_decisions,
    },
    callConfig: config,
    isUpcoming: false,
  };
};

// Parses a VTT transcript into per-message entries. Cue lines carry
// `start --> end` timecodes; endTimestamp powers the gap detection that
// fast-forwards the video to the next message after long silences.
const parseVTTTranscript = (text: string) => {
  const lines = text.split('\n');
  const entries: Array<{
    timestamp: string;
    endTimestamp?: string;
    speaker: string;
    text: string;
  }> = [];
  let currentEntry: Partial<{
    timestamp: string;
    endTimestamp: string;
    speaker: string;
    text: string;
  }> = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Skip WEBVTT header and empty lines
    if (line === 'WEBVTT' || line === '' || /^\d+$/.test(line)) {
      continue;
    }

    // Parse the "start --> end" timecode line. A cue whose end time is
    // missing or differently formatted still yields a displayable message;
    // it just carries no endTimestamp, so gap detection passes over it.
    if (line.includes('-->')) {
      const timeMatch = line.match(
        /(\d{2}:\d{2}:\d{2}\.\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}\.\d{3})/,
      );
      if (timeMatch) {
        currentEntry.timestamp = timeMatch[1];
        currentEntry.endTimestamp = timeMatch[2];
        continue;
      }
      const startMatch = line.match(/(\d{2}:\d{2}:\d{2}\.\d{3})/);
      if (startMatch) {
        currentEntry.timestamp = startMatch[1];
      }
      continue;
    }

    // Parse text content (speaker and text are on the same line)
    if (line && currentEntry.timestamp) {
      // Look for speaker pattern like "Speaker: text" or "Speaker | Team: text"
      const speakerMatch = line.match(/^([^:]+):\s*(.*)$/);
      if (speakerMatch) {
        currentEntry.speaker = speakerMatch[1].trim();
        currentEntry.text = speakerMatch[2].trim();
      } else {
        // If no colon pattern, treat the whole line as text
        currentEntry.speaker = 'Unknown';
        currentEntry.text = line;
      }

      if (
        currentEntry.timestamp &&
        currentEntry.speaker &&
        currentEntry.text
      ) {
        entries.push(
          currentEntry as {
            timestamp: string;
            endTimestamp?: string;
            speaker: string;
            text: string;
          },
        );
        currentEntry = {};
      }
    }
  }

  return entries;
};

interface CallPageProps {
  /** "series/number", e.g. "acdc/154". Supplied by the Astro route. */
  callPath: string;
  /** Build-time metadata for an upcoming-call watch page, if this is one. */
  upcoming?: UpcomingCallMeta;
}

/**
 * The EIP a breakout series is about, in the call's reading-pane header and
 * its workspace toolbar. Its own component so the drawer hook sits above any
 * of CallPageInner's early returns.
 */
const BreakoutEipLink: React.FC<{ eipId: number }> = ({ eipId }) => {
  const openDrawer = useOpenEipOnClick(eipId);

  return (
    <Link
      to={`/eips/${eipId}`}
      onClick={openDrawer}
      className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 font-medium underline decoration-1 underline-offset-2"
    >
      {eipId}
    </Link>
  );
};

const CallPageInner: React.FC<CallPageProps> = ({ callPath, upcoming }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const normalizedPath = callPath.replace(/\/+$/, '');

  const [callData, setCallData] = useState<CallData | null>(null);
  const [callConfig, setCallConfig] = useState<CallConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUpcoming, setIsUpcoming] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();

  const legacyBreakoutsForCall = useMemo(
    () => (normalizedPath ? breakouts.filter(b => b.parentPath === normalizedPath) : []),
    [normalizedPath],
  );

  // URL-driven so the tab selection is shareable. Unknown values fall through to main call.
  const breakoutParam = searchParams.get('breakout');

  // Set during load: bundled breakouts are discovered from the parent call's config.json.
  const [activeBreakout, setActiveBreakout] = useState<ActiveBreakout | null>(null);
  const [bundledBreakoutKinds, setBundledBreakoutKinds] = useState<string[]>([]);

  const breakoutKindsForCall = useMemo(() => {
    const bundledSet = new Set(bundledBreakoutKinds);
    const legacyKinds = legacyBreakoutsForCall
      .map(b => b.kind as string)
      .filter(kind => !bundledSet.has(kind));
    return [...legacyKinds, ...bundledBreakoutKinds];
  }, [legacyBreakoutsForCall, bundledBreakoutKinds]);

  const setActiveBreakoutKind = useCallback((kind: string | null) => {
    const next = new URLSearchParams(searchParams);
    for (const key of SURFACE_DEEP_LINK_QUERY_KEYS) {
      next.delete(key);
    }
    if (kind) next.set('breakout', kind);
    else next.delete('breakout');

    navigate({
      pathname: location.pathname,
      search: next.toString() ? `?${next.toString()}` : '',
      hash: '',
    });
  }, [location.pathname, navigate, searchParams]);

  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const summaryCardRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const chatLogRef = useRef<HTMLDivElement>(null);
  const [isUserScrollingTranscript, setIsUserScrollingTranscript] = useState(false);
  const transcriptScrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isProgrammaticScrollRef = useRef(false);
  const lastHighlightedTimestampRef = useRef<string | null>(null);
  const [isGapSkipEnabled, setIsGapSkipEnabled] = useState(false);
  const lastGapSkipTargetRef = useRef<number | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- YouTube player API type is not exported
  const [player, setPlayer] = useState<any>(null);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedSearchResult, setSelectedSearchResult] = useState<{timestamp: string, text: string, type: string} | null>(null);
  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  // The view is a per-device reading preference, so it persists; it stays out of the URL because a
  // shared link's query params are all content deep links and shouldn't impose someone's pane geometry.
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(readStoredLayoutMode);
  const [paneFocus, setPaneFocus] = useState<PaneFocus>('split');

  useEffect(() => {
    localStorage.setItem(LAYOUT_MODE_STORAGE_KEY, layoutMode);
  }, [layoutMode]);
  const [isLargeScreen, setIsLargeScreen] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches
  );
  const [isTallScreen, setIsTallScreen] = useState(
    () => window.matchMedia(TALL_SCREEN_QUERY).matches
  );

  const handlePauseVideo = useCallback(() => {
    if (player && isPlaying) {
      player.pauseVideo();
    }
  }, [player, isPlaying]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const tallQuery = window.matchMedia(TALL_SCREEN_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsLargeScreen(event.matches);
    };
    const handleTallChange = (event: MediaQueryListEvent) => {
      setIsTallScreen(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    tallQuery.addEventListener('change', handleTallChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
      tallQuery.removeEventListener('change', handleTallChange);
    };
  }, []);

  // Variable to track initial search query from URL
  const [initialSearchQuery, setInitialSearchQuery] = useState('');
  // Track if we've already navigated to avoid duplicate seeks
  const hasNavigatedToSearchResult = useRef(false);

  const matchingCall = useMemo(() => {
    if (!callData) return null;
    return protocolCalls.find(c => c.type === callData.type.toLowerCase() && c.number === callData.number) ?? null;
  }, [callData]);
  const [parentType, parentNumber] = callPath.split('/');

  // Compute previous and next calls within the same series
  const { prevCall, nextCall } = useMemo(() => {
    if (!callData) return { prevCall: null, nextCall: null };

    // Get all calls of the same type (series), sorted by number
    // Note: callData.type may be uppercase, protocolCalls uses lowercase
    const callType = callData.type.toLowerCase();
    const seriesCalls = protocolCalls
      .filter(call => call.type === callType)
      .sort((a, b) => parseInt(a.number) - parseInt(b.number));

    const currentIndex = seriesCalls.findIndex(call => call.number === callData.number);

    // If call not found in protocolCalls (e.g., upcoming call), don't show navigation
    if (currentIndex === -1) {
      return { prevCall: null, nextCall: null };
    }

    return {
      prevCall: currentIndex > 0 ? seriesCalls[currentIndex - 1] : null,
      nextCall: currentIndex < seriesCalls.length - 1 ? seriesCalls[currentIndex + 1] : null,
    };
  }, [callData]);

  // Handle search parameters from URL for direct navigation
  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    const searchQuery = urlParams.get('search');
    const timestamp = urlParams.get('timestamp');
    const type = urlParams.get('type');
    const text = urlParams.get('text');
    const chatTimestamp = urlParams.get('chat');
    const hasSearchResult = Boolean(searchQuery && timestamp && type && text);

    if (!hasSearchResult && !chatTimestamp) {
      setInitialSearchQuery('');
      setSelectedSearchResult(null);
      hasNavigatedToSearchResult.current = false;
      return;
    }

    hasNavigatedToSearchResult.current = false;

    if (hasSearchResult) {
      // Store the search query for initialization (but don't open search modal)
      setInitialSearchQuery(searchQuery!);

      // Set up highlighting - use the actual result text, not the search query
      setSelectedSearchResult({
        timestamp: timestamp!,
        text: decodeURIComponent(text!),
        type: type!,
      });

      // Auto-expand summary for agenda/action items
      if (type === 'agenda' || type === 'action') {
        setSummaryExpanded(true);
      }

      // We'll handle the video seek and scroll after everything is loaded
      // This will be done in a separate effect once the player and callConfig are ready
    } else {
      setInitialSearchQuery('');
    }

    // Handle direct chat link (format: ?chat=00:05:28)
    if (chatTimestamp) {
      setSelectedSearchResult({
        timestamp: chatTimestamp,
        text: '',
        type: 'chat'
      });
    }
  }, [location.search]);

  // A ?summary= deep link should land on that tab, but the summary card is
  // collapsed by default. Fires once, so clicking the tab later doesn't re-scroll.
  const hasHandledSummaryDeepLink = useRef(false);
  useEffect(() => {
    if (hasHandledSummaryDeepLink.current) return;
    const requested = searchParams.get('summary');
    const target =
      requested === 'agenda'
        ? callConfig?.issue
        : requested === 'notes'
        ? callData?.notesData
        : requested === 'eips'
        ? callData?.eipMentions
        : null;
    if (!target) return;

    hasHandledSummaryDeepLink.current = true;
    setSummaryExpanded(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        summaryCardRef.current?.scrollIntoView({
          behavior: getPageScrollBehavior(),
          block: 'start',
        });
      });
    });
  }, [searchParams, callData, callConfig]);

  // Keyboard shortcut to open search (Cmd/Ctrl + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSearchHotkey(e)) {
        e.preventDefault();
        setIsSearchOpen(true);
        handlePauseVideo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePauseVideo, setIsSearchOpen]);

  // The per-call search button lives in the shared (static) nav and asks us to
  // open search via a window event.
  useEffect(() => {
    return onOpenCallSearch(() => {
      setIsSearchOpen(true);
      handlePauseVideo();
    });
  }, [handlePauseVideo, setIsSearchOpen]);

  // Apply sync offset to convert transcript time to video time
  const getAdjustedVideoTime = useCallback((transcriptTimestamp: string): number => {
    return getAdjustedVideoTimeForConfig(transcriptTimestamp, callConfig);
  }, [callConfig]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setCallData(null);
    setCallConfig(null);
    setIsUpcoming(false);
    setActiveBreakout(null);
    setBundledBreakoutKinds([]);
    setPlayer(null);
    setCurrentVideoTime(0);
    setIsPlaying(false);
    lastHighlightedTimestampRef.current = null;
    lastGapSkipTargetRef.current = null;

    const loadCallData = async (): Promise<{ result: LoadResult | null; active: ActiveBreakout | null; bundledKinds: string[] }> => {
      // The parent config lists bundled breakouts, needed for tabs on every view.
      const artifactPath = getArtifactPath(normalizedPath);
      const parentConfig = artifactPath
        ? await readJsonArtifact<CallConfig>(`${artifactPath}/config.json`, 'config.json') ?? null
        : null;
      // Only breakouts the call index lists: config.json names a breakout as soon as its video is
      // published, possibly before its transcript or tldr has synced.
      const publishedKinds = protocolCalls.find(c => c.path === normalizedPath)?.breakouts ?? [];
      const bundledConfigs = Object.fromEntries(
        Object.entries(parentConfig?.breakouts ?? {}).filter(([kind]) => publishedKinds.includes(kind)),
      );
      const bundledKinds = Object.keys(bundledConfigs);

      if (breakoutParam && bundledConfigs[breakoutParam]) {
        const result = await loadBundledBreakoutCallData(
          normalizedPath,
          breakoutParam,
          bundledConfigs[breakoutParam],
          parentConfig?.issue,
        );
        return { result, active: { kind: breakoutParam, legacy: false }, bundledKinds };
      }

      const legacyBreakout = breakoutParam
        ? legacyBreakoutsForCall.find(b => b.kind === breakoutParam) ?? null
        : null;
      if (legacyBreakout) {
        const result = await loadLegacyBreakoutCallData(legacyBreakout);
        return { result, active: { kind: legacyBreakout.kind, legacy: true }, bundledKinds };
      }

      const result = await loadMainCallData(callPath, upcoming ?? null);
      return { result, active: null, bundledKinds };
    };

    loadCallData()
      .then(({ result, active, bundledKinds }) => {
        if (cancelled) return;
        setActiveBreakout(active);
        setBundledBreakoutKinds(bundledKinds);
        if (result) {
          setCallData(result.callData);
          setCallConfig(result.callConfig);
          setIsUpcoming(result.isUpcoming);
        }
      })
      .catch(error => {
        console.error('Failed to load call data:', error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [callPath, normalizedPath, breakoutParam, legacyBreakoutsForCall, upcoming]);

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Listen for timestamp seek events from Summary component
  useEffect(() => {
    const handleSeekToTimestamp = (event: CustomEvent) => {
      const timestamp = event.detail.timestamp;
      if (player && timestamp) {
        const adjustedTime = getAdjustedVideoTime(timestamp);
        player.seekTo(adjustedTime);
        player.playVideo();

        // Update currentVideoTime immediately to ensure highlighting updates
        setCurrentVideoTime(adjustedTime);

        // Update URL with timestamp for sharing
        const newHash = `#t=${Math.floor(adjustedTime)}`;
        window.history.replaceState(null, '', newHash);
      }
    };

    window.addEventListener('seekToTimestamp', handleSeekToTimestamp as EventListener);

    return () => {
      window.removeEventListener('seekToTimestamp', handleSeekToTimestamp as EventListener);
    };
  }, [player, callConfig, getAdjustedVideoTime]);

  // The transcript messages the page shows, from the sync start time onward.
  // Both the rendered list and gap detection read this one parse.
  const transcriptEntries = useMemo(() => {
    const text = callData?.transcriptContent;
    if (!text?.trim()) return [];
    const entries = parseVTTTranscript(text);
    const startTime = callConfig?.sync?.transcriptStartTime;
    if (!startTime) return entries;
    const startSeconds = timestampToSeconds(startTime);
    return entries.filter(
      entry => timestampToSeconds(entry.timestamp) >= startSeconds,
    );
  }, [callData, callConfig]);

  // Video-time gaps between transcript messages that gap-skip fast-forwards.
  const gapSkipIntervals = useMemo(() => {
    const sync = callConfig?.sync;
    if (!sync?.transcriptStartTime || !sync?.videoStartTime) return [];
    return computeGapSkipIntervals(transcriptEntries, sync);
  }, [transcriptEntries, callConfig]);

  // Total video time that gap skipping fast-forwards, in seconds.
  const gapSkipSeconds = useMemo(
    () =>
      gapSkipIntervals.reduce(
        (sum, interval) => sum + interval.target - interval.start - GAP_SKIP_WAIT_SECONDS,
        0,
      ),
    [gapSkipIntervals],
  );

  const handleGapSkipToggle = () => setIsGapSkipEnabled(!isGapSkipEnabled);

  // Poll for video time when playing
  useEffect(() => {
    if (isPlaying && player && callConfig?.sync?.transcriptStartTime && callConfig?.sync?.videoStartTime) {
      pollingIntervalRef.current = setInterval(() => {
        const time = player.getCurrentTime();
        setCurrentVideoTime(time);

        // Fast-forward over silent gaps between transcript messages.
        if (!isGapSkipEnabled) return;
        const skipTarget = findGapSkipTarget(time, gapSkipIntervals);
        if (skipTarget === null) {
          lastGapSkipTargetRef.current = null;
          return;
        }
        // While a seek is in flight, getCurrentTime lags behind the target;
        // only re-issue it when the target actually changes.
        if (lastGapSkipTargetRef.current !== skipTarget) {
          lastGapSkipTargetRef.current = skipTarget;
          player.seekTo(skipTarget);
          player.playVideo();
          setCurrentVideoTime(skipTarget);
        }
      }, 100); // Poll every 100ms for smooth highlighting
    } else {
      clearInterval(pollingIntervalRef.current);
    }

    return () => {
      clearInterval(pollingIntervalRef.current);
    };
  }, [isPlaying, player, callConfig, gapSkipIntervals, isGapSkipEnabled]);

  // Detect manual scrolling on transcript
  useEffect(() => {
    if (!transcriptRef.current) return;

    const handleTranscriptScroll = () => {
      // Ignore programmatic scrolls
      if (isProgrammaticScrollRef.current) {
        return;
      }

      setIsUserScrollingTranscript(true);

      // Clear any existing timeout
      if (transcriptScrollTimeoutRef.current) {
        clearTimeout(transcriptScrollTimeoutRef.current);
      }

      // Reset after user stops scrolling for 3 seconds
      transcriptScrollTimeoutRef.current = setTimeout(() => {
        setIsUserScrollingTranscript(false);
      }, 3000);
    };

    const container = transcriptRef.current;
    container.addEventListener('scroll', handleTranscriptScroll);

    return () => {
      container.removeEventListener('scroll', handleTranscriptScroll);
      if (transcriptScrollTimeoutRef.current) {
        clearTimeout(transcriptScrollTimeoutRef.current);
      }
    };
  }, [callData]);

  const scrollTranscriptToEntry = useCallback((entryElement: HTMLElement) => {
    if (!transcriptRef.current) return;

    isProgrammaticScrollRef.current = true;
    scrollEntryIntoContainer(transcriptRef.current, entryElement);
    setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 500);
  }, []);

  const scrollChatToEntry = useCallback((entryElement: HTMLElement) => {
    if (!chatLogRef.current) return;
    scrollEntryIntoContainer(chatLogRef.current, entryElement);
  }, []);

  // Handle navigation to selected search result when player is ready.
  // Legacy breakout pages intentionally have no callConfig, so chat anchors do not wait for the player.
  useEffect(() => {
    const isBreakoutChatResult = Boolean(activeBreakout?.legacy && selectedSearchResult?.type === 'chat');
    if (!selectedSearchResult || (!player && !isBreakoutChatResult) || !callData || hasNavigatedToSearchResult.current) {
      return;
    }

    const { timestamp, type } = selectedSearchResult;
    hasNavigatedToSearchResult.current = true;

    if (!isBreakoutChatResult) {
      const adjustedTime = getAdjustedVideoTime(timestamp);
      setTimeout(() => {
        try {
          if (player && typeof player.seekTo === 'function' && callData.videoUrl) {
            player.seekTo(adjustedTime);
            setCurrentVideoTime(adjustedTime);
          }
        } catch (error) {
          console.warn('Error seeking video:', error);
        }
      }, 100);
    }

    setTimeout(() => {
      if (type === 'transcript') {
        const targetEntry = transcriptRef.current?.querySelector(`[data-timestamp="${timestamp}"]`) as HTMLElement | null;
        if (targetEntry) scrollTranscriptToEntry(targetEntry);
        return;
      }

      if (type === 'chat') {
        setTimeout(() => {
          const targetEntry = chatLogRef.current?.querySelector(`[data-chat-timestamp="${timestamp}"]`) as HTMLElement | null;
          if (targetEntry) scrollChatToEntry(targetEntry);
        }, 500);
      }
    }, 500);
  }, [selectedSearchResult, player, callData, activeBreakout, getAdjustedVideoTime, scrollTranscriptToEntry, scrollChatToEntry]);

  // Auto-scroll transcript to highlighted entry
  useEffect(() => {
    // Skip if user is manually scrolling, not playing, or no sync config
    if (isUserScrollingTranscript || !isPlaying || !transcriptRef.current || !callConfig?.sync?.transcriptStartTime || !callConfig?.sync?.videoStartTime) return;

    // Find all highlighted entries and pick the first one (there should only be one)
    const highlightedEntries = transcriptRef.current.querySelectorAll('.bg-blue-50, .dark\\:bg-blue-900\\/30');

    if (highlightedEntries.length > 0) {
      // Get the first highlighted entry
      const highlightedEntry = highlightedEntries[0];
      const container = transcriptRef.current;

      // Get the parent entry div (contains timestamp and text)
      const entryParent = highlightedEntry.closest('[data-timestamp]') as HTMLElement || highlightedEntry as HTMLElement;

      // Get the timestamp to check if it's a new highlight
      const currentTimestamp = entryParent.getAttribute('data-timestamp');

      // Only scroll if this is a different entry than last time
      if (currentTimestamp === lastHighlightedTimestampRef.current) {
        return;
      }
      lastHighlightedTimestampRef.current = currentTimestamp;

      // Get positions relative to the container, not the document
      const containerHeight = container.clientHeight;
      const containerRect = container.getBoundingClientRect();
      const entryRect = entryParent.getBoundingClientRect();

      // Calculate entry position relative to container's scroll area
      const entryOffsetFromContainerTop = entryRect.top - containerRect.top + container.scrollTop;
      const entryHeight = entryParent.offsetHeight;

      // Calculate where the entry currently is in the viewport
      const entryRelativeTop = entryOffsetFromContainerTop - container.scrollTop;
      const entryRelativeBottom = entryRelativeTop + entryHeight;

      // Check if the entry is visible in a good position (20% to 70% of viewport)
      const isInGoodPosition = entryRelativeTop >= (containerHeight * 0.2) &&
                               entryRelativeBottom <= (containerHeight * 0.7);

      if (!isInGoodPosition) {
        scrollTranscriptToEntry(entryParent);
      }
    }
  }, [currentVideoTime, isPlaying, callConfig, isUserScrollingTranscript, layoutMode, paneFocus, scrollTranscriptToEntry]);

  // Resizing the transcript pane can strand the active cue outside the scroll band; clearing the
  // last-highlighted ref lets the effect above re-center it without waiting for the next cue.
  useEffect(() => {
    lastHighlightedTimestampRef.current = null;
  }, [layoutMode, paneFocus]);

  // YouTube player handlers
  const onPlayerReady: YouTubeProps['onReady'] = (event) => {
    setPlayer(event.target);

    // Check for timestamp in URL hash (e.g., #t=123 or #00:02:03)
    const hash = window.location.hash;
    if (hash) {
      const timeMatch = hash.match(/#t=(\d+)|#(\d{2}:\d{2}:\d{2})/);
      if (timeMatch) {
        let seekTime = 0;
        if (timeMatch[1]) {
          // Format: #t=123 (seconds)
          seekTime = parseInt(timeMatch[1]);
        } else if (timeMatch[2]) {
          // Format: #00:02:03 (HH:MM:SS)
          seekTime = timestampToSeconds(timeMatch[2]);
        }

        if (seekTime > 0) {
          setTimeout(() => {
            event.target.seekTo(seekTime);
            event.target.playVideo();

            // Also update currentVideoTime to trigger transcript highlighting
            setCurrentVideoTime(seekTime);

            // Scroll transcript to the appropriate position after a delay
            setTimeout(() => {
              if (transcriptRef.current && callConfig?.sync) {
                // Find the transcript entry that matches this video time
                const entries = transcriptRef.current.querySelectorAll('[data-timestamp]');
                let targetEntry = null;

                for (const entry of entries) {
                  const timestamp = entry.getAttribute('data-timestamp');
                  if (timestamp) {
                    const entryVideoTime = getAdjustedVideoTime(timestamp);
                    if (entryVideoTime <= seekTime) {
                      targetEntry = entry;
                    } else {
                      break;
                    }
                  }
                }

                if (targetEntry) {
                  scrollTranscriptToEntry(targetEntry as HTMLElement);
                }
              }
            }, 1000);
          }, 500);
        }
        return; // Exit early if URL hash was handled
      }
    }

    // If no URL hash, start video at videoStartTime to skip intro filler
    if (callConfig?.sync?.videoStartTime) {
      const startTime = timestampToSeconds(callConfig.sync.videoStartTime);
      if (startTime > 0) {
        setTimeout(() => {
          event.target.seekTo(startTime);
          setCurrentVideoTime(startTime);
        }, 100);
      }
    }
  };

  const onPlayerStateChange: YouTubeProps['onStateChange'] = (event) => {
    setIsPlaying(event.data === 1); // 1 = playing
  };

  const handleTranscriptClick = (timestamp: string, searchResult?: { text: string; type: string }) => {
    if (activeBreakout?.legacy && searchResult?.type === 'chat') {
      setSelectedSearchResult({
        timestamp,
        text: searchResult.text,
        type: searchResult.type,
      });

      const targetEntry = chatLogRef.current?.querySelector(`[data-chat-timestamp="${timestamp}"]`) as HTMLElement;
      if (targetEntry) {
        scrollChatToEntry(targetEntry);
      }
      return;
    }

    if (player) {
      const adjustedTime = getAdjustedVideoTime(timestamp);
      player.seekTo(adjustedTime);

      // Update currentVideoTime immediately to ensure highlighting updates
      setCurrentVideoTime(adjustedTime);

      // Store search result for highlighting if it came from search
      if (searchResult) {
        setSelectedSearchResult({
          timestamp: timestamp,
          text: searchResult.text,
          type: searchResult.type
        });

        // Auto-expand summary if agenda or action item is selected
        if (searchResult.type === 'agenda' || searchResult.type === 'action') {
          setSummaryExpanded(true);
        }
      } else {
        // Clear search highlighting when clicking directly on transcript or chat
        setSelectedSearchResult(null);
      }

      // Scroll to the corresponding entry based on search result type
      if (searchResult?.type === 'transcript' && transcriptRef.current) {
        const targetEntry = transcriptRef.current.querySelector(`[data-timestamp="${timestamp}"]`) as HTMLElement;
        if (targetEntry) {
          scrollTranscriptToEntry(targetEntry);
        }
      } else if (searchResult?.type === 'chat' && chatLogRef.current) {
        const targetEntry = chatLogRef.current.querySelector(`[data-chat-timestamp="${timestamp}"]`) as HTMLElement;
        if (targetEntry) {
          scrollChatToEntry(targetEntry);
        }
      }

      // Update URL with timestamp for sharing
      const newHash = `#t=${Math.floor(adjustedTime)}`;
      window.history.replaceState(null, '', newHash);
    }
  };

  // Check if a transcript entry should be highlighted based on current video time
  const isCurrentEntry = (entryTimestamp: string, index: number, entries: { timestamp: string }[]): boolean => {
    if (!callConfig?.sync?.transcriptStartTime || !callConfig?.sync?.videoStartTime) return false;

    const entryVideoTime = getAdjustedVideoTime(entryTimestamp);
    const nextEntryVideoTime = index < entries.length - 1
      ? getAdjustedVideoTime(entries[index + 1].timestamp)
      : Infinity;

    const isHighlighted = currentVideoTime >= entryVideoTime && currentVideoTime < nextEntryVideoTime;
    return isHighlighted;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center">
            <p className="text-slate-600 dark:text-slate-400">Loading call data...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!callData) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
        {/* Content */}
        <div className="max-w-4xl mx-auto px-6 py-16">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-12 shadow-sm text-center">
            {/* Icon */}
            <div className="mb-6 flex justify-center">
              <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                <svg className="w-10 h-10 text-slate-400 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* Title and Message */}
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Call Not Found
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mb-8 max-w-md mx-auto">
              The requested call could not be found. It may not be available yet or the link might be incorrect.
            </p>

            {/* Actions */}
            <div className="flex items-center justify-center gap-3">
              <Link
                to="/calls"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:bg-slate-700 dark:hover:bg-slate-200 transition-colors font-medium"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to Calls
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors font-medium"
              >
                Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }







  const oneOff = isOneOffCall(callData.type.toLowerCase());
  const callNumberSuffix = !oneOff && callData.number ? ` #${callData.number}` : '';

  const getCallTypeLabel = () => {
    if (matchingCall?.name) return matchingCall.name;
    if (!matchingCall) {
      const upcomingName =
        upcoming?.name ?? upcomingCalls.find((c) => c.type === parentType && c.number === parentNumber)?.name;
      if (upcomingName) return upcomingName;
    }
    if (oneOff) return UNNAMED_ONE_OFF_LABEL;
    const type = callData.type.toLowerCase() as CallType;
    return callTypeNames[type] || callData.type;
  };

  const getBreakoutLabel = (kind: string): string =>
    breakoutLabels[kind as BreakoutKind] ?? kind.toUpperCase();

  // Breakout views inherit the parent ACDT's identity so headers don't lose context.
  const topicSuffix = matchingCall?.topic ? ` | ${matchingCall.topic}` : '';
  const headerLabel = activeBreakout
    ? `${parentType.toUpperCase()} #${parentNumber} — ${getBreakoutLabel(activeBreakout.kind)} Breakout`
    : `${getCallTypeLabel()}${callNumberSuffix}${topicSuffix}`;

  // Get associated EIP info for breakout calls
  const getBreakoutEipInfo = (): { eip: EIP; latestFork: ForkRelationship | null } | null => {
    const callType = callData.type.toLowerCase();
    const eipId = BREAKOUT_EIP_MAP[callType];
    if (!eipId) return null;

    const eip = eipsData.find(e => e.id === eipId);
    if (!eip) return null;

    // Get the latest fork relationship (last in array, typically the most current upgrade)
    const latestFork = eip.forkRelationships.length > 0
      ? eip.forkRelationships[eip.forkRelationships.length - 1]
      : null;

    return { eip, latestFork };
  };

  const breakoutEipInfo = getBreakoutEipInfo();

  const hasTldr = Boolean(callData.tldrData);
  const hasNotes = Boolean(callData.notesData?.sections?.length);
  const hasEipMentions = Boolean(callData.eipMentions?.eips?.length);
  // Whether the issue carries an agenda is only known once the tab fetches it, so the
  // tab is offered for any call that has an issue and says so itself when it finds none.
  const agendaIssue = callConfig?.issue;
  const hasSummary = hasTldr || hasNotes || hasEipMentions || Boolean(agendaIssue);
  // EIP ids named in this call's own eip_mentions.json — the only ids the
  // free-text linkifiers may turn into links. No file, no links. Ids Forkcast
  // carries no page for are dropped too: the drawer renders nothing for them
  // and /eips/{id} isn't a built route, so the link would be dead either way.
  const mentionedEipIds = new Set(
    (callData.eipMentions?.eips ?? [])
      .map(mention => mention.eip)
      .filter(id => eipById.has(id)),
  );
  const availableSummaryTabs = SUMMARY_TABS.filter(
    tab => ({ agenda: Boolean(agendaIssue), tldr: hasTldr, notes: hasNotes, eips: hasEipMentions })[tab.key],
  );
  const showSummaryTabs = availableSummaryTabs.length > 1;
  // ?type=agenda|action deep links scroll to anchors that only exist in the TL;DR view.
  const forceTldr = hasTldr && (selectedSearchResult?.type === 'agenda' || selectedSearchResult?.type === 'action');
  const requestedTab = availableSummaryTabs.find(tab => tab.key === searchParams.get('summary'));
  const defaultSummaryTab: SummaryTab =
    availableSummaryTabs.find(tab => tab.key !== 'agenda')?.key || 'agenda';
  const summaryTab: SummaryTab = (!forceTldr && requestedTab?.key) || defaultSummaryTab;

  const setSummaryTab = (tab: SummaryTab) => {
    const next = new URLSearchParams(searchParams);
    // The tab a call opens on needs no param, so arriving at it leaves the URL clean.
    if (tab === defaultSummaryTab) next.delete('summary');
    else next.set('summary', tab);
    setSearchParams(next, { replace: true });
  };

  const isExpandedVideo = isLargeScreen && layoutMode === 'theater' && Boolean(callData.videoUrl);
  const isWorkspaceView = !isExpandedVideo && isLargeScreen && Boolean(callData.videoUrl);
  const isReadingView = isWorkspaceView && layoutMode === 'reading';
  // Reading mode shrinks the video to its natural 16:9 height, so the summary has room to fill the rest of the column.
  const showSummaryInColumn = isWorkspaceView && (isTallScreen || isReadingView) && hasSummary;
  const hasCollapsibleSummary = isWorkspaceView && !showSummaryInColumn && hasSummary;
  const effectiveWorkspaceHeight = hasCollapsibleSummary ? DESKTOP_WORKSPACE_HEIGHT_WITH_BAR : DESKTOP_WORKSPACE_HEIGHT;
  const layout = isExpandedVideo ? LAYOUT_EXPANDED : isReadingView ? LAYOUT_READING : LAYOUT_DEFAULT;
  const transcriptCollapsed = isWorkspaceView && paneFocus === 'chat';
  const chatCollapsed = isWorkspaceView && paneFocus === 'transcript';

  const renderSummaryHeader = () => hasSummary && (
    <div className="flex items-center gap-2">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        Summary
      </h2>
      <span className="text-xs text-slate-500 dark:text-slate-400">
        {summaryTab === 'agenda'
          ? 'planned topics'
          : summaryTab === 'notes'
          ? `${callData.notesData!.sections.length} sections`
          : summaryTab === 'eips'
          ? `${callData.eipMentions!.eips.length} EIPs`
          : `${Object.values(callData.tldrData!.highlights).flat().length} highlights${callData.keyDecisions?.length ? ` • ${callData.keyDecisions.length} decisions` : ''} • ${callData.tldrData!.action_items?.length || 0} action items`}
      </span>
    </div>
  );

  const renderSummaryTabs = () => {
    if (!showSummaryTabs) return null;
    const tabBase = 'shrink-0 px-6 py-2.5 text-sm font-medium transition-colors cursor-pointer';
    const tabActive = 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400';
    const tabInactive = 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300';
    return (
      <div className={`flex overflow-x-auto border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 ${showSummaryInColumn ? 'sticky top-0 z-10' : ''}`}>
        {availableSummaryTabs.map(tab => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSummaryTab(tab.key)}
            className={`${tabBase} ${summaryTab === tab.key ? tabActive : tabInactive}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    );
  };

  const renderSummaryContent = () => hasSummary && (
    <>
      {renderSummaryTabs()}
      <div className="p-6">
        {summaryTab === 'agenda' ? (
          <CallAgenda issueNumber={agendaIssue!} />
        ) : summaryTab === 'notes' ? (
          <CallNotes
            data={callData.notesData!}
            onTimestampClick={handleTranscriptClick}
            syncConfig={callConfig?.sync}
            currentVideoTime={currentVideoTime}
          />
        ) : summaryTab === 'eips' ? (
          <CallEipMentions
            data={callData.eipMentions!}
            onTimestampClick={handleTranscriptClick}
            syncConfig={callConfig?.sync}
          />
        ) : (
          <TldrSummary
            data={callData.tldrData!}
            keyDecisions={callData.keyDecisions}
            onTimestampClick={handleTranscriptClick}
            syncConfig={callConfig?.sync}
            currentVideoTime={currentVideoTime}
            selectedSearchResult={selectedSearchResult}
          />
        )}
      </div>
    </>
  );

  const handleSummaryToggle = () => {
    const willExpand = !summaryExpanded;

    setSummaryExpanded(willExpand);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (willExpand) {
          summaryCardRef.current?.scrollIntoView({
            behavior: getPageScrollBehavior(),
            block: 'start',
          });
          return;
        }

        window.scrollTo({
          top: 0,
          behavior: getPageScrollBehavior(),
        });
      });
    });
  };

  const mainCallLabel = mainSessionIncludesElBreakout(bundledBreakoutKinds, breakoutKindsForCall)
    ? 'Main call + EL breakout'
    : 'Main call';

  const renderBreakoutTabs = () => {
    if (breakoutKindsForCall.length === 0) return null;
    const tabBase = 'flex-1 min-w-0 px-3 py-2 text-sm leading-tight font-medium border-b-2 -mb-px transition-colors';
    const tabActive = 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400';
    const tabInactive = 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:border-slate-300 dark:hover:text-slate-100 dark:hover:border-slate-500';
    return (
      <nav
        aria-label="Call sessions"
        className="flex mb-3 border-b border-slate-200 dark:border-slate-700 flex-shrink-0"
      >
        <button
          type="button"
          aria-current={!activeBreakout ? 'page' : undefined}
          onClick={() => setActiveBreakoutKind(null)}
          className={`${tabBase} ${!activeBreakout ? tabActive : tabInactive}`}
        >
          {mainCallLabel}
        </button>
        {breakoutKindsForCall.map(kind => {
          const isActive = activeBreakout?.kind === kind;
          return (
            <button
              key={kind}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setActiveBreakoutKind(kind)}
              className={`${tabBase} ${isActive ? tabActive : tabInactive}`}
            >
              {getBreakoutLabel(kind)} breakout
            </button>
          );
        })}
      </nav>
    );
  };

  const renderViewSwitcher = () => (
    <div className="hidden lg:flex flex-shrink-0 items-center gap-1.5">
      <span className="text-xs text-slate-500 dark:text-slate-400">View</span>
      <div className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
        {LAYOUT_MODES.map(({ mode, label }, index) => {
          const isActive = layoutMode === mode;
          return (
            <button
              key={mode}
              type="button"
              aria-pressed={isActive}
              aria-label={`${label} view`}
              title={`${label} view`}
              onClick={() => setLayoutMode(mode)}
              className={`px-2.5 py-1 text-xs font-normal transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 hover:text-slate-700 dark:hover:bg-slate-700/50 dark:hover:text-slate-300'
              }`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderReadingField = (label: string, value: ReactNode) => (
    <div>
      <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm text-slate-700 dark:text-slate-200">{value}</dd>
    </div>
  );

  // Beside the player the metadata has a column rather than a line, so it reads as a spec sheet:
  // the type scale and a shared left edge carry the structure instead of icons and colons.
  const renderReadingMasthead = () => (
    <div className="flex min-w-0 flex-1 flex-col">
      <h2 className="text-[17px] font-semibold leading-tight text-slate-900 dark:text-slate-100">
        {headerLabel}
      </h2>
      <dl className="mt-4 space-y-3">
        {callData.date && renderReadingField('Date', callData.date)}
        {callConfig?.issue && renderReadingField('Agenda', (
          <a
            href={`https://github.com/ethereum/pm/issues/${callConfig.issue}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 font-medium underline decoration-1 underline-offset-2"
          >
            #{callConfig.issue}
          </a>
        ))}
        {breakoutEipInfo && renderReadingField('EIP', (
          <BreakoutEipLink eipId={breakoutEipInfo.eip.id} />
        ))}
      </dl>
      <div className="mt-auto border-t border-slate-200 pt-3 dark:border-slate-700">
        {renderViewSwitcher()}
      </div>
    </div>
  );

  // The player only stretches to fill a height-locked card where it has the width to do so without
  // pillarboxing. Reading mode's column doesn't, so there the card takes its natural 16:9 height and
  // the summary gets the remainder — the player always spans the full column, never a capped width.
  const stretchesVideo = isWorkspaceView && !isReadingView;

  const renderVideoSection = () => (
    <div
      className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow ${isWorkspaceView ? (stretchesVideo ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-none flex-col') : ''}`}
    >
      {renderBreakoutTabs()}
      <div className={stretchesVideo ? 'flex min-h-0 flex-1 flex-col' : isReadingView ? 'flex gap-4' : 'flex flex-col gap-4'}>
        {/* Video Player */}
        {/* Reading mode sets the player beside its metadata rather than above it, so the 16:9 box
            gives up two thirds of the column's width — and with it a third of its height. */}
        <div className={stretchesVideo ? 'min-h-0 flex-1' : isReadingView ? 'min-w-0 flex-[2]' : ''}>
          <div className={`relative overflow-hidden rounded-lg ${stretchesVideo ? 'h-full min-h-0' : 'aspect-video'}`}>
            <YouTube
              key={extractYouTubeId(callData.videoUrl!)}
              videoId={extractYouTubeId(callData.videoUrl!)}
              className="absolute inset-0 h-full w-full"
              iframeClassName="w-full h-full rounded-lg"
              onReady={onPlayerReady}
              onStateChange={onPlayerStateChange}
              opts={{
                width: '100%',
                height: '100%',
                playerVars: {
                  autoplay: 0,
                  modestbranding: 1,
                  rel: 0
                }
              }}
            />
          </div>
        </div>

        {/* Video Metadata */}
        {isReadingView ? renderReadingMasthead() : (
        <div className="border-t border-slate-200 pt-3 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {headerLabel}
            </h2>
            {callData.date && (
              <>
                <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">|</span>
                <div className="flex flex-shrink-0 items-center gap-1.5">
                  <span className="text-slate-500 dark:text-slate-400">📅</span>
                  <span className="text-slate-700 dark:text-slate-200 font-medium">{callData.date}</span>
                </div>
              </>
            )}
            {callConfig?.issue && (
              <>
                <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">|</span>
                <div className="flex flex-shrink-0 items-center gap-1.5" title="Agenda">
                  <span className="text-slate-500 dark:text-slate-400">📌</span>
                  <span className="text-slate-600 dark:text-slate-300">Agenda:</span>
                  <a
                    href={`https://github.com/ethereum/pm/issues/${callConfig.issue}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 font-medium underline decoration-1 underline-offset-2"
                  >
                    #{callConfig.issue}
                  </a>
                </div>
              </>
            )}
            {breakoutEipInfo && (
              <>
                <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">|</span>
                <div className="flex flex-shrink-0 items-center gap-1.5" title="EIP">
                  <span className="text-slate-500 dark:text-slate-400">📋</span>
                  <span className="text-slate-600 dark:text-slate-300">EIP:</span>
                  <BreakoutEipLink eipId={breakoutEipInfo.eip.id} />
                  {!isWorkspaceView && breakoutEipInfo.latestFork && (
                    <span className="text-slate-500 dark:text-slate-400">
                      ({breakoutEipInfo.latestFork.statusHistory[breakoutEipInfo.latestFork.statusHistory.length - 1]?.status} for {breakoutEipInfo.latestFork.forkName}{breakoutEipInfo.latestFork.isHeadliner ? ', Headliner' : ''})
                    </span>
                  )}
                </div>
              </>
            )}
            <span className="flex-1" />
            {renderViewSwitcher()}
          </div>
          {(prevCall || nextCall) && (
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center gap-2">
              {prevCall ? (
                <Link
                  to={`/calls/${prevCall.path}`}
                  className="group flex-1 flex flex-col items-start gap-0.5 p-2 -m-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    Previous
                  </span>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {callTypeNames[prevCall.type as CallType] || prevCall.type} #{prevCall.number}
                  </span>
                </Link>
              ) : (
                <span className="flex-1" />
              )}
              {nextCall ? (
                <Link
                  to={`/calls/${nextCall.path}`}
                  className="group flex-1 flex flex-col items-end gap-0.5 p-2 -m-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    Next
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </span>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {callTypeNames[nextCall.type as CallType] || nextCall.type} #{nextCall.number}
                  </span>
                </Link>
              ) : (
                <span className="flex-1" />
              )}
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );

  const paneResizeIcon = (focused: boolean) => (
    <svg
      className="w-4 h-4 flex-shrink-0 text-slate-400"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {focused ? (
        <>
          <path d="M8 5l4 4 4-4" />
          <path d="M8 19l4-4 4 4" />
        </>
      ) : (
        <>
          <path d="M8 9l4-4 4 4" />
          <path d="M8 15l4 4 4-4" />
        </>
      )}
    </svg>
  );

  const renderPaneToggle = (pane: 'transcript' | 'chat', label: string) => {
    const focused = paneFocus === pane;
    return (
      <button
        type="button"
        onClick={() => setPaneFocus(focused ? 'split' : pane)}
        aria-pressed={focused}
        aria-label={focused ? 'Restore split view' : `Expand ${label}`}
        className="flex-shrink-0 rounded p-0.5 transition-colors cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
      >
        {paneResizeIcon(focused)}
      </button>
    );
  };

  const renderCollapsedPane = (title: string, contentId: string) => (
    <div className="flex-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm hover:shadow-md transition-shadow">
      <button
        type="button"
        onClick={() => setPaneFocus('split')}
        aria-expanded={false}
        aria-controls={contentId}
        className="w-full flex items-center justify-between gap-2 rounded-lg px-4 py-3 text-left transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        {paneResizeIcon(false)}
      </button>
    </div>
  );

  const renderTranscriptCard = () => transcriptCollapsed ? (
    renderCollapsedPane('Transcript', TRANSCRIPT_CONTENT_ID)
  ) : (
    <div
      className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow ${isWorkspaceView ? 'flex min-h-0 flex-1 flex-col' : ''}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Transcript</h2>
        <div className="flex items-center gap-3">
          {gapSkipIntervals.length > 0 && (
            <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isGapSkipEnabled}
                onChange={handleGapSkipToggle}
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-purple-600 focus:ring-purple-500"
              />
              <span>Skip gaps ({(gapSkipSeconds / 60).toFixed(1)} min)</span>
            </label>
          )}
          {isWorkspaceView && renderPaneToggle('transcript', 'transcript')}
        </div>
      </div>
      {callData.transcriptContent?.trim() ? (
        <div
          id={TRANSCRIPT_CONTENT_ID}
          ref={transcriptRef}
          className={`space-y-1 overflow-y-auto pr-2 ${isWorkspaceView ? 'min-h-0 flex-1' : 'max-h-[70vh]'}`}
        >
          {transcriptEntries.map((entry, index, entries) => {
              const isHighlighted = isCurrentEntry(entry.timestamp, index, entries);
              const isSelectedSearch = selectedSearchResult?.timestamp === entry.timestamp && selectedSearchResult?.type === 'transcript';
              return (
                <div
                  key={index}
                  data-timestamp={entry.timestamp}
                  onClick={() => handleTranscriptClick(entry.timestamp)}
                  className={`flex gap-3 text-sm group hover:bg-slate-50 dark:hover:bg-slate-700/30 py-1 px-2 -mx-2 rounded transition-colors cursor-pointer border-l-2
                    ${isSelectedSearch ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-500 rounded-r-md' :
                      isHighlighted ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-500 rounded-r-md' :
                      'border-transparent'}
                  `}
                >
                  <span className={`text-xs flex-shrink-0 font-mono mt-0.5
                    ${isSelectedSearch ? 'text-yellow-600 dark:text-yellow-400' :
                      isHighlighted ? 'text-blue-600 dark:text-blue-400' :
                      'text-slate-500 dark:text-slate-400'}
                  `} style={{ minWidth: '64px' }}>
                    {callConfig?.sync?.transcriptStartTime && callConfig?.sync?.videoStartTime
                      ? secondsToTimestamp(getAdjustedVideoTime(entry.timestamp))
                      : formatTimestamp(entry.timestamp)
                    }
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className={`font-medium mr-2
                      ${isSelectedSearch ? 'text-yellow-900 dark:text-yellow-100' :
                        isHighlighted ? 'text-blue-900 dark:text-blue-100' :
                        'text-slate-700 dark:text-slate-300'}
                    `}>
                      {entry.speaker}:
                    </span>
                    <span className={`break-words
                      ${isSelectedSearch ? 'text-slate-900 dark:text-slate-100' :
                        isHighlighted ? 'text-slate-900 dark:text-slate-100' :
                        'text-slate-600 dark:text-slate-400'}
                    `}><TextWithLinks text={entry.text} allowedIds={mentionedEipIds} /></span>
                  </div>
                </div>
              );
            })}
        </div>
      ) : activeBreakout?.legacy ? (
        <TranscriptStatus
          status="unavailable"
          isWorkspaceView={isWorkspaceView}
          message="Transcripts are not available (yet) for breakout calls."
        />
      ) : isUpcoming ? (
        <TranscriptStatus
          status="pending"
          isWorkspaceView={isWorkspaceView}
          message="The transcript will be available after the call."
        />
      ) : (
        <TranscriptStatus status="unavailable" isWorkspaceView={isWorkspaceView} />
      )}
    </div>
  );

  const renderChatCard = () => chatCollapsed ? (
    renderCollapsedPane('Chat Logs', CHAT_CONTENT_ID)
  ) : (
    <div
      className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow ${isWorkspaceView ? 'flex min-h-0 flex-1 flex-col' : ''}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Chat Logs</h2>
        {isWorkspaceView && renderPaneToggle('chat', 'chat logs')}
      </div>
      {callData.chatContent ? (
        <div id={CHAT_CONTENT_ID} ref={chatLogRef} className={`overflow-y-auto pr-2 ${isWorkspaceView ? 'min-h-0 flex-1' : 'max-h-[70vh]'}`}>
          <ChatLog
            content={callData.chatContent}
            syncConfig={callConfig?.sync}
            selectedSearchResult={selectedSearchResult}
            onTimestampClick={handleTranscriptClick}
            allowTimestampNavigation={!activeBreakout?.legacy}
            allowedIds={mentionedEipIds}
          />
        </div>
      ) : isUpcoming ? (
        <div className={`flex flex-col items-center justify-center text-center ${isWorkspaceView ? 'flex-1' : 'py-12'}`}>
          <svg className="w-10 h-10 text-amber-400 dark:text-amber-500 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Chat logs pending</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Chat logs will be available after the call</p>
        </div>
      ) : (
        <div className={`flex flex-col items-center justify-center text-center ${isWorkspaceView ? 'flex-1' : 'py-12'}`}>
          <svg className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <p className="text-sm text-slate-500 dark:text-slate-400">No chat logs available</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100">

      {/* Mobile Search Button - Fixed Bottom Right */}
      <button
        onClick={() => {
          setIsSearchOpen(true);
          handlePauseVideo();
        }}
        className="sm:hidden fixed bottom-6 right-6 z-40 bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white rounded-full p-3 shadow-lg hover:shadow-xl transition-all duration-200"
        aria-label="Search"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </button>

      {/* Search Component */}
      <CallSearch
        transcriptContent={callData.transcriptContent}
        chatContent={callData.chatContent}
        tldrData={callData.tldrData}
        onResultClick={handleTranscriptClick}
        syncConfig={callConfig?.sync}
        isOpen={isSearchOpen}
        setIsOpen={setIsSearchOpen}
        initialQuery={initialSearchQuery}
      />

      {/* Content */}
      <div className={layout.content}>
        <div className={layout.grid}>
          {callData.videoUrl && (
            isWorkspaceView ? (
              <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:row-span-2">
                <div className="flex flex-col gap-4" style={{ height: effectiveWorkspaceHeight }}>
                  {renderVideoSection()}
                  {showSummaryInColumn && (
                    <div className="min-h-0 flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col">
                      <div className="px-4 py-3 flex-shrink-0">
                        {renderSummaryHeader()}
                      </div>
                      <div className="border-t border-slate-200 dark:border-slate-700 min-h-0 flex-1 overflow-y-auto">
                        {renderSummaryContent()}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className={`min-w-0 ${layout.videoSection}`}>
                {renderVideoSection()}
              </div>
            )
          )}

          {!showSummaryInColumn && hasSummary && (
            <div className={layout.summarySection}>
              <div
                ref={summaryCardRef}
                className="scroll-mt-20 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm hover:shadow-md transition-shadow"
              >
                <button
                  onClick={handleSummaryToggle}
                  className={`w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${summaryExpanded ? 'rounded-t-lg' : 'rounded-lg'}`}
                  aria-expanded={summaryExpanded}
                  aria-controls={SUMMARY_CONTENT_ID}
                >
                  {renderSummaryHeader()}
                  <svg
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${summaryExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {summaryExpanded && (
                  <div
                    id={SUMMARY_CONTENT_ID}
                    className="border-t border-slate-200 dark:border-slate-700 transition-opacity duration-500 ease-out opacity-0 animate-[fadeIn_0.5s_ease-out_forwards]"
                  >
                    {renderSummaryContent()}
                  </div>
                )}
              </div>
            </div>
          )}

          {isWorkspaceView ? (
            <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
              <div className="flex flex-col gap-4" style={{ height: effectiveWorkspaceHeight }}>
                {renderTranscriptCard()}
                {renderChatCard()}
              </div>
            </div>
          ) : (
            <>
              <div className={`min-w-0 ${layout.transcriptSection}`}>
                {renderTranscriptCard()}
              </div>

              <div className={`min-w-0 ${layout.chatSection}`}>
                {renderChatCard()}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/** Hosts the shared EIP drawer for every link on the page. */
const CallPage: React.FC<CallPageProps> = (props) => (
  <EipDrawerProvider>
    <CallPageInner {...props} />
  </EipDrawerProvider>
);

export default CallPage;
