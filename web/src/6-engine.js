// Port of Live/LiveEngine.swift (engine + LiveCompositor): the live, endless renderer.
// Scenery is baked into 1024-unit tiles by Web Workers (OffscreenCanvas -> ImageBitmap); every frame the page only
// blits the tiles and draws what moves (snow, smoke, twinkles, Santa, presents) straight onto the main canvas.
// Nothing in here ever reads pixels back (no getImageData / toDataURL), so the canvas stays on the GPU.
'use strict';

const TILE_W = 1024, MARGIN = 8, TOP = 240, DH = 1080, CAM_SPEED = 150;
const L_FAR = 0, L_MIDHILL = 1, L_MIDROW = 2, L_FRONT = 3;
const LAYER_PAR = [0.08, 0.22, 0.55, 1.0];

/** Keeps up to 5 scenes; each covers journeys k-1 ... k+1 (so any window of the endless world is reproducible). */
class SceneCache {
  constructor() { this.scenes = new Map(); this.order = []; }
  centre(k) {
    let s = this.scenes.get(k);
    if (s) return s;
    s = new ChristmasScene(Math.max(0, k - 1), k + 2);
    this.scenes.set(k, s); this.order.push(k);
    if (this.order.length > 5) this.scenes.delete(this.order.shift());
    return s;
  }
  forCam(cam) { return this.centre(Math.max(0, Math.floor((cam + 960 - Geo.origin) / Geo.C))); }
  forTime(t) { return this.forCam(CAM_SPEED * t); }
}

/** Draws one scenery tile (kind, index) at bakeScale pixels per design unit. Runs in a worker (or on the page for tests). */
function bakeTile(cache, kind, index, bakeScale) {
  const par = LAYER_PAR[kind];
  const wD = TILE_W + 2 * MARGIN, hD = DH - TOP;
  const u0 = index * TILE_W - MARGIN;
  const pw = Math.ceil(wD * bakeScale), ph = Math.ceil(hD * bakeScale);
  const canvas = new OffscreenCanvas(pw, ph);
  const ctx = canvas.getContext('2d');
  ctx.scale(pw / wD, ph / hD); ctx.translate(0, -TOP);
  ctx.imageSmoothingQuality = 'high';
  const st = new BakeState();
  st.originX = u0;
  st.record = kind === L_FRONT || kind === L_MIDROW;
  st.baseInverse = ctx.getTransform().inverse();
  st.twinkleValue = kind === L_FRONT ? 1 : 0.35;
  Bake.current = st;
  try {
    const camEq = (u0 + wD / 2 - 960) / par;
    switch (kind) {
      case L_FAR: cache.centre(0).drawFarHillsTile(ctx, u0, wD); break;
      case L_MIDHILL: cache.centre(0).drawMidHillsTile(ctx, u0, wD); break;
      case L_MIDROW: cache.forCam(camEq).drawMidRowTile(ctx, 0, u0, wD); break;
      case L_FRONT: cache.forCam(camEq).drawFront(ctx, 0, u0, wD); break;
    }
  } finally { Bake.current = null; }
  return { kind, index, u0, pw, ph, bitmap: canvas.transferToImageBitmap(), emitters: st.emitters };
}

