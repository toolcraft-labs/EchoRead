# Changelog

All notable changes to **EchoRead** are documented in this file.

## [1.2.1] — 2026-12-29

### Fixed
- **Chrome Built-in AI Window-Context RPC Bridge:** Moved `Summarizer`, `LanguageModel`, `Translator`, `Rewriter`, and `Proofreader` execution from the MV3 service worker (where Chrome disables them) into `offscreen.html` (Window context) via `AI_RPC`, unlocking true on-device Gemini Nano on supported Chrome 138+ devices.
- **Offscreen Document Lifecycle & Session Recovery:** Added `WORKERS` reason alongside `AUDIO_PLAYBACK` and `BLOBS`, `chrome.storage.session` persistence for playback/model state across service worker suspension, 1-retry messaging in `sendToOffscreen()`, and automatic offline Kokoro-82M re-initialization from browser Cache Storage after 30s idle close.
- **Safe HTML Parsing (`extractor.ts`):** Replaced `temp.innerHTML = result.content` with inert `new DOMParser().parseFromString(...)` to eliminate script/event-handler execution risks.
- **Offline Storage Quota (`manifest.json`):** Added `"unlimitedStorage"` so Chrome won't evict cached Kokoro-82M weights or saved articles.
- **Preserve Paused Position on Tab Switch:** `syncActiveBrowserTab()` only auto-loads new pages when completely `idle` or `ended`, keeping paused articles intact with the 1-click **"Read This Page"** banner.

## [1.2.0] — 2026-12-29

### Added
- **AirPods & OS Media Keys (`navigator.mediaSession`):** Full playback metadata & Play/Pause/Prev/Next control from hardware media keys, headphones, and lock screen.
- **Snap & Narrate (`captureVisibleTab` + Multimodal `LanguageModel`):** Drag a box over any chart, diagram, formula, scanned PDF, or `<canvas>` to crop and narrate it aloud.
- **Listening Styles (`Rewriter` API):** Switch live between `Orig`, `Simple`, `Casual`, and `Shorter` narration with instant local rule fallback.
- **Audio Proofreader (`Proofreader` API):** Upgrades Draft Proofread with grammar, repeated-word, typo, and spacing suggestions + spoken playback.
- **Chrome Reading List Sync (`chrome.readingList`):** 1-click import of unread Chrome Reading List items into Queue; auto-marks finished articles as read.
- **Sleep Timer (`chrome.alarms`):** `10m`, `15m`, `30m`, `45m`, or `End of article` with smooth 1.2s audio fade-out.
- **Reliable WAV Export (`chrome.downloads` + `chrome.notifications`):** Native Chrome Download Shelf export and background completion notifications.
- **Live Toolbar Badge (`chrome.action`):** Shows model download `%`, remaining minutes (`4m`), or paused (`❚❚`).
- **Cross-Device Sync (`chrome.storage.sync`):** Mirrors preferences and queue metadata across Chrome devices.
- **Omnibox Commands (`echo`):** `echo read`, `echo brief`, `echo podcast`, `echo digest`, `echo snap`, `echo <question>`.

### Fixed
- **Floating Mini-Player `(-)` Minimize Button:** Fixed flex clipping, added `pointer-events: none` on SVGs, explicit display toggling, and `stopPropagation` inside Shadow DOM.
- **"Open a regular webpage..." & Reload Errors:** Added `"tabs"` permission and `http://*/*` / `https://*/*` host permissions so tab access survives tab switches, navigation, and Side Panel launches.
- **Stale Page Content on Navigation:** Added `chrome.tabs.onActivated` and `chrome.tabs.onUpdated` listeners to auto-load new pages when idle or display a 1-click **"Read This Page"** banner during background playback.
- **Local Proofreader Rule Order:** Fixed typo-before-dedup ordering so `"teh the"` cleanly becomes `"the"`.

## [1.1.0] — 2026-12-29

### Added
- **Defuddle + Smart Site Adapters:** Modern extraction via `defuddle` (Readability fallback), visual `(y, x)` reading-order sorting, and adapters for Reddit, Gmail, GitHub, YouTube, and Draft Proofread.
- **Hover-Lasso Region Picker:** Click the crosshair icon to read any hovered block/comment/table.
- **Local PDF Reader (`pdfjs-dist`):** Drag-and-drop PDF parsing with 2-column academic reading-order reconstruction and header/footer stripping.
- **Ask While Listening (Q&A):** Grounded answers via Gemini Nano or Unicode-aware local BM25 passage retrieval.
- **Bilingual Shadow Mode & Daily Digest Podcast.**
- **Zero-Flicker 60fps Engine:** Split `TELEMETRY_TICK`, native **CSS Custom Highlight API**, GPU `scaleY` waveform, dirty-checked mini-player, and `React.memo` rows.
- **Accurate Word Highlighting:** Added `charIndexToWordIndex`, monotonic word clamping, and whole-word Unicode boundary matching inside active sentence bounds.

## [1.0.0] — 2026-12-29

### Added
- Initial MV3 extension architecture with local **Kokoro-82M v1.0 ONNX** (`kokoro-js`, WebGPU + WASM fallback), 2-sentence lookahead pre-buffering, Instant `chrome.tts` fallback, smart clutter filters, 19 US/UK English voices, 16 audio languages + 8 UI locales (incl. Arabic RTL), Listen-Later Queue, Shadow DOM mini-player, and local `.wav` export.
