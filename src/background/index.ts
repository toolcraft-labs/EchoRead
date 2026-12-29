import { buildModeTranscript, buildQueueDigestArticle } from '../shared/aiModes';
import { proofreadDraftText, rewriteSentences } from '../shared/chromeAI';
import {
  getLanguageInfo,
  getPrimaryLang,
  pickBestSystemVoice,
  translateSentencesOnDevice,
} from '../shared/languages';
import { answerQuestionGrounded } from '../shared/qaEngine';
import {
  charIndexToWordIndex,
  cleanForSpeech,
  estimateReadingSeconds,
  estimateWordTimings,
  findActiveWordIndex,
  splitIntoSentences,
} from '../shared/textCleaner';
import { loadQueue, loadSettings, saveQueue, saveSettings } from '../shared/storage';
import { getVoiceById } from '../shared/voices';
import {
  DEFAULT_SETTINGS,
  INITIAL_MODEL_STATUS,
  INITIAL_PLAYBACK_STATE,
  type ExtractedArticle,
  type ListeningMode,
  type ListeningStyle,
  type ModelDtype,
  type ModelStatus,
  type PlaybackState,
  type PlaybackTelemetry,
  type QueueItem,
  type SentenceBlock,
  type SleepTimerMode,
  type SnapRect,
  type SystemVoiceInfo,
  type UserSettings,
} from '../shared/types';

const SLEEP_ALARM_NAME = 'echoread-sleep-timer';
const SESSION_KEY = 'echoread_session_v1';

let settings: UserSettings = { ...DEFAULT_SETTINGS, filters: { ...DEFAULT_SETTINGS.filters } };
let modelStatus: ModelStatus = { ...INITIAL_MODEL_STATUS };
let playback: PlaybackState = { ...INITIAL_PLAYBACK_STATE };
let queue: QueueItem[] = [];
let systemVoices: SystemVoiceInfo[] = [];
let baseModeSentences: SentenceBlock[] = [];
let hydrated = false;
let offscreenCreating: Promise<void> | null = null;
let instantWaveTimer: number | null = null;
let instantRunId = 0;
let tabSyncTimer: number | null = null;

function persistSession() {
  try {
    chrome.storage?.session?.set({
      [SESSION_KEY]: {
        modelStatus,
        playbackStatus: playback.status,
        currentIndex: playback.currentIndex,
        activeTabId: playback.activeTabId,
        mode: playback.mode,
        listeningStyle: playback.listeningStyle,
        sourceLang: playback.sourceLang,
        activeAudioLang: playback.activeAudioLang,
        isTranslated: playback.isTranslated,
        article: playback.article,
        sentences: playback.sentences.length <= 400 ? playback.sentences : [],
      },
    }).catch?.(() => {});
  } catch {
    // ignore if session storage unavailable
  }
}

function isRestrictedUrl(url?: string): boolean {
  if (!url) return true;
  return (
    /^(chrome|edge|about|chrome-extension|devtools|view-source):/i.test(url) ||
    /chrome\.google\.com\/webstore|chromewebstore\.google\.com/i.test(url)
  );
}

function notifyUser(title: string, message: string) {
  try {
    chrome.notifications?.create?.({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title,
      message,
    });
  } catch {
    // ignore if notifications disabled
  }
}

function updateActionBadge() {
  try {
    if (modelStatus.state === 'downloading' || modelStatus.state === 'loading') {
      chrome.action.setBadgeBackgroundColor({ color: '#6366F1' });
      chrome.action.setBadgeText({ text: `${modelStatus.progress}%` });
      return;
    }
    if (playback.status === 'playing' || playback.status === 'loading') {
      const remWords = playback.sentences
        .slice(playback.currentIndex)
        .filter((s) => !s.isSkipped || s.forceInclude)
        .reduce((sum, s) => sum + s.cleanText.split(/\s+/).filter(Boolean).length, 0);
      const mins = Math.max(1, Math.ceil(estimateReadingSeconds(remWords, playback.speed) / 60));
      chrome.action.setBadgeBackgroundColor({ color: '#4F46E5' });
      chrome.action.setBadgeText({ text: remWords > 0 ? `${mins}m` : '▶' });
      return;
    }
    if (playback.status === 'paused') {
      chrome.action.setBadgeBackgroundColor({ color: '#475569' });
      chrome.action.setBadgeText({ text: '❚❚' });
      return;
    }
    chrome.action.setBadgeText({ text: '' });
  } catch {
    // ignore
  }
}

function fetchSystemVoices(): Promise<SystemVoiceInfo[]> {
  return new Promise((resolve) => {
    try {
      chrome.tts.getVoices((voices) => {
        if (chrome.runtime.lastError || !Array.isArray(voices)) {
          resolve(systemVoices);
          return;
        }
        systemVoices = voices
          .filter((v) => v.voiceName && v.lang)
          .map((v) => ({
            voiceName: v.voiceName!,
            lang: v.lang!,
            remote: v.remote,
            gender: (v as { gender?: string }).gender,
          }));
        resolve(systemVoices);
      });
    } catch {
      resolve(systemVoices);
    }
  });
}

async function ensureHydrated() {
  if (hydrated) return;
  hydrated = true;
  settings = await loadSettings();
  queue = await loadQueue();
  await fetchSystemVoices();
  try {
    const sessData = await chrome.storage?.session?.get(SESSION_KEY);
    const saved = sessData?.[SESSION_KEY] as Record<string, any> | undefined;
    if (saved) {
      if (saved.modelStatus && typeof saved.modelStatus === 'object') {
        modelStatus = { ...INITIAL_MODEL_STATUS, ...saved.modelStatus };
      }
      if (saved.article) {
        playback.article = saved.article;
        playback.activeTabId = saved.activeTabId ?? null;
        playback.mode = saved.mode ?? 'full';
        playback.listeningStyle = saved.listeningStyle ?? 'original';
        playback.sourceLang = saved.sourceLang ?? saved.article.detectedLang ?? 'en';
        playback.activeAudioLang = saved.activeAudioLang ?? playback.sourceLang;
        playback.isTranslated = Boolean(saved.isTranslated);
        playback.currentIndex = Number(saved.currentIndex ?? 0);
        if (Array.isArray(saved.sentences) && saved.sentences.length > 0) {
          playback.sentences = saved.sentences;
          baseModeSentences = saved.sentences.map((s: SentenceBlock) => ({ ...s }));
        } else if (Array.isArray(saved.article.blocks)) {
          playback.sentences = saved.article.blocks;
          baseModeSentences = saved.article.blocks.map((s: SentenceBlock) => ({ ...s }));
        }
        playback.status = saved.playbackStatus === 'playing' ? 'paused' : (saved.playbackStatus ?? 'idle');
      }
    }
  } catch {
    // ignore session restore failures
  }
  playback.speed = settings.speed;
  playback.primaryVoiceId = settings.primaryVoiceId;
  playback.secondaryVoiceId = settings.secondaryVoiceId;
  refreshActiveVoiceLabel();
}

function broadcast(msg: Record<string, unknown>) {
  chrome.runtime.sendMessage(msg).catch(() => {});
}

function broadcastState() {
  updateActionBadge();
  persistSession();
  broadcast({ type: 'STATE_UPDATED', playback });
  if (playback.activeTabId !== null) {
    chrome.tabs
      .sendMessage(playback.activeTabId, {
        type: 'SYNC_STATE',
        state: playback,
        highlightOnPage: settings.highlightOnPage,
        autoScroll: settings.autoScroll,
        showMiniPlayer: settings.showMiniPlayer,
      })
      .catch(() => {});
  }
}

