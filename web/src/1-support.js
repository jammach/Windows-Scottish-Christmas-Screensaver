// Port of Sources/Support.swift (Mac Scottish Christmas Screensaver).
// RNG, colours, drawing primitives, sprites, bake recording, snow mounds, icicles, glitter.
// Plain classic script: everything here is a global so the page and the baking worker can share it.
'use strict';

// ---------------------------------------------------------------------------------------------
// 64-bit wrapping arithmetic on (hi, lo) uint32 pairs. Swift uses UInt64 with &* and &+; JavaScript numbers
// cannot, so every 64-bit value is two uint32s and results come back in _rh / _rl (no allocation).
// ---------------------------------------------------------------------------------------------
let _rh = 0, _rl = 0, _sh = 0, _sl = 0;

/** Low 64 bits of (ah:al) * (bh:bl). */
function _mul64(ah, al, bh, bl) {
  const a0 = al & 0xffff, a1 = al >>> 16, b0 = bl & 0xffff, b1 = bl >>> 16;
  const p00 = a0 * b0, mid = a0 * b1 + a1 * b0, p11 = a1 * b1;
  const lo = p00 + (mid % 65536) * 65536;                       // < 2^33, exact
  _rl = lo >>> 0;
  const carry = Math.floor(lo / 4294967296);
  _rh = (p11 + Math.floor(mid / 65536) + carry + Math.imul(ah, bl) + Math.imul(al, bh)) >>> 0;
}
/** (ah:al) + (bh:bl) mod 2^64. */
function _add64(ah, al, bh, bl) {
  const l = al + bl;
  _rl = l >>> 0;
  _rh = (ah + bh + (l > 4294967295 ? 1 : 0)) >>> 0;
}
/** UInt64(truncatingIfNeeded: n) for an integer n, into _sh / _sl (two's complement for negatives). */
function _split(n) {
  n = Math.trunc(n);
  if (n >= 0) { _sl = (n % 4294967296) >>> 0; _sh = Math.floor(n / 4294967296) >>> 0; return; }
  const m = -n, lo = (m % 4294967296) >>> 0, hi = Math.floor(m / 4294967296) >>> 0;
  if (lo === 0) { _sl = 0; _sh = (~hi + 1) >>> 0; } else { _sl = (~lo + 1) >>> 0; _sh = (~hi) >>> 0; }
}

const TWO_M53 = 1.1102230246251565e-16; // 2^-53

class RNG {
  constructor(seed) {
    _split(seed);
    _mul64(_sh, _sl, 0x9E3779B9, 0x7F4A7C15);
    _add64(_rh, _rl, 0, 0x1234567);
    this.h = _rh; this.l = _rl;
  }
  u() {
    _add64(this.h, this.l, 0x9E3779B9, 0x7F4A7C15);
    let h = _rh, l = _rl;
    this.h = h; this.l = l;
    let sl = ((l >>> 30) | (h << 2)) >>> 0, sh = h >>> 30;                 // z ^ (z >> 30)
    _mul64((h ^ sh) >>> 0, (l ^ sl) >>> 0, 0xBF58476D, 0x1CE4E5B9); h = _rh; l = _rl;
    sl = ((l >>> 27) | (h << 5)) >>> 0; sh = h >>> 27;                      // z ^ (z >> 27)
    _mul64((h ^ sh) >>> 0, (l ^ sl) >>> 0, 0x94D049BB, 0x133111EB); h = _rh; l = _rl;
    sl = ((l >>> 31) | (h << 1)) >>> 0; sh = h >>> 31;                      // z ^= z >> 31
    h = (h ^ sh) >>> 0; l = (l ^ sl) >>> 0;
    return (h * 2097152 + (l >>> 11)) * TWO_M53;                           // (z >> 11) / 2^53
  }
  r(a, b) { return a + (b - a) * this.u(); }
  i(n) { return Math.min(n - 1, Math.trunc(this.u() * n)); }
  pick(a) { return a[this.i(a.length)]; }
  chance(p) { return this.u() < p; }
}

function hashF(a, b = 0) {
  _split(a); _mul64(_sh, _sl, 0x9E3779B9, 0x7F4A7C15);
  const xh = _rh, xl = _rl;
  _split(b); _mul64(_sh, _sl, 0xC2B2AE3D, 0x27D4EB4F);
  _add64(xh, xl, _rh, _rl);
  let h = _rh, l = _rl;
  l = (l ^ (h >>> 1)) >>> 0;                                               // x ^= x >> 33
  _mul64(h, l, 0xff51afd7, 0xed558ccd); h = _rh; l = _rl;
  l = (l ^ (h >>> 1)) >>> 0;
  _mul64(h, l, 0xc4ceb9fe, 0x1a85ec53); h = _rh; l = _rl;
  l = (l ^ (h >>> 1)) >>> 0;
  return (h * 2097152 + (l >>> 11)) * TWO_M53;
}

