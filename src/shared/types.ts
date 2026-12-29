export type ListeningMode = 'full' | 'dialogue' | 'brief' | 'podcast' | 'shadow';
export type ListeningStyle = 'original' | 'simple' | 'casual' | 'shorter';
export type SleepTimerMode = 'off' | 'end' | '10' | '15' | '30' | '45';
export type EngineMode = 'kokoro' | 'instant';
export type ReaderTheme = 'dark' | 'paper' | 'light';
export type ModelDtype = 'q8' | 'q4';
export type ModelBackend = 'webgpu' | 'wasm' | 'none';
export type SpeakerRole = 'narrator' | 'quote' | 'hostA' | 'hostB';

export type UiLocaleSetting =
  | 'auto'
  | 'en'
  | 'hi'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'ja'
  | 'ar';

export type ResolvedUiLocale = Exclude<UiLocaleSetting, 'auto'>;

export interface SystemVoiceInfo {
  voiceName: string;
  lang: string;
  remote?: boolean;
  gender?: string;
}

export interface SmartFilters {
  skipUrls: boolean;
  skipCitations: boolean;
  skipCodeBlocks: boolean;
  skipCaptions: boolean;
  expandAcronyms: boolean;
}

export interface ProofreadSuggestion {
  original: string;
  replacement: string;
  reason: string;
}

export interface UserSettings {
  engineMode: EngineMode;
  primaryVoiceId: string;
  secondaryVoiceId: string;
  modelDtype: ModelDtype;
  speed: number;
  readerTheme: ReaderTheme;
  readerFontSize: number; // px, 13–20
  autoScroll: boolean;
  highlightOnPage: boolean;
  showMiniPlayer: boolean;
  autoPlayNextInQueue: boolean;
  uiLocale: UiLocaleSetting;
  audioLanguage: string; // 'auto' or BCP-47 / primary code e.g. 'hi', 'es', 'en-IN'
  autoTranslateToPreferred: boolean;
  localizedVoicesByLang: Record<string, string>;
  filters: SmartFilters;
}

export interface VoiceOption {
  id: string;
  name: string;
  accent: string;
  lang: string;
  langCode: string;
  gender: 'Female' | 'Male';
  traits: string[];
  description: string;
  sampleText: string;
}

export interface SentenceBlock {
  id: number;
  /** Display text (translated or rewritten when active) */
  text: string;
  /** Speech-optimized cleaned text */
  cleanText: string;
  /** Original pre-translation / pre-rewrite text */
  originalText?: string;
  /** Optional per-sentence language override (used by Bilingual Shadow mode) */
  lang?: string;
  /** Live DOM block tag index (data-echoread-block) when anchored to page */
  domBlockId?: number;
  /** Character offset inside that DOM block */
  charStart?: number;
  charEnd?: number;
  isHeading?: boolean;
  isQuote?: boolean;
  isSkipped?: boolean;
  skipReason?: string;
  speaker?: SpeakerRole;
  /** Optional force-include override when user clicks a skipped block */
  forceInclude?: boolean;
}

export interface ExtractedArticle {
  url: string;
  domain: string;
  title: string;
  byline?: string;
  siteName?: string;
  wordCount: number;
  detectedLang: string;
  htmlLang?: string;
  isSelection?: boolean;
  sourceType?:
    | 'page'
    | 'reddit'
    | 'gmail'
    | 'github'
    | 'youtube'
    | 'pdf'
    | 'region'
    | 'draft'
    | 'digest'
    | 'snap'
    | 'readingList';
  proofreadNotes?: ProofreadSuggestion[];
  snapPreviewUrl?: string;
  blocks: SentenceBlock[];
  extractedAt: number;
}

export interface ModeTranscript {
  mode: ListeningMode;
  aiEngine: 'original' | 'gemini-nano' | 'smart-skim' | 'dialogue-rules' | 'shadow-bilingual';
  sentences: SentenceBlock[];
}

export interface QueueItem {
  id: string;
  url: string;
  domain: string;
  title: string;
  wordCount: number;
  addedAt: number;
  article?: ExtractedArticle;
  completed?: boolean;
  fromReadingList?: boolean;
}

