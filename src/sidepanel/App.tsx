import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  FileText,
  Headphones,
  ListMusic,
  Mic2,
  PenLine,
  RefreshCw,
  ScanEye,
  Settings,
  Sparkles,
} from 'lucide-react';
import { detectBuiltInAI, type BuiltInAICapabilities } from '../shared/aiModes';
import { isRtlLocale, resolveUiLocale, t } from '../shared/i18n';
import { extractPdfArticle } from '../shared/pdfExtractor';
import {
  DEFAULT_SETTINGS,
  INITIAL_MODEL_STATUS,
  INITIAL_PLAYBACK_STATE,
  type ListeningMode,
  type ListeningStyle,
  type ModelDtype,
  type ModelStatus,
  type PlaybackState,
  type QAResponse,
  type QueueItem,
  type ReaderTheme,
  type SleepTimerMode,
  type SmartFilters,
  type SystemVoiceInfo,
  type UserSettings,
} from '../shared/types';
import { ListenTab } from './components/ListenTab';
import { PlayerDock } from './components/PlayerDock';
import { QueueTab } from './components/QueueTab';
import { SettingsTab } from './components/SettingsTab';
import { VoicesTab } from './components/VoicesTab';

type TabId = 'listen' | 'voices' | 'queue' | 'settings';

