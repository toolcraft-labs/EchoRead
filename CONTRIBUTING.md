# Contributing to EchoRead

Thank you for your interest in contributing to **EchoRead**! Contributions — bug reports, feature requests, voice/language improvements, smart site adapters, and pull requests — are welcome.

## Development Setup

### Prerequisites
- **Node.js** 20+ (tested on Node 24)
- **npm** 10+
- **Google Chrome** (138+ recommended for optional Chrome Built-in AI APIs)

### Install & Build

```bash
git clone https://github.com/toolcraft-labs/EchoRead.git
cd EchoRead
npm install
npm run typecheck
npm test
npm run build
```

Load **`dist/`** in Chrome:
1. Visit `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** → select the `EchoRead/dist` folder

## Project Structure

```text
src/
├── shared/          # Pure, testable core logic (zero DOM dependency where possible)
│   ├── types.ts         # Shared TypeScript interfaces & defaults
│   ├── voices.ts        # Verified Kokoro-82M v1.0 voice catalog
│   ├── languages.ts     # 16+ language registry, detection, Translator API, voice ranker
│   ├── i18n.ts          # 8 UI locales (including Arabic RTL)
│   ├── textCleaner.ts   # Listener-first cleaning, multilingual splitter, word timing
│   ├── dialogueParser.ts# Quoted speech multi-voice splitter
│   ├── aiModes.ts       # Full, Dialogue, Brief, 2-Host, Shadow, Daily Digest
│   ├── chromeAI.ts      # Rewriter, Proofreader, Multimodal Vision wrappers + fallbacks
│   ├── qaEngine.ts      # Grounded Q&A (Gemini Nano + local BM25 fallback)
│   ├── pdfExtractor.ts  # 2-column academic PDF parser (pdfjs-dist)
│   ├── wavEncoder.ts    # PCM16 RIFF/WAV encoder & chunk concatenator
│   └── storage.ts       # chrome.storage.sync + local persistence
├── content/         # Webpage scripts (bundled as IIFE -> dist/content.js)
│   ├── index.ts         # Message router & Alt+Click jump
│   ├── extractor.ts     # Defuddle + Readability + geometry reading order
│   ├── siteAdapters.ts  # Reddit, Gmail, GitHub, YouTube, Proofread Draft
│   ├── highlighter.ts   # Zero-DOM-mutation CSS Custom Highlight API
│   ├── miniPlayer.ts    # Shadow DOM frosted floating mini-player
│   ├── picker.ts        # Hover-Lasso visual region picker
│   └── snapOverlay.ts   # Snap & Narrate screenshot box selector
├── offscreen/       # MV3 Offscreen Document + Web Worker
│   ├── index.ts         # Pre-buffer queue, MediaSession, AnalyserNode, fade, crop
│   └── tts-worker.ts    # kokoro-js ONNX worker (WebGPU -> WASM auto-fallback)
├── background/      # MV3 Service Worker
│   └── index.ts         # Tab tracking, playback state machine, Reading List, Omnibox, Alarms
└── sidepanel/       # EchoRead Studio UI (React 19 + Tailwind)
    ├── App.tsx
    └── components/      # ListenTab, VoicesTab, QueueTab, SettingsTab, PlayerDock, Waveform
```

## Verification Checklist Before Opening a PR

1. `npm run typecheck` passes with **0 errors**
2. `npm test` passes (add unit tests in `tests/` for new pure helpers)
3. `npm run build` succeeds and produces a clean `dist/`
4. Manually test in Chrome (`chrome://extensions/` → Reload → test affected flow)

## Ideas for First Contributions

- Add a new site adapter in `src/content/siteAdapters.ts` (e.g., Substack, Medium, X/Twitter, Hacker News, Notion)
- Add a new UI locale in `src/shared/i18n.ts`
- Add Piper/Sherpa-ONNX offline neural multilingual voice packs
- Improve math/LaTeX-to-speech verbalization in `src/shared/textCleaner.ts`

## Code of Conduct

Be kind, constructive, and respectful in issues and pull requests.
