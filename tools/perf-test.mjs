// Runs the live saver in headless Edge for N seconds and prints frame statistics.
//   node tools/perf-test.mjs "t=10&diag=1" 20 [dist/test/perf.png]
// Environment: W, H viewport (1920x1080), DPR device scale factor (1), EVERY seconds between samples (5),
//   MEM=1 adds the headless browser's total working set (MB), ARGS=comma,separated,browser,flags (e.g. --disable-gpu)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.join(here, '..', 'web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const [query = 't=10', secs = '20', shot] = process.argv.slice(2);
const every = +(process.env.EVERY || 5);

const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(webDir, p === '/' ? 'index.html' : p);
  if (!file.startsWith(webDir) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const extra = process.env.ARGS ? process.env.ARGS.split(',') : [];
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...extra] });
const page = await browser.newPage({ viewport: { width: +(process.env.W || 1920), height: +(process.env.H || 1080) }, deviceScaleFactor: +(process.env.DPR || 1) });
const logs = [];
page.on('console', m => logs.push(m.text()));
page.on('pageerror', e => logs.push('PAGEERROR ' + e.message));

const PS = "(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -match 'headless' } | Measure-Object WorkingSetSize -Sum).Sum";
const browserMB = () => { try { return Math.round(Number(execFileSync('powershell', ['-NoProfile', '-Command', PS]).toString().trim()) / 1048576); } catch { return 0; } };

await page.goto(`http://127.0.0.1:${server.address().port}/index.html?${query}`);
await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
const samples = [];
for (let i = 0; i < +secs; i += every) {
  await new Promise(r => setTimeout(r, every * 1000));
  const mem = process.env.MEM ? browserMB() : undefined;
  const s = await page.evaluate(() => {
    const i = window.__info || {};
    return { fps: +(i.fps || 0).toFixed(1), avgMs: +(i.avgMs || 0).toFixed(1), worstMs: +(i.worstMs || 0).toFixed(1), workMs: +(i.workMs || 0).toFixed(1),
      level: i.level, canvas: i.canvas, software: i.gpu && i.gpu.software, heapMB: Math.round((performance.memory ? performance.memory.usedJSHeapSize : 0) / 1048576),
      bake: i.bake && { n: i.bake.n, max: Math.round(i.bake.max) } };
  });
  if (mem !== undefined) s.browserMB = mem;
  samples.push(s);
  if (process.env.LIVE) console.log(JSON.stringify(s));
}
if (!process.env.LIVE) console.log(samples.map(s => JSON.stringify(s)).join('\n'));
if (shot) { const d = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png')); fs.mkdirSync(path.dirname(shot), { recursive: true }); fs.writeFileSync(shot, Buffer.from(d.split(',')[1], 'base64')); }
console.log(logs.filter(l => !/^Failed to load resource/.test(l)).join('\n'));
await browser.close(); server.close();