export const App: React.FC = () => {
  const [tab, setTab] = useState<TabId>('listen');
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [modelStatus, setModelStatus] = useState<ModelStatus>(INITIAL_MODEL_STATUS);
  const [playback, setPlayback] = useState<PlaybackState>(INITIAL_PLAYBACK_STATE);

  // Waveform subscribes directly to TELEMETRY_TICK — App NEVER re-renders on amplitude ticks!
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1);

  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [systemVoices, setSystemVoices] = useState<SystemVoiceInfo[]>([]);
  const [scanning, setScanning] = useState(false);
  const [qaLoading, setQaLoading] = useState(false);
  const [qaAnswer, setQaAnswer] = useState<QAResponse | null>(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [builtInAI, setBuiltInAI] = useState<BuiltInAICapabilities>({
    summarizer: false,
    languageModel: false,
  });

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const hasArticleRef = useRef(false);
  hasArticleRef.current = Boolean(playback.article);

  const locale = resolveUiLocale(settings.uiLocale);
  const rtl = isRtlLocale(locale);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const clearPreviewState = useCallback(() => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewingVoiceId(null);
  }, []);

  useEffect(() => {
    detectBuiltInAI().then(setBuiltInAI).catch(() => {});

    chrome.runtime.sendMessage({ type: 'GET_INIT_STATE' }, (resp) => {
      if (chrome.runtime.lastError || !resp) return;
      if (resp.settings) setSettings(resp.settings);
      if (resp.modelStatus) setModelStatus(resp.modelStatus);
      if (resp.playback) {
        setPlayback(resp.playback);
        setActiveWordIndex(resp.playback.wordIndex ?? -1);
      }
      if (Array.isArray(resp.queue)) setQueue(resp.queue);
      if (Array.isArray(resp.systemVoices)) setSystemVoices(resp.systemVoices);
    });

    const listener = (msg: any) => {
      if (msg?.type === 'STATE_UPDATED' && msg.playback) {
        setPlayback(msg.playback);
        setActiveWordIndex((prev) =>
          prev === msg.playback.wordIndex ? prev : msg.playback.wordIndex ?? -1
        );
      } else if (msg?.type === 'TELEMETRY_TICK') {
        if (typeof msg.wordIndex === 'number') {
          setActiveWordIndex((prev) => (prev === msg.wordIndex ? prev : msg.wordIndex));
        }
      } else if (msg?.type === 'MODEL_STATUS_UPDATED' && msg.modelStatus) {
        setModelStatus(msg.modelStatus);
      } else if (msg?.type === 'SETTINGS_UPDATED' && msg.settings) {
        setSettings(msg.settings);
      } else if (msg?.type === 'QUEUE_UPDATED' && Array.isArray(msg.queue)) {
        setQueue(msg.queue);
      } else if (msg?.type === 'QA_ANSWER' && msg.qa) {
        setQaLoading(false);
        setQaAnswer(msg.qa);
      } else if (msg?.type === 'PREVIEW_DONE') {
        clearPreviewState();
      } else if (msg?.type === 'TOAST' && msg.message) {
        showToast(msg.message);
      }
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
      if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    };
  }, [showToast, clearPreviewState]);

  const handleScanPage = useCallback(() => {
    setScanning(true);
    setQaAnswer(null);
    chrome.runtime.sendMessage({ type: 'SCAN_AND_LOAD_TAB', autoPlay: true }, (resp) => {
      setScanning(false);
      if (chrome.runtime.lastError || !resp?.ok) {
        showToast(resp?.error || 'Could not extract this page');
      } else {
        setTab('listen');
      }
    });
  }, [showToast]);

  const handlePickRegion = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'START_REGION_PICKER' }, (resp) => {
      if (resp?.ok) {
        showToast('Hover & click any section on page');
        setTab('listen');
      } else {
        showToast(resp?.error || 'Could not start region picker');
      }
    });
  }, [showToast]);

  const handleSnapNarrate = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'START_SNAP_CAPTURE' }, (resp) => {
      if (resp?.ok) {
        showToast('Drag a box over any chart, canvas, or image');
        setTab('listen');
      } else {
        showToast(resp?.error || 'Could not start Snap & Narrate');
      }
    });
  }, [showToast]);

  const handleChangeStyle = useCallback((style: ListeningStyle) => {
    chrome.runtime.sendMessage({ type: 'SET_LISTENING_STYLE', style });
  }, []);

  const handleSetSleepTimer = useCallback((mode: SleepTimerMode) => {
    chrome.runtime.sendMessage({ type: 'SET_SLEEP_TIMER', mode });
  }, []);

  const handleImportReadingList = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'IMPORT_READING_LIST' });
  }, []);

  const handleProofreadDraft = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'PROOFREAD_DRAFT' }, (resp) => {
      if (resp?.ok) {
        setTab('listen');
        showToast('Proofreading your draft aloud');
      } else {
        showToast(resp?.error || 'No draft text found');
      }
    });
  }, [showToast]);

  const handleOpenPdfFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        showToast('Please select a .pdf file');
        return;
      }
      setScanning(true);
      showToast(`Parsing ${file.name}…`);
      try {
        const buf = await file.arrayBuffer();
        const article = await extractPdfArticle(buf, file.name, settings.filters);
        chrome.runtime.sendMessage({ type: 'LOAD_EXTRACTED_ARTICLE', article, autoPlay: true }, () => {
          setScanning(false);
          setQaAnswer(null);
          setTab('listen');
        });
      } catch (err) {
        setScanning(false);
        showToast(err instanceof Error ? err.message : 'Failed to parse PDF');
      }
    },
    [settings.filters, showToast]
  );

  const handleAskQuestion = useCallback(
    (question: string, speakAnswer: boolean) => {
      if (!question.trim()) return;
      setQaLoading(true);
      chrome.runtime.sendMessage(
        { type: 'ASK_QUESTION', question: question.trim(), speakAnswer, pausePlayback: true },
        (resp) => {
          setQaLoading(false);
          if (resp?.qa) {
            setQaAnswer(resp.qa);
          } else if (resp?.error) {
            showToast(resp.error);
          }
        }
      );
    },
    [showToast]
  );

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next: UserSettings = {
        ...prev,
        ...patch,
        localizedVoicesByLang: patch.localizedVoicesByLang
          ? { ...prev.localizedVoicesByLang, ...patch.localizedVoicesByLang }
          : prev.localizedVoicesByLang,
      };
      chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', patch });
      return next;
    });
  }, []);

  const handleUpdateFilter = useCallback(
    (key: keyof SmartFilters, value: boolean) => {
      setSettings((prev) => {
        const nextFilters = { ...prev.filters, [key]: value };
        chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', patch: { filters: nextFilters } });
        return { ...prev, filters: nextFilters };
      });
      showToast('Filter updated');
    },
    [showToast]
  );

  const handleLoadModel = useCallback(
    (dtype?: ModelDtype) => {
      chrome.runtime.sendMessage({ type: 'INIT_MODEL', dtype: dtype ?? settings.modelDtype });
    },
    [settings.modelDtype]
  );

  const schedulePreviewFallback = useCallback(() => {
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewingVoiceId(null);
      previewTimerRef.current = null;
    }, 6500);
  }, []);

  const handlePreviewVoice = useCallback(
    (voiceId: string) => {
      setPreviewingVoiceId(voiceId);
      schedulePreviewFallback();
      chrome.runtime.sendMessage({ type: 'PREVIEW_VOICE', voiceId }, (resp) => {
        if (chrome.runtime.lastError || !resp?.ok) {
          clearPreviewState();
          if (resp?.error) showToast(resp.error);
        }
      });
    },
    [showToast, schedulePreviewFallback, clearPreviewState]
  );

  const handlePreviewSystemVoice = useCallback(
    (voiceName: string, lang: string) => {
      setPreviewingVoiceId(voiceName);
      schedulePreviewFallback();
      chrome.runtime.sendMessage({ type: 'PREVIEW_SYSTEM_VOICE', voiceName, lang }, (resp) => {
        if (chrome.runtime.lastError || !resp?.ok) {
          clearPreviewState();
        }
      });
    },
    [schedulePreviewFallback, clearPreviewState]
  );

  const handleSetAudioLanguage = useCallback((targetLang: string) => {
    chrome.runtime.sendMessage({ type: 'SET_AUDIO_LANGUAGE', targetLang });
  }, []);

  const handleChangeMode = useCallback((mode: ListeningMode) => {
    chrome.runtime.sendMessage({ type: 'SET_MODE', mode });
  }, []);

  const handleSelectSentence = useCallback((index: number) => {
    chrome.runtime.sendMessage({ type: 'JUMP_TO_SENTENCE', index });
  }, []);

  const handleForceIncludeBlock = useCallback((index: number) => {
    chrome.runtime.sendMessage({ type: 'FORCE_INCLUDE_BLOCK', index });
  }, []);

  const handleChangeTheme = useCallback(
    (readerTheme: ReaderTheme) => handleUpdateSettings({ readerTheme }),
    [handleUpdateSettings]
  );

  const handleChangeFontSize = useCallback(
    (readerFontSize: number) => handleUpdateSettings({ readerFontSize }),
    [handleUpdateSettings]
  );

  const handleSpeakSnippet = useCallback((text: string) => {
    chrome.runtime.sendMessage({ type: 'SPEAK_SNIPPET', text });
  }, []);

  const handleDismissQa = useCallback(() => setQaAnswer(null), []);

  const handleOpenPdfPicker = useCallback(() => {
    pdfInputRef.current?.click();
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (!hasArticleRef.current) {
      handleScanPage();
    } else {
      chrome.runtime.sendMessage({ type: 'TOGGLE_PLAY' });
    }
  }, [handleScanPage]);

  const handlePrev = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'PREV_SENTENCE' });
  }, []);

  const handleNext = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'NEXT_SENTENCE' });
  }, []);

  const handleSeekSentence = useCallback((index: number) => {
    chrome.runtime.sendMessage({ type: 'JUMP_TO_SENTENCE', index });
  }, []);

  const handleSetSpeed = useCallback((speed: number) => {
    setSettings((prev) => ({ ...prev, speed }));
    chrome.runtime.sendMessage({ type: 'SET_SPEED', speed });
  }, []);

  const handleOpenVoices = useCallback(() => setTab('voices'), []);

  const handleAddCurrentPage = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'ADD_CURRENT_TAB_TO_QUEUE' }, (resp) => {
      if (resp?.ok) {
        showToast(
          resp.alreadyQueued
            ? 'Already in your Queue'
            : resp.title
            ? `Saved "${resp.title.slice(0, 28)}"`
            : 'Saved to Listen-Later Queue'
        );
      } else {
        showToast(resp?.error || 'Could not save page');
      }
    });
  }, [showToast]);

  const handleCreateDigest = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'CREATE_QUEUE_DIGEST' }, (resp) => {
      if (resp?.ok) {
        setTab('listen');
        showToast('Playing Daily Digest Podcast!');
      } else {
        showToast(resp?.error || 'Could not build digest');
      }
    });
  }, [showToast]);

  const handlePlayQueueItem = useCallback((item: QueueItem) => {
    chrome.runtime.sendMessage({ type: 'PLAY_QUEUE_ITEM', id: item.id });
    setTab('listen');
  }, []);

  const handleRemoveQueueItem = useCallback((id: string) => {
    chrome.runtime.sendMessage({ type: 'REMOVE_QUEUE_ITEM', id });
  }, []);

  const handleToggleAutoPlayNext = useCallback(
    (autoPlayNextInQueue: boolean) => handleUpdateSettings({ autoPlayNextInQueue }),
    [handleUpdateSettings]
  );

  const handleExportWav = useCallback(() => {
    chrome.runtime.sendMessage({ type: 'EXPORT_WAV' }, (resp) => {
      if (resp?.error) {
        showToast(resp.error);
      } else if (resp?.ok) {
        showToast('Generating local WAV file…');
      }
    });
  }, [showToast]);

  const engineChip = () => {
    if (settings.engineMode === 'instant') {
      return { label: 'Instant', cls: 'bg-sky-500/15 text-sky-300 border-sky-400/25' };
    }
    if (modelStatus.state === 'ready') {
      return {
        label: modelStatus.backend === 'webgpu' ? 'WebGPU' : 'WASM',
        cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
      };
    }
    if (modelStatus.state === 'downloading' || modelStatus.state === 'loading') {
      return {
        label: `${modelStatus.progress}%`,
        cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
      };
    }
    return { label: 'AI', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/25' };
  };

  const chip = engineChip();

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'listen', label: t(locale, 'tabListen'), icon: <Headphones className="w-3.5 h-3.5" /> },
    { id: 'voices', label: t(locale, 'tabVoices'), icon: <Mic2 className="w-3.5 h-3.5" /> },
    { id: 'queue', label: `${t(locale, 'tabQueue')}${queue.length ? ` (${queue.length})` : ''}`, icon: <ListMusic className="w-3.5 h-3.5" /> },
    { id: 'settings', label: t(locale, 'tabSettings'), icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="flex flex-col h-screen bg-[#0B0D13] text-slate-100 relative overflow-hidden"
    >
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleOpenPdfFile(f);
          e.target.value = '';
        }}
      />

      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full blur-[90px] opacity-25"
        style={{ background: 'radial-gradient(circle, #6366F1, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full blur-[90px] opacity-20"
        style={{ background: 'radial-gradient(circle, #38BDF8, transparent 70%)' }}
      />

      {/* Top Studio Header */}
      <header className="relative z-10 px-3.5 pt-3 pb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-400 flex items-center justify-center shadow-lg shadow-indigo-500/30 shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="white" aria-hidden="true">
              <rect x="2.5" y="9.5" width="2.5" height="5" rx="1.25" />
              <rect x="7" y="6.5" width="2.5" height="11" rx="1.25" />
              <rect x="11.5" y="3.5" width="2.5" height="17" rx="1.25" />
              <rect x="16" y="7.5" width="2.5" height="9" rx="1.25" />
              <rect x="20.5" y="10" width="1.5" height="4" rx="0.75" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-tight leading-none truncate">
              <span className="gradient-text">EchoRead</span>
            </h1>
            <p className="text-[9.5px] text-slate-400 mt-0.5 truncate">{t(locale, 'appSubtitle')}</p>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleOpenVoices}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[9.5px] font-semibold border transition ${chip.cls}`}
            title="Manage local Kokoro-82M AI engine"
          >
            <Sparkles className="w-2.5 h-2.5" />
            {chip.label}
          </button>
          <button
            onClick={handleSnapNarrate}
            title="Snap & Narrate (Chart / Canvas / Image AI)"
            className="p-1.5 rounded-full bg-white/[0.04] hover:bg-cyan-500/20 border border-white/[0.08] text-slate-300 hover:text-cyan-200 transition"
          >
            <ScanEye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handlePickRegion}
            title="Pick any section on page (Hover-Lasso)"
            className="p-1.5 rounded-full bg-white/[0.04] hover:bg-indigo-500/20 border border-white/[0.08] text-slate-300 hover:text-indigo-200 transition"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleOpenPdfPicker}
            title="Open local PDF"
            className="p-1.5 rounded-full bg-white/[0.04] hover:bg-sky-500/20 border border-white/[0.08] text-slate-300 hover:text-sky-200 transition"
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleProofreadDraft}
            title="Proofread active draft box"
            className="p-1.5 rounded-full bg-white/[0.04] hover:bg-violet-500/20 border border-white/[0.08] text-slate-300 hover:text-violet-200 transition"
          >
            <PenLine className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleScanPage}
            disabled={scanning}
            title="Scan active tab"
            className="p-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="relative z-10 px-4 pt-2 pb-1 shrink-0">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition ${
                  active
                    ? 'bg-white/[0.1] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 min-h-0 overflow-hidden">
        {tab === 'listen' && (
          <ListenTab
            locale={locale}
            state={playback}
            activeWordIndex={activeWordIndex}
            readerTheme={settings.readerTheme}
            readerFontSize={settings.readerFontSize}
            autoScroll={settings.autoScroll}
            onScanPage={handleScanPage}
            onPickRegion={handlePickRegion}
            onOpenPdfPicker={handleOpenPdfPicker}
            onDropPdf={handleOpenPdfFile}
            onChangeMode={handleChangeMode}
            onChangeStyle={handleChangeStyle}
            onSetAudioLanguage={handleSetAudioLanguage}
            onSelectSentence={handleSelectSentence}
            onForceIncludeBlock={handleForceIncludeBlock}
            onChangeTheme={handleChangeTheme}
            onChangeFontSize={handleChangeFontSize}
            onAskQuestion={handleAskQuestion}
            onSpeakSnippet={handleSpeakSnippet}
            onDismissQa={handleDismissQa}
            qaLoading={qaLoading}
            qaAnswer={qaAnswer}
            scanning={scanning}
            builtInAI={builtInAI}
          />
        )}

        {tab === 'voices' && (
          <VoicesTab
            locale={locale}
            settings={settings}
            modelStatus={modelStatus}
            systemVoices={systemVoices}
            onUpdateSettings={handleUpdateSettings}
            onLoadModel={handleLoadModel}
            onPreviewVoice={handlePreviewVoice}
            onPreviewSystemVoice={handlePreviewSystemVoice}
            previewingVoiceId={previewingVoiceId}
          />
        )}

        {tab === 'queue' && (
          <QueueTab
            locale={locale}
            queue={queue}
            autoPlayNext={settings.autoPlayNextInQueue}
            onAddCurrentPage={handleAddCurrentPage}
            onImportReadingList={handleImportReadingList}
            onCreateDigest={handleCreateDigest}
            onPlayItem={handlePlayQueueItem}
            onRemoveItem={handleRemoveQueueItem}
            onToggleAutoPlayNext={handleToggleAutoPlayNext}
            currentUrl={playback.article?.url}
          />
        )}

        {tab === 'settings' && (
          <SettingsTab
            locale={locale}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onUpdateFilter={handleUpdateFilter}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[118px] z-40 px-3.5 py-1.5 rounded-full bg-[#181D2B] border border-indigo-400/35 text-[11px] font-medium text-indigo-100 shadow-xl max-w-[90%] text-center">
          {toast}
        </div>
      )}

      {/* Persistent Studio Player Dock */}
      <div className="relative z-20">
        <PlayerDock
          locale={locale}
          state={playback}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeekSentence={handleSeekSentence}
          onSetSpeed={handleSetSpeed}
          onSetSleepTimer={handleSetSleepTimer}
          onExportWav={handleExportWav}
          onSaveQueue={handleAddCurrentPage}
          onOpenVoices={handleOpenVoices}
        />
      </div>
    </div>
  );
};
