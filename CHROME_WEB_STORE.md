# Chrome Web Store Publishing Kit — EchoRead

Everything you need to copy-paste when publishing **EchoRead** on the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 1. Store Listing Basics

- **Extension Name:** `EchoRead — Free Local AI Read Aloud`
- **Version:** `1.2.0`
- **Category:** `Accessibility` (Secondary: `Productivity`)
- **Language:** `English` (supports 16 audio languages & 8 UI locales)
- **Pricing:** Free (Open Source — MIT License)

### Short Description (127 / 132 characters max)
> Free local AI read-aloud powered by Kokoro-82M. Zero subscriptions, smart clutter skip, PDFs, Q&A, Snap & Narrate & 16+ languages.

---

## 2. Detailed Description (Copy-Paste Ready)

```text
Turn any webpage, PDF, Reddit thread, Gmail email, GitHub README, YouTube transcript, or snapped chart into studio-quality audio — 100% FREE, UNLIMITED, and PRIVATE inside Chrome.

No subscriptions. No monthly word caps. No API keys. No cloud uploads.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
WHY ECHOREAD?
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Paid read-aloud apps charge $120–$140/year, cap your monthly words, send your private pages to remote servers, and still read raw URLs, citations, and code blocks out loud.

EchoRead runs the open-source Kokoro-82M v1.0 neural AI model directly on your computer via WebGPU (with automatic WebAssembly fallback). Download once, listen offline forever.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
KEY FEATURES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• Local Neural AI Voices (Kokoro-82M v1.0)
  19 curated US & UK English studio voices + Instant system voices for zero-wait playback. Pre-buffered lookahead synthesis means zero awkward pauses between sentences.

• 16+ Languages & On-Device Translation
  Auto-detects webpage language (English, Hindi, Spanish, French, German, Portuguese, Italian, Japanese, Korean, Chinese, Arabic, Russian, Bengali, Tamil, Telugu) and switches to localized voices automatically. Includes 8 localized UI languages with Arabic RTL support.

• Smart Listener-First Cleaning
  Automatically skips raw URLs, academic citations ([1], [12–14], (Smith, 2024)), code blocks (with 1-click "Read anyway"), and image captions.

• Zero-Flicker Live Dual Highlighting
  Uses Chrome's native CSS Custom Highlight API for smooth sentence and word spotlighting without altering webpage layouts. Hold Alt+Click on any paragraph to jump straight there.

• 5 Listening Modes & 4 Rewriter Styles
  Full • Dialogue (dual voice for quotes) • Brief (Audio TL;DR) • 2-Host Mini-Podcast • Bilingual Shadow Mode (language learning).
  Switch narration style live between Original, Simple, Casual, and Shorter (powered by Chrome Rewriter AI when available, with smart local fallback).

• Smart Content Capture Everywhere
  – Defuddle + Readability extraction with visual reading-order sorting
  – Built-in adapters for Reddit (multi-speaker threads), Gmail (strips quotes/signatures), GitHub, and YouTube transcripts
  – Hover-Lasso Region Picker: click any card, table, or comment box to read just that block
  – Local PDF Reader: drag-and-drop any PDF with 2-column academic reading-order reconstruction
  – Snap & Narrate: drag a box over charts, diagrams, math, or canvas apps (uses Chrome multimodal Gemini Nano when enabled)
  – Audio Proofreader: reads your draft box aloud and flags typos, repeated words & spacing issues

• Ask While Listening (Grounded Q&A)
  Pause mid-article and ask questions answered strictly from the page via Gemini Nano or local BM25 passage retrieval — optionally spoken aloud.

• Listen-Later Queue, Daily Digest & Offline WAV Export
  – 1-click import from Chrome Reading List (auto-marks finished articles read)
  – Daily Digest Podcast merges saved articles into one 2-Host commute briefing
  – Export any English article or podcast as a free 16-bit PCM .wav file via Chrome Downloads

• Built Like a Native Chrome App
  – Draggable, collapsible Shadow DOM Floating Mini-Player
  – AirPods & hardware media keys (Media Session API)
  – Sleep Timer (10m / 15m / 30m / 45m / End of article with smooth fade-out)
  – Live toolbar icon badge (remaining minutes / download %)
  – Omnibox shortcuts: type "echo read", "echo brief", "echo podcast", "echo digest", "echo snap", or "echo <question>"
  – Cross-device settings sync via Chrome Sync (no login needed)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PRIVACY & OPEN SOURCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EchoRead has NO servers, NO accounts, NO tracking, and NO ads. Your reading stays 100% on your device. Only the static Kokoro-82M model weights are fetched once from Hugging Face when you choose to download them.

Licensed under MIT. Built for accessibility, focus, language learning, and eyes-free reading.
```