function broadcastTelemetry(telemetry: PlaybackTelemetry) {
  broadcast({ type: 'TELEMETRY_TICK', ...telemetry });
  if (playback.activeTabId !== null) {
    chrome.tabs
      .sendMessage(playback.activeTabId, {
        type: 'TELEMETRY_TICK',
        ...telemetry,
      })
      .catch(() => {});
  }
}

function broadcastModelStatus() {
  updateActionBadge();
  persistSession();
  broadcast({ type: 'MODEL_STATUS_UPDATED', modelStatus });
}

async function ensureOffscreen(): Promise<void> {
  if (offscreenCreating) return offscreenCreating;

  offscreenCreating = (async () => {
    const existing = await chrome.runtime.getContexts({
      contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    });
    if (existing.length > 0) return;

    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: [
        chrome.offscreen.Reason.AUDIO_PLAYBACK,
        chrome.offscreen.Reason.BLOBS,
        chrome.offscreen.Reason.WORKERS,
      ],
      justification:
        'Run local Kokoro-82M WebGPU/WASM TTS worker, MediaSession audio, WAV Blob export, and Chrome Built-in AI APIs in a Window context',
    });
  })().finally(() => {
    offscreenCreating = null;
  });

  return offscreenCreating;
}

async function sendToOffscreen(msg: Record<string, unknown>) {
  await ensureOffscreen();
  try {
    await chrome.runtime.sendMessage({ ...msg, target: 'offscreen' });
  } catch {
    // Offscreen may have just closed after 30s idle — recreate once and retry
    try {
      await ensureOffscreen();
      await chrome.runtime.sendMessage({ ...msg, target: 'offscreen' });
    } catch {
      // ignore
    }
  }
}

/**
 * Execute Chrome Built-in AI APIs (Summarizer, LanguageModel, Translator, Rewriter, Proofreader)
 * inside offscreen.html (Window context), falling back locally only if RPC fails.
 */
async function runAIInOffscreen<T>(
  task: 'BUILD_MODE_TRANSCRIPT' | 'TRANSLATE_SENTENCES' | 'REWRITE_SENTENCES' | 'PROOFREAD_DRAFT' | 'ANSWER_QUESTION',
  payload: Record<string, unknown>,
  fallback: () => Promise<T>
): Promise<T> {
  try {
    await ensureOffscreen();
    const resp = await chrome.runtime.sendMessage({
      target: 'offscreen',
      type: 'AI_RPC',
      task,
      ...payload,
    });
    if (resp?.ok && resp.result !== undefined) {
      return resp.result as T;
    }
  } catch {
    // Fall back safely to local JS implementation
  }
  return fallback();
}

async function ensureContentScript(tabId: number): Promise<boolean> {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
    return true;
  } catch {
    return false;
  }
}

async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  try {
    const focused = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const focusedNormal = focused.find((t) => t.url && !isRestrictedUrl(t.url));
    if (focusedNormal) return focusedNormal;
    if (focused[0]) return focused[0];

    const current = await chrome.tabs.query({ active: true, currentWindow: true });
    if (current[0]) return current[0];

    const allActive = await chrome.tabs.query({ active: true });
    return allActive.find((t) => t.url && !isRestrictedUrl(t.url)) ?? allActive[0] ?? null;
  } catch {
    return null;
  }
}

async function syncActiveBrowserTab(tab?: chrome.tabs.Tab | null, autoLoadIfIdle = true) {
  await ensureHydrated();
  const activeTab = tab ?? (await getActiveTab());
  if (!activeTab?.id) return;

  const url = activeTab.url || '';
  const restricted = isRestrictedUrl(url);
  playback.activeBrowserTab = {
    tabId: activeTab.id,
    url,
    title: activeTab.title || url || 'New Tab',
    isRestricted: restricted,
  };

  const isDifferentUrl = Boolean(url && !restricted && playback.article?.url !== url);
  // Keep user's paused article intact — only auto-load when completely idle or finished
  const isIdle = playback.status === 'idle' || playback.status === 'ended';

  if (autoLoadIfIdle && isDifferentUrl && isIdle && !/\.pdf(\?|#|$)/i.test(url)) {
    const article = await extractTabArticleOnly(activeTab.id);
    if (article && article.blocks.length > 0) {
      await loadArticle(article, activeTab.id, false, 'full');
      return;
    }
  }

  broadcastState();
}

function scheduleTabSync(tab?: chrome.tabs.Tab | null) {
  if (tabSyncTimer !== null) clearTimeout(tabSyncTimer);
  tabSyncTimer = setTimeout(() => {
    tabSyncTimer = null;
    syncActiveBrowserTab(tab, true).catch(() => {});
  }, 300) as unknown as number;
}

function getKokoroVoiceForSentence(s: SentenceBlock): string {
  if (s.speaker === 'quote' || s.speaker === 'hostB') {
    return settings.secondaryVoiceId;
  }
  return settings.primaryVoiceId;
}

function shouldUseKokoroForLang(targetLang: string): boolean {
  if (settings.engineMode !== 'kokoro' || modelStatus.state !== 'ready') {
    return false;
  }
  const normalized = (targetLang || 'en').toLowerCase();
  if (!normalized.startsWith('en') || normalized === 'en-in') {
    return false;
  }
  if (settings.localizedVoicesByLang[targetLang]) {
    return false;
  }
  return true;
}

function refreshActiveVoiceLabel() {
  const s = playback.sentences[playback.currentIndex];
  const targetLang = s?.lang || playback.activeAudioLang || playback.sourceLang || 'en';
  if (shouldUseKokoroForLang(targetLang)) {
    const voiceId = s ? getKokoroVoiceForSentence(s) : settings.primaryVoiceId;
    playback.engineUsed = 'kokoro';
    playback.activeVoiceLabel = getVoiceById(voiceId).name;
  } else {
    const langInfo = getLanguageInfo(targetLang);
    const preferredVoice =
      settings.localizedVoicesByLang[targetLang] ||
      settings.localizedVoicesByLang[getPrimaryLang(targetLang)];
    const chosenVoice = pickBestSystemVoice(systemVoices, langInfo.bcp47, preferredVoice);
    playback.engineUsed = 'instant';
    playback.activeVoiceLabel = chosenVoice?.voiceName || langInfo.nativeName;
  }
}

async function extractTabArticleOnly(tabId: number): Promise<ExtractedArticle | null> {
  const injected = await ensureContentScript(tabId);
  if (!injected) return null;
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(
      tabId,
      { type: 'EXTRACT_PAGE', filters: settings.filters },
      (resp) => {
        if (chrome.runtime.lastError || !resp?.article) {
          resolve(null);
          return;
        }
        resolve(resp.article as ExtractedArticle);
      }
    );
  });
}

function findNextPlayableIndex(fromIndex: number, direction: 1 | -1 = 1): number {
  let i = fromIndex;
  while (i >= 0 && i < playback.sentences.length) {
    const s = playback.sentences[i];
    if ((!s.isSkipped || s.forceInclude) && s.cleanText.trim().length > 0) {
      return i;
    }
    i += direction;
  }
  return -1;
}

function stopInstantWave() {
  if (instantWaveTimer !== null) {
    clearInterval(instantWaveTimer);
    instantWaveTimer = null;
  }
}

