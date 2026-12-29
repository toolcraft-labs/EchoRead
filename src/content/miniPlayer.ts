import type { PlaybackState } from '../shared/types';
import { SPEED_OPTIONS } from '../shared/types';

const HOST_ID = 'echoread-miniplayer-host';
const PAUSE_SVG = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
const PLAY_SVG = '<path d="M8 5v14l11-7z"/>';

export interface MiniPlayerCallbacks {
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCycleSpeed: (nextSpeed: number) => void;
  onClose: () => void;
  onOpenStudio: () => void;
}

let hostEl: HTMLDivElement | null = null;
let shadowRoot: ShadowRoot | null = null;
let eqBars: HTMLSpanElement[] = [];
let collapsed = false;
let currentSpeed = 1.0;

// Dirty-check cache to prevent unnecessary DOM writes & flickering
let lastStatus = '';
let lastCounter = '';
let lastEngine = '';
let lastSpeedText = '';
let lastProgressPct = -1;
let lastCollapsed = false;

function renderStyles(): string {
  return `
    :host {
      all: initial;
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    }
    .pill {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px 6px 10px;
      border-radius: 9999px;
      background: rgba(11, 13, 19, 0.94);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border: 1px solid rgba(99, 102, 241, 0.4);
      box-shadow: 0 18px 42px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255,255,255,0.04) inset;
      color: #f1f5f9;
      user-select: none;
      width: max-content;
      max-width: calc(100vw - 24px);
      position: relative;
      overflow: hidden;
    }
    .pill.hidden { display: none; }
    .orb {
      width: 44px;
      height: 44px;
      border-radius: 9999px;
      background: linear-gradient(135deg, #6366F1, #8B5CF6, #38BDF8);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 10px 28px rgba(99, 102, 241, 0.45);
      border: 1px solid rgba(255,255,255,0.25);
    }
    .orb svg { pointer-events: none; }
    .drag {
      cursor: grab;
      display: flex;
      align-items: center;
      padding: 4px 2px;
      flex-shrink: 0;
    }
    .drag:active { cursor: grabbing; }
    .eq {
      display: flex;
      align-items: center;
      gap: 2.5px;
      height: 18px;
      width: 24px;
    }
    .eq span {
      display: block;
      width: 3px;
      height: 18px;
      border-radius: 2px;
      background: linear-gradient(180deg, #38BDF8, #8B5CF6, #6366F1);
      transform-origin: center;
      transform: scaleY(0.25);
      will-change: transform;
      transition: transform 110ms linear;
    }
    .btn {
      all: unset;
      width: 28px;
      height: 28px;
      border-radius: 9999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: #cbd5e1;
      flex-shrink: 0;
      transition: background 140ms ease, color 140ms ease, transform 100ms ease;
    }
    .btn svg { pointer-events: none; }
    .btn:hover { background: rgba(255, 255, 255, 0.12); color: #ffffff; }
    .btn:active { transform: scale(0.93); }
    .btn-primary {
      width: 32px;
      height: 32px;
      background: linear-gradient(135deg, #6366F1, #8B5CF6);
      color: #fff;
      box-shadow: 0 4px 16px rgba(99, 102, 241, 0.45);
    }
    .meta {
      display: flex;
      flex-direction: column;
      min-width: 56px;
      max-width: 96px;
      overflow: hidden;
      flex-shrink: 1;
    }
    .counter {
      font-size: 11px;
      font-weight: 600;
      color: #f8fafc;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .sub {
      font-size: 10px;
      color: #94a3b8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .speed {
      all: unset;
      font-size: 11px;
      font-weight: 600;
      color: #c7d2fe;
      background: rgba(99, 102, 241, 0.18);
      border: 1px solid rgba(99, 102, 241, 0.3);
      padding: 4px 7px;
      border-radius: 9999px;
      cursor: pointer;
      flex-shrink: 0;
      font-variant-numeric: tabular-nums;
    }
    .speed:hover { background: rgba(99, 102, 241, 0.32); }
    .divider { width: 1px; height: 20px; background: rgba(255, 255, 255, 0.12); flex-shrink: 0; }
    .progress-bar {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 2px;
      background: rgba(255,255,255,0.06);
    }
    .progress-fill {
      height: 100%;
      width: 100%;
      background: linear-gradient(90deg, #6366F1, #38BDF8);
      transform-origin: left center;
      transform: scaleX(0);
      will-change: transform;
      transition: transform 220ms linear;
    }
  `;
}