/** Swift's .rounded(): halves round away from zero (Math.round does not do this for negatives). */
function roundAway(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(x, a = 0, b = 1) { return Math.min(Math.max(x, a), b); }
function smooth(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }
function twinkle(t, phase, rate = 2.0) {
  const b = Bake.current;
  if (b) return b.twinkleValue;
  return Math.pow(Math.max(0, Math.sin(t * rate + phase)), 6);
}

// ---------------------------------------------------------------------------------------------
// Colour
// ---------------------------------------------------------------------------------------------
function rgbaStr(r, g, b, a) {
  const q = v => Math.round((v < 0 ? 0 : v > 1 ? 1 : v) * 255);
  if (a !== a) a = 0;
  a = a < 0 ? 0 : a > 1 ? 1 : a;
  return 'rgba(' + q(r) + ',' + q(g) + ',' + q(b) + ',' + a + ')';
}

class RGBColor {
  constructor(r, g, b) { this.r = r; this.g = g; this.b = b; this._c = null; }
  cg(a = 1) {
    if (a === 1) return this._c || (this._c = rgbaStr(this.r, this.g, this.b, 1));
    return rgbaStr(this.r, this.g, this.b, a);
  }
  mix(o, t) { return new RGBColor(lerp(this.r, o.r, t), lerp(this.g, o.g, t), lerp(this.b, o.b, t)); }
  lighter(t) { return this.mix(WHITE, t); }
  darker(t) { return this.mix(BLACK, t); }
}
/** RGB(0xRRGGBB) or RGB(r, g, b) with 0...1 components, like the two Swift initialisers. */
function RGB(a, b, c) {
  if (arguments.length === 1) return new RGBColor(((a >> 16) & 255) / 255, ((a >> 8) & 255) / 255, (a & 255) / 255);
  return new RGBColor(a, b, c);
}
const WHITE = new RGBColor(1, 1, 1), BLACK = new RGBColor(0, 0, 0);

const Pal = {
  snow: RGB(0xF7FAFF), snowMid: RGB(0xDDE7FF), snowShade: RGB(0xAEBDF4), snowDeep: RGB(0x8392DC),
  window: RGB(0xFFD66B), windowHot: RGB(0xFF9F43), warm: RGB(0xFFC15E),
  brick: RGB(0xC4553C), brickDark: RGB(0x8F3828), cream: RGB(0xF2DFB6), stone: RGB(0x9CA3BD), stoneDark: RGB(0x6B7295),
  slate: RGB(0x5C62A8), slateDark: RGB(0x3C4180), tile: RGB(0xB8503A), tileDark: RGB(0x8A3426),
  spruce: RGB(0x1F7A5C), spruceLight: RGB(0x32A070), spruceDark: RGB(0x145040),
  bark: RGB(0x4B3428), barkLight: RGB(0x7A5440), gold: RGB(0xFFC93C), silver: RGB(0xDDE6F2),
  haze: RGB(0x5560C0), ice: RGB(0xCFEFFF), iceEdge: RGB(0x8EC9F2),
  presentPapers: [RGB(0xE63946), RGB(0x2BB35A), RGB(0x3A86FF), RGB(0x9B5DE5), RGB(0xFF7EB6), RGB(0xFF9F1C), RGB(0x17C3B2), RGB(0xFFD23F)],
};

// ---------------------------------------------------------------------------------------------
// Drawing primitives. The Swift versions are CGContext extensions; here the context is the first argument.
// Colours are CSS strings (the result of RGB.cg()). Every path starts with beginPath(): Core Graphics uses a path
// up when it fills, strokes or clips, Canvas keeps it.
// ---------------------------------------------------------------------------------------------
const TAU = 6.283185307179586;

function circle(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.abs(r), 0, TAU); c.fill(); }
function ellipse(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, TAU); c.fill(); }
/** Rounded rectangle; width and height radii are clamped separately, like CGPath(roundedRect:). */
function rrectPath(c, x, y, w, h, rad) { c.beginPath(); c.roundRect(x, y, w, h, [{ x: Math.min(rad, w / 2), y: Math.min(rad, h / 2) }]); }
function rrect(c, x, y, w, h, rad, col) {
  if (!(w > 0 && h > 0)) return;
  c.fillStyle = col; rrectPath(c, x, y, w, h, rad); c.fill();
}
/** Filled polygon from a flat [x0, y0, x1, y1, ...] list. */
function poly(c, p, col) {
  if (p.length < 6) return;
  c.fillStyle = col; c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath(); c.fill();
}
function seg(c, ax, ay, bx, by, w, col) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
}
function curve(c, ax, ay, c1x, c1y, c2x, c2y, bx, by, w, col) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(ax, ay); c.bezierCurveTo(c1x, c1y, c2x, c2y, bx, by); c.stroke();
}
/** Linear gradient from the top of the rect to its bottom (padded beyond both ends); fills only the rect. stops = [[RGB, location], ...]. */
function vgrad(c, x, y, w, h, stops, alpha = 1) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  for (const s of stops) g.addColorStop(s[1], s[0].cg(alpha));
  c.fillStyle = g; c.fillRect(x, y, w, h);
}
/** Soft additive glow (lights, windows, magic). */
function glow(c, x, y, r, col, a) {
  if (!(a > 0.004) || !(r > 1)) return;
  Sprites.draw(c, Sprites.glowImage(col), x, y, r, a);
}
/** Four-point twinkle star. While baking it is recorded so it can twinkle at run time instead of being painted in. */
function sparkle(c, x, y, r, col = Pal.snow, a = 1) {
  if (!(r > 0.6) || !(a > 0.02)) return;
  const b = Bake.current;
  if (b && b.record) {
    const d = b.design(c, x, y);
    const h = hashF(Math.trunc(d.px * 7 + b.originX * 3), Math.trunc(d.py * 5));
    b.emitters.push({ kind: 0, x: d.px + b.originX, y: d.py, r: r * d.scale, cr: col.r, cg: col.g, cb: col.b, a,
      phase: h * 6.283, rate: 1.2 + 1.6 * hashF(Math.trunc(d.px + b.originX), Math.trunc(d.py) + 3), base: 0, seed: 0, sc: d.scale });
    return;
  }
  Sprites.draw(c, Sprites.starImage(col), x, y, r * 1.5, a);
}
/** A string-light bulb glow that gently twinkles (recorded while baking). */
function bulbGlow(c, x, y, r, col, aMax, phase, rate, base, t) {
  const b = Bake.current;
  if (b && b.record) {
    const d = b.design(c, x, y);
    b.emitters.push({ kind: 1, x: d.px + b.originX, y: d.py, r: r * d.scale, cr: col.r, cg: col.g, cb: col.b, a: aMax, phase, rate, base, seed: 0, sc: d.scale });
    return;
  }
  glow(c, x, y, r, col, aMax * (base + (1 - base) * twinkle(t, phase, rate)));
}

