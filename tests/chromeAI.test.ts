import { describe, expect, it } from 'vitest';
import { proofreadDraftText, rewriteSentences } from '../src/shared/chromeAI';
import type { SentenceBlock } from '../src/shared/types';

describe('chromeAI fallbacks', () => {
  const sample: SentenceBlock[] = [
    {
      id: 0,
      text: 'We will utilize this tool in order to demonstrate approximately how it works.',
      cleanText: 'We will utilize this tool in order to demonstrate approximately how it works.',
    },
    {
      id: 1,
      text: 'Do not worry (this extra aside is long and optional) because it is basically fast.',
      cleanText: 'Do not worry (this extra aside is long and optional) because it is basically fast.',
    },
  ];

  it('returns original text untouched when style is original', async () => {
    const res = await rewriteSentences(sample, 'original', 'en');
    expect(res.engine).toBe('original');
    expect(res.sentences[0].text).toBe(sample[0].text);
  });

  it('simplifies formal phrases in simple/casual mode', async () => {
    const res = await rewriteSentences(sample, 'casual', 'en');
    expect(res.engine).toBe('local-rules');
    expect(res.sentences[0].text).toContain('use');
    expect(res.sentences[0].text).toContain('show');
    expect(res.sentences[0].text).toContain('about');
    expect(res.sentences[1].text.toLowerCase()).toContain("don't");
  });

  it('shortens parenthetical asides and fillers in shorter mode', async () => {
    const res = await rewriteSentences(sample, 'shorter', 'en');
    expect(res.sentences[1].text).not.toContain('(this extra aside');
    expect(res.sentences[1].text).not.toContain('basically');
  });

  it('detects repeated words, common typos, and spacing issues during proofreading', async () => {
    const res = await proofreadDraftText('This is teh the  best way to recieve updates , right?');
    expect(res.engine).toBe('local-rules');
    expect(res.suggestions.length).toBeGreaterThanOrEqual(3);
    expect(res.correctedText).toBe('This is the best way to receive updates, right?');
  });
});
