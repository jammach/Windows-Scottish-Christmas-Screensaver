'use strict';
// Page start-up, timing, adaptive resolution, diagnostics and input-to-exit.
//   ?still=T            film composition at T seconds, one frame (phase 1 check)
//   ?t=T&freeze=1       live composition at T seconds, one frame (tests)
//   ?t=T                start the live saver at T seconds (default: random, 8 in preview)
//   ?diag=1             overlay with fps, frame times, resolution and the GPU renderer
//   ?fps=30|60|0        frame-rate cap (0 = match the display); default 60
//   ?preview=1          small settings-window preview;  ?level=0..3 force a resolution step
//   ?sound=0..3 &volume=0..100  (phase 3b)
(function () {
  const q = new URLSearchParams(location.search);
  const canvas = document.getElementById('screen');
  const inWebView = !!(window.chrome && window.chrome.webview);

  // ---- film still (phase 1)
  if (q.has('still')) {
    const t = parseFloat(q.get('still'));
    const w = parseInt(q.get('w') || '1920', 10), h = parseInt(q.get('h') || '1080', 10);
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const s = h / 1080;
    ctx.scale(s, s);
    const t0 = performance.now();
    const scene = new ChristmasScene(0, 3);
    scene.draw(ctx, t, w / s, false);
    window.__stillMs = performance.now() - t0;
    window.__ready = true;
    return;
  }

  // ---- GPU check: which chip is really drawing? (a throwaway WebGL canvas; the main canvas is never touched)
  function gpuInfo() {
    let renderer = 'unknown';
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      else if (gl) renderer = gl.getParameter(gl.RENDERER);
      const lose = gl && gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    } catch (e) { renderer = 'WebGL unavailable'; }
    const software = /swiftshader|basic render|microsoft basic|llvmpipe|software/i.test(renderer) || renderer === 'WebGL unavailable';
    return { renderer, software };
  }
  const gpu = gpuInfo();
  console.log('GPU renderer: ' + gpu.renderer + (gpu.software ? '  (SOFTWARE MODE)' : ''));

  // ---- worker factory: a Blob built from the bundled source in saver.html, or worker.js in the development page
  function makeWorker() {
    if (window.__WORKER_SRC) return new Worker(URL.createObjectURL(new Blob([window.__WORKER_SRC], { type: 'text/javascript' })));
    return new Worker('worker.js');
  }

  const preview = q.has('preview');
  const freeze = q.has('freeze');
  const LEVELS = [1.5, 1.25, 1.0, 0.75];        // canvas pixels per CSS pixel; CSS scales the canvas to fill the window
  let level = gpu.software ? 3 : LEVELS.findIndex(l => l <= Math.min(window.devicePixelRatio || 1, 1.5));
  if (level < 0) level = 3;
  if (q.has('level')) level = Math.max(0, Math.min(3, parseInt(q.get('level'), 10)));
  const fpsCap = q.has('fps') ? parseInt(q.get('fps'), 10) : 60;
  const minInterval = fpsCap > 0 ? 1000 / fpsCap - 2 : 0;
  const limitMs = fpsCap === 30 ? 37 : 18;       // frame time above this = missing the target

  const renderer = new LiveRenderer(canvas, makeWorker, preview ? 1 : 2);
  renderer.logSlow = q.has('hitch');
  window.__renderer = renderer;     // for the test tools
  const layout = () => renderer.resize(window.innerWidth, window.innerHeight, LEVELS[level]);
  layout();
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 200); });

  let startT = q.has('t') ? parseFloat(q.get('t')) : (preview ? 8 : Math.random() * 20000);
  const camAt = t => CAM_SPEED * t;

  // ---- diagnostics
  const diagEl = document.getElementById('diag');
  const showDiag = q.has('diag');
  if (showDiag) diagEl.style.display = 'block';
  const stats = { frames: 0, sum: 0, worst: 0, winStart: 0, winFrames: 0, fps: 0, avg: 0, work: 0 };
  function updateDiag(now) {
    if (now - stats.winStart < 500) return;
    stats.fps = stats.winFrames * 1000 / (now - stats.winStart);
    stats.winStart = now; stats.winFrames = 0;
    window.__info = { gpu, level: LEVELS[level], canvas: canvas.width + 'x' + canvas.height, fps: stats.fps, avgMs: stats.avg, worstMs: stats.worst, workMs: stats.work, bake: renderer.bakeMs };
    if (!showDiag) return;
    diagEl.textContent =
      'fps ' + stats.fps.toFixed(1) + '   frame avg ' + stats.avg.toFixed(1) + ' ms   worst ' + stats.worst.toFixed(1) + ' ms\n' +
      'draw (main thread) avg ' + stats.work.toFixed(1) + ' ms\n' +
      'canvas ' + canvas.width + 'x' + canvas.height + '  (' + LEVELS[level] + ' px per CSS px, step ' + (level + 1) + '/4)\n' +
      'GPU ' + gpu.renderer + '\nsoftware mode: ' + (gpu.software ? 'YES' : 'no') + '\n' +
      'tiles ' + renderer.tiles.size + '  baked ' + renderer.bakeMs.n + ' (avg ' + (renderer.bakeMs.n ? renderer.bakeMs.total / renderer.bakeMs.n : 0).toFixed(0) + ' ms, max ' + renderer.bakeMs.max.toFixed(0) + ' ms)';
  }

  // ---- adaptive resolution: the scene is never reduced, only the number of pixels
  // lastChange starts 6 s into the run so the start-up hitches (building scenes, uploading the first tiles) are not mistaken for load
  const gov = { samples: [], lastChange: 6000, calmSince: 0 };
  function govern(now, dt) {
    gov.samples.push([now, dt]);
    while (gov.samples.length && now - gov.samples[0][0] > 2000) gov.samples.shift();
    if (q.get('gov') === '0' || now - gov.lastChange < 2500 || gov.samples.length < 30) return;
    let sum = 0; for (const s of gov.samples) sum += s[1];
    const avg = sum / gov.samples.length;
    if (avg > limitMs && level < LEVELS.length - 1) {
      level++; gov.lastChange = now; gov.calmSince = 0; gov.samples.length = 0;
      console.log('resolution step down to ' + LEVELS[level] + ' (frame avg ' + avg.toFixed(1) + ' ms)'); layout();
    } else if (avg < limitMs * 0.7 && level > 0 && !gpu.software) {
      if (!gov.calmSince) gov.calmSince = now;
      if (now - gov.calmSince > 20000) { level--; gov.lastChange = now; gov.calmSince = 0; gov.samples.length = 0; console.log('resolution step up to ' + LEVELS[level]); layout(); }
    } else gov.calmSince = 0;
  }

  // ---- exit on input (WebView2 swallows input, so the page tells the host)
  function exitSaver() {
    if (window.__exiting) return; window.__exiting = true;
    if (window.__audio && window.__audio.fadeOut) window.__audio.fadeOut(150);
    if (inWebView) window.chrome.webview.postMessage('exit');
  }
  if ((inWebView || q.has('saver')) && !preview && !q.has('windowed')) {
    document.documentElement.style.cursor = 'none'; canvas.style.cursor = 'none';
    document.addEventListener('contextmenu', e => e.preventDefault());
    for (const ev of ['keydown', 'mousedown', 'wheel', 'touchstart']) window.addEventListener(ev, exitSaver, { passive: true });
    let ox = null, oy = null;
    window.addEventListener('mousemove', e => {
      if (ox === null) { ox = e.screenX; oy = e.screenY; return; }
      if (Math.abs(e.screenX - ox) > 10 || Math.abs(e.screenY - oy) > 10) exitSaver();
    }, { passive: true });
  }

  // ---- sound (phase 3b). The host only passes sound=... to the window on the primary monitor, never to the preview.
  const soundLevel = parseInt(q.get('sound') || '0', 10);
  let t0 = null, lastDraw = 0, shown = false, prevDraw = 0;
  const sceneTime = () => startT + (performance.now() - t0) / 1000;
  function startAudio() {
    if (window.__audio || soundLevel < 1 || freeze || preview) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    window.__audio = new JourneyAudio(ctx, { level: Math.min(3, soundLevel), volume: parseInt(q.get('volume') || '40', 10), silentNight: parseInt(q.get('silentnight') || '1', 10), W: renderer.W, scenes: renderer.cache });
    window.__audio.start(sceneTime, 1);          // the volume fades up over 2 s, starting 1 s from now
  }
  const soundBtn = document.getElementById('sound');
  if (soundLevel > 0 && !inWebView && !freeze) {
    soundBtn.style.display = 'block';           // browsers need a click before they will make sound (the host lifts that rule)
    soundBtn.addEventListener('click', () => { startAudio(); soundBtn.style.display = 'none'; });
  }

  // ---- the frame loop
  function loop(ts) {
    if (!freeze) requestAnimationFrame(loop);
    const camNow = camAt(startT + (t0 === null ? 0 : (ts - t0) / 1000));
    renderer.prepare(camNow);
    if (t0 === null) {
      if (!renderer.ready(camAt(startT))) { if (freeze) setTimeout(() => loop(performance.now()), 30); return; }
      t0 = ts;
      if (freeze) {
        canvas.style.opacity = 1;
        renderer.renderFrame(startT);
        window.__info = { gpu, level: LEVELS[level], canvas: canvas.width + 'x' + canvas.height, bake: renderer.bakeMs };
        window.__ready = true; return;
      }
      stats.winStart = ts;
      window.__ready = true;
    }
    // a gentle fade up from the night colour, started 1.2 s after the first visible tiles are ready so the
    // one-off start-up stall (GPU set-up, first texture uploads) happens while the screen is still dark
    if (!shown && ts - t0 > 1200) {
      shown = true; canvas.style.transition = 'opacity 0.9s linear'; canvas.style.opacity = 1;
      if (inWebView) { try { startAudio(); } catch (e) { console.error('audio failed: ' + e); } }
    }
    if (ts - lastDraw < minInterval) return;
    const t = startT + (ts - t0) / 1000;
    const w0 = performance.now();
    renderer.renderFrame(t);
    const work = performance.now() - w0;
    if (prevDraw) {
      const dt = ts - prevDraw;
      if (dt > 60 && q.has('hitch')) console.log('hitch ' + dt.toFixed(0) + ' ms at frame ' + stats.frames + ', t=' + (t - startT).toFixed(2) + ' s, work ' + work.toFixed(1) + ' ms');
      stats.frames++; stats.winFrames++; stats.sum += dt; stats.avg = stats.avg * 0.95 + dt * 0.05; stats.worst = Math.max(stats.worst * 0.999, dt);
      stats.work = stats.work * 0.95 + work * 0.05;
      govern(ts, dt);
    }
    prevDraw = ts; lastDraw = ts;
    updateDiag(ts);
  }
  canvas.style.opacity = 0;
  requestAnimationFrame(loop);
})();
