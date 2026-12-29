import { describe, expect, it } from 'vitest';
import {
  charIndexToWordIndex,
  cleanForSpeech,
  estimateWordTimings,
  findActiveWordIndex,
  formatDuration,
  splitIntoSentences,
} from '../src/shared/textCleaner';
import { DEFAULT_SETTINGS } from '../src/shared/types';

describe('textCleaner', () => {
  it('removes raw URLs and academic citations when filters are enabled', () => {
    const raw =
      'Local AI is growing fast [12, 13]. Read more at https://example.com/blog/post (Smith et al., 2024).';
    const cleaned = cleanForSpeech(raw, DEFAULT_SETTINGS.filters);
    expect(cleaned).not.toContain('https://');
    expect(cleaned).not.toContain('[12, 13]');
    expect(cleaned).not.toContain('(Smith et al., 2024)');
    expect(cleaned).toContain('Local AI is growing fast');
  });

  it('expands abbreviations and acronyms only for English', () => {
    const en = cleanForSpeech('Use an API, e.g. for local LLM inference.', DEFAULT_SETTINGS.filters, 'en');
    expect(en).toContain('A P I');
    expect(en).toContain('for example');
    expect(en).toContain('L L M');

    const hi = cleanForSpeech('यह एक API और UI उदाहरण है।', DEFAULT_SETTINGS.filters, 'hi');
    expect(hi).toContain('API');
    expect(hi).toContain('UI');
  });

  it('splits sentences while preserving abbreviations and decimals', () => {
    const text = 'Dr. Smith tested v1.0 at 3.14 seconds. It worked remarkably well! Ready?';
    const parts = splitIntoSentences(text);
    expect(parts).toEqual([
      'Dr. Smith tested v1.0 at 3.14 seconds.',
      'It worked remarkably well!',
      'Ready?',
    ]);
  });

  it('splits multilingual sentences with Devanagari, CJK, and Arabic terminators', () => {
    expect(splitIntoSentences('पहला वाक्य है। दूसरा वाक्य यहाँ है।')).toEqual([
      'पहला वाक्य है।',
      'दूसरा वाक्य यहाँ है।',
    ]);
    expect(splitIntoSentences('今日は晴れです。明日も晴れます！')).toEqual([
      '今日は晴れです。',
      '明日も晴れます！',
    ]);
    expect(splitIntoSentences('كيف حالك؟ أنا بخير.')).toEqual([
      'كيف حالك؟',
      'أنا بخير.',
    ]);
  });

  it('computes monotonically increasing word timings and handles spaceless CJK', () => {
    const timings = estimateWordTimings('Hello world, this is EchoRead.', 3.0);
    expect(timings).toHaveLength(5);
    expect(timings[0].startSec).toBe(0);
    expect(timings[4].endSec).toBeCloseTo(3.0, 2);
    expect(findActiveWordIndex(timings, 0.05)).toBe(0);
    expect(findActiveWordIndex(timings, 2.95)).toBe(4);

    const cjkTimings = estimateWordTimings('これは日本語のテストです。', 2.4);
    expect(cjkTimings.length).toBeGreaterThan(1);
    expect(cjkTimings[cjkTimings.length - 1].endSec).toBeCloseTo(2.4, 2);
  });

  it('maps chrome.tts charIndex accurately to word index', () => {
    const sample = 'Hello   world,  this is EchoRead.';
    expect(charIndexToWordIndex(sample, 0)).toBe(0);   // Hello
    expect(charIndexToWordIndex(sample, 4)).toBe(0);   // still inside Hello
    expect(charIndexToWordIndex(sample, 8)).toBe(1);   // world,
    expect(charIndexToWordIndex(sample, 16)).toBe(2);  // this
    expect(charIndexToWordIndex(sample, 24)).toBe(4);  // EchoRead.
    expect(charIndexToWordIndex(sample, 999)).toBe(4); // clamped to last word
    expect(charIndexToWordIndex('   ', 0)).toBe(-1);

    const hi = 'नमस्ते दुनिया यह EchoRead है।';
    expect(charIndexToWordIndex(hi, 0)).toBe(0);
    expect(charIndexToWordIndex(hi, 7)).toBe(1);
  });

  it('formats durations cleanly', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3660)).toBe('1h 1m');
  });
});