function startInstantWave(
  text: string,
  sentenceIndex: number,
  getWordState: () => { hasRealWord: boolean; maxWordIdx: number },
  setEstimatedWord: (idx: number) => void
) {
  stopInstantWave();
  const estDuration = Math.max(1.2, text.split(/\s+/).length / (2.6 * settings.speed));
  const start = Date.now();
  const timings = estimateWordTimings(text, estDuration);

  instantWaveTimer = setInterval(() => {
    if (playback.status !== 'playing' || playback.currentIndex !== sentenceIndex) {
      stopInstantWave();
      return;
    }
    const elapsed = (Date.now() - start) / 1000;
    const t = Date.now() / 190;
    const { hasRealWord, maxWordIdx } = getWordState();

    let wordIndex = maxWordIdx;
    if (!hasRealWord) {
      const est = findActiveWordIndex(timings, elapsed);
      wordIndex = Math.max(maxWordIdx, est);
      setEstimatedWord(wordIndex);
    }

    const amplitudeBands = Array.from({ length: 12 }, (_, i) => {
      const wave = 0.25 + 0.55 * Math.abs(Math.sin(t + i * 0.55)) * Math.abs(Math.cos(t * 0.6 + i * 0.3));
      return Math.max(0.08, Math.min(0.95, wave));
    });
    playback.currentTime = elapsed;
    playback.duration = estDuration;
    playback.wordIndex = wordIndex;
    playback.amplitudeBands = amplitudeBands;

    broadcastTelemetry({
      sentenceIndex,
      wordIndex,
      currentTime: elapsed,
      duration: estDuration,
      amplitudeBands,
    });
  }, 120) as unknown as number;
}

function speakWithLocalizedChromeTTS(sentenceIndex: number, targetLang: string) {
  const s = playback.sentences[sentenceIndex];
  if (!s) return;

  const runId = ++instantRunId;
  let receivedRealWordEvent = false;
  let maxWordIdx = -1;

  chrome.tts.stop();

  const langInfo = getLanguageInfo(targetLang);
  const preferredVoice =
    settings.localizedVoicesByLang[targetLang] ||
    settings.localizedVoicesByLang[getPrimaryLang(targetLang)];

  const chosenVoice = pickBestSystemVoice(systemVoices, langInfo.bcp47, preferredVoice);
  const isSecondary = s.speaker === 'hostB' || s.speaker === 'quote';
  const pitch = isSecondary ? 0.92 : 1.0;

  playback.engineUsed = 'instant';
  playback.status = 'playing';
  playback.buffering = false;
  playback.wordIndex = -1;
  playback.activeVoiceLabel = chosenVoice?.voiceName || langInfo.nativeName;
  broadcastState();
  startInstantWave(
    s.cleanText,
    sentenceIndex,
    () => ({ hasRealWord: receivedRealWordEvent, maxWordIdx }),
    (estIdx) => {
      maxWordIdx = estIdx;
    }
  );

  // Also keep OS MediaSession metadata updated
  if (playback.article) {
    sendToOffscreen({
      type: 'UPDATE_MEDIA_META',
      meta: {
        title: playback.article.title,
        artist: `${playback.article.siteName || playback.article.domain} · ${playback.activeVoiceLabel}`,
        playing: true,
      },
    });
  }

  const speakOpts: chrome.tts.SpeakOptions = {
    rate: Math.max(0.5, Math.min(2.5, settings.speed)),
    pitch,
    lang: chosenVoice?.lang || langInfo.bcp47,
    onEvent: (event) => {
      if (runId !== instantRunId) return;
      if (event.type === 'word' && typeof event.charIndex === 'number') {
        receivedRealWordEvent = true;
        const mapped = charIndexToWordIndex(s.cleanText, event.charIndex);
        const wordIdx = Math.max(maxWordIdx, mapped);
        if (wordIdx !== maxWordIdx) {
          maxWordIdx = wordIdx;
          playback.wordIndex = wordIdx;
          broadcastTelemetry({
            sentenceIndex,
            wordIndex: wordIdx,
            currentTime: playback.currentTime,
            duration: playback.duration,
            amplitudeBands: playback.amplitudeBands,
          });
        }
      } else if (event.type === 'end' || event.type === 'error') {
        stopInstantWave();
        advanceAfterSentence(sentenceIndex);
      }
    },
  };

  if (chosenVoice?.voiceName) {
    speakOpts.voiceName = chosenVoice.voiceName;
  }

  chrome.tts.speak(s.cleanText, speakOpts);
}

async function playAtIndex(index: number) {
  await ensureHydrated();
  const playableIdx = findNextPlayableIndex(index, 1);
  if (playableIdx === -1) {
    handleArticleEnded();
    return;
  }

  playback.currentIndex = playableIdx;
  playback.wordIndex = -1;
  playback.currentTime = 0;
  playback.error = undefined;

  const s = playback.sentences[playableIdx];
  const targetLang = s.lang || playback.activeAudioLang || playback.sourceLang || 'en';
  const useKokoro = shouldUseKokoroForLang(targetLang);

  if (useKokoro) {
    chrome.tts.stop();
    stopInstantWave();
    instantRunId++;
    const voiceId = getKokoroVoiceForSentence(s);
    playback.engineUsed = 'kokoro';
    playback.activeVoiceLabel = getVoiceById(voiceId).name;
    playback.status = 'loading';
    playback.buffering = true;
    broadcastState();

    const lookahead: Array<{ text: string; voice: string }> = [];
    let cursor = playableIdx + 1;
    while (lookahead.length < 2) {
      const nextIdx = findNextPlayableIndex(cursor, 1);
      if (nextIdx === -1) break;
      const nextS = playback.sentences[nextIdx];
      lookahead.push({ text: nextS.cleanText, voice: getKokoroVoiceForSentence(nextS) });
      cursor = nextIdx + 1;
    }

    await sendToOffscreen({
      type: 'PLAY_SENTENCE',
      sentenceIndex: playableIdx,
      text: s.cleanText,
      voice: voiceId,
      speed: settings.speed,
      title: playback.article?.title || 'EchoRead',
      artist: `${playback.article?.siteName || playback.article?.domain || 'Web'} · ${playback.activeVoiceLabel}`,
      autoReloadDtype: modelStatus.cached ? modelStatus.dtype : undefined,
      lookahead,
    });
  } else {
    speakWithLocalizedChromeTTS(playableIdx, targetLang);
  }
}

function advanceAfterSentence(finishedIndex: number) {
  if (playback.status === 'paused' || playback.status === 'idle') return;
  const nextIdx = findNextPlayableIndex(finishedIndex + 1, 1);
  if (nextIdx === -1) {
    handleArticleEnded();
  } else {
    playAtIndex(nextIdx);
  }
}

async function markReadingListRead(url?: string) {
  if (!url || !/^https?:/.test(url)) return;
  try {
    const rl = (chrome as unknown as { readingList?: { updateEntry?: (e: { url: string; hasBeenRead: boolean }) => Promise<void> } }).readingList;
    if (rl?.updateEntry) {
      await rl.updateEntry({ url, hasBeenRead: true });
    }
  } catch {
    // ignore if entry not in Reading List
  }
}

async function handleArticleEnded() {
  stopInstantWave();
  playback.status = 'ended';
  playback.amplitudeBands = Array(12).fill(0.08);
  await markReadingListRead(playback.article?.url);

  // Respect "End of article" sleep timer
  if (playback.sleepTimerMode === 'end') {
    playback.sleepTimerMode = 'off';
    playback.sleepTimerEndsAt = null;
    broadcastState();
    broadcast({ type: 'TOAST', message: 'Sleep timer paused at end of article' });
    notifyUser('EchoRead Sleep Timer', 'Finished article and paused playback.');
    return;
  }

  broadcastState();

  if (settings.autoPlayNextInQueue && playback.article && queue.length > 0) {
    const curIdx = queue.findIndex((q) => q.url === playback.article?.url);
    if (curIdx !== -1) {
      queue[curIdx] = { ...queue[curIdx], completed: true };
      await saveQueue(queue);
      broadcast({ type: 'QUEUE_UPDATED', queue });
      const nextItem = queue.slice(curIdx + 1).find((q) => !q.completed && q.article);
      if (nextItem?.article) {
        await loadArticle(nextItem.article, null, true);
      }
    }
  }
}

