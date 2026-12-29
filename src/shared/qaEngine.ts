import type { ExtractedArticle, QAResponse } from './types';

const QA_STOPWORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'what', 'which', 'who', 'whom', 'whose',
  'when', 'where', 'why', 'how', 'can', 'could', 'would', 'should', 'will',
  'does', 'did', 'this', 'that', 'these', 'those', 'about', 'from', 'with',
  'for', 'and', 'but', 'not', 'you', 'your', 'into', 'have', 'has', 'had',
  'क्या', 'क्यों', 'कैसे', 'कब', 'कहाँ', 'है', 'हैं', 'और', 'के', 'का', 'की', 'को', 'में',
]);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(
    (t) => !QA_STOPWORDS.has(t)
  );
}

/**
 * Retrieve the most relevant sentences from an article using lightweight BM25-style scoring.
 * Unicode-aware so it works for English, Hindi, Spanish, French, Arabic, etc.
 */
export function retrieveRelevantPassages(
  article: ExtractedArticle,
  question: string,
  topK = 3
): string[] {
  const qTokens = tokenize(question);
  const candidates = article.blocks.filter(
    (b) => (!b.isSkipped || b.forceInclude) && b.cleanText.trim().length > 15
  );
  if (candidates.length === 0) return [];
  if (qTokens.length === 0) {
    return candidates.slice(0, topK).map((c) => c.text);
  }

  const docs = candidates.map((c) => tokenize(c.cleanText));
  const avgLen =
    docs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, docs.length);

  // Document frequencies
  const df = new Map<string, number>();
  for (const tokens of docs) {
    for (const uniq of new Set(tokens)) {
      df.set(uniq, (df.get(uniq) ?? 0) + 1);
    }
  }

  const N = docs.length;
  const k1 = 1.4;
  const b = 0.75;

  const scored = candidates.map((cand, idx) => {
    const tokens = docs[idx];
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);

    let score = 0;
    for (const qt of qTokens) {
      const f = tf.get(qt) ?? 0;
      if (f === 0) continue;
      const docFreq = df.get(qt) ?? 0;
      const idf = Math.log((N - docFreq + 0.5) / (docFreq + 0.5) + 1);
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * tokens.length) / Math.max(1, avgLen))));
    }

    if (cand.isHeading && score > 0) score *= 1.15;
    return { idx, text: cand.text, score };
  });

  const hits = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .sort((a, b) => a.idx - b.idx);

  if (hits.length === 0) {
    return candidates.slice(0, Math.min(2, candidates.length)).map((c) => c.text);
  }

  return hits.map((h) => h.text);
}

interface GlobalLanguageModel {
  LanguageModel?: {
    availability?(opts?: Record<string, unknown>): Promise<string>;
    create(): Promise<{ prompt(text: string): Promise<string>; destroy?: () => void }>;
  };
}

/**
 * Answer a user's question grounded strictly in the loaded article.
 * Uses Chrome Built-in Gemini Nano when available; falls back to deterministic BM25 retrieval.
 */
export async function answerQuestionGrounded(
  article: ExtractedArticle,
  question: string
): Promise<QAResponse> {
  const passages = retrieveRelevantPassages(article, question, 4);
  const context = passages.join('\n- ');

  const g = globalThis as unknown as GlobalLanguageModel;
  try {
    if (g.LanguageModel?.create) {
      const avail = g.LanguageModel.availability
        ? await g.LanguageModel.availability()
        : 'available';
      if (avail !== 'unavailable') {
        const session = await g.LanguageModel.create();
        const prompt = `Answer the user's question concisely in 2-3 clear spoken sentences using ONLY the provided article excerpts. Respond in the same language as the question.

Title: ${article.title}
Excerpts:
- ${context}

Question: ${question}`;
        const reply = (await session.prompt(prompt)).trim();
        session.destroy?.();
        if (reply.length > 0) {
          return {
            question,
            answer: reply,
            engine: 'gemini-nano',
            timestamp: Date.now(),
          };
        }
      }
    }
  } catch {
    // Gracefully fall back to local BM25 answer
  }

  const fallbackAnswer =
    passages.length > 0
      ? `Based on this page: ${passages.slice(0, 2).join(' ')}`
      : 'I could not find a direct answer to that on this page.';

  return {
    question,
    answer: fallbackAnswer,
    engine: 'local-bm25',
    timestamp: Date.now(),
  };
}
