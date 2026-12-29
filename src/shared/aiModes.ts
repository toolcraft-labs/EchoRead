import { applyDialogueMode } from './dialogueParser';
import { getPrimaryLang, translateSentencesOnDevice } from './languages';
import { cleanForSpeech, splitIntoSentences } from './textCleaner';
import type {
  ExtractedArticle,
  ListeningMode,
  ModeTranscript,
  QueueItem,
  SentenceBlock,
  SmartFilters,
} from './types';

interface BuiltInSummarizer {
  summarize(input: string, options?: { context?: string }): Promise<string>;
  destroy(): void;
}

interface BuiltInLanguageModel {
  prompt(input: string): Promise<string>;
  destroy(): void;
}

interface GlobalAI {
  Summarizer?: {
    availability(opts?: Record<string, unknown>): Promise<string>;
    create(opts?: Record<string, unknown>): Promise<BuiltInSummarizer>;
  };
  LanguageModel?: {
    availability?(opts?: Record<string, unknown>): Promise<string>;
    create(opts?: Record<string, unknown>): Promise<BuiltInLanguageModel>;
  };
}

export interface BuiltInAICapabilities {
  summarizer: boolean;
  languageModel: boolean;
}

export async function detectBuiltInAI(): Promise<BuiltInAICapabilities> {
  const g = globalThis as unknown as GlobalAI;
  let summarizer = false;
  let languageModel = false;

  try {
    if (g.Summarizer?.availability) {
      const state = await g.Summarizer.availability({
        type: 'key-points',
        format: 'plain-text',
        length: 'medium',
      });
      summarizer = state !== 'unavailable';
    }
  } catch {
    summarizer = false;
  }

  try {
    if (g.LanguageModel) {
      if (g.LanguageModel.availability) {
        const state = await g.LanguageModel.availability();
        languageModel = state !== 'unavailable';
      } else {
        languageModel = true;
      }
    }
  } catch {
    languageModel = false;
  }

  return { summarizer, languageModel };
}

const STOP_WORDS = new Set([
  'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
  'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'this', 'that',
  'these', 'those', 'it', 'its', 'as', 'if', 'not', 'can', 'will', 'would',
  'should', 'could', 'have', 'has', 'had', 'do', 'does', 'did', 'about', 'into',
  'que', 'los', 'las', 'del', 'para', 'con', 'por', 'una', 'est', 'les', 'des',
  'pour', 'dans', 'une', 'der', 'die', 'das', 'und', 'ist', 'ein', 'eine', 'mit',
  'है', 'हैं', 'और', 'के', 'का', 'की', 'को', 'में', 'से', 'पर', 'यह', 'था', 'थे',
]);

interface BriefTemplates {
  briefTitle: (title: string) => string;
  podIntroA: (title: string, site: string) => string;
  podIntroB: string;
  podLead: (line: string) => string;
  podWrap: (line: string) => string;
  podHeading: (line: string) => string;
  podOutro: string;
}

