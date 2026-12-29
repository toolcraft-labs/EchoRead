import { buildModeTranscript } from '../shared/aiModes';
import { narrateImageWithMultimodalAI, proofreadDraftText, rewriteSentences } from '../shared/chromeAI';
import { translateSentencesOnDevice } from '../shared/languages';
import { answerQuestionGrounded } from '../shared/qaEngine';
import { estimateWordTimings, findActiveWordIndex } from '../shared/textCleaner';
import { concatenateAudioChunks, encodeWavBlob, safeFileName } from '../shared/wavEncoder';
import type { ModelDtype, SnapRect } from '../shared/types';

interface SynthResult {
  pcm: Float32Array;
  sampleRate: number;
  duration: number;
}

interface SynthJob {
  resolve: (res: SynthResult) => void;
  reject: (err: Error) => void;
}

interface CachedChunk {
  key: string;
  pcm: Float32Array;
  sampleRate: number;
  duration: number;
  blobUrl: string;
}

let worker: Worker | null = null;
let modelReady = false;
let modelInitPromise: Promise<boolean> | null = null;
let modelInitWaiters: Array<(ok: boolean) => void> = [];
let jobCounter = 1;
const pendingJobs = new Map<number, SynthJob>();
const cache = new Map<string, CachedChunk>();

const audioEl = new Audio();
audioEl.preload = 'auto';
(audioEl as any).preservesPitch = true;

let audioCtx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let freqData: Uint8Array | null = null;
let activeSessionId = 0;
let currentText = '';
let currentDuration = 0;
let currentSpeed = 1.0;
let currentSentenceIndex = 0;
let telemetryTimer: number | null = null;
let fadeTimer: number | null = null;
let exportCancelled = false;

// Register OS Media Session handlers (AirPods, MacBook/Windows media keys, Lock Screen)
function setupMediaSessionHandlers() {
  if (!('mediaSession' in navigator)) return;
  const actions: Array<[MediaSessionAction, string]> = [
    ['play', 'play'],
    ['pause', 'pause'],
    ['previoustrack', 'previoustrack'],
    ['nexttrack', 'nexttrack'],
    ['stop', 'stop'],
  ];
  for (const [action, name] of actions) {
    try {
      navigator.mediaSession.setActionHandler(action, () => {
        chrome.runtime.sendMessage({ type: 'OFFSCREEN_MEDIA_ACTION', action: name });
      });
    } catch {
      // ignore unsupported action
    }
  }
}

setupMediaSessionHandlers();

function updateMediaSession(meta?: { title?: string; artist?: string; playing?: boolean }) {
  if (!('mediaSession' in navigator) || !meta) return;
  try {
    if (meta.title) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: meta.title,
        artist: meta.artist || 'EchoRead AI',
        album: 'EchoRead Studio',
        artwork: [
          {
            src: chrome.runtime.getURL('icons/icon128.png'),
            sizes: '128x128',
            type: 'image/png',
          },
        ],
      });
    }
    if (typeof meta.playing === 'boolean') {
      navigator.mediaSession.playbackState = meta.playing ? 'playing' : 'paused';
    }
  } catch {
    // ignore
  }
}

function ensureAudioGraph() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return;
  }
  audioCtx = new AudioContext();
  const source = audioCtx.createMediaElementSource(audioEl);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 64;
  analyser.smoothingTimeConstant = 0.72;
  source.connect(analyser);
  analyser.connect(audioCtx.destination);
  freqData = new Uint8Array(analyser.frequencyBinCount);
}

function getAmplitudeBands(): number[] {
  if (!analyser || !freqData || audioEl.paused) {
    return Array(12).fill(0.08);
  }
  analyser.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>);
  const out: number[] = [];
  const step = Math.max(1, Math.floor(freqData.length / 12));
  for (let i = 0; i < 12; i++) {
    const val = (freqData[Math.min(freqData.length - 1, i * step)] ?? 0) / 255;
    out.push(Math.max(0.08, Math.min(1, val * 1.15)));
  }
  return out;
}

function startTelemetry() {
  stopTelemetry();
  telemetryTimer = window.setInterval(() => {
    if (audioEl.paused || audioEl.ended) return;
    const duration = audioEl.duration || currentDuration || 1;
    const cur = audioEl.currentTime || 0;
    const timings = estimateWordTimings(currentText, duration);
    const wordIndex = findActiveWordIndex(timings, cur);

    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_TELEMETRY',
      sentenceIndex: currentSentenceIndex,
      wordIndex,
      currentTime: cur,
      duration,
      amplitudeBands: getAmplitudeBands(),
    });
  }, 85);
}