class LiveRenderer {
  /**
   * canvas: the visible canvas. makeWorker: () => Worker. Call resize() before the first frame.
   */
  constructor(canvas, makeWorker, workerCount = 2) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cache = new SceneCache();
    this.tiles = new Map();       // numeric key -> tile
    this.requested = new Map();   // numeric key -> generation requested
    this.gen = 0;
    this.W = 1920; this.bakeScale = 1;
    this.workers = [];
    this.pending = [];
    this.bakeMs = { n: 0, total: 0, max: 0 };
    for (let i = 0; i < workerCount; i++) {
      const w = makeWorker();
      w.onmessage = ev => this.onTile(ev.data, i);
      w.onerror = ev => { console.error('bake worker error: ' + (ev.message || ev)); };
      this.workers.push(w); this.pending.push(0);
    }
    this.sky = null; this.clouds = []; this.cloudB = []; this.halo = null; this.vignette = null;
  }

  /** Sets the canvas size (CSS size times the resolution level) and rebuilds everything that depends on it. */
  resize(cssW, cssH, level) {
    const pw = Math.max(2, Math.round(cssW * level)), ph = Math.max(2, Math.round(cssH * level));
    this.canvas.width = pw; this.canvas.height = ph;
    this.W = Math.round(1080 * cssW / cssH);
    this.bakeScale = clamp(ph / 1080, 0.3, 1.5);
    this.sc = ph / 1080;
    this.offX = (pw - this.W * this.sc) / 2;
    this.gen++;
    this.buildFixed();
    const c = this.ctx;
    c.fillStyle = 'rgb(9,13,56)'; c.fillRect(0, 0, pw, ph);
  }

  /** Fixed pictures: sky, clouds, Santa's halo, vignette. */
  buildFixed() {
    const W = this.W, scale = Math.max(1, Math.min(this.bakeScale, 1.5));
    const scene0 = this.cache.centre(0);
    let cv = new OffscreenCanvas(Math.round(W * scale), Math.round(DH * scale)), x = cv.getContext('2d');
    x.scale(scale, scale); scene0.drawSkyBase(x, W);
    this.sky = cv.transferToImageBitmap();
    this.clouds = []; this.cloudB = [];
    for (let i = 0; i < ChristmasScene.cloudCount; i++) {
      const b = ChristmasScene.cloudBounds(i);
      const pw = Math.ceil(b.w * scale), ph = Math.ceil(b.h * scale);
      cv = new OffscreenCanvas(pw, ph); x = cv.getContext('2d');
      x.scale(pw / b.w, ph / b.h); x.translate(-b.x, -b.y);
      scene0.drawCloud(x, i);
      this.clouds.push(cv.transferToImageBitmap()); this.cloudB.push(b);
    }
    // the soft warm glow around Santa's team (normal blending)
    cv = new OffscreenCanvas(256, 256); x = cv.getContext('2d');
    const c = RGB(0xFFD9A0);
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, c.cg(0.16)); g.addColorStop(0.35, c.cg(0.16 * 0.35)); g.addColorStop(1, c.cg(0));
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    this.halo = cv.transferToImageBitmap();
    // vignette at half scale
    const vs = 0.5;
    cv = new OffscreenCanvas(Math.round(W * vs), Math.round(DH * vs)); x = cv.getContext('2d');
    x.scale(vs, vs); scene0.drawVignette(x, W);
    this.vignette = cv.transferToImageBitmap();
  }

  tileKey(kind, i) { return kind * 10000000 + i + 5000000; }

  range(kind, cam, ahead) {
    const par = LAYER_PAR[kind];
    const uL = cam * par - MARGIN, uR = cam * par + this.W + MARGIN;
    return [Math.floor(uL / TILE_W), Math.floor(uR / TILE_W) + ahead];
  }

  request(kind, i) {
    const key = this.tileKey(kind, i);
    const t = this.tiles.get(key);
    if ((t && t.gen >= this.gen) || this.requested.get(key) >= this.gen) return;
    this.requested.set(key, this.gen);
    let best = 0;
    for (let w = 1; w < this.workers.length; w++) if (this.pending[w] < this.pending[best]) best = w;
    this.pending[best]++;
    this.workers[best].postMessage({ kind, index: i, scale: this.bakeScale, gen: this.gen });
  }

  onTile(m, wi) {
    const a0 = performance.now();
    this.onTile2(m, wi);
    const d = performance.now() - a0;
    if (d > 8 && this.logSlow) console.log('tile arrival took ' + d.toFixed(0) + ' ms (' + (m.emitters ? m.emitters.length : 0) + ' emitters, kind ' + m.kind + ')');
  }

  onTile2(m, wi) {
    this.pending[wi] = Math.max(0, this.pending[wi] - 1);
    if (m.error) { console.error('bake failed: ' + m.error); return; }
    const key = this.tileKey(m.kind, m.index);
    if (this.requested.get(key) === m.gen) this.requested.delete(key);
    this.bakeMs.n++; this.bakeMs.total += m.ms; this.bakeMs.max = Math.max(this.bakeMs.max, m.ms);
    const old = this.tiles.get(key);
    if (old && old.gen > m.gen) { m.bitmap.close(); return; }
    // emitters need the sprite for their colour; the sprites are made here, once per colour
    for (const e of m.emitters) {
      if (e.kind === 2) continue;
      const col = { r: e.cr, g: e.cg, b: e.cb };
      e.img = e.kind === 0 ? Sprites.starImage(col) : Sprites.glowImage(col);
    }
    if (old) old.bitmap.close();
    this.tiles.set(key, { bitmap: m.bitmap, u0: m.u0, emitters: m.emitters, sx: m.pw / (TILE_W + 2 * MARGIN), sy: m.ph / (DH - TOP), ph: m.ph, gen: m.gen });
  }

  /** Asks for every tile the camera will need soon (visible ones first), and drops the ones it has passed. */
  prepare(cam) {
    for (let kind = 0; kind < 4; kind++) { const r = this.range(kind, cam, 0); for (let i = r[0]; i <= r[1]; i++) this.request(kind, i); }
    for (let kind = 0; kind < 4; kind++) {
      const r = this.range(kind, cam, 2);
      for (let i = r[0]; i <= r[1]; i++) this.request(kind, i);
      for (const [key, tile] of this.tiles) {
        if (Math.floor(key / 10000000) !== kind) continue;
        const idx = key - kind * 10000000 - 5000000;
        if (idx < r[0] - 1) { tile.bitmap.close(); this.tiles.delete(key); }
      }
    }
  }

  /** True once the tiles visible right now exist. */
  ready(cam) {
    for (let kind = 0; kind < 4; kind++) {
      const r = this.range(kind, cam, 0);
      for (let i = r[0]; i <= r[1]; i++) if (!this.tiles.has(this.tileKey(kind, i))) return false;
    }
    return true;
  }

  drawTiles(kind, cam) {
    const par = LAYER_PAR[kind], c = this.ctx;
    const r = this.range(kind, cam, 0);
    for (let i = r[0]; i <= r[1]; i++) {
      const tile = this.tiles.get(this.tileKey(kind, i));
      if (!tile) continue;     // not ready yet: skip rather than wait
      // show only the picture's middle plus 1 unit each side: neighbours still overlap (no hairline seams) without doubling the translucent edges
      c.drawImage(tile.bitmap, (MARGIN - 1) * tile.sx, 0, (TILE_W + 2) * tile.sx, tile.ph, tile.u0 + MARGIN - 1 - cam * par, TOP, TILE_W + 2, DH - TOP);
    }
  }

  /** Smoke from the distant chimneys sits with the mid-distance scenery. */
  drawMidRowSmoke(cam, t) {
    const c = this.ctx, r = this.range(L_MIDROW, cam, 0), par = LAYER_PAR[L_MIDROW];
    for (let i = r[0]; i <= r[1]; i++) {
      const tile = this.tiles.get(this.tileKey(L_MIDROW, i));
      if (!tile) continue;
      for (const e of tile.emitters) {
        if (e.kind !== 2) continue;
        const sx = e.x - cam * par;
        if (sx < -60 || sx > this.W + 60) continue;
        c.save(); c.translate(sx, e.y); c.scale(e.sc, e.sc);
        drawSmoke(c, 0, 0, t, e.seed, e.r * 0.8);
        c.restore();
      }
    }
  }

  /** Sparkles, bulb glows and smoke recorded in the front tiles, replayed with live twinkling. */
  drawFrontEmitters(cam, t) {
    const c = this.ctx, W = this.W, r = this.range(L_FRONT, cam, 0);
    let additive = false;
    for (let i = r[0]; i <= r[1]; i++) {
      const tile = this.tiles.get(this.tileKey(L_FRONT, i));
      if (!tile) continue;
      for (const e of tile.emitters) {
        const sx = e.x - cam;
        if (sx < -60 || sx > W + 60) continue;
        if (e.kind === 0) {
          const f = twinkle(t, e.phase, e.rate);
          if (f > 0.05) {
            if (!additive) { c.globalCompositeOperation = 'lighter'; additive = true; }
            Sprites.blit(c, e.img, sx, e.y, e.r * (0.45 + 0.55 * f) * 1.5, e.a * f);
          }
        } else if (e.kind === 1) {
          if (!additive) { c.globalCompositeOperation = 'lighter'; additive = true; }
          Sprites.blit(c, e.img, sx, e.y, e.r, e.a * (e.base + (1 - e.base) * twinkle(t, e.phase, e.rate)));
        } else {
          if (additive) { c.globalCompositeOperation = 'source-over'; additive = false; }
          c.globalAlpha = 1;
          c.save(); c.translate(sx, e.y); c.scale(e.sc, e.sc);
          drawSmoke(c, 0, 0, t, e.seed, e.r);
          c.restore();
        }
      }
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }

  /** Draws the whole picture for time t, bottom to top in the live z-order (which differs from the film). */
  renderFrame(t) {
    const c = this.ctx, W = this.W;
    const cam = CAM_SPEED * t;
    const scene = this.cache.forTime(t);
    c.setTransform(this.sc, 0, 0, this.sc, this.offX, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.drawImage(this.sky, 0, 0, W, DH);
    for (let i = 0; i < this.clouds.length; i++) {
      const p = scene.cloudPosition(i, t, cam, W), b = this.cloudB[i];
      c.drawImage(this.clouds[i], p.x + b.x, p.y + b.y, b.w, b.h);
    }
    this.drawTiles(L_FAR, cam);
    this.drawTiles(L_MIDHILL, cam);
    this.drawTiles(L_MIDROW, cam);
    const pose = scene.santaPose(t, W);
    if (pose) c.drawImage(this.halo, pose.x + 250 - 640, pose.y - 640, 1280, 1280);
    // back overlay: between the distant and the near scenery
    scene.drawSkyTwinkles(c, t, W);
    scene.drawSnowfall(c, t, cam, W, 0);
    scene.drawSantaLayer(c, t, cam, W, false);
    scene.drawSnowfall(c, t, cam, W, 1);
    this.drawMidRowSmoke(cam, t);
    this.drawTiles(L_FRONT, cam);
    // front overlay: on top of the near scenery
    this.drawFrontEmitters(cam, t);
    scene.drawFrontDynamic(c, t, cam, W);
    scene.drawPotBursts(c, t, cam);
    scene.drawSnowfall(c, t, cam, W, 2);
    c.drawImage(this.vignette, 0, 0, W, DH);
  }

  dispose() {
    for (const w of this.workers) w.terminate();
    for (const t of this.tiles.values()) t.bitmap.close();
    this.tiles.clear();
  }
}
