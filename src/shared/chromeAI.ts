import type { ListeningStyle, ProofreadSuggestion, SentenceBlock } from './types';

interface GlobalExtendedAI {
  Rewriter?: {
    availability?(opts?: Record<string, unknown>): Promise<string>;
    create(opts?: Record<string, unknown>): Promise<{
      rewrite(input: string, opts?: Record<string, unknown>): Promise<string>;
      destroy?: () => void;
    }>;
  };
  Proofreader?: {
    availability?(opts?: Record<string, unknown>): Promise<string>;
    create(opts?: Record<string, unknown>): Promise<{
      proofread(input: string): Promise<{
        correctedInput?: string;
        corrected?: string;
        corrections?: Array<{
          startIndex?: number;
          endIndex?: number;
          correction?: string;
          type?: string;
          explanation?: string;
        }>;
      }>;
      destroy?: () => void;
    }>;
  };
  LanguageModel?: {
    availability?(opts?: Record<string, unknown>): Promise<string>;
    create(opts?: Record<string, unknown>): Promise<{
      prompt(input: unknown): Promise<string>;
      destroy?: () => void;
    }>;
  };
}

const COMMON_TYPOS: Record<string, string> = {
  teh: 'the',
  recieve: 'receive',
  seperate: 'separate',
  occured: 'occurred',
  definately: 'definitely',
  accomodate: 'accommodate',
  untill: 'until',
  wierd: 'weird',
  beleive: 'believe',
  goverment: 'government',
  enviroment: 'environment',
  adress: 'address',
  calender: 'calendar',
  tommorow: 'tomorrow',
  neccessary: 'necessary',
  occassion: 'occasion',
  wich: 'which',
  becuase: 'because',
};

const SIMPLE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\butilize(s|d)?\b/gi, 'use$1'],
  [/\bcommence(s|d)?\b/gi, 'start$1'],
  [/\bterminate(s|d)?\b/gi, 'end$1'],
  [/\bsubsequently\b/gi, 'later'],
  [/\bapproximately\b/gi, 'about'],
  [/\bdemonstrate(s|d)?\b/gi, 'show$1'],
  [/\bfacilitate(s|d)?\b/gi, 'help$1'],
  [/\bin order to\b/gi, 'to'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\bat this point in time\b/gi, 'now'],
  [/\bprior to\b/gi, 'before'],
  [/\bnevertheless\b/gi, 'still'],
  [/\bfurthermore\b/gi, 'also'],
  [/\bconsequently\b/gi, 'so'],
];

function applyLocalRewriteRule(text: string, style: ListeningStyle): string {
  if (style === 'original') return text;

  let out = text;

  if (style === 'simple' || style === 'casual') {
    for (const [pattern, replacement] of SIMPLE_REPLACEMENTS) {
      out = out.replace(pattern, replacement);
    }
    if (style === 'casual') {
      out = out
        .replace(/\bdo not\b/gi, "don't")
        .replace(/\bcannot\b/gi, "can't")
        .replace(/\bwill not\b/gi, "won't")
        .replace(/\bit is\b/gi, "it's")
        .replace(/\bthat is\b/gi, "that's")
        .replace(/\bwe are\b/gi, "we're")
        .replace(/\bthey are\b/gi, "they're");
    }
  }

  if (style === 'shorter') {
    // Strip parenthetical asides and verbose fillers for brisk listening
    out = out
      .replace(/\s*\([^)]{1,80}\)/g, '')
      .replace(/\b(basically|actually|literally|simply put|as a matter of fact|it is worth noting that),?\s*/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (out.length > 150) {
      const commaCut = out.indexOf(', ', 75);
      if (commaCut > 0 && commaCut < out.length - 20) {
        out = out.slice(0, commaCut) + '.';
      }
    }
  }

  return out.replace(/\s+/g, ' ').trim() || text;
}

/**
 * Rewrite sentences using Chrome Built-in Rewriter API when available,
 * upgrading to LanguageModel or deterministic simplification fallback.
 */
export async function rewriteSentences(
  sentences: SentenceBlock[],
  style: ListeningStyle,
  _lang = 'en'
): Promise<{
  sentences: SentenceBlock[];
  engine: 'chrome-rewriter' | 'gemini-nano' | 'local-rules' | 'original';
}> {
  if (style === 'original') {
    return {
      engine: 'original',
      sentences: sentences.map((s) => ({
        ...s,
        text: s.originalText ?? s.text,
        cleanText: s.originalText ?? s.cleanText,
        originalText: undefined,
      })),
    };
  }

  const g = globalThis as unknown as GlobalExtendedAI;

  // 1. Try Chrome Built-in Rewriter API
  try {
    if (g.Rewriter?.create) {
      const avail = g.Rewriter.availability ? await g.Rewriter.availability() : 'available';
      if (avail !== 'unavailable') {
        const rewriter = await g.Rewriter.create({
          tone: style === 'casual' || style === 'simple' ? 'more-casual' : 'as-is',
          length: style === 'shorter' ? 'shorter' : 'as-is',
          format: 'plain-text',
        });

        const rewritten: SentenceBlock[] = [];
        for (const s of sentences) {
          if (s.isSkipped && !s.forceInclude) {
            rewritten.push({ ...s });
            continue;
          }
          const base = s.originalText ?? s.text;
          if (base.length < 30 || s.isHeading) {
            rewritten.push({ ...s });
            continue;
          }
          const result = (await rewriter.rewrite(base)).trim() || base;
          rewritten.push({
            ...s,
            originalText: base,
            text: result,
            cleanText: result,
          });
        }
        rewriter.destroy?.();
        return { sentences: rewritten, engine: 'chrome-rewriter' };
      }
    }
  } catch {
    // Fall through to deterministic rule rewriter
  }

  // 2. Deterministic instant local rewriter (works on 100% of devices)
  const rewritten = sentences.map((s) => {
    if ((s.isSkipped && !s.forceInclude) || s.isHeading) return { ...s };
    const base = s.originalText ?? s.text;
    const next = applyLocalRewriteRule(base, style);
    return {
      ...s,
      originalText: base,
      text: next,
      cleanText: next,
    };
  });

  return { sentences: rewritten, engine: 'local-rules' };
}

