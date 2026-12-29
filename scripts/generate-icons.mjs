import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return out + inside - r;
}

function drawIcon(size) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);

  // 5 acoustic equalizer bars centered inside rounded squircle
  const barHeights = [0.22, 0.44, 0.62, 0.38, 0.24];
  const barWidth = 0.095;
  const barGap = 0.055;
  const totalWidth = barHeights.length * barWidth + (barHeights.length - 1) * barGap;
  const startX = 0.5 - totalWidth / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / size;
      const py = (y + 0.5) / size;

      // Squircle background SDF
      const bgDist = roundedRectSDF(px, py, 0.5, 0.5, 0.47, 0.47, 0.22);
      const aa = 1.5 / size;
      const bgAlpha = clamp(1 - (bgDist + aa * 0.5) / aa);

      // Rich indigo -> violet -> cyan diagonal gradient
      const g = clamp((px * 0.6 + py * 0.4));
      let r, gr, b;
      if (g < 0.55) {
        const t = g / 0.55;
        r = lerp(99, 139, t);   // #6366F1 -> #8B5CF6
        gr = lerp(102, 92, t);
        b = lerp(241, 246, t);
      } else {
        const t = (g - 0.55) / 0.45;
        r = lerp(139, 56, t);   // #8B5CF6 -> #38BDF8
        gr = lerp(92, 189, t);
        b = lerp(246, 248, t);
      }

      // Subtle inner sheen near top-left
      const sheen = clamp(1 - Math.hypot(px - 0.25, py - 0.2) * 1.4) * 0.18;
      r = lerp(r, 255, sheen);
      gr = lerp(gr, 255, sheen);
      b = lerp(b, 255, sheen);

      // Acoustic wave bars (crisp white with soft shadow)
      let barMask = 0;
      let shadowMask = 0;
      for (let i = 0; i < barHeights.length; i++) {
        const cx = startX + i * (barWidth + barGap) + barWidth / 2;
        const hh = barHeights[i] / 2;
        const hw = barWidth / 2;
        const d = roundedRectSDF(px, py, cx, 0.5, hw, hh, hw * 0.95);
        barMask = Math.max(barMask, clamp(1 - (d + aa * 0.5) / aa));

        const ds = roundedRectSDF(px, py - 0.02, cx, 0.5, hw, hh, hw * 0.95);
        shadowMask = Math.max(shadowMask, clamp(1 - ds / (0.04 + aa)) * 0.25);
      }

      r = lerp(r, 15, shadowMask * (1 - barMask));
      gr = lerp(gr, 18, shadowMask * (1 - barMask));
      b = lerp(b, 38, shadowMask * (1 - barMask));

      r = lerp(r, 255, barMask);
      gr = lerp(gr, 255, barMask);
      b = lerp(b, 255, barMask);

      const idx = rowStart + 1 + x * 4;
      raw[idx] = Math.round(clamp(r, 0, 255));
      raw[idx + 1] = Math.round(clamp(gr, 0, 255));
      raw[idx + 2] = Math.round(clamp(b, 0, 255));
      raw[idx + 3] = Math.round(bgAlpha * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [16, 32, 48, 128]) {
  const png = drawIcon(size);
  const file = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(file, png);
  console.log(`Generated ${file} (${png.length} bytes)`);
}
