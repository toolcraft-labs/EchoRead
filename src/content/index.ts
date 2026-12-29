import { extractElementArticle, extractPageArticle, extractSelectionArticle } from './extractor';
import { clearHighlight, highlightBlock, updateActiveWord } from './highlighter';
import { destroyMiniPlayer, updateMiniPlayer, updateMiniPlayerTelemetry } from './miniPlayer';
import { startRegionPicker, stopRegionPicker } from './picker';
import { extractActiveDraft } from './siteAdapters';
import { startSnapOverlay, stopSnapOverlay } from './snapOverlay';
import type { PlaybackState, SmartFilters } from '../shared/types';

declare global {
  interface Window {
    __ECHOREAD_LOADED__?: boolean;
  }
}

if (!window.__ECHOREAD_LOADED__) {
  window.__ECHOREAD_LOADED__ = true;

  let lastHighlightEnabled = true;
  let lastAutoScroll = true;
  let lastMiniPlayerEnabled = true;
  let lastSentenceText = '';
  let lastStatus: PlaybackState['status'] = 'idle';

  const callbacks = {
    onTogglePlay: () => chrome.runtime.sendMessage({ type: 'TOGGLE_PLAY' }),
    onPrev: () => chrome.runtime.sendMessage({ type: 'PREV_SENTENCE' }),
    onNext: () => chrome.runtime.sendMessage({ type: 'NEXT_SENTENCE' }),
    onCycleSpeed: (speed: number) => chrome.runtime.sendMessage({ type: 'SET_SPEED', speed }),
    onClose: () => {
      clearHighlight();
      destroyMiniPlayer();
      chrome.runtime.sendMessage({ type: 'STOP' });
    },
    onOpenStudio: () => chrome.runtime.sendMessage({ type: 'OPEN_SIDEPANEL' }),
  };

  // Alt+Click any paragraph on the page to jump playback right there
  document.addEventListener(
    'click',
    (e) => {
      if (!e.altKey) return;
      const target = e.target as Element | null;
      const blockEl = target?.closest?.('[data-echoread-block]');
      if (!blockEl) return;
      const idStr = blockEl.getAttribute('data-echoread-block');
      if (idStr === null) return;
      e.preventDefault();
      e.stopPropagation();
      chrome.runtime.sendMessage({ type: 'JUMP_TO_DOM_BLOCK', domBlockId: Number(idStr) });
    },
    true
  );

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'EXTRACT_PAGE') {
      const filters = msg.filters as SmartFilters;
      const article = extractPageArticle(filters);
      sendResponse({ ok: true, article });
      return true;
    }

    if (msg?.type === 'EXTRACT_SELECTION') {
      const filters = msg.filters as SmartFilters;
      const article = extractSelectionArticle(filters, msg.selectionText);
      sendResponse({ ok: true, article });
      return true;
    }

    if (msg?.type === 'EXTRACT_DRAFT') {
      const filters = msg.filters as SmartFilters;
      const article = extractActiveDraft(filters);
      sendResponse({ ok: Boolean(article), article });
      return true;
    }

    if (msg?.type === 'START_REGION_PICKER') {
      const filters = msg.filters as SmartFilters;
      startRegionPicker((el) => {
        const article = extractElementArticle(el, filters);
        if (article) {
          chrome.runtime.sendMessage({ type: 'LOAD_EXTRACTED_ARTICLE', article });
        }
      });
      sendResponse({ ok: true });
      return true;
    }

    if (msg?.type === 'STOP_REGION_PICKER') {
      stopRegionPicker();
      stopSnapOverlay();
      sendResponse({ ok: true });
      return true;
    }

    if (msg?.type === 'START_SNAP_CAPTURE') {
      startSnapOverlay((rect) => {
        chrome.runtime.sendMessage({ type: 'SNAP_REGION_CAPTURED', rect });
      });
      sendResponse({ ok: true });
      return true;
    }

    if (msg?.type === 'SYNC_STATE') {
      const state = msg.state as PlaybackState;
      lastHighlightEnabled = Boolean(msg.highlightOnPage ?? lastHighlightEnabled);
      lastAutoScroll = Boolean(msg.autoScroll ?? lastAutoScroll);
      lastMiniPlayerEnabled = Boolean(msg.showMiniPlayer ?? lastMiniPlayerEnabled);
      lastStatus = state.status;

      const sentence = state.sentences[state.currentIndex];
      lastSentenceText = sentence?.text || '';

      if (state.status === 'playing' || state.status === 'paused' || state.status === 'loading') {
        highlightBlock(
          sentence?.domBlockId,
          lastSentenceText,
          sentence?.charStart,
          sentence?.charEnd,
          state.wordIndex,
          lastAutoScroll,
          lastHighlightEnabled
        );
      } else {
        clearHighlight();
      }

      updateMiniPlayer(state, lastMiniPlayerEnabled, callbacks);
      sendResponse({ ok: true });
      return true;
    }

    // Ultra-lightweight telemetry path: zero DOM mutation, GPU-only equalizer bars
    if (msg?.type === 'TELEMETRY_TICK') {
      if (lastStatus === 'playing') {
        updateActiveWord(lastSentenceText, msg.wordIndex ?? -1, lastHighlightEnabled);
        updateMiniPlayerTelemetry(msg.amplitudeBands ?? [], true);
      }
      return false;
    }

    if (msg?.type === 'CLEAR_HIGHLIGHT') {
      lastStatus = 'idle';
      clearHighlight();
      destroyMiniPlayer();
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });
}