function attachDrag(handle: HTMLElement, target: HTMLElement): () => boolean {
  let dragging = false;
  let movedDist = 0;
  let startX = 0;
  let startY = 0;
  let origRight = 20;
  let origBottom = 20;

  handle.addEventListener('pointerdown', (e) => {
    dragging = true;
    movedDist = 0;
    startX = e.clientX;
    startY = e.clientY;
    const style = window.getComputedStyle(target);
    origRight = parseFloat(style.right) || 20;
    origBottom = parseFloat(style.bottom) || 20;
    handle.setPointerCapture(e.pointerId);
  });

  handle.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    movedDist = Math.hypot(dx, dy);
    target.style.right = `${Math.max(8, Math.min(window.innerWidth - 80, origRight - dx))}px`;
    target.style.bottom = `${Math.max(8, Math.min(window.innerHeight - 60, origBottom - dy))}px`;
  });

  handle.addEventListener('pointerup', () => {
    dragging = false;
  });

  return () => movedDist > 5;
}

function resetDirtyCache() {
  lastStatus = '';
  lastCounter = '';
  lastEngine = '';
  lastSpeedText = '';
  lastProgressPct = -1;
  lastCollapsed = false;
}

function ensureMounted(callbacks: MiniPlayerCallbacks) {
  if (hostEl && shadowRoot) return;
  const existing = document.getElementById(HOST_ID);
  if (existing) existing.remove();

  hostEl = document.createElement('div');
  hostEl.id = HOST_ID;
  shadowRoot = hostEl.attachShadow({ mode: 'open' });

  shadowRoot.innerHTML = `
    <style>${renderStyles()}</style>
    <div id="er-pill" class="pill hidden">
      <div id="er-drag" class="drag" title="Drag mini-player">
        <div class="eq" id="er-eq">
          <span></span><span></span><span></span><span></span><span></span>
        </div>
      </div>
      <div class="meta">
        <span class="counter" id="er-counter">1 / 1</span>
        <span class="sub" id="er-engine">EchoRead</span>
      </div>
      <button class="btn" id="er-prev" title="Previous sentence">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>
      </button>
      <button class="btn btn-primary" id="er-play" title="Play / Pause">
        <svg id="er-play-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">${PAUSE_SVG}</svg>
      </button>
      <button class="btn" id="er-next" title="Next sentence">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>
      </button>
      <button class="speed" id="er-speed" title="Change speed">1.0x</button>
      <div class="divider"></div>
      <button class="btn" id="er-collapse" title="Collapse">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/></svg>
      </button>
      <button class="btn" id="er-studio" title="Open EchoRead Studio">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M15 3v18"/></svg>
      </button>
      <button class="btn" id="er-close" title="Stop & close">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
      <div class="progress-bar"><div class="progress-fill" id="er-progress"></div></div>
    </div>
    <div id="er-orb" class="orb" style="display:none;" title="Expand EchoRead">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><rect x="3" y="10" width="2.5" height="4" rx="1.2"/><rect x="7.5" y="7" width="2.5" height="10" rx="1.2"/><rect x="12" y="4" width="2.5" height="16" rx="1.2"/><rect x="16.5" y="8" width="2.5" height="8" rx="1.2"/></svg>
    </div>
  `;

  (document.body || document.documentElement).appendChild(hostEl);
  eqBars = Array.from(shadowRoot.querySelectorAll<HTMLSpanElement>('#er-eq span'));
  resetDirtyCache();

  const pill = shadowRoot.getElementById('er-pill')!;
  const orb = shadowRoot.getElementById('er-orb')!;
  const drag = shadowRoot.getElementById('er-drag')!;

  attachDrag(drag, hostEl);
  const wasOrbDragged = attachDrag(orb, hostEl);

  const bindBtn = (id: string, handler: () => void) => {
    shadowRoot?.getElementById(id)?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handler();
    });
  };

  bindBtn('er-play', callbacks.onTogglePlay);
  bindBtn('er-prev', callbacks.onPrev);
  bindBtn('er-next', callbacks.onNext);
  bindBtn('er-studio', callbacks.onOpenStudio);
  bindBtn('er-close', callbacks.onClose);

  bindBtn('er-speed', () => {
    const idx = SPEED_OPTIONS.findIndex((s) => Math.abs(s - currentSpeed) < 0.05);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    callbacks.onCycleSpeed(next);
  });

  bindBtn('er-collapse', () => {
    collapsed = true;
    lastCollapsed = true;
    pill.style.display = 'none';
    orb.style.display = 'flex';
  });

  orb.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (wasOrbDragged()) return;
    collapsed = false;
    lastCollapsed = false;
    orb.style.display = 'none';
    pill.style.display = 'flex';
  });
}