// ---------------------------------------------------------------------------------------------
// Baking support: things that move or twinkle are recorded while the scenery is cached, then drawn live
// (emitter kinds: 0 sparkle, 1 glow, 2 smoke)
// ---------------------------------------------------------------------------------------------
class BakeState {
  constructor() {
    this.emitters = [];
    this.originX = 0;
    this.record = true;
    this.twinkleValue = 1;
    this.baseInverse = new DOMMatrix();   // device pixels back to design units, as set up at the start of the bake
  }
  /** Where a point drawn in the current (possibly scaled and shifted) coordinates really lands in the tile, and how much it is scaled. */
  design(c, x, y) {
    const m = this.baseInverse.multiply(c.getTransform());
    return { px: m.a * x + m.c * y + m.e, py: m.b * x + m.d * y + m.f, scale: Math.sqrt(m.a * m.a + m.b * m.b) };
  }
}
const Bake = { current: null };

/** Pre-rendered glow and star images, one per (quantised) colour, drawn with additive blending. */
const Sprites = {
  stars: new Map(), glows: new Map(),
  key(c) { const q = v => Math.trunc(clamp(v) * 31 + 0.5); return (q(c.r) << 10) | (q(c.g) << 5) | q(c.b); },
  canvas(n) { const cv = new OffscreenCanvas(n, n); return [cv, cv.getContext('2d')]; },
  radial(ctx, c, peak, r) {
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, rgbaStr(c.r, c.g, c.b, peak));
    g.addColorStop(0.35, rgbaStr(c.r, c.g, c.b, peak * 0.35));
    g.addColorStop(1, rgbaStr(c.r, c.g, c.b, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, r * 2, r * 2);
  },
  glowImage(c) {
    const k = this.key(c);
    let i = this.glows.get(k);
    if (i) return i;
    const [cv, ctx] = this.canvas(128);
    this.radial(ctx, c, 1, 64);
    this.glows.set(k, cv);
    return cv;
  },
  /** A unit star: points reach 1/1.5 of the half-size, with a soft halo out to the edge. */
  starImage(c) {
    const k = this.key(c);
    let i = this.stars.get(k);
    if (i) return i;
    const [cv, ctx] = this.canvas(128);
    this.radial(ctx, c, 0.5, 64);
    const h = 64, r = h / 1.5, kk = r * 0.16;
    const p = new Path2D();
    p.moveTo(h, h - r);
    p.quadraticCurveTo(h + kk, h - kk, h + r, h);
    p.quadraticCurveTo(h + kk, h + kk, h, h + r);
    p.quadraticCurveTo(h - kk, h + kk, h - r, h);
    p.quadraticCurveTo(h - kk, h - kk, h, h - r);
    ctx.fillStyle = rgbaStr(c.r, c.g, c.b, 1); ctx.fill(p);
    this.stars.set(k, cv);
    return cv;
  },
  /** Both sprites are symmetrical, so the orientation of the coordinate system does not matter. */
  draw(ctx, img, x, y, half, alpha) {
    if (!(alpha > 0)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(alpha, 1);
    ctx.drawImage(img, x - half, y - half, 2 * half, 2 * half);
    ctx.restore();
  },
  /** Same as draw, for loops that have already set 'lighter' (saves two state changes per sprite). */
  blit(ctx, img, x, y, half, alpha) {
    if (!(alpha > 0)) return;
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(img, x - half, y - half, 2 * half, 2 * half);
  },
};

// ---------------------------------------------------------------------------------------------
// Shared decorations
// ---------------------------------------------------------------------------------------------

/** Soft snow mounds along a line (roof edges, branches, walls). */
function snowMounds(c, ax, ay, bx, by, thick, seed, shade = true, lift = 0) {
  const rng = new RNG(seed);
  const len = Math.hypot(bx - ax, by - ay);
  const n = Math.max(2, Math.trunc(len / (thick * 0.9)));
  // a continuous soft bank under the lumps so it reads as drifted snow, not beads
  if (shade) seg(c, ax, ay - lift + thick * 0.3, bx, by - lift + thick * 0.3, thick * 1.4, Pal.snowShade.cg());
  seg(c, ax, ay - lift, bx, by - lift, thick * 1.4, Pal.snow.cg());
  for (let k = 0; k <= n; k++) {
    const s = k / n;
    const x = lerp(ax, bx, s), y = lerp(ay, by, s) - lift;
    const r = thick * rng.r(0.75, 1.1);
    if (shade) circle(c, x, y + thick * 0.28, r, Pal.snowShade.cg());
    circle(c, x, y, r, Pal.snow.cg());
  }
}

/** Hanging icicles with a glint on some tips. */
function icicles(c, y, x0, x1, seed, t, maxLen = 40, spacing = 15) {
  const rng = new RNG(seed);
  let x = x0;
  while (x < x1) {
    const len = rng.r(10, maxLen) * (rng.chance(0.25) ? 1.5 : 1);
    const w = rng.r(5, 9);
    const p = new Path2D();
    p.moveTo(x - w / 2, y); p.lineTo(x + w / 2, y);
    p.quadraticCurveTo(x + w * 0.25, y + len * 0.6, x + 0.5, y + len);
    p.quadraticCurveTo(x - w * 0.3, y + len * 0.55, x - w / 2, y);
    c.fillStyle = Pal.ice.cg(0.92); c.fill(p);
    seg(c, x - w * 0.18, y + 2, x - w * 0.05, y + len * 0.7, 1.4, RGB(0xFFFFFF).cg(0.9));
    c.strokeStyle = Pal.iceEdge.cg(0.7); c.lineWidth = 1; c.stroke(p);
    const ph = rng.r(0, 6.28);
    const tw = twinkle(t, ph, 1.7);
    if (tw > 0.05) sparkle(c, x, y + len, 7 + 7 * tw, Pal.snow, tw);
    x += spacing * rng.r(0.7, 1.4);
  }
}

/** Scatter of twinkling glints across a snowy area (world-anchored via the cell hash). */
function glitter(c, x0, x1, yTop, depth, t, cell = 46, seed = 7) {
  let cx = Math.floor(x0 / cell) * cell;
  while (cx < x1) {
    const id = Math.trunc(cx / cell);
    for (let k = 0; k < 2; k++) {
      const ph = hashF(id, seed + k * 31) * 6.28;
      const tw = twinkle(t, ph, 1.4 + hashF(id, 5 + k) * 1.6);
      if (tw > 0.08) {
        const x = cx + hashF(id, 11 + k) * cell;
        const y = yTop(x) + 8 + hashF(id, 17 + k) * depth;
        sparkle(c, x, y, (5 + 9 * hashF(id, 23 + k)) * (0.5 + tw), id % 3 === 0 ? RGB(0xFFF1B8) : Pal.snow, tw);
      }
    }
    cx += cell;
  }
}
