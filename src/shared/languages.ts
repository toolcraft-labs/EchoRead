import type { SentenceBlock, SystemVoiceInfo } from './types';

export interface LanguageInfo {
  code: string;
  bcp47: string;
  name: string;
  nativeName: string;
  rtl?: boolean;
  sampleText: string;
}

export const SUPPORTED_LANGUAGES: LanguageInfo[] = [
  {
    code: 'en',
    bcp47: 'en-US',
    name: 'English',
    nativeName: 'English',
    sampleText: 'Welcome to EchoRead. Natural private audio right in your browser.',
  },
  {
    code: 'en-IN',
    bcp47: 'en-IN',
    name: 'English (India)',
    nativeName: 'English (India)',
    sampleText: 'Welcome to EchoRead. Clear and comfortable reading tailored to your accent.',
  },
  {
    code: 'hi',
    bcp47: 'hi-IN',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    sampleText: 'EchoRead में आपका स्वागत है। अब किसी भी वेब पेज को अपनी भाषा में सुनें।',
  },
  {
    code: 'es',
    bcp47: 'es-ES',
    name: 'Spanish',
    nativeName: 'Español',
    sampleText: 'Bienvenido a EchoRead. Escucha cualquier página web en tu propio idioma.',
  },
  {
    code: 'fr',
    bcp47: 'fr-FR',
    name: 'French',
    nativeName: 'Français',
    sampleText: 'Bienvenue sur EchoRead. Écoutez vos articles préférés directement dans votre navigateur.',
  },
  {
    code: 'de',
    bcp47: 'de-DE',
    name: 'German',
    nativeName: 'Deutsch',
    sampleText: 'Willkommen bei EchoRead. Hören Sie jede Webseite privat und kostenlos.',
  },
  {
    code: 'pt',
    bcp47: 'pt-BR',
    name: 'Portuguese',
    nativeName: 'Português',
    sampleText: 'Bem-vindo ao EchoRead. Ouça seus artigos favoritos diretamente no navegador.',
  },
  {
    code: 'it',
    bcp47: 'it-IT',
    name: 'Italian',
    nativeName: 'Italiano',
    sampleText: 'Benvenuto in EchoRead. Ascolta ogni pagina web con chiarezza e naturalezza.',
  },
  {
    code: 'ja',
    bcp47: 'ja-JP',
    name: 'Japanese',
    nativeName: '日本語',
    sampleText: 'EchoReadへようこそ。ウェブページを自然な音声で快適に聴けます。',
  },
  {
    code: 'ko',
    bcp47: 'ko-KR',
    name: 'Korean',
    nativeName: '한국어',
    sampleText: 'EchoRead에 오신 것을 환영합니다. 웹 페이지를 자연스러운 음성으로 들어보세요.',
  },
  {
    code: 'zh',
    bcp47: 'zh-CN',
    name: 'Chinese',
    nativeName: '中文',
    sampleText: '欢迎使用 EchoRead。在浏览器中私密、免费地收听任何网页。',
  },
  {
    code: 'ar',
    bcp47: 'ar-SA',
    name: 'Arabic',
    nativeName: 'العربية',
    rtl: true,
    sampleText: 'مرحبًا بك في EchoRead. استمع إلى أي صفحة ويب بصوت واضح وخصوصية تامة.',
  },
  {
    code: 'ru',
    bcp47: 'ru-RU',
    name: 'Russian',
    nativeName: 'Русский',
    sampleText: 'Добро пожаловать в EchoRead. Слушайте любые веб-страницы бесплатно и удобно.',
  },
  {
    code: 'bn',
    bcp47: 'bn-IN',
    name: 'Bengali',
    nativeName: 'বাংলা',
    sampleText: 'EchoRead-এ আপনাকে স্বাগতম। যেকোনো ওয়েব পেজ এখন সহজেই শুনুন।',
  },
  {
    code: 'ta',
    bcp47: 'ta-IN',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    sampleText: 'EchoRead-க்கு வரவேற்கிறோம். எந்த வலைப்பக்கத்தையும் எளிதாகக் கேளுங்கள்.',
  },
  {
    code: 'te',
    bcp47: 'te-IN',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    sampleText: 'EchoReadకు స్వాగతం. ఏ వెబ్ పేజీనైనా మీ భాషలో సులభంగా వినండి.',
  },
];

export function normalizeLangCode(raw?: string): string {
  if (!raw) return 'en';
  const cleaned = raw.trim().replace('_', '-');
  const lower = cleaned.toLowerCase();
  if (lower === 'en-in') return 'en-IN';
  const base = lower.split('-')[0];
  return base || 'en';
}

export function getPrimaryLang(code?: string): string {
  if (!code) return 'en';
  return code.toLowerCase().replace('_', '-').split('-')[0] || 'en';
}

export function getLanguageInfo(code?: string): LanguageInfo {
  const normalized = normalizeLangCode(code);
  const exact = SUPPORTED_LANGUAGES.find((l) => l.code.toLowerCase() === normalized.toLowerCase());
  if (exact) return exact;
  const primary = getPrimaryLang(code);
  return SUPPORTED_LANGUAGES.find((l) => getPrimaryLang(l.code) === primary) ?? SUPPORTED_LANGUAGES[0];
}