function stopTelemetry() {
  if (telemetryTimer !== null) {
    clearInterval(telemetryTimer);
    telemetryTimer = null;
  }
}

function cancelFade() {
  if (fadeTimer !== null) {
    clearInterval(fadeTimer);
    fadeTimer = null;
  }
  audioEl.volume = 1.0;
}

function fadeOutAndPause() {
  cancelFade();
  if (audioEl.paused) {
    stopTelemetry();
    updateMediaSession({ playing: false });
    return;
  }
  const steps = 12;
  let count = 0;
  fadeTimer = window.setInterval(() => {
    count++;
    const nextVol = Math.max(0, 1 - count / steps);
    audioEl.volume = nextVol;
    if (count >= steps) {
      cancelFade();
      audioEl.pause();
      audioEl.volume = 1.0;
      stopTelemetry();
      updateMediaSession({ playing: false });
    }
  }, 100);
}

function ensureWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(chrome.runtime.getURL('tts-worker.js'), { type: 'module' });
  worker.onmessage = (event: MessageEvent) => {
    const msg = event.data;
    if (!msg?.type) return;

    if (msg.type === 'MODEL_PROGRESS') {
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_MODEL_PROGRESS',
        statusText: msg.statusText,
        progress: msg.progress,
        dtype: msg.dtype,
        backend: msg.backend,
        file: msg.file,
      });
    } else if (msg.type === 'MODEL_READY') {
      modelReady = true;
      const waiters = modelInitWaiters.splice(0);
      modelInitPromise = null;
      waiters.forEach((fn) => fn(true));
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_MODEL_READY',
        backend: msg.backend,
        dtype: msg.dtype,
      });
    } else if (msg.type === 'MODEL_ERROR') {
      modelReady = false;
      const waiters = modelInitWaiters.splice(0);
      modelInitPromise = null;
      waiters.forEach((fn) => fn(false));
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_MODEL_ERROR',
        error: msg.error,
      });
    } else if (msg.type === 'SYNTH_DONE') {
      const job = pendingJobs.get(msg.id);
      if (job) {
        pendingJobs.delete(msg.id);
        job.resolve({
          pcm: new Float32Array(msg.pcm),
          sampleRate: msg.sampleRate,
          duration: msg.duration,
        });
      }
    } else if (msg.type === 'SYNTH_ERROR') {
      const job = pendingJobs.get(msg.id);
      if (job) {
        pendingJobs.delete(msg.id);
        job.reject(new Error(msg.error || 'Synthesis failed'));
      }
    }
  };
  return worker;
}

function makeCacheKey(text: string, voice: string): string {
  return `${voice}::${text}`;
}

async function synthesize(text: string, voice: string): Promise<CachedChunk> {
  const key = makeCacheKey(text, voice);
  const existing = cache.get(key);
  if (existing) return existing;

  const w = ensureWorker();
  const id = jobCounter++;
  const result = await new Promise<SynthResult>((resolve, reject) => {
    pendingJobs.set(id, { resolve, reject });
    w.postMessage({ type: 'SYNTHESIZE', id, text, voice, speed: 1.0 });
  });

  const blobUrl = URL.createObjectURL(encodeWavBlob(result.pcm, result.sampleRate));
  const chunk: CachedChunk = {
    key,
    pcm: result.pcm,
    sampleRate: result.sampleRate,
    duration: result.duration,
    blobUrl,
  };

  if (cache.size > 48) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) {
      const old = cache.get(oldestKey);
      if (old) URL.revokeObjectURL(old.blobUrl);
      cache.delete(oldestKey);
    }
  }
  cache.set(key, chunk);
  return chunk;
}

function prebuffer(items: Array<{ text: string; voice: string }> | undefined) {
  if (!modelReady || !items?.length) return;
  for (const item of items.slice(0, 2)) {
    const key = makeCacheKey(item.text, item.voice);
    if (!cache.has(key)) {
      synthesize(item.text, item.voice).catch(() => {});
    }
  }
}

function ensureModelInitialized(dtype: ModelDtype): Promise<boolean> {
  if (modelReady) return Promise.resolve(true);
  if (modelInitPromise) return modelInitPromise;

  const w = ensureWorker();
  modelInitPromise = new Promise<boolean>((resolve) => {
    modelInitWaiters.push(resolve);
    w.postMessage({
      type: 'INIT_MODEL',
      wasmBaseUrl: chrome.runtime.getURL('wasm/'),
      dtype,
      preferWebGPU: true,
    });
  });
  return modelInitPromise;
}

