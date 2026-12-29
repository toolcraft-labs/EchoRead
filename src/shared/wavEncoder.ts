/**
 * Pure TypeScript 16-bit PCM RIFF/WAV encoder & Float32Array chunk concatenator.
 */

export function concatenateAudioChunks(
  chunks: Float32Array[],
  gapsMs: number[],
  sampleRate: number
): Float32Array {
  if (chunks.length === 0) return new Float32Array(0);

  let totalLength = 0;
  const gapLengths = chunks.map((_, i) => {
    if (i === chunks.length - 1) return 0;
    const ms = Math.max(0, gapsMs[i] ?? 220);
    return Math.round((ms / 1000) * sampleRate);
  });

  for (let i = 0; i < chunks.length; i++) {
    totalLength += chunks[i].length + gapLengths[i];
  }

  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    merged.set(chunks[i], offset);
    offset += chunks[i].length + gapLengths[i];
  }
  return merged;
}

export function encodeWavBuffer(samples: Float32Array, sampleRate = 24000): ArrayBuffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const dataLength = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF chunk descriptor
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, 'WAVE');

  // fmt sub-chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true); // ByteRate
  view.setUint16(32, numChannels * bytesPerSample, true); // BlockAlign
  view.setUint16(34, bitsPerSample, true);

  // data sub-chunk
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

export function encodeWavBlob(samples: Float32Array, sampleRate = 24000): Blob {
  return new Blob([encodeWavBuffer(samples, sampleRate)], { type: 'audio/wav' });
}

export function safeFileName(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${cleaned || 'echoread-article'}.wav`;
}