const TEMPLATES: Record<string, BriefTemplates> = {
  en: {
    briefTitle: (title) => `Quick brief: ${title}`,
    podIntroA: (title, site) => `Welcome back! Today we are diving into "${title}" from ${site}.`,
    podIntroB: 'Good pick. Give us the headline version — what stood out most in this piece?',
    podLead: (line) => `Right from the top, the core idea is this: ${line}`,
    podWrap: (line) => `And to wrap it up: ${line}`,
    podHeading: (line) => `Next up, there is a section on ${line}`,
    podOutro: 'That is a great summary. Switch back to Full mode anytime if you want every detail.',
  },
  hi: {
    briefTitle: (title) => `संक्षिप्त सारांश: ${title}`,
    podIntroA: (title, site) => `नमस्कार! आज हम ${site} के लेख "${title}" पर चर्चा कर रहे हैं।`,
    podIntroB: 'बहुत अच्छा। इसमें सबसे मुख्य बात क्या है?',
    podLead: (line) => `सबसे पहले मुख्य विचार यह है: ${line}`,
    podWrap: (line) => `और अंत में: ${line}`,
    podHeading: (line) => `अगला भाग है: ${line}`,
    podOutro: 'यह एक बढ़िया सारांश था। पूरी जानकारी के लिए आप कभी भी पूरा मोड चुन सकते हैं।',
  },
  es: {
    briefTitle: (title) => `Resumen rápido: ${title}`,
    podIntroA: (title, site) => `¡Hola! Hoy analizamos "${title}" de ${site}.`,
    podIntroB: 'Buena elección. ¿Cuál es la idea principal?',
    podLead: (line) => `Desde el principio, la clave es esta: ${line}`,
    podWrap: (line) => `Y para cerrar: ${line}`,
    podHeading: (line) => `Siguiente punto: ${line}`,
    podOutro: 'Excelente resumen. Cambia al modo Completo cuando quieras escuchar todos los detalles.',
  },
  fr: {
    briefTitle: (title) => `Résumé rapide : ${title}`,
    podIntroA: (title, site) => `Bienvenue ! Aujourd'hui nous explorons « ${title} » sur ${site}.`,
    podIntroB: 'Excellent choix. Quelle est l’idée essentielle ?',
    podLead: (line) => `Dès le départ, le point clé est : ${line}`,
    podWrap: (line) => `Et pour conclure : ${line}`,
    podHeading: (line) => `Passons à la section : ${line}`,
    podOutro: 'Très bon résumé. Revenez en mode Complet à tout moment pour chaque détail.',
  },
  de: {
    briefTitle: (title) => `Kurzfassung: ${title}`,
    podIntroA: (title, site) => `Willkommen! Heute schauen wir uns "${title}" von ${site} an.`,
    podIntroB: 'Gute Wahl. Was ist die wichtigste Aussage?',
    podLead: (line) => `Kurz gesagt geht es um Folgendes: ${line}`,
    podWrap: (line) => `Und zum Abschluss: ${line}`,
    podHeading: (line) => `Als Nächstes geht es um: ${line}`,
    podOutro: 'Eine starke Zusammenfassung. Im Voll-Modus hörst du jederzeit alle Details.',
  },
  pt: {
    briefTitle: (title) => `Resumo rápido: ${title}`,
    podIntroA: (title, site) => `Olá! Hoje vamos explorar "${title}" de ${site}.`,
    podIntroB: 'Ótima escolha. Qual é o ponto principal?',
    podLead: (line) => `Logo de início, a ideia central é: ${line}`,
    podWrap: (line) => `E para encerrar: ${line}`,
    podHeading: (line) => `Próximo tópico: ${line}`,
    podOutro: 'Ótimo resumo. Volte ao modo Completo quando quiser ouvir todos os detalhes.',
  },
  ja: {
    briefTitle: (title) => `要約: ${title}`,
    podIntroA: (title, site) => `今回は${site}の記事「${title}」を取り上げます。`,
    podIntroB: 'いいですね。一番のポイントは何ですか？',
    podLead: (line) => `まず結論から言うと、${line}`,
    podWrap: (line) => `最後にまとめると、${line}`,
    podHeading: (line) => `次のセクションは「${line}」です。`,
    podOutro: 'わかりやすい要約でした。詳細は全文モードで聴けます。',
  },
  ar: {
    briefTitle: (title) => `ملخص سريع: ${title}`,
    podIntroA: (title, site) => `مرحبًا! نناقش اليوم مقال "${title}" من ${site}.`,
    podIntroB: 'اختيار ممتاز. ما هي الفكرة الرئيسية؟',
    podLead: (line) => `من البداية، النقطة الأهم هي: ${line}`,
    podWrap: (line) => `وفي الختام: ${line}`,
    podHeading: (line) => `القسم التالي يتناول: ${line}`,
    podOutro: 'ملخص رائع. يمكنك العودة إلى الوضع الكامل في أي وقت.',
  },
};

