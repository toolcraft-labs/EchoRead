import React from 'react';
import {
  Filter,
  Globe2,
  Keyboard,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { t, UI_LOCALE_OPTIONS } from '../../shared/i18n';
import { SUPPORTED_LANGUAGES } from '../../shared/languages';
import type {
  ResolvedUiLocale,
  SmartFilters,
  UiLocaleSetting,
  UserSettings,
} from '../../shared/types';

interface SettingsTabProps {
  locale: ResolvedUiLocale;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onUpdateFilter: (key: keyof SmartFilters, value: boolean) => void;
}

const FILTER_ITEMS: Array<{ key: keyof SmartFilters; label: string; desc: string }> = [
  { key: 'skipUrls', label: 'Skip raw URLs', desc: 'Avoid reading "https colon slash slash..." aloud' },
  { key: 'skipCitations', label: 'Skip academic citations', desc: 'Cleanly omit [1], [12–14], and (Smith, 2024)' },
  { key: 'skipCodeBlocks', label: 'Skip code blocks', desc: 'Collapses <pre> code into clickable skip badges' },
  { key: 'skipCaptions', label: 'Skip image captions', desc: 'Skip repetitive figure captions while reading' },
  { key: 'expandAcronyms', label: 'Expand abbreviations (EN)', desc: 'Reads e.g., i.e., API, LLM naturally in English' },
];

export const SettingsTab: React.FC<SettingsTabProps> = ({
  locale,
  settings,
  onUpdateSettings,
  onUpdateFilter,
}) => {
  return (
    <div className="h-full overflow-y-auto px-4 py-3 space-y-3.5 pb-4">
      {/* Language & Localization */}
      <div className="studio-glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-semibold text-white">{t(locale, 'langSectionTitle')}</h3>
        </div>

        <div className="space-y-2.5">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300">
              {t(locale, 'uiLanguageLabel')}
            </label>
            <select
              value={settings.uiLocale}
              onChange={(e) => onUpdateSettings({ uiLocale: e.target.value as UiLocaleSetting })}
              className="w-full bg-[#090B11] text-slate-200 text-xs px-3 py-2 rounded-xl border border-white/[0.1] outline-none focus:border-indigo-400 cursor-pointer"
            >
              {UI_LOCALE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300">
              {t(locale, 'preferredAudioLabel')}
            </label>
            <select
              value={settings.audioLanguage}
              onChange={(e) => onUpdateSettings({ audioLanguage: e.target.value })}
              className="w-full bg-[#090B11] text-slate-200 text-xs px-3 py-2 rounded-xl border border-white/[0.1] outline-none focus:border-indigo-400 cursor-pointer"
            >
              <option value="auto">Auto-detect webpage language</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} ({lang.name})
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
            <div>
              <div className="text-xs font-medium text-slate-100">
                {t(locale, 'autoTranslateLabel')}
              </div>
              <div className="text-[10px] text-slate-400">
                {t(locale, 'autoTranslateDesc')}
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoTranslateToPreferred}
              onChange={(e) => onUpdateSettings({ autoTranslateToPreferred: e.target.checked })}
              className="w-4 h-4 accent-sky-500 rounded cursor-pointer shrink-0"
            />
          </label>
        </div>
      </div>

      {/* Smart Skip Filters */}
      <div className="studio-glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">{t(locale, 'filtersTitle')}</h3>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {FILTER_ITEMS.map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 py-2.5 cursor-pointer"
            >
              <div>
                <div className="text-xs font-medium text-slate-100">{item.label}</div>
                <div className="text-[10px] text-slate-400">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={settings.filters[item.key]}
                onChange={(e) => onUpdateFilter(item.key, e.target.checked)}
                className="w-4 h-4 accent-indigo-500 rounded cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Experience Toggles */}
      <div className="studio-glass rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center gap-2 mb-1">
          <SlidersHorizontal className="w-4 h-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-white">{t(locale, 'experienceTitle')}</h3>
        </div>

        <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-slate-100">Highlight on webpage</div>
            <div className="text-[10px] text-slate-400">Show active block & word spotlight directly on page</div>
          </div>
          <input
            type="checkbox"
            checked={settings.highlightOnPage}
            onChange={(e) => onUpdateSettings({ highlightOnPage: e.target.checked })}
            className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-slate-100">Smooth auto-scroll</div>
            <div className="text-[10px] text-slate-400">Follow along in both page and Side Panel</div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoScroll}
            onChange={(e) => onUpdateSettings({ autoScroll: e.target.checked })}
            className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-slate-100">Floating mini-player</div>
            <div className="text-[10px] text-slate-400">Draggable frosted pill overlaid on active tab</div>
          </div>
          <input
            type="checkbox"
            checked={settings.showMiniPlayer}
            onChange={(e) => onUpdateSettings({ showMiniPlayer: e.target.checked })}
            className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
          />
        </label>
      </div>

      {/* Shortcuts */}
      <div className="studio-glass rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center gap-2 mb-1">
          <Keyboard className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-semibold text-white">{t(locale, 'shortcutsTitle')}</h3>
        </div>
        {[
          { label: 'Play / Pause', keys: 'Alt + Shift + R' },
          { label: 'Next sentence', keys: 'Alt + Shift + →' },
          { label: 'Previous sentence', keys: 'Alt + Shift + ←' },
          { label: 'Jump to paragraph', keys: 'Alt + Click' },
        ].map((s) => (
          <div key={s.label} className="flex items-center justify-between text-xs py-1">
            <span className="text-slate-300">{s.label}</span>
            <kbd className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-indigo-200">
              {s.keys}
            </kbd>
          </div>
        ))}
      </div>

      {/* Privacy Card */}
      <div className="rounded-2xl p-3.5 bg-emerald-500/[0.08] border border-emerald-400/20 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-[11px] text-emerald-200/90 leading-relaxed">
          {t(locale, 'privacyBanner')}
        </p>
      </div>
    </div>
  );
};