const LATIN_STOPWORDS: Record<string, Set<string>> = {
  en: new Set(['the', 'and', 'that', 'with', 'for', 'this', 'from', 'are', 'was', 'have', 'not', 'but', 'you', 'your']),
  es: new Set(['el', 'la', 'los', 'las', 'de', 'que', 'en', 'un', 'una', 'por', 'para', 'con', 'del', 'como', 'pero', 'más', 'está', 'son']),
  fr: new Set(['le', 'la', 'les', 'de', 'des', 'un', 'une', 'et', 'est', 'dans', 'pour', 'que', 'qui', 'sur', 'pas', 'plus', 'avec', 'vous']),
  de: new Set(['der', 'die', 'das', 'und', 'ist', 'ein', 'eine', 'mit', 'für', 'von', 'nicht', 'auch', 'auf', 'sich', 'werden', 'als', 'dem']),
  pt: new Set(['o', 'a', 'os', 'as', 'de', 'do', 'da', 'que', 'em', 'um', 'uma', 'para', 'com', 'não', 'por', 'mais', 'como', 'são']),
  it: new Set(['il', 'lo', 'la', 'le', 'gli', 'di', 'che', 'in', 'un', 'una', 'per', 'con', 'non', 'del', 'sono', 'come', 'più', 'della']),
};

/**
 * Synchronous, zero-dependency language detector combining Unicode script ranges,
 * stopword heuristics for Latin languages, and optional <html lang> hints.
 */
export function detectLanguageSync(text: string, htmlLang?: string): string {
  const sample = (text || '').slice(0, 2500);
  if (!sample.trim()) {
    return htmlLang ? normalizeLangCode(htmlLang) : 'en';
  }

  // 1. Check non-Latin Unicode scripts first
  const scriptChecks: Array<[string, RegExp]> = [
    ['hi', /[\u0900-\u097F]/g], // Devanagari
    ['bn', /[\u0980-\u09FF]/g], // Bengali
    ['ta', /[\u0B80-\u0BFF]/g], // Tamil
    ['te', /[\u0C00-\u0C7F]/g], // Telugu
    ['ar', /[\u0600-\u06FF]/g], // Arabic
    ['ja', /[\u3040-\u30FF]/g], // Hiragana/Katakana
    ['ko', /[\uAC00-\uD7AF]/g], // Hangul
    ['ru', /[\u0400-\u04FF]/g], // Cyrillic
    ['zh', /[\u4E00-\u9FFF]/g], // Han CJK
  ];

  let totalNonSpace = 0;
  for (let i = 0; i < sample.length; i++) {
    if (!/\s/.test(sample[i])) totalNonSpace++;
  }
  const denom = Math.max(1, totalNonSpace);

  let bestScript: string | null = null;
  let bestRatio = 0;
  for (const [code, regex] of scriptChecks) {
    const matches = sample.match(regex);
    const ratio = (matches?.length ?? 0) / denom;
    if (ratio > bestRatio && ratio > 0.12) {
      bestRatio = ratio;
      bestScript = code;
    }
  }
  if (bestScript) return bestScript;

  // 2. Latin-script stopword scoring
  const tokens = sample.toLowerCase().match(/[\p{L}]{2,}/gu) ?? [];
  if (tokens.length >= 6) {
    const scores: Record<string, number> = {};
    for (const lang of Object.keys(LATIN_STOPWORDS)) {
      scores[lang] = 0;
    }
    for (const tok of tokens) {
      for (const [lang, set] of Object.entries(LATIN_STOPWORDS)) {
        if (set.has(tok)) scores[lang]++;
      }
    }
    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const [topLang, topScore] = ranked[0];
    const secondScore = ranked[1]?.[1] ?? 0;

    if (topScore >= 3 && topScore > secondScore * 1.15) {
      // Preserve regional en-IN when HTML declares it
      if (topLang === 'en' && htmlLang && htmlLang.toLowerCase().startsWith('en-in')) {
        return 'en-IN';
      }
      return topLang;
    }
  }

  // 3. Fallback to <html lang> hint
  if (htmlLang) {
    return normalizeLangCode(htmlLang);
  }

  return 'en';
}