async function playSentence(msg: {
  sentenceIndex: number;
  text: string;
  voice: string;
  speed: number;
  title?: string;
  artist?: string;
  autoReloadDtype?: ModelDtype;
  lookahead?: Array<{ text: string; voice: string }>;
}) {
  const sessionId = ++activeSessionId;
  cancelFade();
  stopTelemetry();
  audioEl.pause();

  currentSentenceIndex = msg.sentenceIndex;
  currentText = msg.text;
  currentSpeed = msg.speed || 1.0;

  if (!modelReady && msg.autoReloadDtype) {
    // Re-hydrate Kokoro transparently from browser Cache Storage after offscreen idle close
    await ensureModelInitialized(msg.autoReloadDtype);
    if (sessionId !== activeSessionId) return;
  }

  if (!modelReady) {
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_PLAY_ERROR',
      sentenceIndex: msg.sentenceIndex,
      error: 'Kokoro model not ready',
    });
    return;
  }

  try {
    const chunk = await synthesize(msg.text, msg.voice);
    if (sessionId !== activeSessionId) return;

    currentDuration = chunk.duration;
    ensureAudioGraph();
    audioEl.src = chunk.blobUrl;
    audioEl.volume = 1.0;
    audioEl.playbackRate = currentSpeed;
    (audioEl as any).preservesPitch = true;

    audioEl.onended = () => {
      if (sessionId !== activeSessionId) return;
      stopTelemetry();
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_SENTENCE_ENDED',
        sentenceIndex: msg.sentenceIndex,
      });
    };

    audioEl.onerror = () => {
      if (sessionId !== activeSessionId) return;
      stopTelemetry();
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_PLAY_ERROR',
        sentenceIndex: msg.sentenceIndex,
        error: 'Audio playback error',
      });
    };

    await audioEl.play();
    updateMediaSession({ title: msg.title, artist: msg.artist, playing: true });
    startTelemetry();
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_PLAY_STARTED',
      sentenceIndex: msg.sentenceIndex,
      duration: chunk.duration,
    });

    prebuffer(msg.lookahead);
  } catch (err) {
    if (sessionId !== activeSessionId) return;
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_PLAY_ERROR',
      sentenceIndex: msg.sentenceIndex,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function exportArticleWav(msg: {
  title: string;
  segments: Array<{ text: string; voice: string; isHeading?: boolean }>;
}) {
  if (!modelReady) {
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_EXPORT_DONE',
      ok: false,
      error: 'Please download the Kokoro AI model first in the Voices tab.',
    });
    return;
  }

  exportCancelled = false;
  const chunks: Float32Array[] = [];
  const gaps: number[] = [];
  let sampleRate = 24000;

  try {
    const total = msg.segments.length;
    for (let i = 0; i < total; i++) {
      if (exportCancelled) {
        chrome.runtime.sendMessage({ type: 'OFFSCREEN_EXPORT_DONE', ok: false, error: 'Cancelled' });
        return;
      }
      const seg = msg.segments[i];
      const res = await synthesize(seg.text, seg.voice);
      chunks.push(res.pcm);
      gaps.push(seg.isHeading ? 420 : 220);
      sampleRate = res.sampleRate;
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_EXPORT_PROGRESS',
        progress: Math.round(((i + 1) / total) * 100),
      });
    }

    const merged = concatenateAudioChunks(chunks, gaps, sampleRate);
    const wavBlob = encodeWavBlob(merged, sampleRate);
    const url = URL.createObjectURL(wavBlob);
    const filename = safeFileName(msg.title);

    // Hand off Blob URL to background service worker for reliable chrome.downloads API!
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_EXPORT_BLOB_READY',
      url,
      filename,
    });

    setTimeout(() => URL.revokeObjectURL(url), 90000);
  } catch (err) {
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_EXPORT_DONE',
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function previewVoice(msg: { voiceId: string; text: string }) {
  try {
    const chunk = await synthesize(msg.text, msg.voiceId);
    ensureAudioGraph();
    activeSessionId++;
    cancelFade();
    stopTelemetry();
    audioEl.pause();
    audioEl.src = chunk.blobUrl;
    audioEl.playbackRate = 1.0;
    audioEl.onended = () => {
      chrome.runtime.sendMessage({ type: 'OFFSCREEN_PREVIEW_DONE' });
    };
    await audioEl.play();
  } catch (err) {
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_PREVIEW_DONE',
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function analyzeSnapImage(msg: { dataUrl: string; rect: SnapRect; tabTitle?: string; tabUrl?: string }) {
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load captured tab image'));
      img.src = msg.dataUrl;
    });

    const dpr = msg.rect.dpr || 1;
    const sx = Math.max(0, Math.round(msg.rect.x * dpr));
    const sy = Math.max(0, Math.round(msg.rect.y * dpr));
    const sw = Math.max(1, Math.min(img.width - sx, Math.round(msg.rect.width * dpr)));
    const sh = Math.max(1, Math.min(img.height - sy, Math.round(msg.rect.height * dpr)));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not encode cropped screenshot');

    // Compact preview thumbnail for Side Panel
    const thumbScale = Math.min(1, 320 / sw);
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = Math.max(1, Math.round(sw * thumbScale));
    thumbCanvas.height = Math.max(1, Math.round(sh * thumbScale));
    thumbCanvas.getContext('2d')?.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const previewUrl = thumbCanvas.toDataURL('image/jpeg', 0.8);

    const aiRes = await narrateImageWithMultimodalAI(blob);
    if (aiRes.ok) {
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_SNAP_RESULT',
        ok: true,
        text: aiRes.text,
        previewUrl,
        tabTitle: msg.tabTitle,
        tabUrl: msg.tabUrl,
      });
    } else {
      chrome.runtime.sendMessage({
        type: 'OFFSCREEN_SNAP_RESULT',
        ok: false,
        error: aiRes.reason,
        previewUrl,
      });
    }
  } catch (err) {
    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_SNAP_RESULT',
      ok: false,
      error: err instanceof Error ? err.message : 'Snap analysis failed',
    });
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== 'offscreen') return false;

  // Window-context Chrome Built-in AI RPC bridge (Gemini Nano APIs aren't available in MV3 service workers)
  if (msg.type === 'AI_RPC') {
    (async () => {
      try {
        if (msg.task === 'BUILD_MODE_TRANSCRIPT') {
          const result = await buildModeTranscript(
            msg.article,
            msg.mode,
            msg.filters,
            msg.shadowTargetLang
          );
          sendResponse({ ok: true, result });
        } else if (msg.task === 'TRANSLATE_SENTENCES') {
          const result = await translateSentencesOnDevice(
            msg.sentences,
            msg.sourceLang,
            msg.targetLang
          );
          sendResponse({ ok: true, result });
        } else if (msg.task === 'REWRITE_SENTENCES') {
          const result = await rewriteSentences(msg.sentences, msg.style, msg.lang);
          sendResponse({ ok: true, result });
        } else if (msg.task === 'PROOFREAD_DRAFT') {
          const result = await proofreadDraftText(msg.text);
          sendResponse({ ok: true, result });
        } else if (msg.task === 'ANSWER_QUESTION') {
          const result = await answerQuestionGrounded(msg.article, msg.question);
          sendResponse({ ok: true, result });
        } else {
          sendResponse({ ok: false, error: 'Unknown AI RPC task' });
        }
      } catch (err) {
        sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) });
      }
    })();
    return true;
  }

  if (msg.type === 'INIT_MODEL') {
    modelReady = false;
    modelInitPromise = null;
    ensureModelInitialized((msg.dtype || 'q8') as ModelDtype);
    return false;
  } else if (msg.type === 'PLAY_SENTENCE') {
    playSentence(msg);
  } else if (msg.type === 'PAUSE') {
    cancelFade();
    audioEl.pause();
    stopTelemetry();
    updateMediaSession({ playing: false });
  } else if (msg.type === 'FADE_AND_PAUSE') {
    fadeOutAndPause();
  } else if (msg.type === 'RESUME') {
    cancelFade();
    ensureAudioGraph();
    audioEl.playbackRate = currentSpeed;
    audioEl.play().then(() => {
      updateMediaSession({ playing: true });
      startTelemetry();
    }).catch(() => {});
  } else if (msg.type === 'STOP') {
    activeSessionId++;
    cancelFade();
    stopTelemetry();
    audioEl.pause();
    audioEl.currentTime = 0;
    exportCancelled = true;
    updateMediaSession({ playing: false });
  } else if (msg.type === 'UPDATE_MEDIA_META') {
    updateMediaSession(msg.meta);
  } else if (msg.type === 'SET_SPEED') {
    currentSpeed = msg.speed || 1.0;
    audioEl.playbackRate = currentSpeed;
    (audioEl as any).preservesPitch = true;
  } else if (msg.type === 'PREVIEW_VOICE') {
    previewVoice(msg);
  } else if (msg.type === 'EXPORT_WAV') {
    exportArticleWav(msg);
  } else if (msg.type === 'ANALYZE_SNAP_IMAGE') {
    analyzeSnapImage(msg);
  }
  return false;
});
