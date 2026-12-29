import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const wasmOut = path.join(dist, 'wasm');
fs.mkdirSync(wasmOut, { recursive: true });

// Ensure manifest.json and icons are in dist/
const publicDir = path.join(root, 'public');
const manifestSrc = path.join(publicDir, 'manifest.json');
if (fs.existsSync(manifestSrc)) {
  fs.copyFileSync(manifestSrc, path.join(dist, 'manifest.json'));
}

const iconsSrc = path.join(publicDir, 'icons');
const iconsOut = path.join(dist, 'icons');
if (fs.existsSync(iconsSrc)) {
  fs.mkdirSync(iconsOut, { recursive: true });
  for (const file of fs.readdirSync(iconsSrc)) {
    fs.copyFileSync(path.join(iconsSrc, file), path.join(iconsOut, file));
  }
}

// Copy local PDF.js worker for MV3 (zero remote CDN)
const pdfWorkerSrc = path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.mjs');
if (fs.existsSync(pdfWorkerSrc)) {
  fs.copyFileSync(pdfWorkerSrc, path.join(dist, 'pdf.worker.mjs'));
  const stat = fs.statSync(path.join(dist, 'pdf.worker.mjs'));
  console.log(`Copied pdf.worker.mjs (${(stat.size / 1024).toFixed(1)} KB) to dist/`);
} else {
  console.warn('WARNING: pdfjs-dist/build/pdf.worker.mjs not found!');
}

// Copy exact ONNX Runtime Web WASM and MJS loader files locally into dist/wasm/
const candidateDirs = [
  path.join(root, 'node_modules', 'onnxruntime-web', 'dist'),
  path.join(root, 'node_modules', '@huggingface', 'transformers', 'dist'),
];

const copied = new Set();
for (const dir of candidateDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    if (
      /^ort-wasm.*\.(wasm|mjs)$/.test(file) &&
      !file.includes('.map') &&
      !copied.has(file)
    ) {
      fs.copyFileSync(path.join(dir, file), path.join(wasmOut, file));
      copied.add(file);
    }
  }
}

// Remove any duplicate hashed ort-wasm-*.wasm emitted into dist/assets/ by Vite
const assetsDir = path.join(dist, 'assets');
if (fs.existsSync(assetsDir)) {
  for (const file of fs.readdirSync(assetsDir)) {
    if (/^ort-wasm.*\.wasm$/.test(file)) {
      fs.unlinkSync(path.join(assetsDir, file));
      console.log(`Removed duplicate asset: dist/assets/${file}`);
    }
  }
}

if (copied.size === 0) {
  console.warn('WARNING: No ort-wasm*.wasm/.mjs files found in node_modules!');
} else {
  console.log(`Copied ${copied.size} ONNX Runtime WASM/MJS files to dist/wasm/:`);
  for (const f of Array.from(copied).sort()) {
    const stat = fs.statSync(path.join(wasmOut, f));
    console.log(`  - ${f} (${(stat.size / 1024).toFixed(1)} KB)`);
  }
}