async function applyAudioLanguage(targetLangSetting: string, resumePlayback = true) {
  if (!playback.article) return;

  const sourceLang = playback.sourceLang || playback.article.detectedLang || 'en';
  const resolvedTarget = targetLangSetting === 'auto' ? sourceLang : targetLangSetting;

  if (getPrimaryLang(resolvedTarget) === getPrimaryLang(sourceLang)) {
    playback.sentences = baseModeSentences.map((b) => ({ ...b }));
    playback.activeAudioLang = resolvedTarget;
    playback.isTranslated = false;
    playback.translating = false;
    playback.translationProgress = 0;
    refreshActiveVoiceLabel();
    broadcastState();
    if (resumePlayback) {
      await playAtIndex(Math.min(playback.currentIndex, Math.max(0, playback.sentences.length - 1)));
    }
    return;
  }

  playback.translating = true;
  playback.translationProgress = 5;
  broadcastState();

  const res = await runAIInOffscreen(
    'TRANSLATE_SENTENCES',
    { sentences: baseModeSentences, sourceLang, targetLang: resolvedTarget },
    () =>
      translateSentencesOnDevice(baseModeSentences, sourceLang, resolvedTarget, (pct) => {
        playback.translationProgress = pct;
        broadcastState();
      })
  );

  playback.translating = false;
  playback.translationProgress = 0;

  if (res.ok) {
    playback.sentences = res.sentences;
    playback.activeAudioLang = resolvedTarget;
    playback.isTranslated = true;
    refreshActiveVoiceLabel();
    broadcastState();
    broadcast({
      type: 'TOAST',
      message: `Audio translated to ${getLanguageInfo(resolvedTarget).name}`,
    });
  } else {
    playback.activeAudioLang = resolvedTarget;
    playback.isTranslated = false;
    refreshActiveVoiceLabel();
    broadcastState();
    broadcast({ type: 'TOAST', message: res.reason });
  }

  if (resumePlayback) {
    await playAtIndex(Math.min(playback.currentIndex, Math.max(0, playback.sentences.length - 1)));
  }
}

async function loadArticle(
  article: ExtractedArticle,
  tabId: number | null,
  autoPlay = true,
  mode: ListeningMode = 'full'
) {
  await ensureHydrated();
  instantRunId++;
  chrome.tts.stop();
  stopInstantWave();
  await sendToOffscreen({ type: 'STOP' });

  const shadowTarget =
    settings.audioLanguage !== 'auto'
      ? settings.audioLanguage
      : article.detectedLang.startsWith('en')
      ? 'hi'
      : 'en';

  const transcript = await runAIInOffscreen(
    'BUILD_MODE_TRANSCRIPT',
    { article, mode, filters: settings.filters, shadowTargetLang: shadowTarget },
    () => buildModeTranscript(article, mode, settings.filters, shadowTarget)
  );
  baseModeSentences = transcript.sentences.map((s) => ({ ...s }));
  const sourceLang = article.detectedLang || 'en';

  playback = {
    ...INITIAL_PLAYBACK_STATE,
    activeTabId: tabId,
    activeBrowserTab: playback.activeBrowserTab,
    article,
    mode: transcript.mode,
    listeningStyle: 'original',
    rewriting: false,
    aiEngine: transcript.aiEngine,
    sentences: transcript.sentences,
    currentIndex: 0,
    speed: settings.speed,
    primaryVoiceId: settings.primaryVoiceId,
    secondaryVoiceId: settings.secondaryVoiceId,
    sourceLang,
    activeAudioLang: sourceLang,
    isTranslated: false,
    translating: false,
    translationProgress: 0,
    sleepTimerMode: playback.sleepTimerMode,
    sleepTimerEndsAt: playback.sleepTimerEndsAt,
    proofreadNotes: article.proofreadNotes ?? [],
    status: autoPlay ? 'loading' : 'paused',
  };
  refreshActiveVoiceLabel();
  broadcastState();

  if (
    settings.autoTranslateToPreferred &&
    settings.audioLanguage !== 'auto' &&
    getPrimaryLang(settings.audioLanguage) !== getPrimaryLang(sourceLang)
  ) {
    await applyAudioLanguage(settings.audioLanguage, autoPlay);
    return;
  }

  if (autoPlay && transcript.sentences.length > 0) {
    await playAtIndex(0);
  }
}

async function scanActiveTab(autoPlay = true, mode: ListeningMode = 'full'): Promise<{ ok: boolean; article?: ExtractedArticle; error?: string }> {
  await ensureHydrated();
  const tab = await getActiveTab();
  if (!tab?.id || isRestrictedUrl(tab.url)) {
    return {
      ok: false,
      error: 'Chrome blocks extensions on chrome:// and Web Store pages. Open a normal website.',
    };
  }
  if (/\.pdf(\?|#|$)/i.test(tab.url || '')) {
    return {
      ok: false,
      error: 'PDF tab detected — click the PDF icon or drag & drop the PDF into EchoRead!',
    };
  }
  const article = await extractTabArticleOnly(tab.id);
  if (!article) {
    return { ok: false, error: 'Could not extract text from this page' };
  }
  await loadArticle(article, tab.id, autoPlay, mode);
  return { ok: true, article };
}

function pausePlaybackOnly(fadeOut = false) {
  if (playback.status === 'playing' || playback.status === 'loading') {
    playback.status = 'paused';
    playback.amplitudeBands = Array(12).fill(0.08);
    if (playback.engineUsed === 'kokoro') {
      sendToOffscreen({ type: fadeOut ? 'FADE_AND_PAUSE' : 'PAUSE' });
    } else {
      instantRunId++;
      chrome.tts.stop();
      stopInstantWave();
      sendToOffscreen({ type: 'UPDATE_MEDIA_META', meta: { playing: false } });
    }
    broadcastState();
  }
}

function stopPlayback() {
  instantRunId++;
  chrome.tts.stop();
  stopInstantWave();
  sendToOffscreen({ type: 'STOP' });
  const prevTabId = playback.activeTabId;
  playback.status = 'idle';
  playback.wordIndex = -1;
  playback.amplitudeBands = Array(12).fill(0.08);
  broadcastState();
  if (prevTabId !== null) {
    chrome.tabs.sendMessage(prevTabId, { type: 'CLEAR_HIGHLIGHT' }).catch(() => {});
  }
}

function togglePlay() {
  if (!playback.article || playback.sentences.length === 0) {
    scanActiveTab(true);
    return;
  }
  if (playback.status === 'playing' || playback.status === 'loading') {
    pausePlaybackOnly();
  } else {
    if (playback.status === 'ended') {
      playAtIndex(0);
    } else if (playback.engineUsed === 'kokoro' && playback.currentTime > 0.1) {
      playback.status = 'playing';
      sendToOffscreen({ type: 'RESUME' });
      broadcastState();
    } else {
      playAtIndex(playback.currentIndex);
    }
  }
}

async function speakSnippet(text: string, langHint?: string) {
  const targetLang = langHint || playback.activeAudioLang || playback.sourceLang || 'en';
  if (shouldUseKokoroForLang(targetLang)) {
    await sendToOffscreen({
      type: 'PREVIEW_VOICE',
      voiceId: settings.primaryVoiceId,
      text: text.slice(0, 600),
    });
  } else {
    const langInfo = getLanguageInfo(targetLang);
    const voice = pickBestSystemVoice(systemVoices, langInfo.bcp47, settings.localizedVoicesByLang[targetLang]);
    chrome.tts.stop();
    chrome.tts.speak(text.slice(0, 600), {
      voiceName: voice?.voiceName,
      lang: voice?.lang || langInfo.bcp47,
      rate: settings.speed,
    });
  }
}

async function initModel(dtype?: ModelDtype) {
  await ensureHydrated();
  const targetDtype = dtype ?? settings.modelDtype;
  modelStatus = {
    state: 'downloading',
    backend: 'none',
    dtype: targetDtype,
    progress: 2,
    statusText: 'Starting Kokoro-82M setup…',
  };
  broadcastModelStatus();
  await sendToOffscreen({ type: 'INIT_MODEL', dtype: targetDtype });
}

async function importReadingList(): Promise<{ added: number; total: number }> {
  const rl = (chrome as unknown as {
    readingList?: {
      query?: (opts: { hasBeenRead?: boolean }) => Promise<Array<{ url: string; title: string; creationTime?: number }>>;
    };
  }).readingList;

  if (!rl?.query) {
    return { added: 0, total: 0 };
  }

  const entries = await rl.query({ hasBeenRead: false });
  let added = 0;

  for (const entry of entries) {
    if (!entry.url || queue.some((q) => q.url === entry.url)) continue;
    let domain = 'webpage';
    try {
      domain = new URL(entry.url).hostname.replace(/^www\./, '');
    } catch {
      // ignore
    }
    queue.push({
      id: `rl-${Date.now()}-${added}`,
      url: entry.url,
      domain,
      title: entry.title || domain,
      wordCount: 400,
      addedAt: entry.creationTime || Date.now(),
      fromReadingList: true,
    });
    added++;
  }

  if (added > 0) {
    await saveQueue(queue);
    broadcast({ type: 'QUEUE_UPDATED', queue });
  }
  return { added, total: entries.length };
}

async function setSleepTimer(mode: SleepTimerMode) {
  try {
    await chrome.alarms.clear(SLEEP_ALARM_NAME);
  } catch {
    // ignore
  }
  playback.sleepTimerMode = mode;
  playback.sleepTimerEndsAt = null;

  if (mode === '10' || mode === '15' || mode === '30' || mode === '45') {
    const mins = Number(mode);
    playback.sleepTimerEndsAt = Date.now() + mins * 60 * 1000;
    chrome.alarms.create(SLEEP_ALARM_NAME, { delayInMinutes: mins });
    broadcast({ type: 'TOAST', message: `Sleep timer set for ${mins} minutes` });
  } else if (mode === 'end') {
    broadcast({ type: 'TOAST', message: 'Sleep timer: pause at end of article' });
  } else {
    broadcast({ type: 'TOAST', message: 'Sleep timer turned off' });
  }
  broadcastState();
}

async function triggerSnapCapture(): Promise<{ ok: boolean; error?: string }> {
  const tab = await getActiveTab();
  if (!tab?.id || !tab.url || /^(chrome|edge|about|chrome-extension):/.test(tab.url)) {
    return { ok: false, error: 'Open a regular webpage to use Snap & Narrate' };
  }
  const ok = await ensureContentScript(tab.id);
  if (!ok) return { ok: false, error: 'Cannot access this page' };
  chrome.tabs.sendMessage(tab.id, { type: 'START_SNAP_CAPTURE' });
  return { ok: true };
}

// Track active tab switches & page navigations so EchoRead never stays stuck on old content
chrome.tabs?.onActivated?.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    scheduleTabSync(tab);
  } catch {
    // ignore
  }
});

