import { describe, expect, it } from 'vitest';
import {
  buildDeterministicPodcast,
  buildQueueDigestArticle,
  buildSmartSkimSentences,
} from '../src/shared/aiModes';
import type { ExtractedArticle, QueueItem } from '../src/shared/types';

const sampleArticle: ExtractedArticle = {
  url: 'https://example.com/local-ai',
  domain: 'example.com',
  title: 'The Rise of Local Browser AI',
  siteName: 'Example Tech',
  wordCount: 120,
  detectedLang: 'en',
  extractedAt: Date.now(),
  blocks: [
    { id: 0, text: 'Local browser AI runs directly on your machine with zero cloud latency.', cleanText: 'Local browser AI runs directly on your machine with zero cloud latency.' },
    { id: 1, text: 'Why privacy matters', cleanText: 'Why privacy matters', isHeading: true },
    { id: 2, text: 'Users save over $139 per year by avoiding paid cloud reading subscriptions.', cleanText: 'Users save over $139 per year by avoiding paid cloud reading subscriptions.' },
    { id: 3, text: 'Kokoro-82M delivers human-like prosody using WebGPU acceleration.', cleanText: 'Kokoro-82M delivers human-like prosody using WebGPU acceleration.' },
    { id: 4, text: 'Even older laptops can fall back smoothly to WebAssembly execution.', cleanText: 'Even older laptops can fall back smoothly to WebAssembly execution.' },
  ],
};

describe('aiModes fallbacks', () => {
  it('builds a concise Smart Skim brief starting with the title', () => {
    const brief = buildSmartSkimSentences(sampleArticle, 3);
    expect(brief.length).toBeGreaterThan(1);
    expect(brief[0].text).toContain('The Rise of Local Browser AI');
  });

  it('builds an alternating 2-Host podcast script', () => {
    const podcast = buildDeterministicPodcast(sampleArticle);
    expect(podcast.length).toBeGreaterThanOrEqual(4);
    expect(podcast[0].speaker).toBe('hostA');
    expect(podcast[1].speaker).toBe('hostB');
  });

  it('combines queued articles into a Daily Digest podcast', () => {
    const items: QueueItem[] = [
      { id: '1', url: sampleArticle.url, domain: sampleArticle.domain, title: sampleArticle.title, wordCount: 120, addedAt: 1, article: sampleArticle },
      { id: '2', url: 'https://example.com/2', domain: 'example.com', title: 'Second Story', wordCount: 90, addedAt: 2, article: { ...sampleArticle, title: 'Second Story' } },
    ];
    const digest = buildQueueDigestArticle(items);
    expect(digest).not.toBeNull();
    expect(digest?.title).toContain('2 Articles');
    expect(digest?.sourceType).toBe('digest');
    expect(digest!.blocks.length).toBeGreaterThan(4);
  });
});
