import Defuddle from 'defuddle';
import { Readability } from '@mozilla/readability';
import { detectLanguageSync } from '../shared/languages';
import { cleanForSpeech, splitIntoSentences } from '../shared/textCleaner';
import { trySiteAdapter } from './siteAdapters';
import type { ExtractedArticle, SentenceBlock, SmartFilters } from '../shared/types';

const BLOCK_ATTR = 'data-echoread-block';

export function clearBlockTags() {
  document.querySelectorAll(`[${BLOCK_ATTR}]`).forEach((el) => {
    el.removeAttribute(BLOCK_ATTR);
  });
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'webpage';
  }
}

function normalizeForMatch(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function isVisibleElement(el: Element): boolean {
  const htmlEl = el as HTMLElement;
  if (htmlEl.closest('#echoread-miniplayer-host') || htmlEl.closest('#echoread-picker-host')) {
    return false;
  }
  const style = window.getComputedStyle(htmlEl);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  const rect = htmlEl.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findArticleRoot(): Element {
  const selectors = [
    'article',
    'main article',
    '[role="main"] article',
    'main',
    '[role="main"]',
    '.post-content',
    '.article-content',
    '.entry-content',
    '#content',
  ];

  let best: Element | null = null;
  let bestScore = 0;

  for (const sel of selectors) {
    const candidates = Array.from(document.querySelectorAll(sel));
    for (const el of candidates) {
      if (!isVisibleElement(el)) continue;
      const pCount = el.querySelectorAll('p').length;
      const textLen = (el.textContent || '').trim().length;
      const score = textLen + pCount * 120;
      if (score > bestScore && textLen > 200) {
        best = el;
        bestScore = score;
      }
    }
    if (best && bestScore > 1200) break;
  }

  return best || document.body;
}

function shouldSkipContainer(el: Element): boolean {
  return Boolean(
    el.closest(
      'nav, header, footer, aside, [role="navigation"], [role="banner"], [role="contentinfo"], .sidebar, .comments, #comments, .ad, .ads, .advertisement, .cookie-banner, script, style, noscript, svg'
    )
  );
}

/**
 * Extract sentences anchored to live DOM elements inside a specific container root.
 */
function extractBlocksFromRoot(
  root: Element,
  filters: SmartFilters,
  detectedLang: string,
  ignoreContainerSkip = false
): SentenceBlock[] {
  const blockSelector = 'h1, h2, h3, h4, p, blockquote, li, pre, figcaption, td, th';
  let rawElements = Array.from(root.querySelectorAll(blockSelector));

  // If the picked root itself is a leaf block (like a single <p> or <blockquote>)
  if (rawElements.length === 0) {
    rawElements = [root];
  }

  const elements = rawElements.filter((el) => {
    if (!isVisibleElement(el)) return false;
    if (!ignoreContainerSkip && shouldSkipContainer(el)) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === 'li' && el.querySelector('p')) return false;
    if (tag === 'blockquote' && el.querySelector('p')) return false;
    if (tag === 'pre' && el.closest('pre') !== el) return false;
    if ((tag === 'td' || tag === 'th') && el.querySelector('p')) return false;
    return true;
  });

  // Sort by visual reading order when CSS Grid/Flexbox reorders elements
  elements.sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    const topDiff = ra.top - rb.top;
    if (Math.abs(topDiff) > 12) return topDiff;
    return ra.left - rb.left;
  });

  const blocks: SentenceBlock[] = [];
  let nextBlockId = 0;
  let nextSentenceId = 0;
  const seenNormalized = new Set<string>();

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!rawText) continue;

    if (
      rawText.length < 18 &&
      !tag.startsWith('h') &&
      tag !== 'pre' &&
      !ignoreContainerSkip
    ) {
      continue;
    }

    const norm = normalizeForMatch(rawText);
    if (norm.length < 3 || seenNormalized.has(norm)) continue;
    seenNormalized.add(norm);

    const domBlockId = nextBlockId++;
    el.setAttribute(BLOCK_ATTR, String(domBlockId));

    if (tag === 'pre') {
      const codeSnippet = rawText.slice(0, 140) + (rawText.length > 140 ? '...' : '');
      blocks.push({
        id: nextSentenceId++,
        text: codeSnippet,
        cleanText: cleanForSpeech(rawText.slice(0, 500), filters, detectedLang),
        domBlockId,
        isSkipped: filters.skipCodeBlocks,
        skipReason: 'Code block',
        speaker: 'narrator',
      });
      continue;
    }

    if (tag === 'figcaption') {
      const cleanedCaption = cleanForSpeech(rawText, filters, detectedLang);
      if (!cleanedCaption) continue;
      blocks.push({
        id: nextSentenceId++,
        text: rawText,
        cleanText: cleanedCaption,
        domBlockId,
        isSkipped: filters.skipCaptions,
        skipReason: 'Image caption',
        speaker: 'narrator',
      });
      continue;
    }

    const isHeading = tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4';
    const isQuote = tag === 'blockquote';
    const cleaned = cleanForSpeech(rawText, filters, detectedLang);
    if (!cleaned) continue;

    const sentences = isHeading ? [cleaned] : splitIntoSentences(cleaned);
    let searchCursor = 0;

    for (const sentence of sentences) {
      if (!sentence.trim()) continue;
      const probe = sentence.slice(0, Math.min(24, sentence.length));
      let charStart = rawText.indexOf(probe, searchCursor);
      if (charStart === -1) {
        charStart = rawText.toLowerCase().indexOf(probe.toLowerCase(), searchCursor);
      }
      if (charStart === -1) charStart = searchCursor;
      const charEnd = Math.min(rawText.length, charStart + sentence.length);
      searchCursor = Math.max(searchCursor, charEnd - 6);

      blocks.push({
        id: nextSentenceId++,
        text: sentence,
        cleanText: sentence,
        domBlockId,
        charStart,
        charEnd,
        isHeading,
        isQuote,
        speaker: isQuote ? 'quote' : 'narrator',
      });
    }
  }

  return blocks;
}

