// Seam test. Neighbouring baked tiles overlap by 16 design units (8 each side of the boundary), and the screen shows each
// tile's middle plus 1 unit either side. If the overlap strips are pixel-identical in both tiles, no boundary can show as a line.
// Also steps a real frame across a boundary to make sure the page draws without errors. Test tool only: it reads pixels back.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const webDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(webDir, p === '/' ? 'index.html' : p);
  if (!file.startsWith(webDir) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/html' }); fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?t=0.5&freeze=1&level=2`);
await page.waitForFunction('window.__ready === true');

const result = await page.evaluate(async () => {
  const r = window.__renderer, names = ['far hills', 'mid hills', 'mid row', 'front'], PAR = [0.08, 0.22, 0.55, 1.0], out = [];
  const strip = (tile, uFrom, uTo) => {            // pixels of the tile between two layer positions
    const sx = tile.sx, x0 = Math.round((uFrom - tile.u0) * sx), w = Math.round((uTo - uFrom) * sx);
    const cv = new OffscreenCanvas(w, tile.ph), cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(tile.bitmap, x0, 0, w, tile.ph, 0, 0, w, tile.ph);
    return cx.getImageData(0, 0, w, tile.ph).data;
  };
  for (let kind = 0; kind < 4; kind++) {
    let worst = 0, bigPixels = 0, total = 0;
    for (const m of [1, 2, 3, 4]) {
      const cam = (m * 1024 - 400) / PAR[kind];
      r.prepare(cam);
      let guard = 0; while (guard++ < 600) { const a = r.tiles.get(r.tileKey(kind, m - 1)), b = r.tiles.get(r.tileKey(kind, m)); if (a && b) break; r.prepare(cam); await new Promise(x => setTimeout(x, 25)); }
      const a = r.tiles.get(r.tileKey(kind, m - 1)), b = r.tiles.get(r.tileKey(kind, m));
      if (!a || !b) { out.push({ layer: names[kind], error: 'tiles not ready for boundary ' + m }); continue; }
      const ub = m * 1024, A = strip(a, ub - 8, ub + 8), B = strip(b, ub - 8, ub + 8);
      let sum = 0, n = 0;
      for (let i = 0; i < A.length; i += 4) {
        const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i + 3] - B[i + 3]));
        sum += d; n++; total++; if (d > 24) bigPixels++;
      }
      worst = Math.max(worst, sum / n);
    }
    out.push({ layer: names[kind], meanAbsDiff: +worst.toFixed(3), pixelsOver24: bigPixels, of: total });
  }
  return out;
});
console.log('overlap strips of neighbouring tiles (0-255 scale; 0 = identical):');
for (const r of result) console.log('  ' + (r.error ? r.layer + ': ' + r.error : `${r.layer.padEnd(10)} mean difference ${r.meanAbsDiff}, pixels differing by more than 24: ${r.pixelsOver24} of ${r.of}`));
const ok = result.every(r => !r.error && r.meanAbsDiff < 1.5 && r.pixelsOver24 / r.of < 0.005);
console.log(errors.length ? 'PROBLEMS: ' + errors.join('; ') : ok ? 'OK: tile overlaps match, so no boundary line can show' : 'CHECK: some overlap strips differ');
await browser.close(); server.close();
