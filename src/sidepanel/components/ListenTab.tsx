import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  Crosshair,
  Eye,
  FileAudio,
  FileText,
  Globe2,
  Image as ImageIcon,
  Languages,
  Loader2,
  MessageCircleQuestion,
  MessageSquareQuote,
  Mic2,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { t } from '../../shared/i18n';
import { getLanguageInfo, SUPPORTED_LANGUAGES } from '../../shared/languages';
import { estimateReadingSeconds, formatDuration } from '../../shared/textCleaner';
import type {
  ListeningMode,
  ListeningStyle,
  PlaybackState,
  QAResponse,
  ReaderTheme,
  ResolvedUiLocale,
  SentenceBlock,
} from '../../shared/types';

interface ListenTabProps {
  locale: ResolvedUiLocale;
  state: PlaybackState;
  activeWordIndex: number;
  readerTheme: ReaderTheme;
  readerFontSize: number;
  autoScroll: boolean;
  onScanPage: () => void;
  onPickRegion: () => void;
  onOpenPdfPicker: () => void;
  onDropPdf: (file: File) => void;
  onChangeMode: (mode: ListeningMode) => void;
  onChangeStyle: (style: ListeningStyle) => void;
  onSetAudioLanguage: (targetLang: string) => void;
  onSelectSentence: (index: number) => void;
  onForceIncludeBlock: (index: number) => void;
  onChangeTheme: (theme: ReaderTheme) => void;
  onChangeFontSize: (size: number) => void;
  onAskQuestion: (question: string, speakAnswer: boolean) => void;
  onSpeakSnippet: (text: string) => void;
  onDismissQa: () => void;
  qaLoading: boolean;
  qaAnswer: QAResponse | null;
  scanning: boolean;
  builtInAI: { summarizer: boolean; languageModel: boolean };
}

const THEME_CLASSES: Record<
  ReaderTheme,
  { container: string; text: string; muted: string; activeBg: string; border: string }
> = {
  dark: {
    container: 'bg-[#0F131D]/70',
    text: 'text-slate-200',
    muted: 'text-slate-500',
    activeBg: 'bg-indigo-500/15 ring-1 ring-indigo-400/35 text-white',
    border: 'border-white/[0.06]',
  },
  paper: {
    container: 'bg-[#F5EFE2]',
    text: 'text-[#2D261D]',
    muted: 'text-[#7A6B57]',
    activeBg: 'bg-[#E6D6B8] ring-1 ring-[#B08952]/50 text-[#1A140D]',
    border: 'border-[#E2D6C0]',
  },
  light: {
    container: 'bg-[#F8FAFC]',
    text: 'text-slate-800',
    muted: 'text-slate-500',
    activeBg: 'bg-indigo-100 ring-1 ring-indigo-400/50 text-slate-950',
    border: 'border-slate-200',
  },
};

interface SentenceRowProps {
  s: SentenceBlock;
  idx: number;
  isActive: boolean;
  activeWordIndex: number;
  mode: ListeningMode;
  isTranslated: boolean;
  readerTheme: ReaderTheme;
  onSelect: (index: number) => void;
  onForceInclude: (index: number) => void;
  activeRef?: React.RefObject<HTMLDivElement | null>;
}

/**
 * Memoized row — ONLY the active sentence re-renders when activeWordIndex advances!
 */