/**
 * Extract the main readable article using:
 *  1. Smart Site Adapters (Reddit, Gmail, GitHub, YouTube)
 *  2. Defuddle (modern, forgiving extraction)
 *  3. Mozilla Readability fallback
 * All anchored to live DOM elements for zero-flicker highlighting.
 */
export function extractPageArticle(filters: SmartFilters): ExtractedArticle {
  clearBlockTags();

  // 1. Try specialized site adapter first
  const adapted = trySiteAdapter(filters);
  if (adapted && adapted.blocks.length >= 2) {
    return adapted;
  }

  const url = window.location.href;
  const domain = getDomain(url);
  const htmlLang = document.documentElement.lang || undefined;

  let parsedTitle = document.title || domain;
  let byline: string | undefined;
  let siteName: string | undefined;
  let fallbackHtmlOrText: string | null = null;

  // 2. Defuddle extraction (better on modern web layouts, footnotes, callouts, math)
  try {
    const clone = document.cloneNode(true) as Document;
    const result = new Defuddle(clone, { url }).parse();
    if (result) {
      if (result.title) parsedTitle = result.title.trim();
      if (result.author) byline = result.author.trim();
      if (result.site) siteName = result.site.trim();
      if (result.content && result.content.trim().length > 150) {
        const temp = document.createElement('div');
        temp.innerHTML = result.content;
        fallbackHtmlOrText = temp.innerText || temp.textContent || null;
      }
    }
  } catch {
    // Fall through to Readability
  }

  // 3. Mozilla Readability fallback if Defuddle returned sparse metadata/content
  if (!fallbackHtmlOrText) {
    try {
      const clone = document.cloneNode(true) as Document;
      const reader = new Readability(clone);
      const parsed = reader.parse();
      if (parsed) {
        if (parsed.title) parsedTitle = parsed.title.trim();
        if (parsed.byline) byline = parsed.byline.trim();
        if (parsed.siteName) siteName = parsed.siteName.trim();
        if (parsed.textContent && parsed.textContent.trim().length > 150) {
          fallbackHtmlOrText = parsed.textContent;
        }
      }
    } catch {
      // Continue with live DOM extraction
    }
  }

  const root = findArticleRoot();
  const sampleText = (fallbackHtmlOrText || root.textContent || '').slice(0, 2500);
  const detectedLang = detectLanguageSync(sampleText, htmlLang);

  let blocks = extractBlocksFromRoot(root, filters, detectedLang, false);

  // Use cleaned Defuddle/Readability text if live DOM yielded too few blocks
  if (blocks.length < 3 && fallbackHtmlOrText) {
    const paragraphs = fallbackHtmlOrText
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter((p) => p.length > 24);

    let id = 0;
    blocks = [];
    for (const p of paragraphs) {
      const cleaned = cleanForSpeech(p, filters, detectedLang);
      for (const s of splitIntoSentences(cleaned)) {
        blocks.push({ id: id++, text: s, cleanText: s, speaker: 'narrator' });
      }
    }
  }

  const wordCount = blocks
    .filter((b) => !b.isSkipped)
    .reduce((sum, b) => sum + b.cleanText.split(/\s+/).filter(Boolean).length, 0);

  return {
    url,
    domain,
    title: parsedTitle,
    byline,
    siteName: siteName || domain,
    wordCount,
    detectedLang,
    htmlLang,
    sourceType: 'page',
    blocks,
    extractedAt: Date.now(),
  };
}