---

## 3. Single-Purpose Description (Review Form)

> EchoRead converts user-selected webpage text, PDFs, drafts, and visual regions into private, local text-to-speech audio with synchronized reading highlights, summaries, and offline WAV export.

---

## 4. Permission Justifications (Copy-Paste for Review)

| Permission | Justification |
| :--- | :--- |
| `activeTab` & `tabs` | Identify the active webpage URL, track tab navigation to keep the Side Panel synced, and open queued Reading List items. |
| `scripting` & `http://*/*`, `https://*/*` | Inject the content script on demand to extract readable article text, highlight the spoken sentence/word, render the optional floating mini-player, and enable Hover-Lasso / Snap capture. |
| `sidePanel` | Display the EchoRead Studio reader, voice studio, queue, Q&A, and settings UI alongside the webpage. |
| `offscreen` | Run the local Kokoro-82M WebGPU/WASM TTS worker, MediaSession audio playback, WAV Blob creation, and screenshot cropping without DOM access in the MV3 service worker. |
| `storage` | Persist user preferences, voice selections, Smart Filters, and the Listen-Later Queue locally and via Chrome Sync. |
| `contextMenus` | Provide right-click actions to read selected text, read the current page, or save a page to the Queue. |
| `tts` | Provide instant zero-wait playback and localized voices for non-English languages via Chrome's built-in TTS engine. |
| `readingList` | Allow 1-click import of unread Chrome Reading List items and mark articles as read after listening finishes. |
| `downloads` | Save locally synthesized `.wav` audio files reliably through Chrome's Download Manager. |
| `alarms` | Power the Sleep Timer so it fires reliably even if the MV3 service worker suspends. |
| `notifications` | Notify the user when model download completes, WAV export finishes, or the Sleep Timer pauses playback. |

---

## 5. Data Usage Disclosures (Privacy Tab)

- **Do you collect or transmit user data?** **No.**
- **Do you sell user data?** **No.**
- **Remote code execution?** **No.** All JS/WASM (`onnxruntime-web`, `pdf.worker.mjs`) is bundled inside the extension package. Only static ML model weight files are downloaded from Hugging Face upon explicit user click.

---

## 6. Store Assets Checklist (`store-assets/`)

| Asset | Dimensions | Purpose |
| :--- | :--- | :--- |
| `public/icons/icon128.png` | `128 × 128` | Store Icon |
| `store-assets/screenshot-1-studio.png` | `1280 × 800` | Main Studio + Highlight + Mini-Player |
| `store-assets/screenshot-2-modes.png` | `1280 × 800` | 5 Modes + Rewriter Styles + Grounded Q&A |
| `store-assets/screenshot-3-voices.png` | `1280 × 800` | Kokoro-82M Neural AI + 16+ Languages |
| `store-assets/screenshot-4-tools.png` | `1280 × 800` | Snap & Narrate, PDF, Picker, Proofreader, Digest |
| `store-assets/screenshot-5-privacy.png` | `1280 × 800` | Competitor Comparison & Native Chrome APIs |
| `store-assets/promo-small-440x280.png` | `440 × 280` | Small Promo Tile |
| `store-assets/promo-marquee-1400x560.png` | `1400 × 560` | Marquee Promo Tile |
| `store-assets/demo-echoread.mp4` | `1280 × 720` | Short Product Demo Video (~18s H.264) |
| `store-assets/demo-echoread.gif` | `800 × 450` | README Animated Demo GIF |

> **Tip:** To create the Chrome Web Store upload ZIP:
> ```bash
> npm run build && cd dist && zip -r ../echoread-v1.2.0.zip . && cd ..
> ```