export function updateMiniPlayer(
  state: PlaybackState,
  visible: boolean,
  callbacks: MiniPlayerCallbacks
) {
  if (!visible || state.status === 'idle' || state.sentences.length === 0) {
    if (shadowRoot) {
      const p = shadowRoot.getElementById('er-pill');
      const o = shadowRoot.getElementById('er-orb');
      if (p) p.style.display = 'none';
      if (o) o.style.display = 'none';
    }
    return;
  }

  ensureMounted(callbacks);
  if (!shadowRoot) return;

  const pill = shadowRoot.getElementById('er-pill')!;
  const orb = shadowRoot.getElementById('er-orb')!;
  pill.classList.remove('hidden');

  if (collapsed) {
    pill.style.display = 'none';
    orb.style.display = 'flex';
  } else {
    orb.style.display = 'none';
    pill.style.display = 'flex';
  }
  lastCollapsed = collapsed;

  currentSpeed = state.speed;

  const nextCounter = `${state.currentIndex + 1} / ${state.sentences.length}`;
  if (nextCounter !== lastCounter) {
    lastCounter = nextCounter;
    const counter = shadowRoot.getElementById('er-counter');
    if (counter) counter.textContent = nextCounter;
  }

  const nextEngine =
    state.status === 'loading' || state.buffering
      ? 'Buffering…'
      : state.activeVoiceLabel || (state.engineUsed === 'kokoro' ? 'Kokoro AI' : 'Instant TTS');
  if (nextEngine !== lastEngine) {
    lastEngine = nextEngine;
    const engine = shadowRoot.getElementById('er-engine');
    if (engine) engine.textContent = nextEngine;
  }

  const nextSpeedText = `${state.speed.toFixed(state.speed % 1 === 0 ? 1 : 2).replace(/0$/, '')}x`;
  if (nextSpeedText !== lastSpeedText) {
    lastSpeedText = nextSpeedText;
    const speedBtn = shadowRoot.getElementById('er-speed');
    if (speedBtn) speedBtn.textContent = nextSpeedText;
  }

  if (state.status !== lastStatus) {
    lastStatus = state.status;
    const playIcon = shadowRoot.getElementById('er-play-icon');
    if (playIcon) {
      playIcon.innerHTML = state.status === 'playing' ? PAUSE_SVG : PLAY_SVG;
    }
  }

  const nextPct =
    state.sentences.length > 0 ? (state.currentIndex + 1) / state.sentences.length : 0;
  if (Math.abs(nextPct - lastProgressPct) > 0.002) {
    lastProgressPct = nextPct;
    const progress = shadowRoot.getElementById('er-progress');
    if (progress) progress.style.transform = `scaleX(${nextPct.toFixed(4)})`;
  }

  updateMiniPlayerTelemetry(state.amplitudeBands, state.status === 'playing');
}

/**
 * Lightweight GPU-only equalizer bar update — never rewrites text or triggers layout reflow.
 */
export function updateMiniPlayerTelemetry(amplitudeBands: number[], isPlaying: boolean) {
  if (eqBars.length === 0) return;
  for (let i = 0; i < eqBars.length; i++) {
    const sample = amplitudeBands[i * 2] ?? 0.14;
    const scale = isPlaying ? Math.max(0.22, Math.min(1, sample)) : 0.24;
    eqBars[i].style.transform = `scaleY(${scale.toFixed(3)})`;
  }
}

export function destroyMiniPlayer() {
  if (hostEl) {
    hostEl.remove();
    hostEl = null;
    shadowRoot = null;
    eqBars = [];
    resetDirtyCache();
  }
}