/**
 * Extract ONLY a specific user-selected DOM region (used by Hover-Lasso Region Picker).
 */
export function extractElementArticle(el: Element, filters: SmartFilters): ExtractedArticle | null {
  clearBlockTags();
  const raw = (el.textContent || '').replace(/\s+/g, ' ').trim();
  if (raw.length < 10) return null;

  const htmlLang = document.documentElement.lang || undefined;
  const detectedLang = detectLanguageSync(raw.slice(0, 2500), htmlLang);
  const blocks = extractBlocksFromRoot(el, filters, detectedLang, true);
  if (blocks.length === 0) return null;

  const wordCount = blocks
    .filter((b) => !b.isSkipped)
    .reduce((sum, b) => sum + b.cleanText.split(/\s+/).filter(Boolean).length, 0);

  return {
    url: window.location.href,
    domain: getDomain(window.location.href),
    title: `Selected Section · ${document.title.slice(0, 38) || getDomain(window.location.href)}`,
    siteName: getDomain(window.location.href),
    wordCount,
    detectedLang,
    htmlLang,
    sourceType: 'region',
    isSelection: true,
    blocks,
    extractedAt: Date.now(),
  };
}

/**
 * Extract only the user's highlighted selection with automatic language detection.
 */
export function extractSelectionArticle(filters: SmartFilters, fallbackText?: string): ExtractedArticle | null {
  const selected = (window.getSelection()?.toString() || fallbackText || '').trim();
  if (!selected) return null;

  const url = window.location.href;
  const domain = getDomain(url);
  const htmlLang = document.documentElement.lang || undefined;
  const detectedLang = detectLanguageSync(selected, htmlLang);
  const cleaned = cleanForSpeech(selected, filters, detectedLang);
  const sentences = splitIntoSentences(cleaned);
  if (sentences.length === 0) return null;

  const blocks: SentenceBlock[] = sentences.map((s, id) => ({
    id,
    text: s,
    cleanText: s,
    speaker: 'narrator',
  }));

  return {
    url,
    domain,
    title: `Selection · ${document.title.slice(0, 42) || domain}`,
    siteName: domain,
    wordCount: cleaned.split(/\s+/).filter(Boolean).length,
    detectedLang,
    htmlLang,
    isSelection: true,
    sourceType: 'region',
    blocks,
    extractedAt: Date.now(),
  };
}
