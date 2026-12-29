import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  Globe2,
  Loader2,
  Play,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { t } from '../../shared/i18n';
import { getLanguageInfo, getPrimaryLang } from '../../shared/languages';
import { KOKORO_VOICES, VOICE_GROUPS } from '../../shared/voices';
import type {
  EngineMode,
  ModelDtype,
  ModelStatus,
  ResolvedUiLocale,
  SystemVoiceInfo,
  UserSettings,
  VoiceOption,
} from '../../shared/types';

interface VoicesTabProps {
  locale: ResolvedUiLocale;
  settings: UserSettings;
  modelStatus: ModelStatus;
  systemVoices: SystemVoiceInfo[];
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onLoadModel: (dtype?: ModelDtype) => void;
  onPreviewVoice: (voiceId: string) => void;
  onPreviewSystemVoice: (voiceName: string, lang: string) => void;
  previewingVoiceId: string | null;
}

export const VoicesTab: React.FC<VoicesTabProps> = ({
  locale,
  settings,
  modelStatus,
  systemVoices,
  onUpdateSettings,
  onLoadModel,
  onPreviewVoice,
  onPreviewSystemVoice,
  previewingVoiceId,
}) => {
  const [section, setSection] = useState<'kokoro' | 'localized'>('kokoro');
  const [selectedLang, setSelectedLang] = useState<string>('All');
  const [selectedSysLang, setSelectedSysLang] = useState<string>('All');

  const filteredVoices = useMemo(() => {
    if (selectedLang === 'All') return KOKORO_VOICES;
    return KOKORO_VOICES.filter((v) => v.lang === selectedLang);
  }, [selectedLang]);

  const sysLangGroups = useMemo(() => {
    const map = new Map<string, SystemVoiceInfo[]>();
    for (const v of systemVoices) {
      const key = getPrimaryLang(v.lang);
      const list = map.get(key) ?? [];
      list.push(v);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [systemVoices]);

  const filteredSystemVoices = useMemo(() => {
    if (selectedSysLang === 'All') return systemVoices;
    return systemVoices.filter((v) => getPrimaryLang(v.lang) === selectedSysLang);
  }, [systemVoices, selectedSysLang]);

  const setEngine = (engineMode: EngineMode) => {
    onUpdateSettings({ engineMode });
  };

  const renderStatusBadge = () => {
    if (modelStatus.state === 'ready') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
          <CheckCircle2 className="w-3 h-3" />
          Ready · {modelStatus.backend === 'webgpu' ? 'WebGPU' : 'WASM'} ({modelStatus.dtype})
        </span>
      );
    }
    if (modelStatus.state === 'downloading' || modelStatus.state === 'loading') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
          <Loader2 className="w-3 h-3 animate-spin" />
          {modelStatus.progress}%
        </span>
      );
    }
    if (modelStatus.state === 'error') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/25">
          Error
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.06] text-slate-300 border border-white/[0.08]">
        Offline · 1-time download
      </span>
    );
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-3 space-y-3.5">
      {/* Sub-switcher: Kokoro AI vs Localized System Voices */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
        <button
          onClick={() => setSection('kokoro')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
            section === 'kokoro'
              ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Kokoro AI (EN)
        </button>
        <button
          onClick={() => setSection('localized')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
            section === 'localized'
              ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Globe2 className="w-3.5 h-3.5" />
          Localized ({sysLangGroups.length})
        </button>
      </div>

      {section === 'kokoro' ? (
        <>
          {/* Local AI Engine Manager Card */}
          <div className="studio-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-semibold text-white">Kokoro-82M Neural Engine</h3>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Apache-2.0 open-source AI model running 100% locally in your browser for US & UK English.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              {renderStatusBadge()}

              <div className="flex items-center p-0.5 rounded-lg bg-[#090B11] border border-white/[0.06]">
                <button
                  onClick={() => setEngine('kokoro')}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1 transition ${
                    settings.engineMode === 'kokoro'
                      ? 'bg-indigo-500 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Cpu className="w-3 h-3" /> AI
                </button>
                <button
                  onClick={() => setEngine('instant')}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1 transition ${
                    settings.engineMode === 'instant'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Zap className="w-3 h-3" /> Instant
                </button>
              </div>
            </div>

            {(modelStatus.state === 'downloading' || modelStatus.state === 'loading') && (
              <div className="space-y-1.5">
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400 transition-all duration-300"
                    style={{ width: `${Math.max(4, modelStatus.progress)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="truncate max-w-[200px]">{modelStatus.statusText}</span>
                  <span>{modelStatus.progress}%</span>
                </div>
              </div>
            )}

            {modelStatus.state === 'error' && modelStatus.error && (
              <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3 py-2">
                {modelStatus.error}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <div className="flex items-center p-0.5 rounded-xl bg-[#090B11] border border-white/[0.06]">
                {(['q8', 'q4'] as ModelDtype[]).map((dt) => (
                  <button
                    key={dt}
                    onClick={() => onUpdateSettings({ modelDtype: dt })}
                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition ${
                      settings.modelDtype === dt
                        ? 'bg-white/10 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {dt === 'q8' ? 'q8 (~92MB)' : 'q4 (~55MB)'}
                  </button>
                ))}
              </div>

              <button
                onClick={() => onLoadModel(settings.modelDtype)}
                disabled={modelStatus.state === 'downloading' || modelStatus.state === 'loading'}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[11px] font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-500 hover:brightness-110 disabled:opacity-50 transition shadow-md shadow-indigo-500/20"
              >
                {modelStatus.state === 'ready' && modelStatus.dtype === settings.modelDtype ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t(locale, 'loaded')}
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    {t(locale, 'downloadModel')}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Language / Accent Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['All', ...VOICE_GROUPS].map((group) => (
              <button
                key={group}
                onClick={() => setSelectedLang(group)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition border ${
                  selectedLang === group
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
                    : 'bg-white/[0.03] text-slate-400 border-white/[0.06] hover:text-white'
                }`}
              >
                {group}
              </button>
            ))}
          </div>

          {/* Voice Cards Grid */}
          <div className="space-y-2 pb-2">
            {filteredVoices.map((voice: VoiceOption) => {
              const isPrimary = settings.primaryVoiceId === voice.id;
              const isSecondary = settings.secondaryVoiceId === voice.id;
              const isPreviewing = previewingVoiceId === voice.id;

              return (
                <div
                  key={voice.id}
                  className={`studio-glass rounded-2xl p-3 transition border ${
                    isPrimary
                      ? 'border-indigo-400/50 bg-indigo-500/[0.08]'
                      : isSecondary
                      ? 'border-sky-400/40 bg-sky-500/[0.06]'
                      : 'border-white/[0.06] hover:border-white/[0.14]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-white">{voice.name}</span>
                        <span className="text-[10px] text-slate-400">
                          {voice.accent} · {voice.gender}
                        </span>
                        {isPrimary && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-indigo-500 text-white">
                            Primary
                          </span>
                        )}
                        {isSecondary && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-sky-500 text-white">
                            Co-Host
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                        {voice.description}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {voice.traits.map((tr) => (
                          <span
                            key={tr}
                            className="px-2 py-0.5 rounded-full text-[9px] font-medium bg-white/[0.04] text-slate-300 border border-white/[0.06]"
                          >
                            {tr}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => onPreviewVoice(voice.id)}
                      title={`Preview ${voice.name}`}
                      className={`p-2 rounded-xl border transition shrink-0 ${
                        isPreviewing
                          ? 'bg-indigo-500 text-white border-indigo-400'
                          : 'bg-white/[0.04] hover:bg-white/[0.1] text-slate-200 border-white/[0.08]'
                      }`}
                    >
                      {isPreviewing ? (
                        <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-white/[0.05]">
                    <button
                      onClick={() => onUpdateSettings({ primaryVoiceId: voice.id })}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold transition ${
                        isPrimary
                          ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/30'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] text-slate-300'
                      }`}
                    >
                      {isPrimary ? 'Active Narrator' : 'Set as Primary'}
                    </button>
                    <button
                      onClick={() => onUpdateSettings({ secondaryVoiceId: voice.id })}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold transition ${
                        isSecondary
                          ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                          : 'bg-white/[0.03] hover:bg-white/[0.08] text-slate-300'
                      }`}
                    >
                      {isSecondary ? 'Active Co-Host' : 'Set as Co-Host'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="studio-glass rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-white">{t(locale, 'localizedVoicesTitle')}</h3>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {t(locale, 'localizedVoicesDesc')}
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedSysLang('All')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition border ${
                selectedSysLang === 'All'
                  ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                  : 'bg-white/[0.03] text-slate-400 border-white/[0.06] hover:text-white'
              }`}
            >
              All ({systemVoices.length})
            </button>
            {sysLangGroups.map(([code, list]) => {
              const info = getLanguageInfo(code);
              return (
                <button
                  key={code}
                  onClick={() => setSelectedSysLang(code)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition border ${
                    selectedSysLang === code
                      ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                      : 'bg-white/[0.03] text-slate-400 border-white/[0.06] hover:text-white'
                  }`}
                >
                  {info.nativeName} ({list.length})
                </button>
              );
            })}
          </div>

          <div className="space-y-2 pb-2">
            {filteredSystemVoices.length === 0 ? (
              <div className="studio-glass rounded-2xl p-6 text-center text-xs text-slate-400">
                No system voices reported by Chrome yet.
              </div>
            ) : (
              filteredSystemVoices.map((v) => {
                const primaryCode = getPrimaryLang(v.lang);
                const isPinned =
                  settings.localizedVoicesByLang[v.lang] === v.voiceName ||
                  settings.localizedVoicesByLang[primaryCode] === v.voiceName;
                const isPreviewing = previewingVoiceId === v.voiceName;
                return (
                  <div
                    key={`${v.voiceName}-${v.lang}`}
                    className={`studio-glass rounded-2xl p-3 flex items-center justify-between gap-2 border transition ${
                      isPinned ? 'border-sky-400/50 bg-sky-500/[0.08]' : 'border-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white truncate">{v.voiceName}</span>
                        {isPinned && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-sky-500 text-white shrink-0">
                            {t(locale, 'defaultForLang')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {getLanguageInfo(v.lang).nativeName} · {v.lang} {v.remote ? '· Cloud' : '· Offline'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() =>
                          onUpdateSettings({
                            localizedVoicesByLang: {
                              [primaryCode]: v.voiceName,
                            },
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition ${
                          isPinned
                            ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                            : 'bg-white/[0.04] hover:bg-white/[0.09] text-slate-300'
                        }`}
                      >
                        {isPinned ? t(locale, 'defaultForLang') : t(locale, 'setDefaultForLang')}
                      </button>
                      <button
                        onClick={() => onPreviewSystemVoice(v.voiceName, v.lang)}
                        className={`p-2 rounded-xl border transition ${
                          isPreviewing
                            ? 'bg-sky-500 text-white border-sky-400'
                            : 'bg-white/[0.04] hover:bg-white/[0.1] text-slate-200 border-white/[0.08]'
                        }`}
                      >
                        {isPreviewing ? (
                          <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
};
