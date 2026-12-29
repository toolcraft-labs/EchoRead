import type { SmartFilters } from './types';

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc',
  'e.g', 'i.e', 'fig', 'eq', 'al', 'no', 'vol', 'ch', 'sec', 'inc',
  'ltd', 'co', 'corp', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul',
  'aug', 'sep', 'sept', 'oct', 'nov', 'dec', 'u.s', 'u.k', 'ph.d',
]);

const ACRONYM_MAP: Array<[RegExp, string]> = [
  [/\be\.g\.,?/gi, 'for example,'],
  [/\bi\.e\.,?/gi, 'that is,'],
  [/\betc\./gi, 'etcetera.'],
  [/\bvs\.\s/gi, 'versus '],
  [/\bw\/\s/gi, 'with '],
  [/\bAPI\b/g, 'A P I'],
  [/\bLLM\b/g, 'L L M'],
  [/\bLLMs\b/g, 'L L Ms'],
  [/\bURL\b/g, 'U R L'],
  [/\bURLs\b/g, 'U R Ls'],
  [/\bCLI\b/g, 'C L I'],
  [/\bUI\b/g, 'U I'],
  [/\bUX\b/g, 'U X'],
  [/\bSDK\b/g, 'S D K'],
];

/**
 * Clean raw webpage text for pleasant natural-sounding speech.
 * English-specific acronym expansions only run when lang starts with 'en'.
 */
