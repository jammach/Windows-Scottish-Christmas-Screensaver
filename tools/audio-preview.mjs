// Renders one whole journey (112 s) of sound through an OfflineAudioContext to dist/journey-audio.wav, then prints
// objective checks (peak, clipping, clicks, level by section). Listen to the file for the rest.
//   node tools/audio-preview.mjs [level 1-3] [volume 0-100] [startSceneSeconds]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..'), webDir = path.join(root, 'web');
const [level = '3', volume = '100', start = '0'] = process.argv.slice(2);
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(webDir, p === '/' ? 'index.html' : p);
  if (!file.startsWith(webDir) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/html', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?still=1&w=320&h=180`);
await page.waitForFunction('window.__ready === true');
const t0 = Date.now();
const b64 = await page.evaluate(o => renderJourneyWav(o), { level: +level, volume: +volume, start: +start, silentNight: 0 });
const wav = Buffer.from(b64, 'base64');
const out = path.join(root, 'dist', 'journey-audio.wav');
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, wav);
console.log(`wrote ${out} (${(wav.length / 1048576).toFixed(1)} MB, rendered in ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
await browser.close(); server.close();
if (errors.length) console.log('PROBLEMS:\n ' + errors.join('\n '));

// ---- analysis
const sr = wav.readUInt32LE(24), n = (wav.length - 44) / 4;
const L = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < n; i++) { L[i] = wav.readInt16LE(44 + i * 4) / 32768; R[i] = wav.readInt16LE(46 + i * 4) / 32768; }
let peak = 0, clipped = 0, maxJump = 0, jumpAt = 0;
for (let i = 0; i < n; i++) {
  const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); peak = Math.max(peak, a); if (a >= 0.999) clipped++;
  if (i) { const j = Math.abs(L[i] - L[i - 1]); if (j > maxJump) { maxJump = j; jumpAt = i / sr; } }
}
const db = x => (x > 1e-9 ? 20 * Math.log10(x) : -99);
console.log(`peak ${db(peak).toFixed(1)} dBFS, clipped samples ${clipped}, largest sample-to-sample step ${maxJump.toFixed(3)} at ${jumpAt.toFixed(1)} s`);
console.log('first 0.2 s peak (fade-in click check): ' + db(Math.max(...L.subarray(0, Math.floor(sr * 0.2)).map(Math.abs))).toFixed(1) + ' dBFS; last 0.2 s: ' + db(Math.max(...L.subarray(n - Math.floor(sr * 0.2)).map(Math.abs))).toFixed(1) + ' dBFS');
const rms = (a, b) => { let s = 0; for (let i = Math.floor(a * sr); i < Math.min(n, Math.floor(b * sr)); i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * Math.max(1, Math.floor((b - a) * sr)))); };
const rows = [['town (start)', 0, 0.9, null], ['Santa visit 1 enters', 1, 5], ['Santa hovering', 8, 14], ['Santa gone, countryside', 24, 40], ['forest', 42, 49], ['Silent Night, village', 52, 76], ['Santa visits 2/3', 53, 90], ['last town', 95, 111]];
console.log('level by section (RMS, dBFS):');
for (const [name, a, b] of rows) console.log('  ' + name.padEnd(26) + db(rms(a, b)).toFixed(1).padStart(7) + `   (${a}-${b} s)`);
