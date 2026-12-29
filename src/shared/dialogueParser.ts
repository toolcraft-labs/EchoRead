import type { SentenceBlock, SpeakerRole } from './types';

export interface DialogueRun {
  text: string;
  speaker: SpeakerRole;
  isQuote: boolean;
}

const QUOTE_REGEX = /(“[^”]{4,}”|"[^"]{4,}")/g;

/**
 * Split text into alternating narrator and quoted-speech runs.
 */
export function splitDialogueRuns(text: string): DialogueRun[] {
  const runs: DialogueRun[] = [];
  let lastIndex = 0;

  QUOTE_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = QUOTE_REGEX.exec(text)) !== null) {
    const before = text.slice(lastIndex, match.index).trim();
    if (before) {
      runs.push({ text: before, speaker: 'narrator', isQuote: false });
    }
    const quoted = match[0].trim();
    if (quoted) {
      runs.push({ text: quoted, speaker: 'quote', isQuote: true });
    }
    lastIndex = match.index + match[0].length;
  }

  const after = text.slice(lastIndex).trim();
  if (after) {
    runs.push({ text: after, speaker: 'narrator', isQuote: false });
  }

  return runs;
}

/**
 * Convert a transcript into Dialogue Mode using secondary voice for blockquotes & quoted speech.
 */
export function applyDialogueMode(blocks: SentenceBlock[]): SentenceBlock[] {
  const output: SentenceBlock[] = [];
  let nextId = 0;

  for (const block of blocks) {
    if (block.isSkipped && !block.forceInclude) {
      output.push({ ...block, id: nextId++ });
      continue;
    }

    // Whole blockquote element -> secondary voice
    if (block.isQuote) {
      output.push({
        ...block,
        id: nextId++,
        speaker: 'quote',
      });
      continue;
    }

    const runs = splitDialogueRuns(block.cleanText || block.text);
    if (runs.length <= 1) {
      output.push({
        ...block,
        id: nextId++,
        speaker: runs[0]?.speaker ?? 'narrator',
      });
      continue;
    }

    // Keep the sentence split cleanly for multi-voice narration
    for (const run of runs) {
      output.push({
        ...block,
        id: nextId++,
        text: run.text,
        cleanText: run.text.replace(/^[“"]+|[”"]+$/g, '').trim() || run.text,
        isQuote: run.isQuote,
        speaker: run.speaker,
      });
    }
  }

  return output;
}
