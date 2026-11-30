// Headless Edge render test.
//   node tools/render-test.mjs still=10 dist/test/still-10.png          film composition at t = 10 s (phase 1)
//   node tools/render-test.mjs "t=10&freeze=1" dist/test/live-10.png     live composition at t = 10 s (phase 2)
// Options (environment): W, H viewport size (default 1920x1080); WAIT ms to wait for the page (default 60000);
//   GPU=1 to leave GPU rasterisation on (default for headless Edge is software; use for timings only).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const webDir = path.join(root, 'web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };

const [query, outArg] = process.argv.slice(2);
if (!query || !outArg) { console.error('usage: render-test.mjs <query> <out.png>'); process.exit(2); }
const out = path.resolve(root, outArg);
fs.mkdirSync(path.dirname(out), { recursive: true });

const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(webDir, p === '/' ? 'index.html' : p);
  if (!file.startsWith(webDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const W = parseInt(process.env.W || '1920', 10), H = parseInt(process.env.H || '1080', 10);
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: process.env.ARGS ? process.env.ARGS.split(',') : [] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DPR || 1) });
const errors = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); else if (process.env.VERBOSE) console.log('console:', m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`http://127.0.0.1:${port}/${process.env.PAGE || 'index.html'}?${query}`);
try {
  await page.waitForFunction('window.__ready === true', null, { timeout: parseInt(process.env.WAIT || '60000', 10) });
} catch (e) { errors.push('timeout waiting for window.__ready'); }
const info = await page.evaluate(() => ({ ms: window.__stillMs, info: window.__info }));
const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
console.log('wrote', out, JSON.stringify(info));
if (errors.length) { console.log('PROBLEMS:\n  ' + errors.join('\n  ')); }
await browser.close(); server.close();
process.exit(errors.length ? 1 : 0);