const SentenceRow = React.memo<SentenceRowProps>(
  ({
    s,
    idx,
    isActive,
    activeWordIndex,
    mode,
    isTranslated,
    readerTheme,
    onSelect,
    onForceInclude,
    activeRef,
  }) => {
    const theme = THEME_CLASSES[readerTheme];
    const isSkipped = Boolean(s.isSkipped && !s.forceInclude);

    if (isSkipped) {
      return (
        <button
          onClick={() => onForceInclude(idx)}
          className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-400/20 text-[11px] text-amber-300/90 hover:bg-amber-500/15 transition-colors text-left"
        >
          <span className="flex items-center gap-1.5 truncate">
            {s.skipReason === 'Code block' ? (
              <Code2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="font-medium">Skipped {s.skipReason}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] text-amber-200/80 shrink-0">
            <Eye className="w-3 h-3" /> Read anyway
          </span>
        </button>
      );
    }

    const speakerBadge =
      s.speaker === 'hostA' ? (
        <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 align-middle">
          {mode === 'shadow' ? 'Orig' : 'Host A'}
        </span>
      ) : s.speaker === 'hostB' ? (
        <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-sky-500/20 text-sky-300 align-middle">
          {mode === 'shadow' ? 'Trans' : 'Host B'}
        </span>
      ) : s.speaker === 'quote' && mode === 'dialogue' ? (
        <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-violet-500/20 text-violet-300 align-middle">
          Quote
        </span>
      ) : null;

    const renderText = () => {
      if (!isActive || activeWordIndex < 0) return s.text;
      const words = s.text.split(/\s+/);
      if (words.length <= 1) return s.text;
      return words.map((word, wIdx) => (
        <span
          key={wIdx}
          className={
            wIdx === activeWordIndex
              ? readerTheme === 'dark'
                ? 'bg-indigo-400/40 text-white rounded px-0.5'
                : 'bg-indigo-500/25 text-slate-950 rounded px-0.5'
              : undefined
          }
        >
          {word}{' '}
        </span>
      ));
    };

    return (
      <div
        ref={isActive ? activeRef : undefined}
        onClick={() => onSelect(idx)}
        className={`px-2.5 py-1.5 rounded-xl cursor-pointer leading-relaxed transition-colors duration-150 ${
          isActive ? theme.activeBg : `${theme.text} hover:bg-indigo-500/[0.08]`
        } ${s.isHeading ? 'font-bold tracking-tight mt-2' : ''} ${
          s.isQuote ? 'border-l-2 border-violet-400/60 pl-3 italic' : ''
        }`}
      >
        {speakerBadge}
        {renderText()}
        {s.originalText && isTranslated && mode !== 'shadow' && (
          <p className={`text-[11px] mt-1 leading-snug opacity-70 ${theme.muted}`}>
            {s.originalText}
          </p>
        )}
      </div>
    );
  }
);
SentenceRow.displayName = 'SentenceRow';

export const ListenTab: React.FC<ListenTabProps> = ({
  locale,
  state,
  activeWordIndex,
  readerTheme,
  readerFontSize,
  autoScroll,
  onScanPage,
  onPickRegion,
  onOpenPdfPicker,
  onDropPdf,
  onChangeMode,
  onChangeStyle,
  onSetAudioLanguage,
  onSelectSentence,
  onForceIncludeBlock,
  onChangeTheme,
  onChangeFontSize,
  onAskQuestion,
  onSpeakSnippet,
  onDismissQa,
  qaLoading,
  qaAnswer,
  scanning,
  builtInAI,
}) => {
  const activeRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [speakAnswer, setSpeakAnswer] = useState(true);
  const [draggingPdf, setDraggingPdf] = useState(false);
  const theme = THEME_CLASSES[readerTheme];

  const MODES: Array<{ id: ListeningMode; label: string; icon: React.ReactNode }> = [
    { id: 'full', label: t(locale, 'modeFull'), icon: <BookOpen className="w-3 h-3" /> },
    { id: 'dialogue', label: t(locale, 'modeDialogue'), icon: <MessageSquareQuote className="w-3 h-3" /> },
    { id: 'brief', label: t(locale, 'modeBrief'), icon: <Zap className="w-3 h-3" /> },
    { id: 'podcast', label: t(locale, 'modePodcast'), icon: <Mic2 className="w-3 h-3" /> },
    { id: 'shadow', label: 'Shadow', icon: <Languages className="w-3 h-3" /> },
  ];

  useEffect(() => {
    if (!autoScroll || !activeRef.current || !scrollContainerRef.current) return;
    if (state.status !== 'playing' && state.status !== 'loading') return;

    const containerRect = scrollContainerRef.current.getBoundingClientRect();
    const rowRect = activeRef.current.getBoundingClientRect();
    const isVisible =
      rowRect.top >= containerRect.top + 36 && rowRect.bottom <= containerRect.bottom - 36;
    if (!isVisible) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [state.currentIndex, autoScroll, state.status]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!draggingPdf) setDraggingPdf(true);
  };
  const handleDragLeave = () => setDraggingPdf(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingPdf(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onDropPdf(file);
  };

  if (!state.article || state.sentences.length === 0) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center h-full px-6 text-center transition-colors ${
          draggingPdf ? 'bg-indigo-500/10 ring-2 ring-inset ring-indigo-400/50 rounded-2xl m-2' : ''
        }`}
      >
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-400 flex items-center justify-center shadow-lg shadow-indigo-500/25 mb-5">
          <FileAudio className="w-8 h-8 text-white" />
        </div>
        <h2 className="text-lg font-semibold text-white mb-2">{t(locale, 'emptyTitle')}</h2>
        <p className="text-xs text-slate-400 leading-relaxed max-w-[270px] mb-5">
          {draggingPdf ? 'Drop your PDF file to read it aloud!' : t(locale, 'emptyDesc')}
        </p>
        <button
          onClick={onScanPage}
          disabled={scanning}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 hover:brightness-110 active:scale-[0.98] transition shadow-lg shadow-indigo-500/30 disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
          {scanning ? t(locale, 'scanning') : t(locale, 'listenToPage')}
        </button>
        <div className="mt-4 flex items-center gap-2">
          <button
            onClick={onPickRegion}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-white/[0.04] hover:bg-indigo-500/20 text-slate-300 hover:text-indigo-200 border border-white/[0.08] transition"
          >
            <Crosshair className="w-3.5 h-3.5" /> Pick Region
          </button>
          <button
            onClick={onOpenPdfPicker}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-white/[0.04] hover:bg-sky-500/20 text-slate-300 hover:text-sky-200 border border-white/[0.08] transition"
          >
            <FileText className="w-3.5 h-3.5" /> Open PDF
          </button>
        </div>
        <p className="mt-5 text-[10px] text-slate-500">
          Smart adapters for Reddit · Gmail · GitHub · YouTube · Drop any PDF
        </p>
      </div>
    );
  }

  const remainingWords = state.sentences
    .slice(state.currentIndex)
    .filter((s) => !s.isSkipped || s.forceInclude)
    .reduce((acc, s) => acc + s.cleanText.split(/\s+/).filter(Boolean).length, 0);

  const estRemaining = estimateReadingSeconds(remainingWords, state.speed);
  const detectedInfo = getLanguageInfo(state.sourceLang || state.article.detectedLang);
  const sourceBadge =
    state.article.sourceType && state.article.sourceType !== 'page'
      ? state.article.sourceType.toUpperCase()
      : null;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="flex flex-col h-full min-h-0 relative"
    >
      {draggingPdf && (
        <div className="absolute inset-2 z-30 rounded-2xl bg-[#0B0D13]/90 border-2 border-dashed border-sky-400 flex flex-col items-center justify-center gap-2 pointer-events-none">
          <FileText className="w-8 h-8 text-sky-400" />
          <span className="text-sm font-semibold text-white">Drop PDF to listen</span>
        </div>
      )}

      {/* New Page / Tab Detected Banner */}
      {state.activeBrowserTab &&
        !state.activeBrowserTab.isRestricted &&
        state.activeBrowserTab.url !== state.article.url && (
          <div className="px-4 pt-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-500/[0.14] border border-indigo-400/35">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-medium text-indigo-300 uppercase tracking-wide">
                  New page open
                </p>
                <p className="text-[11px] font-medium text-white truncate">
                  {state.activeBrowserTab.title || state.activeBrowserTab.url}
                </p>
              </div>
              <button
                onClick={onScanPage}
                disabled={scanning}
                className="px-2.5 py-1.5 rounded-lg text-[10.5px] font-semibold text-white bg-indigo-500 hover:bg-indigo-400 transition shrink-0"
              >
                {scanning ? 'Loading…' : 'Read This Page'}
              </button>
            </div>
          </div>
        )}

      {/* Article header card */}
      <div className="px-4 pt-2.5 pb-2 shrink-0">
        <div className="studio-glass rounded-2xl p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-indigo-300 uppercase tracking-wider mb-0.5">
                <span className="truncate">{state.article.siteName || state.article.domain}</span>
                {sourceBadge && (
                  <span className="px-1.5 py-0 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">
                    {sourceBadge}
                  </span>
                )}
                <span className="text-slate-600">•</span>
                <span className="text-slate-400 shrink-0">{formatDuration(estRemaining)} left</span>
              </div>
              <h2 className="text-xs font-semibold text-white leading-snug line-clamp-2">
                {state.article.title}
              </h2>
            </div>
            <button
              onClick={() => setAskOpen((v) => !v)}
              title="Ask a question about this page"
              className={`p-2 rounded-xl border transition shrink-0 ${
                askOpen
                  ? 'bg-indigo-500 text-white border-indigo-400'
                  : 'bg-white/[0.04] hover:bg-indigo-500/20 text-indigo-300 border-white/[0.06]'
              }`}
            >
              <MessageCircleQuestion className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Localized Audio Language Bar */}
          <div className="mt-2 flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-[#090B11]/70 border border-white/[0.05]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Globe2 className="w-3 h-3 text-sky-400 shrink-0" />
              <span className="text-[10px] text-slate-400 truncate">
                <strong className="text-slate-200">{detectedInfo.nativeName}</strong>
              </span>
              {state.isTranslated && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-500/15 text-emerald-300 shrink-0">
                  {state.mode === 'shadow' ? 'Bilingual' : t(locale, 'translated')}
                </span>
              )}
              {state.translating && (
                <Loader2 className="w-3 h-3 animate-spin text-sky-300 shrink-0" />
              )}
            </div>

            <select
              value={state.activeAudioLang || state.sourceLang || 'en'}
              onChange={(e) => onSetAudioLanguage(e.target.value)}
              disabled={state.translating}
              aria-label={t(locale, 'audioLangLabel')}
              className="bg-[#181D2B] text-slate-200 text-[10px] font-medium px-2 py-0.5 rounded-lg border border-white/[0.1] outline-none cursor-pointer max-w-[125px]"
            >
              <option value={state.sourceLang || 'en'}>
                {t(locale, 'originalAuto')} ({detectedInfo.nativeName})
              </option>
              {SUPPORTED_LANGUAGES.filter((l) => l.code !== (state.sourceLang || 'en')).map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          {/* 5 Listening Modes */}
          <div className="grid grid-cols-5 gap-1 mt-2 p-1 rounded-xl bg-[#090B11]/80 border border-white/[0.05]">
            {MODES.map((m) => {
              const active = state.mode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => onChangeMode(m.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-lg text-[9.5px] font-medium transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-indigo-500/90 to-violet-500/90 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                  }`}
                >
                  {m.icon}
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Mode AI note + Style selector + Reader controls */}
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-white/[0.05]">
            <div className="flex items-center gap-1 text-[9.5px] min-w-0">
              {(['original', 'simple', 'casual', 'shorter'] as ListeningStyle[]).map((st) => {
                const active = state.listeningStyle === st;
                return (
                  <button
                    key={st}
                    onClick={() => onChangeStyle(st)}
                    disabled={state.rewriting}
                    className={`px-1.5 py-0.5 rounded-md font-medium capitalize transition-colors ${
                      active
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/35'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    {st === 'original' ? 'Orig' : st}
                  </button>
                );
              })}
              {state.rewriting && <Loader2 className="w-3 h-3 animate-spin text-sky-300 shrink-0" />}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center gap-1 mr-1">
                {(['dark', 'paper', 'light'] as ReaderTheme[]).map((th) => (
                  <button
                    key={th}
                    onClick={() => onChangeTheme(th)}
                    className={`w-3.5 h-3.5 rounded-full border transition ${
                      th === 'dark'
                        ? 'bg-[#0F131D] border-slate-500'
                        : th === 'paper'
                        ? 'bg-[#F5EFE2] border-[#C9B38D]'
                        : 'bg-white border-slate-300'
                    } ${readerTheme === th ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-[#131722]' : 'opacity-70 hover:opacity-100'}`}
                  />
                ))}
              </div>
              <button
                onClick={() => onChangeFontSize(Math.max(13, readerFontSize - 1))}
                className="px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-semibold text-slate-300"
              >
                A-
              </button>
              <button
                onClick={() => onChangeFontSize(Math.min(20, readerFontSize + 1))}
                className="px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-semibold text-slate-300"
              >
                A+
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Ask While Listening Q&A Bar */}
      {(askOpen || qaAnswer) && (
        <div className="px-4 pb-2 shrink-0 space-y-2">
          {askOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!question.trim()) return;
                onAskQuestion(question, speakAnswer);
                setQuestion('');
              }}
              className="studio-glass rounded-xl p-2 flex items-center gap-1.5 border border-indigo-400/30"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask anything about this page…"
                className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none px-1.5"
              />
              <label className="flex items-center gap-1 text-[9.5px] text-slate-400 cursor-pointer shrink-0" title="Speak answer aloud">
                <input
                  type="checkbox"
                  checked={speakAnswer}
                  onChange={(e) => setSpeakAnswer(e.target.checked)}
                  className="w-3 h-3 accent-indigo-500"
                />
                <Volume2 className="w-3 h-3" />
              </label>
              <button
                type="submit"
                disabled={qaLoading || !question.trim()}
                className="p-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white disabled:opacity-40 transition"
              >
                {qaLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}

          {qaAnswer && (
            <div className="rounded-xl p-2.5 bg-indigo-500/[0.12] border border-indigo-400/30 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-indigo-300 truncate">
                  Q: {qaAnswer.question}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onSpeakSnippet(qaAnswer.answer)}
                    className="p-1 rounded hover:bg-white/10 text-indigo-200"
                    title="Replay answer"
                  >
                    <Volume2 className="w-3 h-3" />
                  </button>
                  <button
                    onClick={onDismissQa}
                    className="p-1 rounded hover:bg-white/10 text-slate-400"
                    title="Dismiss"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-100 leading-relaxed">{qaAnswer.answer}</p>
              <span className="inline-block text-[9px] text-indigo-300/75">
                {qaAnswer.engine === 'gemini-nano' ? 'Grounded via Gemini Nano' : 'Grounded via Local Passage Retrieval'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Visual Snap Preview Thumbnail */}
      {state.article.sourceType === 'snap' && state.article.snapPreviewUrl && (
        <div className="px-4 pb-2 shrink-0">
          <div className="studio-glass rounded-xl p-2 flex items-center gap-2 border border-sky-400/25">
            <img
              src={state.article.snapPreviewUrl}
              alt="Snapped visual"
              className="h-12 w-20 object-cover rounded-lg border border-white/10 shrink-0"
            />
            <div className="text-[10px] text-sky-200/90 leading-snug">
              <strong>Snap & Narrate</strong>
              <p className="text-slate-400">Narrated from your captured screen region</p>
            </div>
          </div>
        </div>
      )}

      {/* Audio Proofreader Feedback Card */}
      {state.proofreadNotes && state.proofreadNotes.length > 0 && (
        <div className="px-4 pb-2 shrink-0">
          <div className="rounded-xl p-2.5 bg-violet-500/[0.1] border border-violet-400/30 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-violet-200 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Proofreader found {state.proofreadNotes.length} fix{state.proofreadNotes.length === 1 ? '' : 'es'}
              </span>
              <button
                onClick={() =>
                  onSpeakSnippet(
                    state.proofreadNotes
                      .slice(0, 5)
                      .map((n) => `${n.reason}: change ${n.original} to ${n.replacement || 'remove'}.`)
                      .join(' ')
                  )
                }
                className="text-[9.5px] text-violet-200 hover:text-white inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-violet-500/20"
              >
                <Volume2 className="w-2.5 h-2.5" /> Speak
              </button>
            </div>
            <div className="max-h-20 overflow-y-auto space-y-1">
              {state.proofreadNotes.slice(0, 6).map((note, i) => (
                <div key={i} className="text-[10px] text-slate-200 flex items-center gap-1.5 flex-wrap">
                  <span className="line-through text-rose-300/90">{note.original}</span>
                  <span className="text-slate-500">→</span>
                  <span className="text-emerald-300 font-medium">{note.replacement || '(remove)'}</span>
                  <span className="text-[9px] text-slate-400">({note.reason})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Transcript Reader */}
      <div className="flex-1 min-h-0 px-4 pb-3">
        <div
          ref={scrollContainerRef}
          className={`h-full overflow-y-auto rounded-2xl border p-3.5 space-y-2 transition-colors ${theme.container} ${theme.border}`}
          style={{ fontSize: readerFontSize }}
        >
          {state.sentences.map((s, idx) => (
            <SentenceRow
              key={s.id}
              s={s}
              idx={idx}
              isActive={idx === state.currentIndex}
              activeWordIndex={idx === state.currentIndex ? activeWordIndex : -1}
              mode={state.mode}
              isTranslated={state.isTranslated}
              readerTheme={readerTheme}
              onSelect={onSelectSentence}
              onForceInclude={onForceIncludeBlock}
              activeRef={idx === state.currentIndex ? activeRef : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
