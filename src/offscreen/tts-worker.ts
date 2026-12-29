import { KokoroTTS, env as kokoroEnv } from 'kokoro-js';
import { env as hfEnv } from '@huggingface/transformers';
import type { ModelBackend, ModelDtype } from '../shared/types';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let tts: KokoroTTS | null = null;
let loadedDtype: ModelDtype | null = null;
let loadedBackend: ModelBackend = 'none';
let initPromise: Promise<void> | null = null;

async function detectWebGPU(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !('gpu' in navigator)) return false;
    const gpu = (navigator as unknown as { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
    if (!gpu?.requestAdapter) return false;
    const adapter = await Promise.race([
      gpu.requestAdapter(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
    ]);
    return Boolean(adapter);
  } catch {
    return false;
  }
}

function configureEnv(wasmBaseUrl: string) {
  hfEnv.allowLocalModels = false;
  hfEnv.useBrowserCache = true;
  if (hfEnv.backends?.onnx?.wasm) {
    hfEnv.backends.onnx.wasm.wasmPaths = wasmBaseUrl;
    hfEnv.backends.onnx.wasm.numThreads = 1; // safe without COOP/COEP headers
    hfEnv.backends.onnx.wasm.proxy = false;
  }
  kokoroEnv.wasmPaths = wasmBaseUrl;
}

function postProgress(
  statusText: string,
  progress: number,
  dtype: ModelDtype,
  backend: ModelBackend,
  file?: string
) {
  self.postMessage({
    type: 'MODEL_PROGRESS',
    statusText,
    progress: Math.max(0, Math.min(100, Math.round(progress))),
    dtype,
    backend,
    file,
  });
}

async function initModel(wasmBaseUrl: string, dtype: ModelDtype, preferWebGPU: boolean) {
  if (tts && loadedDtype === dtype) {
    self.postMessage({
      type: 'MODEL_READY',
      backend: loadedBackend,
      dtype: loadedDtype,
    });
    return;
  }

  configureEnv(wasmBaseUrl);

  const fileProgress = new Map<string, { loaded: number; total: number }>();
  const onProgress = (info: any) => {
    if (!info) return;
    const fileName = info.file || 'model';
    if (info.status === 'progress' && typeof info.progress === 'number') {
      if (info.total && info.loaded !== undefined) {
        fileProgress.set(fileName, { loaded: info.loaded, total: info.total });
        let loaded = 0;
        let total = 0;
        for (const v of fileProgress.values()) {
          loaded += v.loaded;
          total += v.total;
        }
        const pct = total > 0 ? (loaded / total) * 100 : info.progress;
        postProgress(`Downloading ${fileName.split('/').pop()}`, pct, dtype, loadedBackend, fileName);
      } else {
        postProgress(`Downloading ${fileName.split('/').pop()}`, info.progress, dtype, loadedBackend, fileName);
      }
    } else if (info.status === 'initiate') {
      postProgress(`Preparing ${fileName.split('/').pop()}…`, 5, dtype, loadedBackend, fileName);
    } else if (info.status === 'done') {
      postProgress(`Cached ${fileName.split('/').pop()}`, 95, dtype, loadedBackend, fileName);
    }
  };

  const canWebGPU = preferWebGPU ? await detectWebGPU() : false;
  const backendsToTry: Array<'webgpu' | 'wasm'> = canWebGPU ? ['webgpu', 'wasm'] : ['wasm'];
  let lastError: unknown = null;

  for (const backend of backendsToTry) {
    const dtypesToTry: Array<'q8' | 'q4' | 'q4f16'> =
      backend === 'webgpu' && dtype === 'q8' ? ['q8', 'q4f16'] : [dtype];

    for (const candidateDtype of dtypesToTry) {
      try {
        loadedBackend = backend;
        postProgress(
          `Initializing Kokoro-82M (${backend.toUpperCase()} · ${candidateDtype})…`,
          2,
          dtype,
          backend
        );
        const instance = await KokoroTTS.from_pretrained(MODEL_ID, {
          dtype: candidateDtype,
          device: backend,
          progress_callback: onProgress,
        });
        tts = instance;
        loadedDtype = dtype;
        loadedBackend = backend;
        self.postMessage({
          type: 'MODEL_READY',
          backend,
          dtype,
        });
        return;
      } catch (err) {
        lastError = err;
        console.warn(`[EchoRead worker] ${backend}/${candidateDtype} init failed:`, err);
      }
    }
  }

  loadedBackend = 'none';
  self.postMessage({
    type: 'MODEL_ERROR',
    error: lastError instanceof Error ? lastError.message : String(lastError || 'Failed to load Kokoro-82M model'),
  });
}

self.onmessage = async (event: MessageEvent) => {
  const msg = event.data;
  if (!msg?.type) return;

  if (msg.type === 'INIT_MODEL') {
    if (initPromise) return;
    initPromise = initModel(msg.wasmBaseUrl, msg.dtype || 'q8', msg.preferWebGPU !== false).finally(() => {
      initPromise = null;
    });
    return;
  }

  if (msg.type === 'SYNTHESIZE') {
    const { id, text, voice, speed } = msg;
    if (!tts) {
      self.postMessage({ type: 'SYNTH_ERROR', id, error: 'Model not initialized' });
      return;
    }
    try {
      const result = await tts.generate(text, {
        voice: (voice || 'af_heart') as any,
        speed: typeof speed === 'number' ? Math.max(0.5, Math.min(2.5, speed)) : 1.0,
      });
      const rawAudio: Float32Array =
        result.audio instanceof Float32Array
          ? new Float32Array(result.audio)
          : new Float32Array(result.audio as ArrayLike<number>);
      const sampleRate: number = result.sampling_rate || 24000;

      (self as unknown as Worker).postMessage(
        {
          type: 'SYNTH_DONE',
          id,
          pcm: rawAudio.buffer,
          sampleRate,
          duration: rawAudio.length / sampleRate,
        },
        [rawAudio.buffer]
      );
    } catch (err) {
      self.postMessage({
        type: 'SYNTH_ERROR',
        id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  if (msg.type === 'UNLOAD') {
    tts = null;
    loadedDtype = null;
    loadedBackend = 'none';
    self.postMessage({ type: 'UNLOADED' });
  }
};
