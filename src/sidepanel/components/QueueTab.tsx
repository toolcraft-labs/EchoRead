import React from 'react';
import {
  BookMarked,
  CheckCircle2,
  ListMusic,
  Mic2,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { t } from '../../shared/i18n';
import { getLanguageInfo } from '../../shared/languages';
import { estimateReadingSeconds, formatDuration } from '../../shared/textCleaner';
import type { QueueItem, ResolvedUiLocale } from '../../shared/types';

interface QueueTabProps {
  locale: ResolvedUiLocale;
  queue: QueueItem[];
  autoPlayNext: boolean;
  onAddCurrentPage: () => void;
  onImportReadingList: () => void;
  onCreateDigest: () => void;
  onPlayItem: (item: QueueItem) => void;
  onRemoveItem: (id: string) => void;
  onToggleAutoPlayNext: (val: boolean) => void;
  currentUrl?: string;
}

export const QueueTab: React.FC<QueueTabProps> = ({
  locale,
  queue,
  autoPlayNext,
  onAddCurrentPage,
  onImportReadingList,
  onCreateDigest,
  onPlayItem,
  onRemoveItem,
  onToggleAutoPlayNext,
  currentUrl,
}) => {
  return (
    <div className="h-full overflow-y-auto px-4 py-3 space-y-3">
      <div className="studio-glass rounded-2xl p-3.5 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white">{t(locale, 'queueTitle')}</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {queue.length} {queue.length === 1 ? 'article' : 'articles'} saved locally
          </p>
        </div>
        <button
          onClick={onAddCurrentPage}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-500 hover:brightness-110 transition shadow-md shadow-indigo-500/20"
        >
          <Plus className="w-3.5 h-3.5" /> {t(locale, 'addTab')}
        </button>
      </div>

      {/* Chrome Reading List Sync */}
      <button
        onClick={onImportReadingList}
        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-[11px] font-semibold text-sky-200 bg-sky-500/[0.12] hover:bg-sky-500/[0.2] border border-sky-400/25 transition"
      >
        <BookMarked className="w-3.5 h-3.5" />
        Import Chrome Reading List (Unread)
      </button>

      {/* Multi-Article Daily Digest Podcast CTA */}
      {queue.length >= 2 && (
        <button
          onClick={onCreateDigest}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500 hover:brightness-110 active:scale-[0.99] transition shadow-lg shadow-indigo-500/25"
        >
          <Mic2 className="w-4 h-4" />
          Play Daily Digest Podcast ({queue.length} Stories)
        </button>
      )}

      <label className="studio-glass rounded-xl px-3.5 py-2.5 flex items-center justify-between cursor-pointer">
        <span className="text-xs text-slate-200 font-medium">{t(locale, 'autoPlayNext')}</span>
        <input
          type="checkbox"
          checked={autoPlayNext}
          onChange={(e) => onToggleAutoPlayNext(e.target.checked)}
          className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
        />
      </label>

      {queue.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center mb-3 text-slate-400">
            <ListMusic className="w-6 h-6" />
          </div>
          <p className="text-xs font-medium text-slate-300">{t(locale, 'queueEmpty')}</p>
        </div>
      ) : (
        <div className="space-y-2 pb-2">
          {queue.map((item) => {
            const isCurrent = currentUrl && item.url === currentUrl;
            const est = estimateReadingSeconds(item.wordCount, 1.0);
            const langBadge = item.article?.detectedLang
              ? getLanguageInfo(item.article.detectedLang).nativeName
              : null;
            return (
              <div
                key={item.id}
                className={`studio-glass rounded-2xl p-3 flex items-center gap-3 border transition ${
                  isCurrent ? 'border-indigo-400/50 bg-indigo-500/[0.08]' : 'border-white/[0.06]'
                }`}
              >
                <button
                  onClick={() => onPlayItem(item)}
                  className="w-9 h-9 rounded-xl bg-indigo-500/20 hover:bg-indigo-500 text-indigo-300 hover:text-white flex items-center justify-center transition shrink-0"
                  title="Play article"
                >
                  <Play className="w-4 h-4 ml-0.5" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                    {item.completed && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                    <span className="truncate">{item.domain}</span>
                    <span>•</span>
                    <span>{formatDuration(est)}</span>
                    {langBadge && (
                      <>
                        <span>•</span>
                        <span className="text-sky-300">{langBadge}</span>
                      </>
                    )}
                    {item.fromReadingList && (
                      <span className="px-1.5 py-0 rounded bg-sky-500/20 text-sky-300 text-[9px] font-semibold">
                        Reading List
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => onRemoveItem(item.id)}
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
