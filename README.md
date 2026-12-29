<div align="center">

<img src="./store-assets/promo-marquee-1400x560.png" alt="EchoRead Banner" width="100%" />

# EchoRead — Free Local AI Read Aloud

**Turn any webpage, PDF, Reddit thread, Gmail email, GitHub README, YouTube transcript, or snapped chart into studio-quality audio — 100% free, unlimited, and private inside Chrome.**

[![Version](https://img.shields.io/badge/version-1.2.0-6366F1?style=for-the-badge)](./CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-10B981?style=for-the-badge)](./LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-38BDF8?style=for-the-badge)](#install-in-chrome)
[![Kokoro-82M](https://img.shields.io/badge/AI-Kokoro--82M%20ONNX-8B5CF6?style=for-the-badge)](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX)
[![No Cloud](https://img.shields.io/badge/Privacy-100%25%20Local-059669?style=for-the-badge)](./PRIVACY.md)

</div>

---

## Live Demo

<div align="center">
  <img src="./store-assets/demo-echoread.gif" alt="EchoRead Demo Walkthrough" width="100%" />
  <br />
  <sub><a href="./store-assets/demo-echoread.mp4">Watch full HD demo video (MP4)</a></sub>
</div>

---

## Why EchoRead?

Paid read-aloud extensions charge **$120–$140/year**, cap your monthly words, send private pages to cloud servers, and still read raw URLs, citations, and code blocks verbatim.

| Feature | **EchoRead (Open Source)** | Speechify | NaturalReader | Read Aloud |
| :--- | :---: | :---: | :---: | :---: |
| **Price** | **Free forever ($0)** | ~$139 / yr | $120–$240 / yr | Free (BYO paid keys) |
| **Neural AI Voices** | **Unlimited (Kokoro-82M)** | Monthly word caps | Tier/credit limits | Robotic unless paid |
| **Privacy** | **100% Local on device** | Cloud uploaded | Cloud uploaded | Mixed |
| **Smart Skip (URLs / Citations / Code)** | **Built-in & toggleable** | Reads verbatim | Partial | Basic |
| **PDF + 2-Col Academic Order** | **Free (local `pdf.js`)** | Paid tier | Limited | Basic |
| **Snap & Narrate (Vision AI)** | **Free (Gemini Nano)** | Paid tier | No | No |
| **Ask While Listening (Q&A)** | **Free (Local BM25 / Nano)** | Paid | No | No |
| **Local `.wav` Audio Export** | **Free unlimited** | Paid / capped | Monthly limit | No |

---

## Screenshots

| Studio & Live Highlighting | Modes, Rewriter & Grounded Q&A |
| :---: | :---: |
| ![EchoRead Studio](./store-assets/screenshot-1-studio.png) | ![Modes and Q&A](./store-assets/screenshot-2-modes.png) |

| Kokoro-82M Voices & 16+ Languages | Smart Capture Toolkit |
| :---: | :---: |
| ![Voices and Languages](./store-assets/screenshot-3-voices.png) | ![Smart Tools](./store-assets/screenshot-4-tools.png) |

---

## Features

### Local Neural AI Audio Engine
- **Kokoro-82M v1.0 ONNX** (`kokoro-js`) running **100% locally** via WebGPU with automatic WebAssembly fallback.
- **19 curated US & UK English voices** (`af_heart`, `am_michael`, `af_bella`, `bf_emma`, `bm_george`, and more) with Primary + Co-Host role assignment.
- **Zero-wait Instant TTS** plays immediately while the one-time ~55–92 MB model downloads into browser Cache Storage for offline use forever.
- **2-sentence lookahead pre-buffering** for seamless gapless playback + pitch-preserving speed control (`0.75x`–`2.5x`).
- **Free offline `.wav` export** (16-bit PCM RIFF/WAV) delivered cleanly via `chrome.downloads`.

### Zero-Flicker 60fps UI & Highlighting
- **Native CSS Custom Highlight API** (`::highlight(echoread-sentence)` + `::highlight(echoread-word)`) with zero DOM mutations and strict whole-word Unicode boundary matching.
- **GPU-composited `transform: scaleY()` waveform**, split lightweight `TELEMETRY_TICK`, dirty-checked Shadow DOM **Floating Mini-Player**, and `React.memo` transcript rows.
- Reader themes (**Studio Dark**, **Warm Paper**, **Clean Light**), font size controls, and `Alt+Click` any paragraph to jump there.

### 5 Listening Modes & Chrome Built-in AI
- **Full** — Complete cleaned article with smart clutter skipping (URLs, `[1]`/`(Smith, 2024)` citations, `<pre>` code blocks, image captions).
- **Dialogue** — Automatically uses your Co-Host voice for blockquotes and `"quoted speech"`.
- **Brief** — Concise Audio TL;DR (`Summarizer` API / Gemini Nano, or Unicode-aware Smart Skim fallback).
- **2-Host** — Engaging 2-host mini-podcast banter (`LanguageModel` API or deterministic script fallback).
- **Shadow** — Bilingual sentence-by-sentence learning mode interleaving original + translated speech.
- **Listening Styles (`Rewriter` API)** — Switch live between `Orig`, `Simple`, `Casual`, and `Shorter` narration.
- **Ask While Listening (Q&A)** — Pause mid-article and ask questions grounded strictly in the current page (Gemini Nano or local BM25 passage retrieval), optionally spoken aloud.

### Smart Capture Beyond Basic Articles
- **`defuddle` + Readability + Visual `(y, x)` Geometry Sorting**
- **Site Adapters:** **Reddit** (multi-speaker threads), **Gmail** (strips quotes & signatures), **GitHub** (READMEs/Issues/PRs), **YouTube** (transcripts & descriptions).
- **Hover-Lasso Region Picker** — Click any card, comment, table, or block on a webpage to read just that section.
- **Local PDF Reader (`pdfjs-dist`)** — Drag & drop any `.pdf` with 2-column academic reading-order reconstruction and repeating header/footer stripping.
- **Snap & Narrate** — Drag a box over charts, diagrams, math, scanned PDFs, or Google Docs `<canvas>` to crop & narrate via Chrome multimodal Gemini Nano.
- **Audio Proofreader (`Proofreader` API)** — Reads your focused compose box aloud and catches typos, repeated words, and spacing issues.

### 16+ Languages & Native Chrome Integrations
- **16 audio languages** with automatic Unicode/stopword detection & Chrome `Translator` API support: English (`en`, `en-IN`), Hindi, Spanish, French, German, Portuguese, Italian, Japanese, Korean, Chinese, Arabic, Russian, Bengali, Tamil, Telugu.
- **8 localized UI languages** (`en`, `hi`, `es`, `fr`, `de`, `pt`, `ja`, `ar` with RTL).
- **AirPods & OS Media Keys** (`navigator.mediaSession`)
- **Chrome Reading List 2-Way Sync** (`chrome.readingList`) — import unread items + auto-mark finished articles read
- **Sleep Timer** (`chrome.alarms`) — `10m`, `15m`, `30m`, `45m`, or `End of article` with smooth fade-out
- **Live Toolbar Badge**, **Cross-Device Sync** (`chrome.storage.sync`), **Notifications**, and **Omnibox (`echo`)** quick commands!

---

## Architecture

```text
Active Webpage (dist/content.js — IIFE)
  • Site Adapters (Reddit / Gmail / GitHub / YouTube / Draft)
  • Defuddle + Readability + Visual (y,x) Sorting
  • Zero-DOM-mutation CSS Custom Highlight API
  • Hover-Lasso Picker, Snap Overlay & Shadow DOM Mini-Player
              ⇅ chrome.runtime messages (STATE_UPDATED + TELEMETRY_TICK)
Background Service Worker (dist/background.js)
  • Tab tracking (onActivated / onUpdated) + Omnibox (echo)
  • Playback state machine + chrome.tts localized fallback
  • Reading List sync, Downloads, Alarms (Sleep Timer), Badge, Notifications
              ⇅
Offscreen Document (offscreen.html) ──► Web Worker (tts-worker.js)
  • 2-sentence pre-buffer queue          • kokoro-js (Kokoro-82M-v1.0-ONNX)
  • MediaSession + AnalyserNode          • WebGPU → WASM auto-fallback
  • Canvas Snap crop + PCM16 WAV export  • Zero-copy Transferable PCM buffers
```

---

## Install in Chrome (Unpacked)

```bash
git clone https://github.com/toolcraft-labs/EchoRead.git
cd EchoRead
npm install
npm run build
```

1. Open `chrome://extensions/` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select **`EchoRead/dist`**.
4. Click the **EchoRead** icon in your Chrome toolbar to open **EchoRead Studio**.
5. Open **Voices → Download AI Model** once (~55–92 MB, cached offline forever) — or listen instantly with built-in system voices.

---

## Keyboard Shortcuts & Omnibox

| Action | Shortcut / Command |
| :--- | :--- |
| Play / Pause | `Alt + Shift + R` or AirPods / Media Keys |
| Next / Previous sentence | `Alt + Shift + →` / `Alt + Shift + ←` |
| Jump to paragraph | `Alt + Click` on any paragraph |
| Quick commands | Type `echo read`, `echo brief`, `echo podcast`, `echo digest`, `echo snap`, or `echo <question>` in Chrome's address bar |

---

## Development & Publishing

```bash
npm run typecheck           # TypeScript strict check
npm test                    # Run Vitest unit test suite (32+ tests)
npm run build               # Icons + Vite main + content IIFE + WASM & pdf.worker.mjs copy
node scripts/generate-store-assets.mjs   # Regenerate screenshots, promo tiles, demo MP4 & GIF
```

- **Chrome Web Store Publishing Kit:** [CHROME_WEB_STORE.md](./CHROME_WEB_STORE.md)
- **Privacy Policy:** [PRIVACY.md](./PRIVACY.md)
- **Contributing Guide:** [CONTRIBUTING.md](./CONTRIBUTING.md)
- **Changelog:** [CHANGELOG.md](./CHANGELOG.md)

---

## License

Code is licensed under the **[MIT License](./LICENSE)**.  
The optional on-device **Kokoro-82M v1.0 ONNX** model is licensed under **Apache-2.0**.