function getTemplate(lang?: string): BriefTemplates {
  const primary = getPrimaryLang(lang);
  return TEMPLATES[primary] ?? TEMPLATES.en;
}

export function buildSmartSkimSentences(article: ExtractedArticle, maxSentences = 7): SentenceBlock[] {
  const active = article.blocks.filter((b) => (!b.isSkipped || b.forceInclude) && b.cleanText.length > 20);
  if (active.length <= maxSentences) {
    return active.map((b, i) => ({ ...b, id: i, speaker: 'narrator' }));
  }

  const freq = new Map<string, number>();
  for (const b of active) {
    const words = b.cleanText.toLowerCase().match(/[\p{L}]{3,}/gu) ?? [];
    for (const w of words) {
      if (!STOP_WORDS.has(w)) {
        freq.set(w, (freq.get(w) ?? 0) + 1);
      }
    }
  }

  const scored = active.map((b, idx) => {
    const words = b.cleanText.toLowerCase().match(/[\p{L}]{3,}/gu) ?? [];
    const uniqueWords = Array.from(new Set(words.filter((w) => !STOP_WORDS.has(w))));
    const tfScore =
      uniqueWords.reduce((sum, w) => sum + (freq.get(w) ?? 0), 0) /
      Math.max(4, uniqueWords.length);

    let bonus = 0;
    if (idx === 0) bonus += 4;
    if (idx === active.length - 1) bonus += 1.5;
    if (b.isHeading) bonus += 2.2;
    if (/\d+%|\$\d+|₹\d+|\d+\s*(million|billion|thousand|years|times|करोड़|लाख)/i.test(b.cleanText)) bonus += 1.8;
    if (b.cleanText.length > 220) bonus -= 0.8;

    return { block: b, idx, score: tfScore + bonus };
  });

  const picked = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx);

  const tpl = getTemplate(article.detectedLang);
  const result: SentenceBlock[] = [
    {
      id: 0,
      text: tpl.briefTitle(article.title),
      cleanText: tpl.briefTitle(article.title),
      isHeading: true,
      speaker: 'narrator',
    },
  ];

  picked.forEach((item, i) => {
    result.push({
      ...item.block,
      id: i + 1,
      speaker: 'narrator',
    });
  });

  return result;
}

export function buildDeterministicPodcast(article: ExtractedArticle): SentenceBlock[] {
  const skim = buildSmartSkimSentences(article, 6).filter((s) => !s.isHeading || s.id !== 0);
  const site = article.siteName || article.domain || 'this page';
  const tpl = getTemplate(article.detectedLang);

  const script: Array<{ speaker: 'hostA' | 'hostB'; text: string }> = [
    { speaker: 'hostA', text: tpl.podIntroA(article.title, site) },
    { speaker: 'hostB', text: tpl.podIntroB },
  ];

  skim.forEach((item, idx) => {
    const speaker: 'hostA' | 'hostB' = idx % 2 === 0 ? 'hostA' : 'hostB';
    let line = item.cleanText;
    if (idx === 0) line = tpl.podLead(line);
    else if (idx === skim.length - 1) line = tpl.podWrap(line);
    else if (item.isHeading) line = tpl.podHeading(line);
    script.push({ speaker, text: line });
  });

  script.push({
    speaker: script[script.length - 1].speaker === 'hostA' ? 'hostB' : 'hostA',
    text: tpl.podOutro,
  });

  return script.map((entry, id) => ({
    id,
    text: entry.text,
    cleanText: entry.text,
    speaker: entry.speaker,
  }));
}

/**
 * Combine multiple queued articles into one cohesive 2-Host Daily Audio Digest podcast.
 */
