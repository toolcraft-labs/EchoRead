const PICKER_HOST_ID = 'echoread-picker-host';

let pickerActive = false;
let hostEl: HTMLDivElement | null = null;
let highlightBox: HTMLDivElement | null = null;
let hoveredEl: Element | null = null;
let cleanupFns: Array<() => void> = [];

function isPickable(el: Element | null): boolean {
  if (!el) return false;
  if (el.closest(`#${PICKER_HOST_ID}`) || el.closest('#echoread-miniplayer-host')) return false;
  if (el === document.body || el === document.documentElement) return false;
  const txt = (el.textContent || '').trim();
  if (txt.length < 20) return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 40 && rect.height >= 24;
}

function mountOverlay() {
  if (hostEl) hostEl.remove();
  hostEl = document.createElement('div');
  hostEl.id = PICKER_HOST_ID;
  const shadow = hostEl.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host { all: initial; position: fixed; inset: 0; pointer-events: none; z-index: 2147483646; }
      .box {
        position: fixed;
        border: 2px solid #6366F1;
        background: rgba(99, 102, 241, 0.14);
        border-radius: 10px;
        box-shadow: 0 0 0 9999px rgba(8, 10, 18, 0.28);
        transition: top 70ms ease, left 70ms ease, width 70ms ease, height 70ms ease;
        pointer-events: none;
        display: none;
      }
      .banner {
        position: fixed;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        padding: 8px 16px;
        border-radius: 9999px;
        background: rgba(11, 13, 19, 0.94);
        border: 1px solid rgba(99, 102, 241, 0.5);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        font-weight: 600;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
        backdrop-filter: blur(12px);
        white-space: nowrap;
      }
    </style>
    <div id="er-pick-box" class="box"></div>
    <div class="banner">Click any section to read aloud · Esc to cancel</div>
  `;
  highlightBox = shadow.getElementById('er-pick-box') as HTMLDivElement;
  document.documentElement.appendChild(hostEl);
}

export function stopRegionPicker() {
  pickerActive = false;
  hoveredEl = null;
  for (const fn of cleanupFns) fn();
  cleanupFns = [];
  if (hostEl) {
    hostEl.remove();
    hostEl = null;
    highlightBox = null;
  }
}

export function startRegionPicker(onPick: (el: Element) => void) {
  stopRegionPicker();
  pickerActive = true;
  mountOverlay();

  const onMove = (e: MouseEvent) => {
    if (!pickerActive || !highlightBox) return;
    const raw = document.elementFromPoint(e.clientX, e.clientY);
    let candidate: Element | null = raw;
    while (candidate && !isPickable(candidate)) {
      candidate = candidate.parentElement;
    }
    if (!candidate) {
      highlightBox.style.display = 'none';
      hoveredEl = null;
      return;
    }
    if (candidate !== hoveredEl) {
      hoveredEl = candidate;
      const r = candidate.getBoundingClientRect();
      highlightBox.style.display = 'block';
      highlightBox.style.top = `${Math.max(0, r.top - 4)}px`;
      highlightBox.style.left = `${Math.max(0, r.left - 4)}px`;
      highlightBox.style.width = `${Math.min(window.innerWidth, r.width + 8)}px`;
      highlightBox.style.height = `${Math.min(window.innerHeight, r.height + 8)}px`;
    }
  };

  const onClick = (e: MouseEvent) => {
    if (!pickerActive) return;
    e.preventDefault();
    e.stopPropagation();
    const picked = hoveredEl;
    stopRegionPicker();
    if (picked) onPick(picked);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      stopRegionPicker();
    }
  };

  const onContext = (e: MouseEvent) => {
    if (!pickerActive) return;
    e.preventDefault();
    stopRegionPicker();
  };

  document.addEventListener('mousemove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('contextmenu', onContext, true);

  cleanupFns = [
    () => document.removeEventListener('mousemove', onMove, true),
    () => document.removeEventListener('click', onClick, true),
    () => document.removeEventListener('keydown', onKeyDown, true),
    () => document.removeEventListener('contextmenu', onContext, true),
  ];
}
