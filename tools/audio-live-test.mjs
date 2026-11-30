// Live sound smoke test in headless Edge: loads the dev page with sound on, clicks "Start sound", lets it run, reports errors.
//   node tools/audio-live-test.mjs [startSceneSeconds=6] [seconds=12]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const webDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const [start = '6', secs = '12'] = process.argv.slice(2);
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(webDir, p === '/' ? 'index.html' : p);
  if (!file.startsWith(webDir) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/html', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?t=${start}&sound=3&volume=40&silentnight=0`);
await page.waitForFunction('window.__ready === true');
await page.click('#sound');
await new Promise(r => setTimeout(r, +secs * 1000));
const info = await page.evaluate(() => { const a = window.__audio; return a ? { state: a.ctx.state, time: +a.ctx.currentTime.toFixed(2), masterGain: +a.master.gain.value.toFixed(3), sceneNow: +(startTime()).toFixed(1) } : null; function startTime() { return 0; } });
console.log('audio:', JSON.stringify(info));
if (!info || info.state !== 'running') errors.push('audio context not running');
console.log(errors.length ? 'PROBLEMS:\n ' + errors.join('\n ') : 'OK: live audio ran with no errors');
await browser.close(); server.close();
process.exit(errors.length ? 1 : 0);