export function cleanForSpeech(raw: string, filters: SmartFilters, lang = 'en'): string {
  let text = raw.replace(/\s+/g, ' ').trim();
  if (!text) return '';

  const isEnglish = (lang || 'en').toLowerCase().startsWith('en');

  // Remove zero-width / weird invisible characters
  text = text.replace(/[\u200B-\u200D\uFEFF]/g, '');

  // Remove inline markdown links keeping label: [label](https://...) -> label
  text = text.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1');

  if (filters.skipUrls) {
    text = text.replace(/\bhttps?:\/\/[^\s)>"']+/gi, ' ');
    text = text.replace(/\bwww\.[^\s)>"']+/gi, ' ');
  }

  if (filters.skipCitations) {
    text = text.replace(/\[\s*(?:\d+(?:\s*[-–,]\s*\d+)*|citation needed|note \d+)\s*\]/gi, '');
    text = text.replace(
      /\(\s*[A-Z][a-zA-Z'’-]+(?:\s+et\s+al\.|\s+(?:&|and)\s+[A-Z][a-zA-Z'’-]+)?,?\s*(?:19|20)\d{2}[a-z]?(?:\s*;\s*[A-Z][^)]*(?:19|20)\d{2}[a-z]?)*\s*\)/g,
      ''
    );
    text = text.replace(/([.!?।॥。！？])\d{1,3}(?=\s|$)/g, '$1');
  }

  if (filters.expandAcronyms && isEnglish) {
    for (const [pattern, replacement] of ACRONYM_MAP) {
      text = text.replace(pattern, replacement);
    }
  }

  // Normalize smart symbols & punctuation for smoother prosody
  if (isEnglish) {
    text = text.replace(/&/g, ' and ');
  }

  text = text
    .replace(/[•◦▪▸►]/g, '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+([,.;:!?।॥])/g, '$1')
    .replace(/([,;:]){2,}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

/**
 * Split a long clause exceeding maxLen at a natural boundary.
 */
function splitLongClause(sentence: string, maxLen = 260): string[] {
  if (sentence.length <= maxLen) return [sentence];
  const parts: string[] = [];
  let remaining = sentence.trim();

  while (remaining.length > maxLen) {
    const window = remaining.slice(0, maxLen);
    let cut = Math.max(window.lastIndexOf('; '), window.lastIndexOf(': '), window.lastIndexOf('；'), window.lastIndexOf('、'));
    if (cut < maxLen * 0.45) {
      cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('，'));
    }
    if (cut < maxLen * 0.45) {
      cut = window.lastIndexOf(' ');
    }
    if (cut <= 0) cut = maxLen;

    const head = remaining.slice(0, cut + 1).trim();
    if (head) parts.push(head);
    remaining = remaining.slice(cut + 1).trim();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

const ASCII_TERMINATORS = new Set(['.', '!', '?']);
const SCRIPT_TERMINATORS = new Set(['।', '॥', '。', '！', '？', '؟']);

/**
 * Segment text into natural speech sentences across Latin, Devanagari, Arabic, and CJK scripts.
 */
export function splitIntoSentences(text: string, maxLen = 260): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const results: string[] = [];
  let start = 0;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const isAsciiEnd = ASCII_TERMINATORS.has(ch);
    const isScriptEnd = SCRIPT_TERMINATORS.has(ch);
    if (!isAsciiEnd && !isScriptEnd) continue;

    // Skip ellipsis runs
    if (ch === '.' && (normalized[i + 1] === '.' || normalized[i - 1] === '.')) {
      continue;
    }
    // Skip decimals / version numbers like 3.14 or v1.0
    if (ch === '.' && /\d/.test(normalized[i - 1] || '') && /\d/.test(normalized[i + 1] || '')) {
      continue;
    }

    // Consume trailing quotes/closing brackets
    let endIdx = i + 1;
    while (endIdx < normalized.length && /["'”’)\]」』》]/.test(normalized[endIdx])) {
      endIdx++;
    }

    // Non-Latin terminators (।, 。, ！, ？, ؟) can split immediately without requiring whitespace
    const nextChar = normalized[endIdx];
    if (isAsciiEnd && nextChar !== undefined && !/\s/.test(nextChar)) {
      continue;
    }

    // Protect common Latin abbreviations
    if (ch === '.') {
      const before = normalized.slice(start, i);
      const lastToken = (before.split(/\s+/).pop() || '').toLowerCase().replace(/^["'(“]+/, '');
      if (
        ABBREVIATIONS.has(lastToken) ||
        (/^[a-z]$/.test(lastToken) && before.length > 0) ||
        /^[a-z]\.[a-z]$/.test(lastToken)
      ) {
        continue;
      }
    }

    const candidate = normalized.slice(start, endIdx).trim();
    if (candidate) {
      results.push(...splitLongClause(candidate, maxLen));
    }
    start = endIdx;
    while (start < normalized.length && /\s/.test(normalized[start])) start++;
    i = start - 1;
  }

  const tail = normalized.slice(start).trim();
  if (tail) {
    results.push(...splitLongClause(tail, maxLen));
  }

  return results;
}

const CJK_REGEX = /[\u3040-\u30FF\u4E00-\u9FFF]/;

/**
 * Estimate word timing intervals for smooth live word spotlighting.
 * Gracefully handles spaceless CJK text by chunking characters.
 */
export function estimateWordTimings(text: string, durationSec: number): WordTiming[] {
  const trimmed = text.trim();
  if (!trimmed || durationSec <= 0) return [];

  let words: string[];
  if (!trimmed.includes(' ') && CJK_REGEX.test(trimmed)) {
    words = trimmed.match(/.{1,3}/gu) ?? [trimmed];
  } else {
    words = trimmed.split(/\s+/).filter(Boolean);
  }
  if (words.length === 0) return [];

  const weights = words.map((w) => {
    const cleanLen = w.replace(/[^\p{L}\p{N}]/gu, '').length;
    let weight = Math.max(1.5, cleanLen * 0.85 + 1.1);
    if (/[,;:，；、]$/.test(w)) weight += 2.2;
    if (/[.!?।॥。！？؟]$/.test(w)) weight += 3.2;
    return weight;
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let cursor = 0;

  return words.map((word, idx) => {
    const span = (weights[idx] / totalWeight) * durationSec;
    const timing: WordTiming = {
      word,
      startSec: cursor,
      endSec: cursor + span,
    };
    cursor += span;
    return timing;
  });
}

export function findActiveWordIndex(timings: WordTiming[], currentSec: number): number {
  if (timings.length === 0) return -1;
  for (let i = 0; i < timings.length; i++) {
    if (currentSec <= timings[i].endSec) return i;
  }
  return timings.length - 1;
}

/**
 * Map a character offset (e.g. from chrome.tts 'word' event charIndex)
 * to the exact 0-based word index inside `text`.
 */
export function charIndexToWordIndex(text: string, charIndex: number): number {
  const trimmed = text.trim();
  if (!trimmed) return -1;
  const clamped = Math.max(0, Math.min(text.length, charIndex));

  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  let idx = 0;
  let lastIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (clamped < end) {
      return idx;
    }
    lastIdx = idx;
    idx++;
  }
  return lastIdx;
}

export function estimateReadingSeconds(wordCount: number, speed = 1.0): number {
  const baseWpm = 165;
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.round((wordCount / (baseWpm * Math.max(0.5, speed))) * 60));
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
