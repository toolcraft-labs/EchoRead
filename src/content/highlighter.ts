const STYLE_ID = 'echoread-highlight-styles';
const BLOCK_ATTR = 'data-echoread-block';
const ACTIVE_CLASS = 'echoread-active-block';
const WORD_HIGHLIGHT_NAME = 'echoread-word';
const SENTENCE_HIGHLIGHT_NAME = 'echoread-sentence';

interface CssHighlightRegistry {
  set(name: string, highlight: unknown): void;
  delete(name: string): boolean;
}

interface HighlightGlobal {
  Highlight?: new (...ranges: Range[]) => unknown;
  CSS?: {
    highlights?: CssHighlightRegistry;
  };
}

let currentBlockEl: Element | null = null;
let activeBlockId: number | undefined;
let lastSentenceKey = '';
let lastWordIndex = -1;
let sentenceStartOffset = 0;
let sentenceEndOffset = 0;
let wordSearchCursor = 0;

function hasCssHighlightApi(): boolean {
  const g = globalThis as unknown as HighlightGlobal;
  return Boolean(g.Highlight && g.CSS?.highlights);
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .${ACTIVE_CLASS} {
      background: linear-gradient(90deg, rgba(99, 102, 241, 0.08), rgba(139, 92, 246, 0.04)) !important;
      box-shadow: -3px 0 0 0 #6366F1 !important;
      border-radius: 6px !important;
      transition: background 180ms ease, box-shadow 180ms ease !important;
    }
    ::highlight(${SENTENCE_HIGHLIGHT_NAME}) {
      background-color: rgba(99, 102, 241, 0.16);
      color: inherit;
    }
    ::highlight(${WORD_HIGHLIGHT_NAME}) {
      background-color: rgba(99, 102, 241, 0.42);
      color: inherit;
    }
    [${BLOCK_ATTR}]:hover {
      cursor: pointer;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}

function deleteHighlight(name: string) {
  if (!hasCssHighlightApi()) return;
  try {
    (globalThis as unknown as HighlightGlobal).CSS?.highlights?.delete(name);
  } catch {
    // ignore
  }
}

function createRangeForOffsets(el: Element, start: number, end: number): Range | null {
  if (end <= start) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let cursor = 0;
  let node: Text | null;
  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;

  while ((node = walker.nextNode() as Text | null)) {
    const len = node.nodeValue?.length ?? 0;
    const nodeStart = cursor;
    const nodeEnd = cursor + len;

    if (!startNode && start >= nodeStart && start <= nodeEnd) {
      startNode = node;
      startOffset = Math.max(0, Math.min(len, start - nodeStart));
    }
    if (startNode && end >= nodeStart && end <= nodeEnd) {
      endNode = node;
      endOffset = Math.max(0, Math.min(len, end - nodeStart));
      break;
    }
    cursor = nodeEnd;
  }

  if (!startNode || !endNode) return null;
  try {
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    return range;
  } catch {
    return null;
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findWholeWordMatch(
  haystack: string,
  word: string,
  fromOffset: number,
  toOffset: number
): { start: number; end: number } | null {
  const safeFrom = Math.max(0, Math.min(haystack.length, fromOffset));
  const safeTo = Math.max(safeFrom, Math.min(haystack.length, toOffset));
  const slice = haystack.slice(safeFrom, safeTo);
  if (!slice || !word) return null;

  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])(${escapeRegex(word)})(?=$|[^\\p{L}\\p{N}])`, 'iu');
  const match = pattern.exec(slice);
  if (!match) return null;

  const prefixLen = match[1]?.length ?? 0;
  const start = safeFrom + match.index + prefixLen;
  const end = start + match[2].length;
  return { start, end };
}

function locateSentenceBounds(
  el: Element,
  sentenceText: string,
  charStart?: number,
  charEnd?: number
) {
  const fullText = el.textContent || '';
  const len = fullText.length;
  if (len === 0) {
    sentenceStartOffset = 0;
    sentenceEndOffset = 0;
    wordSearchCursor = 0;
    return;
  }

  // 1. Trust verified charStart/charEnd from extractor if it roughly matches
  if (
    typeof charStart === 'number' &&
    charStart >= 0 &&
    charStart < len
  ) {
    const expectedEnd =
      typeof charEnd === 'number' && charEnd > charStart
        ? Math.min(len, charEnd)
        : Math.min(len, charStart + sentenceText.length + 12);
    const probe = sentenceText.trim().split(/\s+/)[0]?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || '';
    const windowCheck = fullText.slice(Math.max(0, charStart - 4), Math.min(len, charStart + 24)).toLowerCase();
    if (!probe || windowCheck.includes(probe.toLowerCase())) {
      sentenceStartOffset = charStart;
      sentenceEndOffset = Math.min(len, Math.max(expectedEnd, charStart + sentenceText.length));
      wordSearchCursor = sentenceStartOffset;
      return;
    }
  }

  // 2. Fallback: locate first 2 words inside the element text
  const firstWords = sentenceText.trim().split(/\s+/).slice(0, 3).join(' ');
  const probe = firstWords.slice(0, Math.min(24, firstWords.length));
  const idx = probe ? fullText.toLowerCase().indexOf(probe.toLowerCase()) : -1;
  if (idx !== -1) {
    sentenceStartOffset = idx;
    sentenceEndOffset = Math.min(len, idx + sentenceText.length + 16);
  } else {
    sentenceStartOffset = 0;
    sentenceEndOffset = len;
  }
  wordSearchCursor = sentenceStartOffset;
}

function paintSentenceHighlight(el: Element) {
  if (!hasCssHighlightApi()) return;
  const range = createRangeForOffsets(el, sentenceStartOffset, sentenceEndOffset);
  if (!range) {
    deleteHighlight(SENTENCE_HIGHLIGHT_NAME);
    return;
  }
  try {
    const g = globalThis as unknown as HighlightGlobal;
    g.CSS!.highlights!.set(SENTENCE_HIGHLIGHT_NAME, new g.Highlight!(range));
  } catch {
    // ignore
  }
}

/**
 * Zero-DOM-mutation, whole-word boundary highlight strictly bounded inside the active sentence.
 */
function paintWordRange(el: Element, targetText: string, wordIndex: number) {
  if (!hasCssHighlightApi() || wordIndex < 0) {
    deleteHighlight(WORD_HIGHLIGHT_NAME);
    return;
  }

  const words = targetText.trim().split(/\s+/).filter(Boolean);
  const rawWord = words[wordIndex];
  if (!rawWord) {
    deleteHighlight(WORD_HIGHLIGHT_NAME);
    return;
  }

  const cleanTarget = rawWord.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (!cleanTarget) return;

  const fullText = el.textContent || '';

  // Reset search cursor when moving backwards (e.g. user seeks or new sentence)
  if (wordIndex < lastWordIndex) {
    wordSearchCursor = sentenceStartOffset;
  }

  // Search strictly forward inside [wordSearchCursor, sentenceEndOffset] first
  let hit = findWholeWordMatch(fullText, cleanTarget, wordSearchCursor, sentenceEndOffset);
  if (!hit) {
    // Retry within the entire active sentence bounds [sentenceStartOffset, sentenceEndOffset]
    hit = findWholeWordMatch(fullText, cleanTarget, sentenceStartOffset, sentenceEndOffset);
  }
  if (!hit) {
    return;
  }

  // Advance cursor strictly past this match so repeated words match the NEXT occurrence!
  wordSearchCursor = hit.end;

  const range = createRangeForOffsets(el, hit.start, hit.end);
  if (!range) return;

  try {
    const g = globalThis as unknown as HighlightGlobal;
    g.CSS!.highlights!.set(WORD_HIGHLIGHT_NAME, new g.Highlight!(range));
  } catch {
    // ignore safely
  }
}

export function highlightBlock(
  domBlockId: number | undefined,
  sentenceText: string,
  charStart: number | undefined,
  charEnd: number | undefined,
  wordIndex: number,
  autoScroll: boolean,
  enabled: boolean
) {
  if (!enabled || domBlockId === undefined) {
    clearHighlight();
    return;
  }

  ensureStyles();

  const blockChanged = activeBlockId !== domBlockId;
  if (blockChanged) {
    clearHighlight();
    const target = document.querySelector(`[${BLOCK_ATTR}="${domBlockId}"]`);
    if (!target) return;
    target.classList.add(ACTIVE_CLASS);
    currentBlockEl = target;
    activeBlockId = domBlockId;
    lastSentenceKey = '';
    lastWordIndex = -1;

    if (autoScroll) {
      const rect = target.getBoundingClientRect();
      const inComfortZone =
        rect.top > window.innerHeight * 0.2 && rect.bottom < window.innerHeight * 0.8;
      if (!inComfortZone) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  if (!currentBlockEl) return;

  const sentenceKey = `${domBlockId}::${charStart ?? -1}::${sentenceText.slice(0, 32)}`;
  if (sentenceKey !== lastSentenceKey) {
    lastSentenceKey = sentenceKey;
    lastWordIndex = -1;
    locateSentenceBounds(currentBlockEl, sentenceText, charStart, charEnd);
    paintSentenceHighlight(currentBlockEl);
    deleteHighlight(WORD_HIGHLIGHT_NAME);
  }

  if (wordIndex !== lastWordIndex) {
    paintWordRange(currentBlockEl, sentenceText, wordIndex);
    lastWordIndex = wordIndex;
  }
}

export function updateActiveWord(sentenceText: string, wordIndex: number, enabled: boolean) {
  if (!enabled || !currentBlockEl || wordIndex === lastWordIndex || wordIndex < 0) return;
  paintWordRange(currentBlockEl, sentenceText, wordIndex);
  lastWordIndex = wordIndex;
}

export function clearHighlight() {
  deleteHighlight(WORD_HIGHLIGHT_NAME);
  deleteHighlight(SENTENCE_HIGHLIGHT_NAME);
  if (currentBlockEl) {
    currentBlockEl.classList.remove(ACTIVE_CLASS);
    currentBlockEl = null;
  }
  activeBlockId = undefined;
  lastSentenceKey = '';
  lastWordIndex = -1;
  sentenceStartOffset = 0;
  sentenceEndOffset = 0;
  wordSearchCursor = 0;
}
