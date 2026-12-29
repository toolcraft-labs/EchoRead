import { detectLanguageSync } from '../shared/languages';
import { cleanForSpeech, splitIntoSentences } from '../shared/textCleaner';
import type { ExtractedArticle, SentenceBlock, SmartFilters } from '../shared/types';

const BLOCK_ATTR = 'data-echoread-block';

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'webpage';
  }
}

function buildArticleFromEntries(
  entries: Array<{ text: string; el?: Element; isHeading?: boolean; isQuote?: boolean; speaker?: SentenceBlock['speaker'] }>,
  title: string,
  siteName: string,
  sourceType: ExtractedArticle['sourceType'],
  filters: SmartFilters
): ExtractedArticle | null {
  const sampleText = entries.map((e) => e.text).join(' ').slice(0, 2500);
  if (sampleText.trim().length < 20) return null;

  const htmlLang = document.documentElement.lang || undefined;
  const detectedLang = detectLanguageSync(sampleText, htmlLang);

  const blocks: SentenceBlock[] = [];
  let nextBlockId = 0;
  let nextSentenceId = 0;

  for (const entry of entries) {
    const raw = entry.text.replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    const cleaned = cleanForSpeech(raw, filters, detectedLang);
    if (!cleaned) continue;

    let domBlockId: number | undefined;
    if (entry.el) {
      domBlockId = nextBlockId++;
      entry.el.setAttribute(BLOCK_ATTR, String(domBlockId));
    }

    const sentences = entry.isHeading ? [cleaned] : splitIntoSentences(cleaned);
    for (const s of sentences) {
      if (!s.trim()) continue;
      blocks.push({
        id: nextSentenceId++,
        text: s,
        cleanText: s,
        domBlockId,
        isHeading: entry.isHeading,
        isQuote: entry.isQuote,
        speaker: entry.speaker ?? 'narrator',
      });
    }
  }

  if (blocks.length === 0) return null;

  const wordCount = blocks.reduce(
    (sum, b) => sum + b.cleanText.split(/\s+/).filter(Boolean).length,
    0
  );

  return {
    url: window.location.href,
    domain: getDomain(window.location.href),
    title: title.trim() || document.title || getDomain(window.location.href),
    siteName,
    wordCount,
    detectedLang,
    htmlLang,
    sourceType,
    blocks,
    extractedAt: Date.now(),
  };
}

function extractReddit(filters: SmartFilters): ExtractedArticle | null {
  const titleEl = document.querySelector('h1');
  const title = titleEl?.textContent?.trim() || document.title;
  const entries: Array<{ text: string; el?: Element; isHeading?: boolean; speaker?: SentenceBlock['speaker'] }> = [];

  if (titleEl) {
    entries.push({ text: title, el: titleEl, isHeading: true, speaker: 'hostA' });
  }

  // Post body (new Reddit shreddit + old Reddit)
  const postBody =
    document.querySelector('[slot="text-body"]') ||
    document.querySelector('.expando .usertext-body .md') ||
    document.querySelector('shreddit-post [data-post-click-location="text-body"]');
  if (postBody?.textContent?.trim()) {
    entries.push({ text: postBody.textContent.trim(), el: postBody, speaker: 'hostA' });
  }

  // Top-level comments alternating speakers so threads sound like a discussion
  const comments = Array.from(
    document.querySelectorAll('shreddit-comment [slot="comment"], .comment .usertext-body .md')
  ).slice(0, 18);

  comments.forEach((el, idx) => {
    const txt = el.textContent?.trim();
    if (txt && txt.length > 20 && txt.length < 1800) {
      entries.push({
        text: txt,
        el,
        speaker: idx % 2 === 0 ? 'hostB' : 'hostA',
      });
    }
  });

  if (entries.length < 2) return null;
  return buildArticleFromEntries(entries, title, 'Reddit', 'reddit', filters);
}

function extractGmail(filters: SmartFilters): ExtractedArticle | null {
  const subjectEl = document.querySelector('h2.hP');
  const bodies = Array.from(document.querySelectorAll('.a3s.aiL'));
  if (bodies.length === 0) return null;

  const entries: Array<{ text: string; el?: Element; isHeading?: boolean; speaker?: SentenceBlock['speaker'] }> = [];
  const title = subjectEl?.textContent?.trim() || 'Gmail Thread';
  if (subjectEl) {
    entries.push({ text: title, el: subjectEl, isHeading: true, speaker: 'hostA' });
  }

  bodies.forEach((body, idx) => {
    const clone = body.cloneNode(true) as Element;
    clone.querySelectorAll('.gmail_quote, .gmail_signature, blockquote').forEach((n) => n.remove());
    const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length > 10) {
      entries.push({
        text,
        el: body,
        speaker: idx % 2 === 0 ? 'hostA' : 'hostB',
      });
    }
  });

  if (entries.length === 0) return null;
  return buildArticleFromEntries(entries, title, 'Gmail', 'gmail', filters);
}

