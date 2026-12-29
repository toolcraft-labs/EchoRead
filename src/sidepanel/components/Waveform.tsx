import React, { useEffect, useRef } from 'react';

interface WaveformProps {
  active: boolean;
  compact?: boolean;
}

/**
 * Self-contained zero-re-render acoustic waveform.
 * Listens directly to TELEMETRY_TICK and updates GPU scaleY transforms via refs inside rAF.
 */
export const Waveform: React.FC<WaveformProps> = React.memo(({ active, compact = false }) => {
  const height = compact ? 18 : 26;
  const barCount = compact ? 8 : 12;
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    if (!active) {
      barRefs.current.forEach((bar) => {
        if (bar) bar.style.transform = 'scaleY(0.22)';
      });
      return;
    }

    let rafId: number | null = null;
    const listener = (msg: any) => {
      if (msg?.type !== 'TELEMETRY_TICK' || !activeRef.current) return;
      if (!Array.isArray(msg.amplitudeBands)) return;
      const bands: number[] = msg.amplitudeBands;

      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        for (let i = 0; i < barCount; i++) {
          const bar = barRefs.current[i];
          if (!bar) continue;
          const idx = Math.floor((i / barCount) * bands.length);
          const val = bands[idx] ?? 0.08;
          const scale = Math.max(0.18, Math.min(1, val));
          bar.style.transform = `scaleY(${scale.toFixed(3)})`;
        }
        rafId = null;
      });
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, [active, barCount]);

  return (
    <div
      className="flex items-center justify-center gap-[3px]"
      style={{ height }}
      aria-hidden="true"
    >
      {Array.from({ length: barCount }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            barRefs.current[i] = el;
          }}
          className="w-[3px] h-full rounded-full"
          style={{
            transform: 'scaleY(0.22)',
            transformOrigin: 'center',
            willChange: 'transform',
            transition: 'transform 110ms linear, opacity 180ms ease',
            background: active
              ? 'linear-gradient(180deg, #38BDF8 0%, #8B5CF6 55%, #6366F1 100%)'
              : 'rgba(148, 163, 184, 0.3)',
            opacity: active ? 0.95 : 0.55,
          }}
        />
      ))}
    </div>
  );
});
Waveform.displayName = 'Waveform';
