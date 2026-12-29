import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Loader2,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { t } from '../../shared/i18n';
import { getVoiceById } from '../../shared/voices';
import {
  SPEED_OPTIONS,
  type PlaybackState,
  type ResolvedUiLocale,
  type SleepTimerMode,
} from '../../shared/types';
import { Waveform } from './Waveform';

interface PlayerDockProps {
  locale: ResolvedUiLocale;
  state: PlaybackState;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekSentence: (index: number) => void;
  onSetSpeed: (speed: number) => void;
  onSetSleepTimer: (mode: SleepTimerMode) => void;
  onExportWav: () => void;
  onSaveQueue: () => void;
  onOpenVoices: () => void;
}

const SLEEP_OPTIONS: Array<{ id: SleepTimerMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: '10', label: '10m' },
  { id: '15', label: '15m' },
  { id: '30', label: '30m' },
  { id: '45', label: '45m' },
  { id: 'end', label: 'End' },
];

export const PlayerDock: React.FC<PlayerDockProps> = React.memo(({
  locale,
  state,
  onTogglePlay,
  onPrev,
  onNext,
  onSeekSentence,
  onSetSpeed,
  onSetSleepTimer,
  onExportWav,
  onSaveQueue,
  onOpenVoices,
}) => {
  const [speedOpen, setSpeedOpen] = useState(false);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const speedBtnRef = useRef<HTMLButtonElement | null>(null);
  const sleepRef = useRef<HTMLDivElement | null>(null);
  const sleepBtnRef = useRef<HTMLButtonElement | null>(null);

  const voiceLabel = state.activeVoiceLabel || getVoiceById(state.primaryVoiceId).name;
  const total = state.sentences.length;
  const hasContent = total > 0;
  const displayIndex = draggingIndex !== null ? draggingIndex : state.currentIndex;
  const progressPct = hasContent ? ((displayIndex + 1) / total) * 100 : 0;

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!speedOpen && !sleepOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        speedBtnRef.current?.contains(target) ||
        sleepRef.current?.contains(target) ||
        sleepBtnRef.current?.contains(target)
      ) {
        return;
      }
      setSpeedOpen(false);
      setSleepOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSpeedOpen(false);
        setSleepOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [speedOpen, sleepOpen]);

  const commitSeek = (idx: number) => {
    setDraggingIndex(null);
    if (hasContent && idx !== state.currentIndex) {
      onSeekSentence(idx);
    }
  };

  return (
    <div className="relative shrink-0 px-3 pb-3 pt-1">
      {speedOpen && (
        <div
          ref={popoverRef}
          className="absolute right-3 bottom-full mb-2 z-30 studio-glass rounded-xl p-1.5 grid grid-cols-4 gap-1 shadow-2xl border border-indigo-400/35 w-[212px]"
        >
          {SPEED_OPTIONS.map((sp) => (
            <button
              key={sp}
              onClick={() => {
                onSetSpeed(sp);
                setSpeedOpen(false);
              }}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition tabular-nums ${
                Math.abs(state.speed - sp) < 0.05
                  ? 'bg-indigo-500 text-white'
                  : 'text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>
      )}

      {sleepOpen && (
        <div
          ref={sleepRef}
          className="absolute right-3 bottom-full mb-2 z-30 studio-glass rounded-xl p-1.5 grid grid-cols-3 gap-1 shadow-2xl border border-violet-400/35 w-[178px]"
        >
          {SLEEP_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              onClick={() => {
                onSetSleepTimer(opt.id);
                setSleepOpen(false);
              }}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                state.sleepTimerMode === opt.id
                  ? 'bg-violet-500 text-white'
                  : 'text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      <div className="studio-glass rounded-2xl p-3 border border-white/[0.08] shadow-2xl">
        <div className="flex items-center gap-2.5 mb-2.5">
          <Waveform active={state.status === 'playing'} compact />
          <div className="flex-1 flex flex-col gap-1">
            <input
              type="range"
              min={0}
              max={Math.max(0, total - 1)}
              value={Math.min(displayIndex, Math.max(0, total - 1))}
              disabled={!hasContent}
              onChange={(e) => setDraggingIndex(Number(e.target.value))}
              onMouseUp={(e) => commitSeek(Number((e.target as HTMLInputElement).value))}
              onTouchEnd={(e) => commitSeek(Number((e.target as HTMLInputElement).value))}
              onPointerUp={(e) => commitSeek(Number((e.target as HTMLInputElement).value))}
              onKeyUp={(e) => commitSeek(Number((e.target as HTMLInputElement).value))}
              className="w-full h-1.5 accent-indigo-500 rounded-full cursor-pointer bg-white/[0.08] disabled:opacity-40"
              aria-label="Sentence progress"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>
                {hasContent ? `${displayIndex + 1} / ${total}` : t(locale, 'ready')}
                {state.buffering ? ' · buffering…' : ''}
              </span>
              <span className="tabular-nums">{Math.round(progressPct)}%</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onOpenVoices}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.06] text-[11px] text-slate-200 transition max-w-[104px] truncate"
            title={voiceLabel}
          >
            <Volume2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="truncate font-medium">{voiceLabel}</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onPrev}
              disabled={!hasContent}
              className="p-2 rounded-full text-slate-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 transition"
              title="Previous sentence"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>
            <button
              onClick={onTogglePlay}
              disabled={!hasContent && state.status !== 'playing'}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 hover:brightness-110 active:scale-95 shadow-lg shadow-indigo-500/35 disabled:opacity-40 transition"
              title={state.status === 'playing' ? 'Pause' : 'Play'}
            >
              {state.status === 'loading' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : state.status === 'playing' ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              onClick={onNext}
              disabled={!hasContent}
              className="p-2 rounded-full text-slate-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 transition"
              title="Next sentence"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              ref={speedBtnRef}
              onClick={() => {
                setSleepOpen(false);
                setSpeedOpen((v) => !v);
              }}
              className="px-2 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/25 text-[11px] font-semibold text-indigo-200 transition tabular-nums"
              title="Playback speed"
            >
              {state.speed}x
            </button>
            <button
              ref={sleepBtnRef}
              onClick={() => {
                setSpeedOpen(false);
                setSleepOpen((v) => !v);
              }}
              className={`p-1.5 rounded-lg transition relative ${
                state.sleepTimerMode !== 'off'
                  ? 'text-violet-300 bg-violet-500/20 border border-violet-400/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.08]'
              }`}
              title={
                state.sleepTimerMode === 'off'
                  ? 'Sleep timer'
                  : `Sleep timer: ${state.sleepTimerMode === 'end' ? 'End of article' : `${state.sleepTimerMode}m`}`
              }
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onSaveQueue}
              disabled={!state.article}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 transition"
              title={t(locale, 'addTab')}
            >
              <BookmarkPlus className="w-4 h-4" />
            </button>
            <button
              onClick={onExportWav}
              disabled={!hasContent || state.exporting}
              className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-sky-500/10 disabled:opacity-30 transition relative"
              title={state.exporting ? `Exporting ${state.exportProgress}%` : t(locale, 'exportWav')}
            >
              {state.exporting ? (
                <span className="text-[9px] font-bold text-sky-300 tabular-nums">
                  {state.exportProgress}%
                </span>
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {state.exporting && (
          <div className="mt-2 h-1 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all duration-200"
              style={{ width: `${state.exportProgress}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
});
PlayerDock.displayName = 'PlayerDock';