export function buildQueueDigestArticle(items: QueueItem[]): ExtractedArticle | null {
  const valid = items.filter((it) => it.article && it.article.blocks.length > 0);
  if (valid.length === 0) return null;

  const blocks: SentenceBlock[] = [];
  let nextId = 0;

  blocks.push({
    id: nextId++,
    text: `Welcome to your EchoRead Daily Digest. Here are ${valid.length} saved stories summarized for your listen.`,
    cleanText: `Welcome to your EchoRead Daily Digest. Here are ${valid.length} saved stories summarized for your listen.`,
    speaker: 'hostA',
    isHeading: true,
  });

  valid.forEach((item, storyIdx) => {
    const art = item.article!;
    const hostIntro: 'hostA' | 'hostB' = storyIdx % 2 === 0 ? 'hostB' : 'hostA';
    blocks.push({
      id: nextId++,
      text: `Story ${storyIdx + 1}: ${art.title}, from ${art.siteName || art.domain}.`,
      cleanText: `Story ${storyIdx + 1}: ${art.title}, from ${art.siteName || art.domain}.`,
      speaker: hostIntro,
      isHeading: true,
    });

    const keyLines = buildSmartSkimSentences(art, 3).filter((s) => !(s.isHeading && s.id === 0));
    keyLines.forEach((line, lineIdx) => {
      blocks.push({
        id: nextId++,
        text: line.text,
        cleanText: line.cleanText,
        speaker: (storyIdx + lineIdx) % 2 === 0 ? 'hostA' : 'hostB',
        lang: art.detectedLang,
      });
    });
  });

  blocks.push({
    id: nextId++,
    text: `That wraps up your daily digest of ${valid.length} articles. Happy listening!`,
    cleanText: `That wraps up your daily digest of ${valid.length} articles. Happy listening!`,
    speaker: 'hostA',
  });

  const wordCount = blocks.reduce(
    (sum, b) => sum + b.cleanText.split(/\s+/).filter(Boolean).length,
    0
  );

  return {
    url: `digest://${Date.now()}`,
    domain: 'EchoRead Digest',
    title: `Daily Digest · ${valid.length} Articles`,
    siteName: '2-Host Briefing',
    wordCount,
    detectedLang: valid[0].article!.detectedLang || 'en',
    sourceType: 'digest',
    blocks,
    extractedAt: Date.now(),
  };
}

function parsePodcastScript(raw: string, filters: SmartFilters, lang: string): SentenceBlock[] {
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: SentenceBlock[] = [];
  let idx = 0;

  for (const line of lines) {
    const match = line.match(/^(?:HOST[_\s]?A|ALEX|SPEAKER\s*1)\s*:\s*(.+)$/i);
    const matchB = line.match(/^(?:HOST[_\s]?B|SAM|SPEAKER\s*2)\s*:\s*(.+)$/i);

    if (match) {
      const cleaned = cleanForSpeech(match[1], filters, lang);
      if (cleaned) out.push({ id: idx++, text: match[1].trim(), cleanText: cleaned, speaker: 'hostA' });
    } else if (matchB) {
      const cleaned = cleanForSpeech(matchB[1], filters, lang);
      if (cleaned) out.push({ id: idx++, text: matchB[1].trim(), cleanText: cleaned, speaker: 'hostB' });
    }
  }
  return out;
}

/**
 * Build the transcript for any Listening Mode including Bilingual Shadowing Mode.
 */
