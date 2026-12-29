import { detectLanguageSync } from './languages';
import { cleanForSpeech, splitIntoSentences } from './textCleaner';
import type { ExtractedArticle, SentenceBlock, SmartFilters } from './types';

export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width?: number;
}

/**
 * Pure helper to reconstruct natural reading order from PDF text items.
 * Detects 2-column academic layouts (e.g. arXiv papers) and reads left col then right col.
 */
export function sortPdfItemsInReadingOrder(items: PdfTextItem[], pageWidth = 612): string[] {
  const valid = items.filter((it) => it.str && it.str.trim().length > 0);
  if (valid.length === 0) return [];

  const midpoint = pageWidth * 0.48;
  const leftItems = valid.filter((it) => it.x < midpoint - 20);
  const rightItems = valid.filter((it) => it.x > midpoint + 20);

  // Heuristic: treat as 2-column layout when both sides have substantial independent content
  const isTwoColumn =
    valid.length > 24 &&
    leftItems.length >= valid.length * 0.28 &&
    rightItems.length >= valid.length * 0.28 &&
    rightItems.every((r) => r.x > midpoint - 10 || (r.width ?? 0) < pageWidth * 0.45);

  const groupLines = (group: PdfTextItem[]): string[] => {
    const sorted = [...group].sort((a, b) => {
      const yDiff = b.y - a.y;
      if (Math.abs(yDiff) > 5) return yDiff;
      return a.x - b.x;
    });

    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;

    for (const item of sorted) {
      if (lastY !== null && Math.abs(item.y - lastY) > 5) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine ? ' ' : '') + item.str;
      }
      lastY = item.y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    return lines;
  };

  if (isTwoColumn) {
    const middleItems = valid.filter((it) => it.x >= midpoint - 20 && it.x <= midpoint + 20);
    return [...groupLines(leftItems), ...groupLines(middleItems), ...groupLines(rightItems)];
  }

  return groupLines(valid);
}

/**
 * Remove bare page numbers and headers/footers that repeat identically on >= 40% of pages.
 */
export function stripRepeatingHeadersFooters(pages: string[][]): string[][] {
  if (pages.length < 3) {
    return pages.map((lines) =>
      lines.filter((l) => !/^(?:page\s+)?\d+\s*$/i.test(l.trim()))
    );
  }

  const edgeCounts = new Map<string, number>();
  for (const lines of pages) {
    if (lines.length === 0) continue;
    const candidates = new Set<string>();
    const first = lines[0].trim();
    const last = lines[lines.length - 1].trim();
    if (first.length > 0 && first.length < 90) candidates.add(first);
    if (last.length > 0 && last.length < 90) candidates.add(last);
    for (const c of candidates) {
      edgeCounts.set(c, (edgeCounts.get(c) ?? 0) + 1);
    }
  }

  const threshold = Math.max(2, Math.floor(pages.length * 0.4));
  const noiseSet = new Set<string>();
  for (const [text, count] of edgeCounts.entries()) {
    if (count >= threshold) noiseSet.add(text);
  }

  return pages.map((lines) =>
    lines.filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return false;
      if (/^(?:page\s+)?\d+(?:\s*(?:\/|of)\s*\d+)?$/i.test(trimmed)) return false;
      if (noiseSet.has(trimmed)) return false;
      return true;
    })
  );
}

/**
 * Parse a local PDF ArrayBuffer into a clean ExtractedArticle using bundled pdfjs-dist.
 */
export async function extractPdfArticle(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  filters: SmartFilters
): Promise<ExtractedArticle> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl =
    typeof chrome !== 'undefined' && chrome.runtime?.getURL
      ? chrome.runtime.getURL('pdf.worker.mjs')
      : '';
  if (workerUrl) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  }

  const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const rawPages: string[][] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1.0 });
    const content = await page.getTextContent();

    const items: PdfTextItem[] = [];
    for (const item of content.items) {
      if ('str' in item && typeof item.str === 'string' && 'transform' in item) {
        items.push({
          str: item.str,
          x: item.transform[4] ?? 0,
          y: item.transform[5] ?? 0,
          width: item.width,
        });
      }
    }

    rawPages.push(sortPdfItemsInReadingOrder(items, viewport.width));
  }

  const cleanPages = stripRepeatingHeadersFooters(rawPages);
  const fullSample = cleanPages.flat().join(' ').slice(0, 2500);
  const detectedLang = detectLanguageSync(fullSample);

  const blocks: SentenceBlock[] = [];
  let nextId = 0;

  cleanPages.forEach((lines, pageIdx) => {
    const mergedText = lines.join(' ').replace(/-\s+/g, '').replace(/\s+/g, ' ').trim();
    if (!mergedText) return;

    if (doc.numPages > 1) {
      blocks.push({
        id: nextId++,
        text: `Page ${pageIdx + 1}`,
        cleanText: `Page ${pageIdx + 1}.`,
        isHeading: true,
        speaker: 'narrator',
      });
    }

    const cleaned = cleanForSpeech(mergedText, filters, detectedLang);
    for (const sentence of splitIntoSentences(cleaned)) {
      if (!sentence.trim()) continue;
      blocks.push({
        id: nextId++,
        text: sentence,
        cleanText: sentence,
        speaker: 'narrator',
      });
    }
  });

  const cleanTitle = fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim() || 'PDF Document';
  const wordCount = blocks.reduce(
    (sum, b) => sum + b.cleanText.split(/\s+/).filter(Boolean).length,
    0
  );

  return {
    url: `pdf://${fileName}`,
    domain: 'Local PDF',
    title: cleanTitle,
    siteName: `PDF · ${doc.numPages} page${doc.numPages === 1 ? '' : 's'}`,
    wordCount,
    detectedLang,
    sourceType: 'pdf',
    blocks,
    extractedAt: Date.now(),
  };
}