export type ModelLifecycleState =
  | 'idle'
  | 'downloading'
  | 'loading'
  | 'ready'
  | 'error';

export interface ModelStatus {
  state: ModelLifecycleState;
  backend: ModelBackend;
  dtype: ModelDtype;
  progress: number; // 0–100
  statusText: string;
  file?: string;
  error?: string;
  cached?: boolean;
}

export interface PlaybackState {
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';
  activeTabId: number | null;
  activeBrowserTab: ActiveBrowserTab | null;
  article: ExtractedArticle | null;
  mode: ListeningMode;
  listeningStyle: ListeningStyle;
  rewriting: boolean;
  aiEngine: ModeTranscript['aiEngine'];
  sentences: SentenceBlock[];
  currentIndex: number;
  wordIndex: number;
  currentTime: number;
  duration: number;
  speed: number;
  engineUsed: EngineMode;
  primaryVoiceId: string;
  secondaryVoiceId: string;
  sourceLang: string;
  activeAudioLang: string;
  isTranslated: boolean;
  translating: boolean;
  translationProgress: number; // 0–100
  activeVoiceLabel: string;
  sleepTimerMode: SleepTimerMode;
  sleepTimerEndsAt: number | null;
  proofreadNotes: ProofreadSuggestion[];
  amplitudeBands: number[]; // 12 bars, 0..1
  exporting: boolean;
  exportProgress: number; // 0–100
  error?: string;
  buffering?: boolean;
}

export interface PlaybackTelemetry {
  sentenceIndex: number;
  wordIndex: number;
  currentTime: number;
  duration: number;
  amplitudeBands: number[];
}

export interface QAResponse {
  question: string;
  answer: string;
  engine: 'gemini-nano' | 'local-bm25';
  timestamp: number;
}

export interface SnapRect {
  x: number;
  y: number;
  width: number;
  height: number;
  dpr: number;
}

export interface ActiveBrowserTab {
  tabId: number;
  url: string;
  title: string;
  isRestricted: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  engineMode: 'kokoro',
  primaryVoiceId: 'af_heart',
  secondaryVoiceId: 'am_michael',
  modelDtype: 'q8',
  speed: 1.0,
  readerTheme: 'dark',
  readerFontSize: 15,
  autoScroll: true,
  highlightOnPage: true,
  showMiniPlayer: true,
  autoPlayNextInQueue: true,
  uiLocale: 'auto',
  audioLanguage: 'auto',
  autoTranslateToPreferred: false,
  localizedVoicesByLang: {},
  filters: {
    skipUrls: true,
    skipCitations: true,
    skipCodeBlocks: true,
    skipCaptions: true,
    expandAcronyms: true,
  },
};

export const INITIAL_MODEL_STATUS: ModelStatus = {
  state: 'idle',
  backend: 'none',
  dtype: 'q8',
  progress: 0,
  statusText: 'Ready to download (~85 MB, cached offline forever)',
};

export const INITIAL_PLAYBACK_STATE: PlaybackState = {
  status: 'idle',
  activeTabId: null,
  activeBrowserTab: null,
  article: null,
  mode: 'full',
  listeningStyle: 'original',
  rewriting: false,
  aiEngine: 'original',
  sentences: [],
  currentIndex: 0,
  wordIndex: -1,
  currentTime: 0,
  duration: 0,
  speed: 1.0,
  engineUsed: 'kokoro',
  primaryVoiceId: DEFAULT_SETTINGS.primaryVoiceId,
  secondaryVoiceId: DEFAULT_SETTINGS.secondaryVoiceId,
  sourceLang: 'en',
  activeAudioLang: 'en',
  isTranslated: false,
  translating: false,
  translationProgress: 0,
  activeVoiceLabel: 'Heart',
  sleepTimerMode: 'off',
  sleepTimerEndsAt: null,
  proofreadNotes: [],
  amplitudeBands: Array(12).fill(0.08),
  exporting: false,
  exportProgress: 0,
};

export const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5];