interface GlobalLanguageAI {
  LanguageDetector?: {
    availability(): Promise<string>;
    create(): Promise<{ detect(text: string): Promise<Array<{ detectedLanguage: string; confidence: number }>>; destroy?: () => void }>;
  };
  Translator?: {
    availability(opts: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
    create(opts: {
      sourceLanguage: string;
      targetLanguage: string;
      monitor?: (m: { addEventListener(type: string, cb: (e: { loaded?: number }) => void): void }) => void;
    }): Promise<{ translate(text: string): Promise<string>; destroy?: () => void }>;
  };
}

/**
 * Detect page language using Chrome Built-in LanguageDetector API when available,
 * falling back seamlessly to our Unicode + stopword detector.
 */
export async function detectLanguage(text: string, htmlLang?: string): Promise<string> {
  const g = globalThis as unknown as GlobalLanguageAI;
  try {
    if (g.LanguageDetector?.availability && text.trim().length > 20) {
      const state = await g.LanguageDetector.availability();
      if (state !== 'unavailable') {
        const detector = await g.LanguageDetector.create();
        const results = await detector.detect(text.slice(0, 1500));
        detector.destroy?.();
        const top = results?.[0];
        if (top && top.confidence > 0.55 && top.detectedLanguage && top.detectedLanguage !== 'und') {
          if (top.detectedLanguage === 'en' && htmlLang?.toLowerCase().startsWith('en-in')) {
            return 'en-IN';
          }
          return normalizeLangCode(top.detectedLanguage);
        }
      }
    }
  } catch {
    // Fall back gracefully
  }
  return detectLanguageSync(text, htmlLang);
}

export async function detectTranslatorAvailable(
  sourceLang: string,
  targetLang: string
): Promise<'available' | 'downloadable' | 'unavailable'> {
  const g = globalThis as unknown as GlobalLanguageAI;
  try {
    if (!g.Translator?.availability) return 'unavailable';
    const src = getPrimaryLang(sourceLang);
    const tgt = getPrimaryLang(targetLang);
    if (src === tgt) return 'available';
    const res = await g.Translator.availability({ sourceLanguage: src, targetLanguage: tgt });
    if (res === 'available' || res === 'readily') return 'available';
    if (res === 'downloadable' || res === 'after-download' || res === 'downloading') return 'downloadable';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function translateSentencesOnDevice(
  sentences: SentenceBlock[],
  sourceLang: string,
  targetLang: string,
  onProgress?: (pct: number) => void
): Promise<{ ok: true; sentences: SentenceBlock[]; engine: 'chrome-translator' } | { ok: false; reason: string }> {
  const src = getPrimaryLang(sourceLang);
  const tgt = getPrimaryLang(targetLang);
  if (src === tgt) {
    return { ok: true, sentences, engine: 'chrome-translator' };
  }

  const g = globalThis as unknown as GlobalLanguageAI;
  if (!g.Translator?.availability || !g.Translator?.create) {
    return {
      ok: false,
      reason: 'Chrome on-device Translator API is unavailable in this browser. Switching voice language only.',
    };
  }

  try {
    const avail = await g.Translator.availability({ sourceLanguage: src, targetLanguage: tgt });
    if (avail === 'unavailable') {
      return {
        ok: false,
        reason: `On-device translation (${src.toUpperCase()} → ${tgt.toUpperCase()}) is not available on this device.`,
      };
    }

    const translator = await g.Translator.create({
      sourceLanguage: src,
      targetLanguage: tgt,
    });

    const out: SentenceBlock[] = [];
    const total = Math.max(1, sentences.length);
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      if (s.isSkipped && !s.forceInclude) {
        out.push({ ...s });
      } else {
        const base = s.originalText ?? s.text;
        const translated = await translator.translate(base);
        const cleanTranslated = translated.trim() || base;
        out.push({
          ...s,
          originalText: base,
          text: cleanTranslated,
          cleanText: cleanTranslated,
        });
      }
      onProgress?.(Math.round(((i + 1) / total) * 100));
    }

    translator.destroy?.();
    return { ok: true, sentences: out, engine: 'chrome-translator' };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'On-device translation failed.',
    };
  }
}

/**
 * Pick the highest-quality localized Chrome/OS TTS voice for a target language.
 */
export function pickBestSystemVoice(
  voices: SystemVoiceInfo[],
  targetLang: string,
  preferredVoiceName?: string
): SystemVoiceInfo | null {
  if (!voices || voices.length === 0) return null;

  // 1. User's explicit favorite for this language
  if (preferredVoiceName) {
    const preferred = voices.find((v) => v.voiceName === preferredVoiceName);
    if (preferred) return preferred;
  }

  const targetNorm = targetLang.toLowerCase().replace('_', '-');
  const targetPrimary = getPrimaryLang(targetLang);

  const scoreVoice = (v: SystemVoiceInfo): number => {
    const vLang = (v.lang || '').toLowerCase().replace('_', '-');
    const vPrimary = getPrimaryLang(vLang);
    if (vPrimary !== targetPrimary) return -1;

    let score = 10;
    if (vLang === targetNorm) score += 40;
    else if (vLang.startsWith(targetNorm)) score += 25;

    const name = (v.voiceName || '').toLowerCase();
    if (name.includes('natural') || name.includes('neural')) score += 30;
    else if (name.includes('google')) score += 20;
    else if (name.includes('enhanced') || name.includes('premium') || name.includes('samantha') || name.includes('lekha') || name.includes('rishi')) {
      score += 15;
    }

    // Slight preference for local offline voices on tie
    if (v.remote === false) score += 2;
    return score;
  };

  let best: SystemVoiceInfo | null = null;
  let bestScore = -1;
  for (const v of voices) {
    const sc = scoreVoice(v);
    if (sc > bestScore) {
      bestScore = sc;
      best = v;
    }
  }
  return best;
}
