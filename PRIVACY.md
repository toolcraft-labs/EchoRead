# EchoRead Privacy Policy

**Effective Date:** December 29, 2026  
**Extension:** EchoRead — Free Local AI Read Aloud

EchoRead is designed from the ground up to be **privacy-first and 100% local**. We do not operate any backend servers, user accounts, analytics, or advertising trackers.

## 1. Data Collection & Transmission

- **No page content is ever sent to EchoRead servers.** We do not have any servers.
- **No personal data, browsing history, or telemetry is collected or sold.**
- All article extraction, PDF parsing, smart text cleaning, BM25 Q&A, proofreading rules, and speech synthesis happen **locally inside your Chrome browser**.

## 2. Optional One-Time AI Model Download

When you click **Download AI Model** in the **Voices** tab, your browser downloads the open-source **Kokoro-82M v1.0 ONNX** model weights (`onnx-community/Kokoro-82M-v1.0-ONNX`) directly from **Hugging Face** (`https://huggingface.co` / `https://*.hf.co`).
- The downloaded model weights are stored locally in your browser's Cache Storage for offline use.
- No webpage text or user data is sent to Hugging Face — only static model weight files are fetched.

## 3. Chrome Built-in On-Device AI APIs

Features like **Audio Brief (`Summarizer`)**, **2-Host Podcast / Q&A (`LanguageModel`)**, **Snap & Narrate (Multimodal `LanguageModel`)**, **Audio Translation (`Translator`)**, **Language Detection (`LanguageDetector`)**, **Listening Styles (`Rewriter`)**, and **Audio Proofreader (`Proofreader`)** use Chrome's on-device Gemini Nano APIs when available on your device, or deterministic local JavaScript fallbacks.

## 4. Chrome System Voices (`chrome.tts`)

If you use Instant TTS or non-English localized voices, EchoRead calls Chrome's built-in `chrome.tts` API. Depending on your OS and selected voice (e.g., local OS voices vs. Chrome's "Google" voices), Chrome itself handles speech synthesis according to [Google Chrome's Privacy Policy](https://policies.google.com/privacy).

## 5. Local Storage & Optional Cross-Device Sync

- Your **Listen-Later Queue**, cached articles, and extension settings are stored locally via `chrome.storage.local`.
- Lightweight settings (selected voice, speed, theme, filters, language preferences, and queue titles/URLs — **no full article bodies**) are mirrored to `chrome.storage.sync` so your preferences follow you across Chrome browsers signed into your Google account.

## 6. Permissions Explained

- **`activeTab`, `tabs`, `scripting`, `http://*/*`, `https://*/*`:** Read text from the webpage you choose to listen to, highlight the active sentence/word, show the floating mini-player, and detect tab/URL changes.
- **`sidePanel`, `offscreen`:** Host the EchoRead Studio UI, WebGPU/WASM TTS worker, MediaSession controls, and audio Blob generation.
- **`storage`:** Save preferences and Listen-Later Queue.
- **`contextMenus`:** Add right-click actions ("Read selection", "Read page", "Add to Queue").
- **`tts`:** Instant & localized multilingual fallback voices.
- **`readingList`:** Optional 1-click import of unread Chrome Reading List items and auto-marking finished articles read.
- **`downloads`:** Save locally generated `.wav` audio files to your Downloads folder.
- **`alarms`, `notifications`:** Sleep timer fade-out and completion alerts for downloads / model readiness.

## 7. Contact

If you have questions or privacy concerns, please open an issue on the EchoRead GitHub repository.
