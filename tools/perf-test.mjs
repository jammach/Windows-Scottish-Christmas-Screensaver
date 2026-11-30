// Runs the live saver in headless Edge for N seconds and prints frame statistics.
//   node tools/perf-test.mjs "t=10&diag=1" 20 [dist/test/perf.png]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.join(here, '..', 'web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const [query = 't=10', secs = '20', shot] = process.argv.slice(2);
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(webDir, p === '/' ? 'index.html' : p);
  if (!file.startsWith(webDir) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const page = await browser.newPage({ viewport: { width: +(process.env.W || 1920), height: +(process.env.H || 1080) }, deviceScaleFactor: +(process.env.DPR || 1) });
const logs = [];
page.on('console', m => logs.push(m.text()));
page.on('pageerror', e => logs.push('PAGEERROR ' + e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?${query}`);
await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
const samples = [];
for (let i = 0; i < +secs; i += 5) {
  await new Promise(r => setTimeout(r, 5000));
  samples.push(await page.evaluate(() => { const i = window.__info || {}; return { fps: +(i.fps || 0).toFixed(1), avgMs: +(i.avgMs || 0).toFixed(1), worstMs: +(i.worstMs || 0).toFixed(1), workMs: +(i.workMs || 0).toFixed(1), level: i.level, canvas: i.canvas, heapMB: Math.round((performance.memory ? performance.memory.usedJSHeapSize : 0) / 1048576), bake: i.bake && { n: i.bake.n, max: Math.round(i.bake.max) } }; }));
}
console.log(samples.map(s => JSON.stringify(s)).join('\n'));
if (shot) { const d = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')); fs.mkdirSync(path.dirname(shot), { recursive: true }); fs.writeFileSync(shot, Buffer.from(d.split(',')[1], 'base64')); }
console.log(logs.filter(l => !/^Failed to load resource/.test(l)).join('\n'));
await browser.close(); server.close();