chrome.tabs?.onUpdated?.addListener((tabId, changeInfo, tab) => {
  if (!tab.active) return;
  if (changeInfo.status === 'complete' || changeInfo.url) {
    scheduleTabSync(tab);
  }
});

// Sleep timer alarm listener (survives MV3 service worker suspension)
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== SLEEP_ALARM_NAME) return;
  await ensureHydrated();
  playback.sleepTimerMode = 'off';
  playback.sleepTimerEndsAt = null;
  pausePlaybackOnly(true);
  broadcast({ type: 'TOAST', message: 'Sleep timer paused playback' });
  notifyUser('EchoRead Sleep Timer', 'Audio faded out and paused.');
});

// Install setup
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'echoread-read-selection',
      title: 'Read selection with EchoRead',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: 'echoread-read-page',
      title: 'Read this page with EchoRead',
      contexts: ['page'],
    });
    chrome.contextMenus.create({
      id: 'echoread-queue-page',
      title: 'Add page to EchoRead Queue',
      contexts: ['page'],
    });
  });
});

// Chrome Omnibox (`echo <command>`)
chrome.omnibox?.onInputChanged?.addListener((text, suggest) => {
  const q = text.trim().toLowerCase();
  const suggestions: chrome.omnibox.SuggestResult[] = [
    { content: 'read', description: 'EchoRead: <match>read</match> current webpage aloud' },
    { content: 'brief', description: 'EchoRead: <match>brief</match> — short Audio TL;DR of current page' },
    { content: 'podcast', description: 'EchoRead: <match>podcast</match> — 2-Host discussion of current page' },
    { content: 'digest', description: 'EchoRead: <match>digest</match> — Daily Digest of queued articles' },
    { content: 'snap', description: 'EchoRead: <match>snap</match> — drag & narrate any chart/canvas/image' },
  ];
  if (q && !['read', 'brief', 'podcast', 'digest', 'snap'].includes(q)) {
    suggestions.unshift({
      content: `ask ${text}`,
      description: `EchoRead Q&A: ask "<match>${text}</match>" about current page`,
    });
  }
  suggest(suggestions);
});