export async function buildModeTranscript(
  article: ExtractedArticle,
  mode: ListeningMode,
  filters: SmartFilters,
  shadowTargetLang = 'hi'
): Promise<ModeTranscript> {
  const lang = article.detectedLang || 'en';

  if (mode === 'full') {
    return {
      mode: 'full',
      aiEngine: 'original',
      sentences: article.blocks.map((b, i) => ({ ...b, id: i, speaker: b.speaker ?? 'narrator' })),
    };
  }

  if (mode === 'dialogue') {
    return {
      mode: 'dialogue',
      aiEngine: 'dialogue-rules',
      sentences: applyDialogueMode(article.blocks),
    };
  }

  if (mode === 'shadow') {
    const target =
      getPrimaryLang(shadowTargetLang) === getPrimaryLang(lang)
        ? lang.startsWith('en')
          ? 'hi'
          : 'en'
        : shadowTargetLang;

    const active = article.blocks.filter((b) => (!b.isSkipped || b.forceInclude) && b.cleanText.trim().length > 0);
    const translatedRes = await translateSentencesOnDevice(active, lang, target);

    const interleaved: SentenceBlock[] = [];
    let nextId = 0;

    for (let i = 0; i < active.length; i++) {
      const orig = active[i];
      interleaved.push({
        ...orig,
        id: nextId++,
        speaker: 'hostA',
        lang,
      });

      if (translatedRes.ok && translatedRes.sentences[i]) {
        const trans = translatedRes.sentences[i];
        if (trans.text && trans.text !== orig.text) {
          interleaved.push({
            id: nextId++,
            text: trans.text,
            cleanText: trans.cleanText,
            originalText: orig.text,
            speaker: 'hostB',
            lang: target,
          });
        }
      }
    }

    return {
      mode: 'shadow',
      aiEngine: 'shadow-bilingual',
      sentences: interleaved,
    };
  }

  const fullText = article.blocks
    .filter((b) => !b.isSkipped || b.forceInclude)
    .map((b) => b.cleanText)
    .join(' ')
    .slice(0, 12000);

  const g = globalThis as unknown as GlobalAI;

  if (mode === 'brief') {
    try {
      if (g.Summarizer?.availability) {
        const availability = await g.Summarizer.availability({
          type: 'key-points',
          format: 'plain-text',
          length: 'medium',
        });
        if (availability !== 'unavailable') {
          const summarizer = await g.Summarizer.create({
            type: 'key-points',
            format: 'plain-text',
            length: 'medium',
          });
          const summary = await summarizer.summarize(fullText, {
            context: `Title: ${article.title}. Output concise spoken sentences in the same language as the article.`,
          });
          summarizer.destroy();

          const lines = summary
            .split(/\n+/)
            .map((l) => l.replace(/^[-*•\d.)]+\s*/, '').trim())
            .filter(Boolean);

          const tpl = getTemplate(lang);
          const sentences: SentenceBlock[] = [
            {
              id: 0,
              text: tpl.briefTitle(article.title),
              cleanText: tpl.briefTitle(article.title),
              isHeading: true,
              speaker: 'narrator',
            },
          ];

          let nextId = 1;
          for (const line of lines) {
            for (const s of splitIntoSentences(cleanForSpeech(line, filters, lang))) {
              sentences.push({ id: nextId++, text: s, cleanText: s, speaker: 'narrator' });
            }
          }

          if (sentences.length > 1) {
            return { mode: 'brief', aiEngine: 'gemini-nano', sentences };
          }
        }
      }
    } catch {
      // Gracefully fall back to Smart Skim
    }

    return {
      mode: 'brief',
      aiEngine: 'smart-skim',
      sentences: buildSmartSkimSentences(article),
    };
  }

  // mode === 'podcast'
  try {
    if (g.LanguageModel?.create) {
      const avail = g.LanguageModel.availability ? await g.LanguageModel.availability() : 'available';
      if (avail !== 'unavailable') {
        const session = await g.LanguageModel.create();
        const prompt = `Turn the following article into a lively, concise 8-to-10 line podcast conversation between two hosts in the SAME language as the article.
Use EXACTLY the prefixes "HOST_A:" and "HOST_B:" at the start of each line. No stage directions, no markdown.

Title: ${article.title}
Article:
${fullText.slice(0, 6000)}`;
        const raw = await session.prompt(prompt);
        session.destroy();

        const parsed = parsePodcastScript(raw, filters, lang);
        if (parsed.length >= 4) {
          return { mode: 'podcast', aiEngine: 'gemini-nano', sentences: parsed };
        }
      }
    }
  } catch {
    // Gracefully fall back to deterministic 2-host script
  }

  return {
    mode: 'podcast',
    aiEngine: 'smart-skim',
    sentences: buildDeterministicPodcast(article),
  };
}
