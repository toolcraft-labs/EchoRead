import { describe, expect, it } from 'vitest';
import { concatenateAudioChunks, encodeWavBuffer, safeFileName } from '../src/shared/wavEncoder';

describe('wavEncoder', () => {
  it('creates a valid 16-bit PCM RIFF/WAVE header', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const buf = encodeWavBuffer(samples, 24000);
    expect(buf.byteLength).toBe(44 + samples.length * 2);

    const view = new DataView(buf);
    const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
    expect(riff).toBe('RIFF');
    expect(wave).toBe('WAVE');
    expect(view.getUint32(24, true)).toBe(24000);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint16(34, true)).toBe(16);
  });

  it('concatenates chunks with exact silence gaps', () => {
    const a = new Float32Array(100).fill(0.2);
    const b = new Float32Array(50).fill(0.4);
    const merged = concatenateAudioChunks([a, b], [100], 1000); // 100ms at 1kHz = 100 samples
    expect(merged.length).toBe(250);
    expect(merged[150]).toBe(0);
    expect(merged[200]).toBeCloseTo(0.4, 5);
  });

  it('produces clean download filenames', () => {
    expect(safeFileName('Hello World! Article #42')).toBe('hello-world-article-42.wav');
  });
});