chrome.omnibox?.onInputEntered?.addListener(async (text) => {
  await ensureHydrated();
  const cmd = text.trim().toLowerCase();
  const tab = await getActiveTab();
  if (tab?.id) {
    chrome.sidePanel?.open?.({ tabId: tab.id }).catch(() => {});
  }
  if (cmd === 'read' || !cmd) {
    await scanActiveTab(true, 'full');
  } else if (cmd === 'brief') {
    await scanActiveTab(true, 'brief');
  } else if (cmd === 'podcast') {
    await scanActiveTab(true, 'podcast');
  } else if (cmd === 'digest') {
    const digest = buildQueueDigestArticle(queue);
    if (digest) await loadArticle(digest, null, true, 'full');
  } else if (cmd === 'snap') {
    await triggerSnapCapture();
  } else {
    const question = text.replace(/^ask\s+/i, '').trim();
    if (!playback.article) await scanActiveTab(false, 'full');
    if (playback.article && question) {
      pausePlaybackOnly();
      const qa = await runAIInOffscreen(
        'ANSWER_QUESTION',
        { article: playback.article, question },
        () => answerQuestionGrounded(playback.article!, question)
      );
      await speakSnippet(qa.answer, playback.activeAudioLang || playback.sourceLang);
      broadcast({ type: 'QA_ANSWER', qa });
    }
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  await ensureHydrated();
  if (!tab?.id) return;

  if (info.menuItemId === 'echoread-read-selection') {
    await ensureContentScript(tab.id);
    chrome.tabs.sendMessage(
      tab.id,
      { type: 'EXTRACT_SELECTION', filters: settings.filters, selectionText: info.selectionText },
      async (resp) => {
        if (resp?.article) {
          await loadArticle(resp.article, tab.id!, true, 'full');
        }
      }
    );
  } else if (info.menuItemId === 'echoread-read-page') {
    scanActiveTab(true);
  } else if (info.menuItemId === 'echoread-queue-page') {
    const a = await extractTabArticleOnly(tab.id);
    if (a && !queue.some((q) => q.url === a.url)) {
      queue.unshift({
        id: `${Date.now()}`,
        url: a.url,
        domain: a.domain,
        title: a.title,
        wordCount: a.wordCount,
        addedAt: Date.now(),
        article: a,
      });
      await saveQueue(queue);
      broadcast({ type: 'QUEUE_UPDATED', queue });
      broadcast({ type: 'TOAST', message: 'Added to EchoRead Queue' });
    }
  }
});

chrome.commands.onCommand.addListener(async (cmd) => {
  await ensureHydrated();
  if (cmd === 'toggle-play') togglePlay();
  if (cmd === 'next-sentence') {
    const next = findNextPlayableIndex(playback.currentIndex + 1, 1);
    if (next !== -1) playAtIndex(next);
  }
  if (cmd === 'prev-sentence') {
    const prev = findNextPlayableIndex(playback.currentIndex - 1, -1);
    if (prev !== -1) playAtIndex(prev);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg?.type) return false;

  if (msg.type === 'OFFSCREEN_MODEL_PROGRESS') {
    modelStatus = {
      ...modelStatus,
      state: 'downloading',
      progress: msg.progress,
      statusText: msg.statusText,
      dtype: msg.dtype || modelStatus.dtype,
      backend: msg.backend || modelStatus.backend,
      file: msg.file,
    };
    broadcastModelStatus();
    return false;
  }

  if (msg.type === 'OFFSCREEN_MODEL_READY') {
    modelStatus = {
      state: 'ready',
      backend: msg.backend,
      dtype: msg.dtype,
      progress: 100,
      statusText: `Loaded on ${String(msg.backend).toUpperCase()}`,
      cached: true,
    };
    broadcastModelStatus();
    broadcast({ type: 'TOAST', message: `Kokoro AI ready (${String(msg.backend).toUpperCase()})` });
    notifyUser('EchoRead AI Ready', `Kokoro-82M loaded on ${String(msg.backend).toUpperCase()} and cached offline.`);
    return false;
  }

  if (msg.type === 'OFFSCREEN_MODEL_ERROR') {
    modelStatus = {
      ...modelStatus,
      state: 'error',
      error: msg.error,
      statusText: 'Model failed to load',
    };
    broadcastModelStatus();
    return false;
  }

  if (msg.type === 'OFFSCREEN_PLAY_STARTED') {
    if (msg.sentenceIndex === playback.currentIndex) {
      playback.status = 'playing';
      playback.buffering = false;
      playback.duration = msg.duration || 0;
      broadcastState();
    }
    return false;
  }

  if (msg.type === 'OFFSCREEN_TELEMETRY') {
    if (msg.sentenceIndex === playback.currentIndex && playback.status === 'playing') {
      playback.wordIndex = msg.wordIndex;
      playback.currentTime = msg.currentTime;
      playback.duration = msg.duration;
      playback.amplitudeBands = msg.amplitudeBands;
      broadcastTelemetry({
        sentenceIndex: msg.sentenceIndex,
        wordIndex: msg.wordIndex,
        currentTime: msg.currentTime,
        duration: msg.duration,
        amplitudeBands: msg.amplitudeBands,
      });
    }
    return false;
  }

  if (msg.type === 'OFFSCREEN_SENTENCE_ENDED') {
    advanceAfterSentence(msg.sentenceIndex);
    return false;
  }

  if (msg.type === 'OFFSCREEN_PLAY_ERROR') {
    if (msg.sentenceIndex === playback.currentIndex) {
      speakWithLocalizedChromeTTS(msg.sentenceIndex, playback.activeAudioLang || playback.sourceLang || 'en');
    }
    return false;
  }

  if (msg.type === 'OFFSCREEN_MEDIA_ACTION') {
    (async () => {
      await ensureHydrated();
      if (msg.action === 'play' || msg.action === 'pause') togglePlay();
      else if (msg.action === 'nexttrack') {
        const next = findNextPlayableIndex(playback.currentIndex + 1, 1);
        if (next !== -1) await playAtIndex(next);
      } else if (msg.action === 'previoustrack') {
        const prev = findNextPlayableIndex(playback.currentIndex - 1, -1);
        if (prev !== -1) await playAtIndex(prev);
      } else if (msg.action === 'stop') {
        stopPlayback();
      }
    })();
    return false;
  }

  if (msg.type === 'OFFSCREEN_PREVIEW_DONE') {
    broadcast({ type: 'PREVIEW_DONE', error: msg.error });
    return false;
  }

  if (msg.type === 'OFFSCREEN_EXPORT_PROGRESS') {
    playback.exporting = true;
    playback.exportProgress = msg.progress;
    broadcastState();
    return false;
  }

  // Reliable Chrome Downloads API handoff
  if (msg.type === 'OFFSCREEN_EXPORT_BLOB_READY') {
    chrome.downloads.download(
      {
        url: msg.url,
        filename: msg.filename || 'echoread-article.wav',
        saveAs: false,
      },
      (downloadId) => {
        playback.exporting = false;
        playback.exportProgress = 0;
        broadcastState();
        if (chrome.runtime.lastError || !downloadId) {
          broadcast({ type: 'TOAST', message: 'Download failed' });
        } else {
          broadcast({ type: 'TOAST', message: `Saved ${msg.filename}` });
          notifyUser('EchoRead WAV Export Ready', `Downloaded ${msg.filename}`);
        }
      }
    );
    return false;
  }

  if (msg.type === 'OFFSCREEN_EXPORT_DONE') {
    playback.exporting = false;
    playback.exportProgress = 0;
    broadcastState();
    broadcast({
      type: 'TOAST',
      message: msg.ok ? 'WAV audio exported!' : msg.error || 'Export failed',
    });
    return false;
  }

  if (msg.type === 'OFFSCREEN_SNAP_RESULT') {
    (async () => {
      if (!msg.ok || !msg.text) {
        broadcast({ type: 'TOAST', message: msg.error || 'Could not analyze snapped region' });
        return;
      }
      const cleaned = cleanForSpeech(msg.text, settings.filters, 'en');
      const sentences = splitIntoSentences(cleaned).map((s, id) => ({
        id,
        text: s,
        cleanText: s,
        speaker: 'narrator' as const,
      }));
      const article: ExtractedArticle = {
        url: msg.tabUrl || 'snap://visual',
        domain: 'Visual Snap',
        title: `Snap Narration · ${(msg.tabTitle || 'Image').slice(0, 34)}`,
        siteName: 'Gemini Nano Vision',
        wordCount: cleaned.split(/\s+/).filter(Boolean).length,
        detectedLang: 'en',
        sourceType: 'snap',
        snapPreviewUrl: msg.previewUrl,
        blocks: sentences,
        extractedAt: Date.now(),
      };
      await loadArticle(article, null, true, 'full');
    })();
    return false;
  }

  (async () => {
    await ensureHydrated();

    if (msg.type === 'GET_INIT_STATE') {
      await fetchSystemVoices();
      const activeTab = await getActiveTab();
      if (activeTab?.id) {
        playback.activeBrowserTab = {
          tabId: activeTab.id,
          url: activeTab.url || '',
          title: activeTab.title || activeTab.url || 'New Tab',
          isRestricted: isRestrictedUrl(activeTab.url),
        };
      }
      sendResponse({ settings, modelStatus, playback, queue, systemVoices });
      return;
    }

    if (msg.type === 'GET_SYSTEM_VOICES') {
      const voices = await fetchSystemVoices();
      sendResponse({ ok: true, systemVoices: voices });
      return;
    }

    if (msg.type === 'SCAN_AND_LOAD_TAB') {
      const res = await scanActiveTab(msg.autoPlay !== false);
      sendResponse(res);
      return;
    }

    if (msg.type === 'LOAD_EXTRACTED_ARTICLE' && msg.article) {
      const tabId = sender.tab?.id ?? null;
      await loadArticle(msg.article as ExtractedArticle, tabId, msg.autoPlay !== false, 'full');
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'START_REGION_PICKER') {
      const tab = await getActiveTab();
      if (!tab?.id || !tab.url || /^(chrome|edge|about|chrome-extension):/.test(tab.url)) {
        sendResponse({ ok: false, error: 'Open a regular webpage to pick a region' });
        return;
      }
      const injected = await ensureContentScript(tab.id);
      if (!injected) {
        sendResponse({ ok: false, error: 'Cannot access this page' });
        return;
      }
      chrome.tabs.sendMessage(tab.id, { type: 'START_REGION_PICKER', filters: settings.filters });
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'START_SNAP_CAPTURE') {
      const res = await triggerSnapCapture();
      sendResponse(res);
      return;
    }

    if (msg.type === 'SNAP_REGION_CAPTURED' && msg.rect) {
      const tab = sender.tab;
      if (!tab?.windowId) return;
      broadcast({ type: 'TOAST', message: 'Analyzing snapped visual…' });
      try {
        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
        await sendToOffscreen({
          type: 'ANALYZE_SNAP_IMAGE',
          dataUrl,
          rect: msg.rect as SnapRect,
          tabTitle: tab.title,
          tabUrl: tab.url,
        });
      } catch {
        broadcast({ type: 'TOAST', message: 'Could not capture screenshot of this tab' });
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'PROOFREAD_DRAFT') {
      const tab = await getActiveTab();
      if (!tab?.id || !tab.url || /^(chrome|edge|about|chrome-extension):/.test(tab.url)) {
        sendResponse({ ok: false, error: 'Open a webpage with a text box to proofread' });
        return;
      }
      await ensureContentScript(tab.id);
      chrome.tabs.sendMessage(
        tab.id,
        { type: 'EXTRACT_DRAFT', filters: settings.filters },
        async (resp) => {
          if (chrome.runtime.lastError || !resp?.article) {
            sendResponse({ ok: false, error: 'No draft text found. Click inside a compose box first.' });
            return;
          }
          const draft = resp.article as ExtractedArticle;
          const rawDraftText = draft.blocks.map((b) => b.text).join(' ');
          const proof = await runAIInOffscreen(
            'PROOFREAD_DRAFT',
            { text: rawDraftText },
            () => proofreadDraftText(rawDraftText)
          );
          draft.proofreadNotes = proof.suggestions;
          await loadArticle(draft, tab.id!, true, 'full');
          if (proof.suggestions.length > 0) {
            broadcast({
              type: 'TOAST',
              message: `Found ${proof.suggestions.length} writing suggestion(s)`,
            });
          } else {
            broadcast({ type: 'TOAST', message: 'Draft looks clean! No issues found.' });
          }
          sendResponse({ ok: true, suggestions: proof.suggestions });
        }
      );
      return;
    }

    if (msg.type === 'ASK_QUESTION') {
      if (!playback.article) {
        sendResponse({ ok: false, error: 'Load an article first' });
        return;
      }
      if (msg.pausePlayback !== false) pausePlaybackOnly();
      const qa = await runAIInOffscreen(
        'ANSWER_QUESTION',
        { article: playback.article, question: String(msg.question || '') },
        () => answerQuestionGrounded(playback.article!, String(msg.question || ''))
      );
      if (msg.speakAnswer) {
        await speakSnippet(qa.answer, playback.activeAudioLang || playback.sourceLang);
      }
      broadcast({ type: 'QA_ANSWER', qa });
      sendResponse({ ok: true, qa });
      return;
    }

    if (msg.type === 'SPEAK_SNIPPET' && msg.text) {
      pausePlaybackOnly();
      await speakSnippet(String(msg.text), msg.lang);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'CREATE_QUEUE_DIGEST') {
      const digest = buildQueueDigestArticle(queue);
      if (!digest) {
        sendResponse({ ok: false, error: 'Save at least 1 article to your queue first' });
        return;
      }
      await loadArticle(digest, null, true, 'full');
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'IMPORT_READING_LIST') {
      const res = await importReadingList();
      broadcast({
        type: 'TOAST',
        message:
          res.added > 0
            ? `Imported ${res.added} unread article(s) from Reading List`
            : res.total === 0
            ? 'No unread items in Chrome Reading List'
            : 'All Reading List items are already in Queue',
      });
      sendResponse({ ok: true, ...res });
      return;
    }

    if (msg.type === 'SET_SLEEP_TIMER') {
      await setSleepTimer((msg.mode || 'off') as SleepTimerMode);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'SET_LISTENING_STYLE' && playback.article) {
      const style = (msg.style || 'original') as ListeningStyle;
      playback.rewriting = true;
      playback.listeningStyle = style;
      broadcastState();

      const res = await runAIInOffscreen(
        'REWRITE_SENTENCES',
        {
          sentences: baseModeSentences,
          style,
          lang: playback.activeAudioLang || playback.sourceLang,
        },
        () =>
          rewriteSentences(
            baseModeSentences,
            style,
            playback.activeAudioLang || playback.sourceLang
          )
      );
      playback.rewriting = false;
      playback.sentences = res.sentences;
      broadcastState();
      if (style !== 'original') {
        broadcast({
          type: 'TOAST',
          message:
            res.engine === 'chrome-rewriter'
              ? `Style: ${style} (Chrome Rewriter AI)`
              : `Style: ${style} applied`,
        });
      }
      if (playback.status === 'playing' || playback.status === 'loading') {
        await playAtIndex(Math.min(playback.currentIndex, Math.max(0, playback.sentences.length - 1)));
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'TOGGLE_PLAY') {
      togglePlay();
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'STOP') {
      stopPlayback();
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'NEXT_SENTENCE') {
      const next = findNextPlayableIndex(playback.currentIndex + 1, 1);
      if (next !== -1) await playAtIndex(next);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'PREV_SENTENCE') {
      const prev = findNextPlayableIndex(playback.currentIndex - 1, -1);
      if (prev !== -1) await playAtIndex(prev);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'JUMP_TO_SENTENCE') {
      await playAtIndex(msg.index);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'JUMP_TO_DOM_BLOCK') {
      const idx = playback.sentences.findIndex((s) => s.domBlockId === msg.domBlockId);
      if (idx !== -1) await playAtIndex(idx);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'FORCE_INCLUDE_BLOCK') {
      const target = playback.sentences[msg.index];
      if (target) {
        target.forceInclude = true;
        await playAtIndex(msg.index);
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'SET_MODE' && playback.article) {
      const baseActiveCount = playback.article.blocks.filter((b) => !b.isSkipped || b.forceInclude).length;
      const shadowTarget =
        settings.audioLanguage !== 'auto'
          ? settings.audioLanguage
          : playback.article.detectedLang.startsWith('en')
          ? 'hi'
          : 'en';
      const transcript = await runAIInOffscreen(
        'BUILD_MODE_TRANSCRIPT',
        {
          article: playback.article,
          mode: msg.mode as ListeningMode,
          filters: settings.filters,
          shadowTargetLang: shadowTarget,
        },
        () =>
          buildModeTranscript(
            playback.article!,
            msg.mode as ListeningMode,
            settings.filters,
            shadowTarget
          )
      );
      baseModeSentences = transcript.sentences.map((s) => ({ ...s }));
      playback.mode = transcript.mode;
      playback.listeningStyle = 'original';
      playback.aiEngine = transcript.aiEngine;
      playback.sentences = transcript.sentences;
      playback.isTranslated = msg.mode === 'shadow' && transcript.sentences.length > baseActiveCount;
      playback.activeAudioLang = playback.sourceLang;
      playback.currentIndex = 0;
      refreshActiveVoiceLabel();
      broadcastState();

      if (msg.mode === 'shadow' && transcript.sentences.length <= baseActiveCount) {
        broadcast({
          type: 'TOAST',
          message: 'Enable Chrome Translator (chrome://flags/#translation-api) for bilingual Shadow lines.',
        });
      }

      if (playback.status === 'playing' || playback.status === 'loading') {
        await playAtIndex(0);
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'SET_AUDIO_LANGUAGE') {
      const wasActive = playback.status === 'playing' || playback.status === 'loading';
      await applyAudioLanguage(String(msg.targetLang || 'auto'), wasActive);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'SET_SPEED') {
      const speedChanged = Math.abs(settings.speed - msg.speed) > 0.01;
      settings.speed = msg.speed;
      playback.speed = msg.speed;
      await saveSettings(settings);
      await sendToOffscreen({ type: 'SET_SPEED', speed: msg.speed });
      broadcast({ type: 'SETTINGS_UPDATED', settings });
      broadcastState();
      if (speedChanged && playback.status === 'playing' && playback.engineUsed === 'instant') {
        await playAtIndex(playback.currentIndex);
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'UPDATE_SETTINGS') {
      const patch = msg.patch as Partial<UserSettings>;
      const prevSpeed = settings.speed;
      const voiceOrEngineChanged =
        (patch.primaryVoiceId !== undefined && patch.primaryVoiceId !== settings.primaryVoiceId) ||
        (patch.secondaryVoiceId !== undefined && patch.secondaryVoiceId !== settings.secondaryVoiceId) ||
        (patch.engineMode !== undefined && patch.engineMode !== settings.engineMode) ||
        patch.localizedVoicesByLang !== undefined;

      settings = {
        ...settings,
        ...patch,
        filters: patch.filters ? { ...settings.filters, ...patch.filters } : settings.filters,
        localizedVoicesByLang: patch.localizedVoicesByLang
          ? { ...settings.localizedVoicesByLang, ...patch.localizedVoicesByLang }
          : settings.localizedVoicesByLang,
      };
      playback.speed = settings.speed;
      playback.primaryVoiceId = settings.primaryVoiceId;
      playback.secondaryVoiceId = settings.secondaryVoiceId;

      if (patch.filters) {
        playback.sentences = playback.sentences.map((s) => {
          if (s.skipReason === 'Code block' && !s.forceInclude) {
            return { ...s, isSkipped: settings.filters.skipCodeBlocks };
          }
          if (s.skipReason === 'Image caption' && !s.forceInclude) {
            return { ...s, isSkipped: settings.filters.skipCaptions };
          }
          return s;
        });
      }

      refreshActiveVoiceLabel();
      await saveSettings(settings);
      await sendToOffscreen({ type: 'SET_SPEED', speed: settings.speed });
      broadcast({ type: 'SETTINGS_UPDATED', settings });
      broadcastState();

      const speedChanged = Math.abs(settings.speed - prevSpeed) > 0.01;
      if (
        playback.status === 'playing' &&
        (voiceOrEngineChanged || (speedChanged && playback.engineUsed === 'instant'))
      ) {
        await playAtIndex(playback.currentIndex);
      }
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'INIT_MODEL') {
      await initModel(msg.dtype);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'PREVIEW_VOICE') {
      pausePlaybackOnly();
      const voice = getVoiceById(msg.voiceId);
      if (modelStatus.state === 'ready') {
        await sendToOffscreen({ type: 'PREVIEW_VOICE', voiceId: voice.id, text: voice.sampleText });
        sendResponse({ ok: true });
      } else {
        chrome.tts.stop();
        chrome.tts.speak(voice.sampleText, {
          lang: voice.langCode,
          pitch: voice.gender === 'Male' ? 0.94 : 1.05,
          onEvent: (e) => {
            if (e.type === 'end' || e.type === 'error') {
              broadcast({ type: 'PREVIEW_DONE' });
            }
          },
        });
        sendResponse({ ok: true });
      }
      return;
    }

    if (msg.type === 'PREVIEW_SYSTEM_VOICE') {
      pausePlaybackOnly();
      const { voiceName, lang } = msg as { voiceName: string; lang: string };
      const langInfo = getLanguageInfo(lang);
      chrome.tts.stop();
      chrome.tts.speak(langInfo.sampleText, {
        voiceName,
        lang,
        rate: settings.speed,
        onEvent: (e) => {
          if (e.type === 'end' || e.type === 'error') {
            broadcast({ type: 'PREVIEW_DONE' });
          }
        },
      });
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'ADD_CURRENT_TAB_TO_QUEUE') {
      const tab = await getActiveTab();
      let article: ExtractedArticle | null = null;

      if (tab?.id && tab.url && !/^(chrome|edge|about|chrome-extension):/.test(tab.url)) {
        if (playback.article && playback.article.url === tab.url) {
          article = playback.article;
        } else {
          article = await extractTabArticleOnly(tab.id);
        }
      } else {
        article = playback.article;
      }

      if (!article) {
        sendResponse({ ok: false, error: 'Could not capture active tab' });
        return;
      }
      if (queue.some((q) => q.url === article!.url)) {
        sendResponse({ ok: true, alreadyQueued: true });
        return;
      }
      queue.unshift({
        id: `${Date.now()}`,
        url: article.url,
        domain: article.domain,
        title: article.title,
        wordCount: article.wordCount,
        addedAt: Date.now(),
        article,
      });
      await saveQueue(queue);
      broadcast({ type: 'QUEUE_UPDATED', queue });
      sendResponse({ ok: true, title: article.title });
      return;
    }

    if (msg.type === 'PLAY_QUEUE_ITEM') {
      const item = queue.find((q) => q.id === msg.id);
      if (item?.article) {
        await loadArticle(item.article, null, true, 'full');
        sendResponse({ ok: true });
      } else if (item?.url && /^https?:/.test(item.url)) {
        // Open Reading List / synced URL in a new tab to read
        await chrome.tabs.create({ url: item.url, active: true });
        broadcast({ type: 'TOAST', message: 'Opened article — click Scan to listen' });
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false, error: 'Article unavailable offline' });
      }
      return;
    }

    if (msg.type === 'REMOVE_QUEUE_ITEM') {
      queue = queue.filter((q) => q.id !== msg.id);
      await saveQueue(queue);
      broadcast({ type: 'QUEUE_UPDATED', queue });
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'EXPORT_WAV') {
      if (!playback.article || playback.sentences.length === 0) {
        sendResponse({ ok: false, error: 'Scan a page first' });
        return;
      }
      if (!shouldUseKokoroForLang(playback.activeAudioLang || playback.sourceLang)) {
        sendResponse({
          ok: false,
          error: 'WAV export currently uses Kokoro-82M (English). Download it in Voices to export.',
        });
        return;
      }
      const segments = playback.sentences
        .filter((s) => (!s.isSkipped || s.forceInclude) && s.cleanText.trim().length > 0)
        .map((s) => ({
          text: s.cleanText,
          voice: getKokoroVoiceForSentence(s),
          isHeading: s.isHeading,
        }));
      playback.exporting = true;
      playback.exportProgress = 0;
      broadcastState();
      await sendToOffscreen({
        type: 'EXPORT_WAV',
        title: `${playback.article.title}-${playback.mode}`,
        segments,
      });
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === 'OPEN_SIDEPANEL') {
      const tabId = sender.tab?.id;
      const windowId = sender.tab?.windowId;
      try {
        if (tabId) {
          await chrome.sidePanel?.open?.({ tabId });
        } else if (windowId) {
          await chrome.sidePanel?.open?.({ windowId });
        }
      } catch {
        try {
          if (windowId) await chrome.sidePanel?.open?.({ windowId });
        } catch {
          // ignore
        }
      }
      sendResponse({ ok: true });
      return;
    }

    sendResponse({ ok: false });
  })();

  return true;
});
