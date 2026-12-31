import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const outDir = path.join(root, 'store-assets');
const tmpDir = path.join(outDir, 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FFMPEG = 'ffmpeg';

const logoSvg = `
<svg width="26" height="26" viewBox="0 0 24 24" fill="white">
  <rect x="2.5" y="9.5" width="2.5" height="5" rx="1.25"/>
  <rect x="7" y="6.5" width="2.5" height="11" rx="1.25"/>
  <rect x="11.5" y="3.5" width="2.5" height="17" rx="1.25"/>
  <rect x="16" y="7.5" width="2.5" height="9" rx="1.25"/>
  <rect x="20.5" y="10" width="1.5" height="4" rx="0.75"/>
</svg>`;

const baseCss = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Inter, sans-serif;
    background: #080A10;
    color: #F1F5F9;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    width: 100%; height: 100%; position: relative; overflow: hidden;
    background:
      radial-gradient(620px circle at 12% 15%, rgba(99, 102, 241, 0.24), transparent 60%),
      radial-gradient(560px circle at 88% 85%, rgba(56, 189, 248, 0.18), transparent 60%),
      radial-gradient(480px circle at 55% 40%, rgba(139, 92, 246, 0.12), transparent 65%),
      #080A10;
  }
  .grid-bg {
    position: absolute; inset: 0; opacity: 0.2;
    background-image: linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px);
    background-size: 40px 40px;
    pointer-events: none;
  }
  .grad-text {
    background: linear-gradient(135deg, #818CF8 0%, #C084FC 50%, #38BDF8 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .logo-box {
    width: 44px; height: 44px; border-radius: 13px;
    background: linear-gradient(135deg, #6366F1, #8B5CF6, #38BDF8);
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 10px 28px rgba(99,102,241,0.45);
    flex-shrink: 0;
  }
  .pill-badge {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 6px 13px; border-radius: 999px; font-size: 12px; font-weight: 600;
    background: rgba(99,102,241,0.14); border: 1px solid rgba(129,140,248,0.35); color: #C7D2FE;
  }
  .glass {
    background: rgba(16, 20, 31, 0.82);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 20px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  }
  .eq { display: flex; align-items: center; gap: 3px; height: 22px; }
  .eq span {
    display: block; width: 3.5px; border-radius: 3px;
    background: linear-gradient(180deg, #38BDF8, #8B5CF6, #6366F1);
  }
  .chip {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 5px 10px; border-radius: 999px; font-size: 11px; font-weight: 600;
    background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.09); color: #CBD5E1;
  }
  .footer-brand {
    position: absolute; bottom: 24px; left: 48px; right: 48px;
    display: flex; align-items: center; justify-content: space-between;
    font-size: 12px; color: #64748B;
  }
`;

const wrapHtml = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body><div class="canvas"><div class="grid-bg"></div>${body}</div></body></html>`;

const makeWaveform = (heights) => `<div class="eq">${heights.map((h) => `<span style="height:${h}px"></span>`).join('')}</div>`;

const assets = [
  // 1. Hero Screenshot (1280x800)
  {
    file: 'screenshot-1-studio.png',
    w: 1280, h: 800,
    html: wrapHtml(`
      <div style="display:flex; height:100%; padding:48px; gap:36px; align-items:center; position:relative; z-index:2;">
        <div style="width:410px; flex-shrink:0;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:22px;">
            <div class="logo-box">${logoSvg}</div>
            <div>
              <div style="font-size:20px; font-weight:800; letter-spacing:-0.02em;"><span class="grad-text">EchoRead</span></div>
              <div style="font-size:12px; color:#94A3B8;">Chrome Extension · Open Source</div>
            </div>
          </div>
          <div class="pill-badge" style="margin-bottom:16px;">● Local AI · On-Device Audio</div>
          <h1 style="font-size:44px; line-height:1.08; font-weight:800; letter-spacing:-0.03em; margin-bottom:18px;">
            Turn any webpage into <span class="grad-text">studio audio</span>.
          </h1>
          <p style="font-size:16px; line-height:1.58; color:#94A3B8; margin-bottom:26px;">
            Powered by local <strong style="color:#E2E8F0;">Kokoro-82M</strong> neural voices running via WebGPU. Skips URLs, citations, and code blocks automatically — with live zero-flicker highlighting.
          </p>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <span class="chip" style="color:#A5B4FC; border-color:rgba(99,102,241,0.35); background:rgba(99,102,241,0.12);">Kokoro-82M ONNX</span>
            <span class="chip" style="color:#7DD3FC; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.12);">16+ Languages</span>
            <span class="chip" style="color:#6EE7B7; border-color:rgba(52,211,153,0.35); background:rgba(16,185,129,0.12);">No Account Needed</span>
            <span class="chip">Offline WAV Export</span>
          </div>
        </div>

        <!-- Mock Chrome Window with Webpage + EchoRead Side Panel -->
        <div class="glass" style="flex:1; height:630px; overflow:hidden; display:flex; flex-direction:column; border-color:rgba(99,102,241,0.28);">
          <div style="height:40px; background:#0D111A; border-bottom:1px solid rgba(255,255,255,0.06); display:flex; align-items:center; padding:0 14px; gap:8px;">
            <span style="width:10px;height:10px;border-radius:50%;background:#EF4444;"></span>
            <span style="width:10px;height:10px;border-radius:50%;background:#F59E0B;"></span>
            <span style="width:10px;height:10px;border-radius:50%;background:#10B981;"></span>
            <div style="flex:1; margin:0 14px; height:24px; border-radius:999px; background:#161C2B; font-size:11px; color:#94A3B8; display:flex; align-items:center; padding:0 12px;">
              https://research.example.com/local-browser-ai
            </div>
            <div style="font-size:10px; font-weight:700; color:#fff; background:#4F46E5; padding:2px 7px; border-radius:6px;">4m</div>
          </div>
          <div style="flex:1; display:flex; min-height:0;">
            <!-- Webpage area -->
            <div style="flex:1; padding:28px 26px; background:#F8FAFC; color:#1E293B; position:relative;">
              <div style="font-size:10px; font-weight:700; color:#6366F1; letter-spacing:0.06em; margin-bottom:6px;">DEEP DIVE · 6 MIN READ</div>
              <div style="font-size:22px; font-weight:800; line-height:1.25; margin-bottom:14px;">The Future of On-Device Browser AI</div>
              <p style="font-size:13px; line-height:1.7; color:#475569; margin-bottom:14px;">
                Modern browsers now ship WebGPU and WebAssembly runtimes fast enough to run neural speech models directly on a laptop with zero cloud latency.
              </p>
              <p style="font-size:13px; line-height:1.75; color:#0F172A; padding:10px 12px; border-radius:8px; background:linear-gradient(90deg, rgba(99,102,241,0.14), rgba(139,92,246,0.06)); box-shadow:-3px 0 0 #6366F1; margin-bottom:14px;">
                With <span style="background:rgba(99,102,241,0.34); border-radius:4px; padding:1px 3px; font-weight:600;">Kokoro-82M</span> running locally, listeners enjoy natural prosody, unlimited reading, and complete privacy on every article they open.
              </p>
              <div style="font-size:11px; color:#94A3B8; background:#EEF2FF; border:1px dashed #A5B4FC; border-radius:8px; padding:8px 12px; margin-bottom:12px;">
                &lt;/&gt; Code block & citations [12, 13] automatically skipped
              </div>
              <p style="font-size:13px; line-height:1.7; color:#475569;">
                And because audio pre-buffers two sentences ahead, playback transitions feel seamless even on long-form essays and research PDFs.
              </p>

              <!-- Floating Mini-Player Pill -->
              <div style="position:absolute; left:18px; right:18px; bottom:18px; background:rgba(11,13,19,0.94); border:1px solid rgba(99,102,241,0.45); border-radius:999px; padding:7px 10px; display:flex; align-items:center; justify-content:space-between; color:#fff; box-shadow:0 16px 36px rgba(0,0,0,0.45);">
                <div style="display:flex; align-items:center; gap:9px;">
                  ${makeWaveform([7,14,20,12,8])}
                  <div>
                    <div style="font-size:10px; font-weight:700;">4 / 28</div>
                    <div style="font-size:9px; color:#94A3B8;">Heart</div>
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="font-size:11px; color:#CBD5E1;">◀</span>
                  <span style="width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#6366F1,#8B5CF6);display:flex;align-items:center;justify-content:center;font-size:10px;">❚❚</span>
                  <span style="font-size:11px; color:#CBD5E1;">▶</span>
                  <span style="font-size:10px; font-weight:700; color:#C7D2FE; background:rgba(99,102,241,0.25); padding:3px 7px; border-radius:999px;">1.25x</span>
                </div>
              </div>
            </div>

            <!-- EchoRead Side Panel -->
            <div style="width:270px; background:#0B0D13; border-left:1px solid rgba(255,255,255,0.08); display:flex; flex-direction:column; padding:14px; gap:10px;">
              <div style="display:flex; align-items:center; justify-content:space-between;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <div style="width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#6366F1,#8B5CF6,#38BDF8);display:flex;align-items:center;justify-content:center;">${logoSvg.replace(/26/g,'15')}</div>
                  <div>
                    <div style="font-size:12px; font-weight:800;"><span class="grad-text">EchoRead</span></div>
                    <div style="font-size:8.5px; color:#64748B;">Local AI Audio Studio</div>
                  </div>
                </div>
                <span style="font-size:9px; font-weight:700; color:#6EE7B7; background:rgba(16,185,129,0.14); border:1px solid rgba(52,211,153,0.3); padding:2px 7px; border-radius:999px;">WebGPU</span>
              </div>
              <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:4px; padding:3px; border-radius:9px; background:rgba(255,255,255,0.04); font-size:9.5px; text-align:center;">
                <div style="background:rgba(255,255,255,0.1); color:#fff; padding:5px 0; border-radius:6px; font-weight:600;">Listen</div>
                <div style="color:#94A3B8; padding:5px 0;">Voices</div>
                <div style="color:#94A3B8; padding:5px 0;">Queue</div>
                <div style="color:#94A3B8; padding:5px 0;">Settings</div>
              </div>
              <div style="background:rgba(19,23,34,0.9); border:1px solid rgba(255,255,255,0.07); border-radius:12px; padding:10px;">
                <div style="font-size:9px; color:#A5B4FC; font-weight:700; margin-bottom:4px;">RESEARCH.EXAMPLE.COM • 3:40 LEFT</div>
                <div style="font-size:11px; font-weight:700; color:#fff; margin-bottom:8px;">The Future of On-Device Browser AI</div>
                <div style="display:grid; grid-template-columns:repeat(5,1fr); gap:3px; background:#090B11; padding:3px; border-radius:8px; font-size:8.5px; text-align:center;">
                  <div style="background:linear-gradient(135deg,#6366F1,#8B5CF6); color:#fff; padding:4px 0; border-radius:5px; font-weight:700;">Full</div>
                  <div style="color:#94A3B8; padding:4px 0;">Dial.</div>
                  <div style="color:#94A3B8; padding:4px 0;">Brief</div>
                  <div style="color:#94A3B8; padding:4px 0;">2-Host</div>
                  <div style="color:#94A3B8; padding:4px 0;">Shadow</div>
                </div>
              </div>
              <div style="flex:1; background:#0F131D; border:1px solid rgba(255,255,255,0.06); border-radius:12px; padding:10px; font-size:10.5px; line-height:1.55; color:#CBD5E1; display:flex; flex-direction:column; gap:8px;">
                <div>Modern browsers ship WebGPU and WebAssembly runtimes fast enough for neural speech.</div>
                <div style="background:rgba(99,102,241,0.18); border:1px solid rgba(129,140,248,0.4); border-radius:8px; padding:7px; color:#fff;">
                  With <span style="background:rgba(99,102,241,0.45); border-radius:3px; padding:0 3px;">Kokoro-82M</span> running locally, listeners enjoy natural prosody and privacy.
                </div>
                <div style="background:rgba(245,158,11,0.1); border:1px solid rgba(251,191,36,0.25); color:#FCD34D; font-size:9px; padding:5px 7px; border-radius:7px;">
                  &lt;/&gt; Skipped Code block · Read anyway
                </div>
              </div>
              <div style="background:rgba(19,23,34,0.95); border:1px solid rgba(255,255,255,0.09); border-radius:13px; padding:10px;">
                <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
                  ${makeWaveform([6,13,18,10,16,9,14,7])}
                  <div style="flex:1; height:4px; border-radius:99px; background:rgba(255,255,255,0.1); overflow:hidden;">
                    <div style="width:42%; height:100%; background:linear-gradient(90deg,#6366F1,#38BDF8);"></div>
                  </div>
                </div>
                <div style="display:flex; align-items:center; justify-content:space-between;">
                  <span style="font-size:9.5px; color:#E2E8F0; background:rgba(255,255,255,0.05); padding:4px 8px; border-radius:7px;">Heart</span>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span style="font-size:10px; color:#94A3B8;">◀◀</span>
                    <span style="width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,#6366F1,#8B5CF6,#38BDF8);display:flex;align-items:center;justify-content:center;font-size:10px;">❚❚</span>
                    <span style="font-size:10px; color:#94A3B8;">▶▶</span>
                  </div>
                  <span style="font-size:9.5px; font-weight:700; color:#C7D2FE;">1.25x</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `),
  },

  // 2. Listening Modes + Rewriter + Q&A (1280x800)
  {
    file: 'screenshot-2-modes.png',
    w: 1280, h: 800,
    html: wrapHtml(`
      <div style="padding:54px 64px; height:100%; display:flex; flex-direction:column; position:relative; z-index:2;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:28px;">
          <div>
            <div class="pill-badge" style="margin-bottom:12px;">AI LISTENING MODES &amp; GROUNDED Q&amp;A</div>
            <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em;">Listen your way — <span class="grad-text">and ask while listening</span></h1>
          </div>
          <div class="logo-box">${logoSvg}</div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:14px; margin-bottom:28px;">
          ${[
            ['Full', 'Complete clean article with dual word spotlight', '#6366F1'],
            ['Dialogue', 'Dual voice switching for blockquotes & speech', '#8B5CF6'],
            ['Brief', 'Concise Audio TL;DR via Gemini Nano or Smart Skim', '#38BDF8'],
            ['2-Host', 'Engaging 2-host mini-podcast banter', '#EC4899'],
            ['Shadow', 'Bilingual original + translation for learners', '#10B981'],
          ].map(([title, desc, color]) => `
            <div class="glass" style="padding:18px; border-top:3px solid ${color};">
              <div style="font-size:17px; font-weight:800; color:#fff; margin-bottom:8px;">${title}</div>
              <div style="font-size:12px; color:#94A3B8; line-height:1.5;">${desc}</div>
            </div>
          `).join('')}
        </div>

        <div style="display:grid; grid-template-columns:1.1fr 0.9fr; gap:24px; flex:1; min-height:0;">
          <div class="glass" style="padding:26px; display:flex; flex-direction:column; gap:14px;">
            <div style="font-size:12px; font-weight:700; color:#A5B4FC; letter-spacing:0.06em;">ASK WHILE LISTENING (NOTEBOOKLM-STYLE Q&amp;A)</div>
            <div style="background:#0A0D14; border:1px solid rgba(99,102,241,0.35); border-radius:14px; padding:14px 16px; display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:14px; color:#F1F5F9;">“How does EchoRead avoid DOM flickering?”</span>
              <span style="background:#6366F1; color:#fff; padding:6px 12px; border-radius:9px; font-size:11px; font-weight:700;">Ask ↵</span>
            </div>
            <div style="background:rgba(99,102,241,0.12); border:1px solid rgba(129,140,248,0.35); border-radius:16px; padding:18px; flex:1;">
              <div style="font-size:11px; font-weight:700; color:#C7D2FE; margin-bottom:8px;">GROUNDED ANSWER · SPOKEN ALOUD</div>
              <p style="font-size:15px; line-height:1.65; color:#F8FAFC; margin-bottom:14px;">
                EchoRead uses Chrome's native CSS Custom Highlight API so word spotlighting never mutates the webpage DOM, paired with GPU-composited waveform animations and split telemetry ticks.
              </p>
              <span class="chip" style="color:#7DD3FC; border-color:rgba(56,189,248,0.3);">Gemini Nano · Local BM25 Fallback</span>
            </div>
          </div>

          <div class="glass" style="padding:26px; display:flex; flex-direction:column; gap:14px;">
            <div style="font-size:12px; font-weight:700; color:#7DD3FC; letter-spacing:0.06em;">CHROME REWRITER API · LISTENING STYLES</div>
            <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:8px; background:#090B11; padding:6px; border-radius:12px; text-align:center; font-size:12px; font-weight:700;">
              <div style="color:#94A3B8; padding:8px;">Orig</div>
              <div style="background:linear-gradient(135deg,#0EA5E9,#6366F1); color:#fff; padding:8px; border-radius:8px;">Simple</div>
              <div style="color:#94A3B8; padding:8px;">Casual</div>
              <div style="color:#94A3B8; padding:8px;">Shorter</div>
            </div>
            <div style="background:#0B0E17; border:1px solid rgba(255,255,255,0.06); border-radius:12px; padding:14px;">
              <div style="font-size:10px; color:#64748B; font-weight:700; margin-bottom:4px;">BEFORE (DENSE)</div>
              <div style="font-size:13px; color:#94A3B8; line-height:1.5;">“We will utilize local inference in order to demonstrate approximately zero latency.”</div>
            </div>
            <div style="background:rgba(14,165,233,0.12); border:1px solid rgba(56,189,248,0.35); border-radius:12px; padding:14px;">
              <div style="font-size:10px; color:#7DD3FC; font-weight:700; margin-bottom:4px;">AFTER (SIMPLE · EASY TO HEAR)</div>
              <div style="font-size:14px; color:#F8FAFC; font-weight:500; line-height:1.5;">“We will use local AI to show about zero delay.”</div>
            </div>
            <div style="margin-top:auto; font-size:11px; color:#64748B;">Works with Chrome Built-in Rewriter API or instant deterministic rules.</div>
          </div>
        </div>
      </div>
    `),
  },

  // 3. Kokoro-82M Neural Voices + 16+ Languages (1280x800)
  {
    file: 'screenshot-3-voices.png',
    w: 1280, h: 800,
    html: wrapHtml(`
      <div style="padding:54px 64px; height:100%; display:flex; flex-direction:column; position:relative; z-index:2;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:30px;">
          <div>
            <div class="pill-badge" style="margin-bottom:12px;">APACHE-2.0 NEURAL TTS + MULTILINGUAL</div>
            <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em;">19 Studio Voices &amp; <span class="grad-text">16+ Languages</span></h1>
          </div>
          <div class="logo-box">${logoSvg}</div>
        </div>

        <div style="display:grid; grid-template-columns:1.15fr 0.85fr; gap:28px; flex:1; min-height:0;">
          <div class="glass" style="padding:26px; display:flex; flex-direction:column; gap:14px;">
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <div>
                <div style="font-size:18px; font-weight:800; color:#fff;">Kokoro-82M v1.0 ONNX</div>
                <div style="font-size:12px; color:#94A3B8;">Download once (~55–92 MB) · Works offline locally</div>
              </div>
              <span style="font-size:11px; font-weight:700; color:#6EE7B7; background:rgba(16,185,129,0.14); border:1px solid rgba(52,211,153,0.3); padding:5px 11px; border-radius:999px;">● Ready · WebGPU</span>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:4px;">
              ${[
                ['Heart', 'US Female · Flagship', 'Grade A · Warm & Natural', '#6366F1', 'PRIMARY'],
                ['Michael', 'US Male · Baritone', 'Calm & Authoritative', '#38BDF8', 'CO-HOST'],
                ['Bella', 'US Female · Storyteller', 'Grade A- · Smooth', '#8B5CF6', ''],
                ['Emma', 'UK Female · British', 'Refined & Literature', '#A855F7', ''],
                ['George', 'UK Male · British', 'Classic Documentary', '#0EA5E9', ''],
                ['Puck', 'US Male · Podcast', 'Lively & Expressive', '#6366F1', ''],
              ].map(([name, meta, trait, col, badge]) => `
                <div style="background:#0B0E17; border:1px solid ${badge ? col : 'rgba(255,255,255,0.07)'}; border-radius:14px; padding:14px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                    <span style="font-size:15px; font-weight:700; color:#fff;">${name}</span>
                    ${badge ? `<span style="font-size:9px; font-weight:800; color:#fff; background:${col}; padding:2px 6px; border-radius:4px;">${badge}</span>` : `<span style="font-size:11px; color:#94A3B8;">▶</span>`}
                  </div>
                  <div style="font-size:11px; color:#94A3B8; margin-bottom:5px;">${meta}</div>
                  <div style="font-size:10px; color:#CBD5E1; background:rgba(255,255,255,0.05); display:inline-block; padding:2px 8px; border-radius:999px;">${trait}</div>
                </div>
              `).join('')}
            </div>

            <div style="margin-top:auto; display:flex; align-items:center; justify-content:space-between; background:rgba(99,102,241,0.1); border:1px solid rgba(99,102,241,0.25); border-radius:12px; padding:12px 16px;">
              <span style="font-size:12px; color:#C7D2FE; font-weight:600;">Zero-gap 2-sentence pre-buffer + WASM fallback</span>
              <span style="font-size:11px; color:#E2E8F0; font-weight:700;">0.75x – 2.5x</span>
            </div>
          </div>

          <div class="glass" style="padding:26px; display:flex; flex-direction:column; gap:16px;">
            <div style="font-size:18px; font-weight:800; color:#fff;">Auto-Localized Audio &amp; UI</div>
            <p style="font-size:13px; color:#94A3B8; line-height:1.5;">
              Detects webpage script &amp; language automatically, switches to the best localized voice, and translates audio on-device with Chrome's Translator API.
            </p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              ${['English', 'English (IN)', 'हिन्दी Hindi', 'Español', 'Français', 'Deutsch', 'Português', 'Italiano', '日本語', '한국어', '中文', 'العربية RTL', 'Русский', 'বাংলা', 'தமிழ்', 'తెలుగు'].map((l) => `
                <span style="padding:7px 12px; border-radius:10px; font-size:12px; font-weight:600; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.24); color:#E0F2FE;">${l}</span>
              `).join('')}
            </div>
            <div style="margin-top:auto; background:#0B0E17; border:1px solid rgba(255,255,255,0.07); border-radius:14px; padding:16px;">
              <div style="font-size:11px; color:#7DD3FC; font-weight:700; margin-bottom:6px;">8 UI LOCALES · INCL. ARABIC RTL</div>
              <div style="font-size:12px; color:#CBD5E1;">Auto-matches Chrome browser language or switch anytime in Settings.</div>
            </div>
          </div>
        </div>
      </div>
    `),
  },

  // 4. Smart Capture Toolkit (1280x800)
  {
    file: 'screenshot-4-tools.png',
    w: 1280, h: 800,
    html: wrapHtml(`
      <div style="padding:54px 64px; height:100%; display:flex; flex-direction:column; position:relative; z-index:2;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:32px;">
          <div>
            <div class="pill-badge" style="margin-bottom:12px;">BEYOND BASIC READ ALOUD</div>
            <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em;">Reads <span class="grad-text">everything</span> on the modern web</h1>
          </div>
          <div class="logo-box">${logoSvg}</div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:18px; flex:1;">
          ${[
            ['Snap & Narrate', 'Drag a box over charts, diagrams, math formulas, scanned PDFs, or Google Docs canvas. Narrates via Chrome multimodal Gemini Nano.', '#38BDF8', 'VISION AI'],
            ['Hover-Lasso Picker', 'Click once on any card, Slack panel, table, or comment box to read only that specific UI region — zero clutter.', '#6366F1', 'SMART CAPTURE'],
            ['Local PDF Reader', 'Drag & drop PDFs into EchoRead. Reconstructs 2-column academic papers (arXiv) and strips repeating headers, footers & page numbers.', '#8B5CF6', 'PDF.JS LOCAL'],
            ['Site Adapters', 'Dedicated extractors for Reddit (multi-speaker threads), Gmail (strips quotes/signatures), GitHub README/PRs & YouTube transcripts.', '#10B981', 'SMART ADAPTERS'],
            ['Audio Proofreader', 'Reads your focused email or doc draft aloud and highlights typos, repeated words (“teh the”), and spacing fixes with Chrome Proofreader AI.', '#F59E0B', 'PROOFREADER AI'],
            ['Daily Digest Podcast', 'Imports unread Chrome Reading List items and merges your Queue into one cohesive 2-Host commute briefing — exportable to WAV.', '#EC4899', 'READING LIST'],
          ].map(([title, body, col, tag]) => `
            <div class="glass" style="padding:24px; display:flex; flex-direction:column; gap:12px; border-top:3px solid ${col};">
              <span style="font-size:10px; font-weight:800; letter-spacing:0.06em; color:${col};">${tag}</span>
              <div style="font-size:21px; font-weight:800; color:#fff;">${title}</div>
              <p style="font-size:13.5px; line-height:1.6; color:#94A3B8;">${body}</p>
            </div>
          `).join('')}
        </div>
      </div>
    `),
  },

  // 5. Privacy & Competitor Comparison (1280x800)
  {
    file: 'screenshot-5-privacy.png',
    w: 1280, h: 800,
    html: wrapHtml(`
      <div style="padding:54px 64px; height:100%; display:flex; flex-direction:column; position:relative; z-index:2;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:28px;">
          <div>
            <div class="pill-badge" style="margin-bottom:12px; color:#6EE7B7; border-color:rgba(52,211,153,0.35); background:rgba(16,185,129,0.12);">OPEN SOURCE · MIT LICENSE</div>
            <h1 style="font-size:40px; font-weight:800; letter-spacing:-0.03em;">Private by design — <span class="grad-text">runs locally</span></h1>
          </div>
          <div class="logo-box">${logoSvg}</div>
        </div>

        <div class="glass" style="overflow:hidden; margin-bottom:26px;">
          <table style="width:100%; border-collapse:collapse; font-size:14px;">
            <thead>
              <tr style="background:#0F1420; text-align:left; font-size:12px; color:#94A3B8; text-transform:uppercase; letter-spacing:0.05em;">
                <th style="padding:16px 22px;">Feature</th>
                <th style="padding:16px 22px; color:#A5B4FC;">EchoRead (Open Source)</th>
                <th style="padding:16px 22px;">Speechify</th>
                <th style="padding:16px 22px;">NaturalReader</th>
              </tr>
            </thead>
            <tbody>
              ${[
                ['License', 'Open source (MIT)', 'Subscription', 'Subscription'],
                ['Neural AI Voices', 'Kokoro-82M · Local', 'Monthly word caps', 'Credit / tier limits'],
                ['Privacy', 'On-device processing', 'Cloud uploaded', 'Cloud uploaded'],
                ['Skips URLs, Citations & Code', '✓ Built-in & toggleable', '✗ Reads verbatim', '✗ Partial'],
                ['PDF, Snap Vision & Q&A', '✓ Included', 'Paid tiers', 'Limited'],
                ['Local .WAV Audio Export', '✓ Local export', 'Paid / capped', 'Monthly limit'],
              ].map(([f, e, s, n], i) => `
                <tr style="border-top:1px solid rgba(255,255,255,0.06); background:${i % 2 ? 'rgba(255,255,255,0.015)' : 'transparent'};">
                  <td style="padding:14px 22px; font-weight:600; color:#E2E8F0;">${f}</td>
                  <td style="padding:14px 22px; font-weight:700; color:#6EE7B7;">${e}</td>
                  <td style="padding:14px 22px; color:#94A3B8;">${s}</td>
                  <td style="padding:14px 22px; color:#94A3B8;">${n}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:14px;">
          ${[
            ['AirPods & Media Keys', 'MediaSession OS widget'],
            ['Sleep Timer', '10–45m smooth fade-out'],
            ['Omnibox: echo', 'Type echo brief / read / ask'],
            ['Cross-Device Sync', 'Built-in chrome.storage.sync'],
          ].map(([t, s]) => `
            <div class="glass" style="padding:16px 18px; border-radius:14px;">
              <div style="font-size:13px; font-weight:700; color:#fff; margin-bottom:4px;">${t}</div>
              <div style="font-size:11.5px; color:#94A3B8;">${s}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `),
  },

  // Small Promo Tile (440x280 — captured at 2x 880x560 for crisp centering, then downscaled)
  {
    file: 'promo-small-440x280.png',
    w: 880, h: 560, finalW: 440, finalH: 280,
    html: wrapHtml(`
      <div style="height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:52px; position:relative; z-index:2;">
        <div class="logo-box" style="width:108px; height:108px; border-radius:32px; margin-bottom:28px;">${logoSvg.replace(/26/g,'60')}</div>
        <div style="font-size:56px; font-weight:800; letter-spacing:-0.03em; margin-bottom:12px;"><span class="grad-text">EchoRead</span></div>
        <div style="font-size:26px; font-weight:600; color:#F1F5F9; margin-bottom:24px;">Local AI Read-Aloud</div>
        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
          <span class="chip" style="font-size:20px; padding:8px 16px; color:#A5B4FC;">Kokoro-82M</span>
          <span class="chip" style="font-size:20px; padding:8px 16px; color:#6EE7B7;">On-Device</span>
          <span class="chip" style="font-size:20px; padding:8px 16px; color:#7DD3FC;">16+ Langs</span>
        </div>
      </div>
    `),
  },

  // Marquee Promo Tile (1400x560)
  {
    file: 'promo-marquee-1400x560.png',
    w: 1400, h: 560,
    html: wrapHtml(`
      <div style="height:100%; display:flex; align-items:center; justify-content:space-between; padding:0 84px; position:relative; z-index:2;">
        <div style="max-width:700px;">
          <div style="display:flex; align-items:center; gap:14px; margin-bottom:20px;">
            <div class="logo-box" style="width:56px; height:56px; border-radius:16px;">${logoSvg.replace(/26/g,'32')}</div>
            <span class="pill-badge">OPEN SOURCE · MIT · CHROME MV3</span>
          </div>
          <h1 style="font-size:66px; font-weight:900; letter-spacing:-0.035em; line-height:1.03; margin-bottom:18px;">
            <span class="grad-text">EchoRead</span><br/>Read Aloud, Reimagined.
          </h1>
          <p style="font-size:20px; color:#94A3B8; line-height:1.5; margin-bottom:26px;">
            Local Kokoro-82M neural voices • Smart clutter skip • PDF &amp; Snap Vision • Grounded Q&amp;A • 16+ languages. Runs locally &amp; privately.
          </p>
          <div style="display:flex; gap:10px;">
            <span class="chip" style="font-size:13px; padding:7px 14px; color:#6EE7B7; border-color:rgba(52,211,153,0.35); background:rgba(16,185,129,0.12);">Open Source · MIT</span>
            <span class="chip" style="font-size:13px; padding:7px 14px; color:#C7D2FE; border-color:rgba(99,102,241,0.35); background:rgba(99,102,241,0.12);">WebGPU + WASM</span>
            <span class="chip" style="font-size:13px; padding:7px 14px; color:#7DD3FC; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.12);">Offline WAV Export</span>
          </div>
        </div>
        <div class="glass" style="width:390px; padding:34px; display:flex; flex-direction:column; align-items:center; gap:20px; border-color:rgba(99,102,241,0.38);">
          <div style="display:flex; align-items:center; gap:6px; height:96px;">
            ${[24,48,76,94,62,84,52,32,68,90,46,26].map((h) => `<span style="width:11px; height:${h}px; border-radius:99px; background:linear-gradient(180deg,#38BDF8,#8B5CF6,#6366F1);"></span>`).join('')}
          </div>
          <div style="width:100%; height:6px; border-radius:99px; background:rgba(255,255,255,0.08); overflow:hidden;">
            <div style="width:68%; height:100%; background:linear-gradient(90deg,#6366F1,#38BDF8);"></div>
          </div>
          <div style="font-size:13px; font-weight:700; color:#E2E8F0; letter-spacing:0.04em;">ZERO CLOUD · ZERO CAPS · ZERO ADS</div>
        </div>
      </div>
    `),
  },
];

// Capture screenshots using headless Google Chrome
for (const asset of assets) {
  const htmlPath = path.join(tmpDir, `${asset.file}.html`);
  const outPath = path.join(outDir, asset.file);
  fs.writeFileSync(htmlPath, asset.html);

  const rawPath = asset.finalW ? path.join(tmpDir, `raw-${asset.file}`) : outPath;
  const profileDir = path.join(tmpDir, `profile-${asset.file}`);
  fs.mkdirSync(profileDir, { recursive: true });
  execFileSync(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--disable-extensions',
      '--disable-background-networking',
      '--no-first-run',
      `--user-data-dir=${profileDir}`,
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${asset.w},${asset.h}`,
      `--screenshot=${rawPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: 'ignore', timeout: 30000 }
  );
  if (asset.finalW && asset.finalH) {
    execFileSync(
      FFMPEG,
      ['-y', '-i', rawPath, '-vf', `scale=${asset.finalW}:${asset.finalH}:flags=lanczos`, outPath],
      { stdio: 'ignore' }
    );
  }
  const stat = fs.statSync(outPath);
  console.log(`Created ${asset.file} (${asset.finalW || asset.w}x${asset.finalH || asset.h}, ${(stat.size / 1024).toFixed(1)} KB)`);
}

// Build smooth 20s crossfade demo video (1280x720 MP4) + animated README GIF (800x450)
const slides = [
  path.join(outDir, 'screenshot-1-studio.png'),
  path.join(outDir, 'screenshot-2-modes.png'),
  path.join(outDir, 'screenshot-3-voices.png'),
  path.join(outDir, 'screenshot-4-tools.png'),
  path.join(outDir, 'screenshot-5-privacy.png'),
];

const mp4Out = path.join(outDir, 'demo-echoread.mp4');
const gifOut = path.join(outDir, 'demo-echoread.gif');

const inputs = slides.flatMap((s) => ['-loop', '1', '-t', '4.2', '-i', s]);
const scaleFilters = slides
  .map((_, i) => `[${i}:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=#080A10,setsar=1,format=yuv420p[v${i}]`)
  .join(';');
const xfades = [
  `[v0][v1]xfade=transition=fade:duration=0.6:offset=3.6[x1]`,
  `[x1][v2]xfade=transition=slideleft:duration=0.6:offset=7.2[x2]`,
  `[x2][v3]xfade=transition=fade:duration=0.6:offset=10.8[x3]`,
  `[x3][v4]xfade=transition=slideleft:duration=0.6:offset=14.4[vout]`,
].join(';');

execFileSync(
  FFMPEG,
  [
    '-y',
    ...inputs,
    '-filter_complex',
    `${scaleFilters};${xfades}`,
    '-map', '[vout]',
    '-r', '30',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    '-crf', '22',
    mp4Out,
  ],
  { stdio: 'ignore' }
);
console.log(`Created demo-echoread.mp4 (${(fs.statSync(mp4Out).size / 1024).toFixed(1)} KB)`);

execFileSync(
  FFMPEG,
  [
    '-y',
    '-i', mp4Out,
    '-vf', 'fps=10,scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer',
    gifOut,
  ],
  { stdio: 'ignore' }
);
console.log(`Created demo-echoread.gif (${(fs.statSync(gifOut).size / 1024).toFixed(1)} KB)`);

// Clean up temp HTML files
fs.rmSync(tmpDir, { recursive: true, force: true });