/**
 * Proofread user draft text using Chrome Built-in Proofreader API when available,
 * with a fast, deterministic local grammar/typo checker fallback.
 */
export async function proofreadDraftText(text: string): Promise<{
  correctedText: string;
  suggestions: ProofreadSuggestion[];
  engine: 'chrome-proofreader' | 'local-rules';
}> {
  const g = globalThis as unknown as GlobalExtendedAI;

  // 1. Try Chrome Built-in Proofreader API
  try {
    if (g.Proofreader?.create) {
      const avail = g.Proofreader.availability ? await g.Proofreader.availability() : 'available';
      if (avail !== 'unavailable') {
        const proofreader = await g.Proofreader.create();
        const res = await proofreader.proofread(text);
        proofreader.destroy?.();

        const correctedText = res.correctedInput || res.corrected || text;
        const suggestions: ProofreadSuggestion[] = (res.corrections ?? []).slice(0, 12).map((c) => {
          const orig =
            typeof c.startIndex === 'number' && typeof c.endIndex === 'number'
              ? text.slice(c.startIndex, c.endIndex)
              : 'issue';
          return {
            original: orig,
            replacement: c.correction || '',
            reason: c.explanation || c.type || 'Grammar/spelling fix',
          };
        });

        return { correctedText, suggestions, engine: 'chrome-proofreader' };
      }
    }
  } catch {
    // Fall back to local deterministic proofreader
  }

  // 2. Local rule-based proofreader (catches repeated words, typos, double spaces, punctuation spacing)
  const suggestions: ProofreadSuggestion[] = [];
  let corrected = text;

  // Common misspellings first (so e.g. "teh the" becomes "the the" and gets deduplicated below)
  for (const [wrong, right] of Object.entries(COMMON_TYPOS)) {
    const rx = new RegExp(`\\b${wrong}\\b`, 'gi');
    corrected = corrected.replace(rx, (match) => {
      const replacement = match[0] === match[0].toUpperCase()
        ? right[0].toUpperCase() + right.slice(1)
        : right;
      suggestions.push({
        original: match,
        replacement,
        reason: 'Spelling',
      });
      return replacement;
    });
  }

  // Repeated consecutive words: "the the"
  corrected = corrected.replace(/\b([a-zA-Z]+)\s+\1\b/gi, (match, word) => {
    suggestions.push({
      original: match,
      replacement: word,
      reason: 'Repeated word',
    });
    return word;
  });

  // Space before punctuation: "hello ,"
  if (/\s+[,.;!?]/.test(corrected)) {
    suggestions.push({
      original: 'space before punctuation',
      replacement: 'remove extra space',
      reason: 'Punctuation spacing',
    });
    corrected = corrected.replace(/\s+([,.;!?])/g, '$1');
  }

  // Double spaces
  if (/ {2,}/.test(corrected)) {
    suggestions.push({
      original: 'multiple spaces',
      replacement: 'single space',
      reason: 'Spacing',
    });
    corrected = corrected.replace(/ {2,}/g, ' ');
  }

  return {
    correctedText: corrected.trim(),
    suggestions: suggestions.slice(0, 10),
    engine: 'local-rules',
  };
}

/**
 * Describe or extract text from a cropped screenshot Blob using Chrome Multimodal Prompt API.
 */
export async function narrateImageWithMultimodalAI(imageBlob: Blob): Promise<
  | { ok: true; text: string; engine: 'gemini-nano-vision' }
  | { ok: false; reason: string }
> {
  const g = globalThis as unknown as GlobalExtendedAI;
  if (!g.LanguageModel?.create) {
    return {
      ok: false,
      reason:
        'Multimodal Chrome AI is unavailable. Enable chrome://flags/#prompt-api-for-gemini-nano-multimodal-input in Chrome 138+.',
    };
  }

  try {
    const session = await g.LanguageModel.create({
      expectedInputs: [
        { type: 'text', languages: ['en'] },
        { type: 'image' },
      ],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });

    const response = await session.prompt([
      {
        role: 'user',
        content: [
          {
            type: 'text',
            value:
              'Read any visible text verbatim, or clearly explain this chart, table, diagram, or equation in 2-5 concise spoken sentences. Do not use markdown symbols.',
          },
          { type: 'image', value: imageBlob },
        ],
      },
    ]);
    session.destroy?.();

    const cleaned = (response || '').replace(/[*#`_]+/g, '').trim();
    if (!cleaned) {
      return { ok: false, reason: 'Could not extract narration from the selected image region.' };
    }
    return { ok: true, text: cleaned, engine: 'gemini-nano-vision' };
  } catch (err) {
    return {
      ok: false,
      reason:
        err instanceof Error
          ? `${err.message} (Check chrome://flags/#prompt-api-for-gemini-nano-multimodal-input)`
          : 'Multimodal image analysis failed on this device.',
    };
  }
}
