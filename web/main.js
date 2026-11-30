'use strict';
// Page start-up (phase 1 version: film still only).
(function () {
  const q = new URLSearchParams(location.search);
  const canvas = document.getElementById('screen');

  if (q.has('still')) {
    const t = parseFloat(q.get('still'));
    const w = parseInt(q.get('w') || '1920', 10), h = parseInt(q.get('h') || '1080', 10);
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const s = h / 1080;
    ctx.scale(s, s);
    const t0 = performance.now();
    const scene = new ChristmasScene(0, 3);
    ctx.imageSmoothingQuality = 'high';
    scene.draw(ctx, t, w / s, false);
    window.__stillMs = performance.now() - t0;
    window.__ready = true;
  }
})();
