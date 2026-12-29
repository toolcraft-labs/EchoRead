import { describe, expect, it } from 'vitest';
import {
  sortPdfItemsInReadingOrder,
  stripRepeatingHeadersFooters,
  type PdfTextItem,
} from '../src/shared/pdfExtractor';

describe('pdfExtractor', () => {
  it('sorts single-column PDF items top-to-bottom then left-to-right', () => {
    const items: PdfTextItem[] = [
      { str: 'world', x: 100, y: 700 },
      { str: 'Hello', x: 50, y: 700 },
      { str: 'Line two', x: 50, y: 680 },
    ];
    expect(sortPdfItemsInReadingOrder(items, 612)).toEqual(['Hello world', 'Line two']);
  });

  it('detects 2-column academic layouts and reads left column before right column', () => {
    const items: PdfTextItem[] = [];
    for (let i = 0; i < 15; i++) {
      items.push({ str: `L${i}`, x: 40, y: 700 - i * 18, width: 120 });
      items.push({ str: `R${i}`, x: 350, y: 700 - i * 18, width: 120 });
    }
    const lines = sortPdfItemsInReadingOrder(items, 612);
    expect(lines[0]).toBe('L0');
    expect(lines[14]).toBe('L14');
    expect(lines[15]).toBe('R0');
  });

  it('strips repeating headers, footers, and bare page numbers', () => {
    const pages = [
      ['Journal Header 2026', 'Body A', '1'],
      ['Journal Header 2026', 'Body B', '2'],
      ['Journal Header 2026', 'Body C', '3'],
      ['Journal Header 2026', 'Body D', 'Page 4'],
    ];
    const cleaned = stripRepeatingHeadersFooters(pages);
    expect(cleaned).toEqual([['Body A'], ['Body B'], ['Body C'], ['Body D']]);
  });
});