function extractGitHub(filters: SmartFilters): ExtractedArticle | null {
  const bodies = Array.from(document.querySelectorAll('.markdown-body'));
  if (bodies.length === 0) return null;

  const titleEl = document.querySelector('h1, .js-issue-title, .markdown-title');
  const title = titleEl?.textContent?.trim() || document.title;
  const entries: Array<{ text: string; el?: Element; isHeading?: boolean; speaker?: SentenceBlock['speaker'] }> = [];

  if (titleEl) {
    entries.push({ text: title, el: titleEl, isHeading: true, speaker: 'narrator' });
  }

  bodies.slice(0, 12).forEach((body) => {
    const blocks = Array.from(body.querySelectorAll('h1, h2, h3, p, li, blockquote')).filter(
      (el) => !el.closest('pre') && !(el.tagName === 'LI' && el.querySelector('p'))
    );
    blocks.forEach((el) => {
      const txt = el.textContent?.trim();
      if (txt && txt.length > 10) {
        entries.push({
          text: txt,
          el,
          isHeading: /^H[1-3]$/.test(el.tagName),
          speaker: 'narrator',
        });
      }
    });
  });

  if (entries.length < 2) return null;
  return buildArticleFromEntries(entries, title, 'GitHub', 'github', filters);
}

function extractYouTube(filters: SmartFilters): ExtractedArticle | null {
  const titleEl =
    document.querySelector('h1.ytd-watch-metadata yt-formatted-string') ||
    document.querySelector('#title h1');
  const title = titleEl?.textContent?.trim() || document.title.replace(/\s*-\s*YouTube$/, '');

  const transcriptSegments = Array.from(
    document.querySelectorAll('ytd-transcript-segment-renderer .segment-text, yt-formatted-string.segment-text')
  );

  const entries: Array<{ text: string; el?: Element; isHeading?: boolean; speaker?: SentenceBlock['speaker'] }> = [];
  if (titleEl) {
    entries.push({ text: title, el: titleEl, isHeading: true, speaker: 'narrator' });
  }

  if (transcriptSegments.length > 0) {
    // Group transcript cues into natural reading lines
    let buffer = '';
    let firstEl: Element | undefined;
    transcriptSegments.forEach((seg, idx) => {
      const txt = seg.textContent?.trim();
      if (!txt) return;
      if (!firstEl) firstEl = seg;
      buffer += (buffer ? ' ' : '') + txt;
      if (buffer.length > 160 || idx === transcriptSegments.length - 1) {
        entries.push({ text: buffer, el: firstEl, speaker: 'narrator' });
        buffer = '';
        firstEl = undefined;
      }
    });
  } else {
    const descEl = document.querySelector('#description-inline-expander, #description');
    const descText = descEl?.textContent?.trim();
    if (descText && descText.length > 25) {
      entries.push({ text: descText.slice(0, 3000), el: descEl ?? undefined, speaker: 'narrator' });
    }
  }

  if (entries.length < 2) return null;
  return buildArticleFromEntries(entries, title, 'YouTube', 'youtube', filters);
}

/**
 * Run a targeted site-specific extractor if the current hostname has a smart adapter.
 */
export function trySiteAdapter(filters: SmartFilters): ExtractedArticle | null {
  const host = window.location.hostname.toLowerCase();
  if (host.includes('reddit.com')) return extractReddit(filters);
  if (host.includes('mail.google.com')) return extractGmail(filters);
  if (host.includes('github.com')) return extractGitHub(filters);
  if (host.includes('youtube.com') && window.location.pathname.includes('/watch')) {
    return extractYouTube(filters);
  }
  return null;
}

/**
 * Extract text from the currently focused input, textarea, or contenteditable compose box
 * for "Proofread My Writing" mode.
 */
export function extractActiveDraft(filters: SmartFilters): ExtractedArticle | null {
  const active = document.activeElement as HTMLElement | null;
  if (!active) return null;

  let raw = '';
  if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
    raw = active.value.trim();
  } else if (active.isContentEditable) {
    raw = (active.innerText || active.textContent || '').trim();
  }

  if (!raw || raw.length < 3) {
    // Fallback: check largest visible editable element on page
    const editables = Array.from(
      document.querySelectorAll<HTMLElement>('textarea, [contenteditable="true"]')
    );
    let bestText = '';
    for (const el of editables) {
      const txt =
        el instanceof HTMLTextAreaElement
          ? el.value.trim()
          : (el.innerText || el.textContent || '').trim();
      if (txt.length > bestText.length) bestText = txt;
    }
    raw = bestText;
  }

  if (!raw || raw.length < 3) return null;

  const paragraphs = raw.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  return buildArticleFromEntries(
    paragraphs.map((text) => ({ text, speaker: 'narrator' as const })),
    `Draft Proofread · ${document.title.slice(0, 36)}`,
    'Draft Proofread',
    'draft',
    filters
  );
}
