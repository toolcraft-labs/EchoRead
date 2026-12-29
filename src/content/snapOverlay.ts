import type { SnapRect } from '../shared/types';

const SNAP_HOST_ID = 'echoread-snap-host';

let activeHost: HTMLDivElement | null = null;
let cleanup: Array<() => void> = [];

export function stopSnapOverlay() {
  for (const fn of cleanup) fn();
  cleanup = [];
  if (activeHost) {
    activeHost.remove();
    activeHost = null;
  }
}

/**
 * Full-screen Shadow DOM box-select overlay for "Snap & Narrate" visual reader.
 */
export function startSnapOverlay(onCapture: (rect: SnapRect) => void) {
  stopSnapOverlay();

  activeHost = document.createElement('div');
  activeHost.id = SNAP_HOST_ID;
  const shadow = activeHost.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host {
        all: initial;
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        cursor: crosshair;
      }
      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(8, 10, 18, 0.28);
        cursor: crosshair;
      }
      .selection {
        position: fixed;
        border: 2px dashed #38BDF8;
        background: rgba(56, 189, 248, 0.12);
        border-radius: 6px;
        box-shadow: 0 0 0 9999px rgba(8, 10, 18, 0.42);
        display: none;
        pointer-events: none;
      }
      .banner {
        position: fixed;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        padding: 8px 16px;
        border-radius: 9999px;
        background: rgba(11, 13, 19, 0.94);
        border: 1px solid rgba(56, 189, 248, 0.5);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        font-weight: 600;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
        pointer-events: none;
        white-space: nowrap;
      }
    </style>
    <div id="backdrop" class="backdrop"></div>
    <div id="sel" class="selection"></div>
    <div class="banner">Drag over any chart, table, PDF, or canvas to narrate · Esc to cancel</div>
  `;

  document.documentElement.appendChild(activeHost);
  const backdrop = shadow.getElementById('backdrop')!;
  const selBox = shadow.getElementById('sel')!;

  let dragging = false;
  let startX = 0;
  let startY = 0;

  const onDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    selBox.style.display = 'block';
    selBox.style.left = `${startX}px`;
    selBox.style.top = `${startY}px`;
    selBox.style.width = '0px';
    selBox.style.height = '0px';
  };

  const onMove = (e: MouseEvent) => {
    if (!dragging) return;
    const x = Math.min(startX, e.clientX);
    const y = Math.min(startY, e.clientY);
    const w = Math.abs(e.clientX - startX);
    const h = Math.abs(e.clientY - startY);
    selBox.style.left = `${x}px`;
    selBox.style.top = `${y}px`;
    selBox.style.width = `${w}px`;
    selBox.style.height = `${h}px`;
  };

  const onUp = (e: MouseEvent) => {
    if (!dragging) return;
    dragging = false;
    const x = Math.min(startX, e.clientX);
    const y = Math.min(startY, e.clientY);
    const width = Math.abs(e.clientX - startX);
    const height = Math.abs(e.clientY - startY);
    const dpr = window.devicePixelRatio || 1;
    stopSnapOverlay();

    if (width >= 20 && height >= 20) {
      // Wait 2 animation frames so overlay is completely cleared before captureVisibleTab
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          onCapture({ x, y, width, height, dpr });
        });
      });
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      stopSnapOverlay();
    }
  };

  backdrop.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove, true);
  window.addEventListener('mouseup', onUp, true);
  document.addEventListener('keydown', onKey, true);

  cleanup = [
    () => backdrop.removeEventListener('mousedown', onDown),
    () => window.removeEventListener('mousemove', onMove, true),
    () => window.removeEventListener('mouseup', onUp, true),
    () => document.removeEventListener('keydown', onKey, true),
  ];
}
