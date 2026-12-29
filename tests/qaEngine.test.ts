import { describe, expect, it } from 'vitest';
import { answerQuestionGrounded, retrieveRelevantPassages } from '../src/shared/qaEngine';
import type { ExtractedArticle } from '../src/shared/types';

const article: ExtractedArticle = {
  url: 'https://example.com/webgpu',
  domain: 'example.com',
  title: 'Browser AI Architecture',
  wordCount: 80,
  detectedLang: 'en',
  extractedAt: Date.now(),
  blocks: [
    { id: 0, text: 'Kokoro-82M uses only 82 million parameters and runs offline in Chrome.', cleanText: 'Kokoro-82M uses only 82 million parameters and runs offline in Chrome.' },
    { id: 1, text: 'WebGPU accelerates neural synthesis faster than real time.', cleanText: 'WebGPU accelerates neural synthesis faster than real time.' },
    { id: 2, text: 'When WebGPU is unavailable, EchoRead falls back to WebAssembly automatically.', cleanText: 'When WebGPU is unavailable, EchoRead falls back to WebAssembly automatically.' },
    { id: 3, text: 'The CSS Custom Highlight API avoids DOM mutations during word spotlighting.', cleanText: 'The CSS Custom Highlight API avoids DOM mutations during word spotlighting.' },
  ],
};

describe('qaEngine', () => {
  it('retrieves the most relevant passages via BM25 scoring', () => {
    const hits = retrieveRelevantPassages(article, 'How does EchoRead avoid DOM mutations?', 2);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.join(' ')).toContain('CSS Custom Highlight API');
  });

  it('answers questions grounded locally when Gemini Nano is unavailable', async () => {
    const resp = await answerQuestionGrounded(article, 'What happens if WebGPU is unavailable?');
    expect(resp.engine).toBe('local-bm25');
    expect(resp.answer).toContain('WebAssembly');
  });

  it('handles multilingual Hindi passage retrieval', () => {
    const hiArticle: ExtractedArticle = {
      ...article,
      detectedLang: 'hi',
      blocks: [
        { id: 0, text: 'भारत में डिजिटल शिक्षा तेज़ी से बढ़ रही है।', cleanText: 'भारत में डिजिटल शिक्षा तेज़ी से बढ़ रही है।' },
        { id: 1, text: 'लोकल एआई मॉडल पूरी तरह निजी और मुफ़्त होते हैं।', cleanText: 'लोकल एआई मॉडल पूरी तरह निजी और मुफ़्त होते हैं।' },
      ],
    };
    const hits = retrieveRelevantPassages(hiArticle, 'लोकल एआई मॉडल', 1);
    expect(hits[0]).toContain('निजी');
  });
});
