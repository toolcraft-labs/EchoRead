import { describe, expect, it } from 'vitest';
import { applyDialogueMode, splitDialogueRuns } from '../src/shared/dialogueParser';

describe('dialogueParser', () => {
  it('splits alternating narrator and quoted speech runs', () => {
    const runs = splitDialogueRuns('Maya smiled and said "Local AI changes everything." Then she left.');
    expect(runs).toEqual([
      { text: 'Maya smiled and said', speaker: 'narrator', isQuote: false },
      { text: '"Local AI changes everything."', speaker: 'quote', isQuote: true },
      { text: 'Then she left.', speaker: 'narrator', isQuote: false },
    ]);
  });

  it('assigns quote speaker role to blockquotes and inline quotes', () => {
    const blocks = [
      { id: 0, text: 'A quote block', cleanText: 'A quote block', isQuote: true },
      { id: 1, text: 'She asked “Are we ready?” quickly.', cleanText: 'She asked “Are we ready?” quickly.' },
    ];
    const result = applyDialogueMode(blocks);
    expect(result[0].speaker).toBe('quote');
    expect(result.some((b) => b.speaker === 'narrator')).toBe(true);
    expect(result.filter((b) => b.speaker === 'quote').length).toBeGreaterThanOrEqual(2);
  });
});
