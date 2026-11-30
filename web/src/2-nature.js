// Port of Sources/Nature.swift: trees, sheep, snowman, fence, wall, hedge, gate, lamp, pond.
// Every rng call is kept in the same order as the Swift (including calls made inside argument lists).
'use strict';

/** kind: 'spruce' | 'pine' | 'oak' | 'birch' | 'beech' | 'holly' | 'rowan' */
function Tree(kind, topY, h, w, seed, decorated = false, base = 1100) {
  return { kind, topY, h, w, seed, decorated, base };
}

function drawTree(c, tr, x, t) {
  switch (tr.kind) {
    case 'spruce': drawSpruce(c, tr, x, t); break;
    case 'pine': drawPine(c, tr, x, t); break;
    case 'oak': drawBare(c, tr, x, t, Pal.bark, 1.0, false); break;
    case 'rowan': drawBare(c, tr, x, t, RGB(0x6B5648), 0.7, true); break;
    case 'birch': drawBirch(c, tr, x, t); break;
    case 'beech': drawBeech(c, tr, x, t); break;
    case 'holly': drawHolly(c, tr, x, t); break;
  }
}

function drawSpruce(c, tr, x, t) {
  const n = 5;
  const tierH = tr.h * 0.38;
  const step = (tr.h - tierH) / (n - 1);
  rrect(c, x - 9, tr.topY + tr.h - 10, 18, tr.base - tr.topY - tr.h, 4, Pal.bark.cg());
  for (let i = n - 1; i >= 0; i--) {
    const yTop = tr.topY + i * step, yBot = yTop + tierH;
    const hw = tr.w / 2 * (0.34 + 0.66 * i / (n - 1));
    const m = Math.max(3, Math.trunc(hw * 2 / 26));
    const bump = hw * 2 / m;
    const body = Pal.spruce.mix(Pal.spruceLight, 0.15 * (i % 2));
    poly(c, [x, yTop, x + hw, yBot, x - hw, yBot], body.cg());
    for (let k = 0; k < m; k++) circle(c, x - hw + (k + 0.5) * bump, yBot, bump * 0.56, body.cg());
    poly(c, [x, yTop, x, yBot + bump * 0.4, x - hw, yBot + 2], Pal.spruceDark.cg(0.42));
    const thick = 8 + i * 1.6;
    snowMounds(c, x, yTop + 4, x + hw - 10, yBot - 12, thick, tr.seed + i * 3);
    snowMounds(c, x, yTop + 4, x - hw + 10, yBot - 12, thick, tr.seed + i * 3 + 1);
    for (let k = 0; k < m; k += 2) circle(c, x - hw + (k + 0.5) * bump, yBot - 2, 7, Pal.snow.cg());
    if (i >= n - 2) icicles(c, yBot + 3, x - hw + 14, x + hw - 14, tr.seed + 50 + i, t, 24, 24);
    if (tr.decorated) {
      const cols = [RGB(0xFF4D6D), RGB(0xFFD23F), RGB(0x4CC9F0), RGB(0xB5E48C)];
      for (let k = 0; k < m; k++) {
        const bx = x - hw + (k + 0.5) * bump, by = yBot - 4;
        const col = cols[(k + i) % 4];
        circle(c, bx, by, 4.5, col.cg()); bulbGlow(c, bx, by, 22, col, 0.55, k * 2 + i, 2.2, 0.55, t);
      }
    }
  }
  if (tr.decorated) { sparkle(c, x, tr.topY - 2, 26 + 6 * twinkle(t, tr.seed, 1.6), Pal.gold, 1); circle(c, x, tr.topY + 2, 5, Pal.gold.cg()); }
}

function drawPine(c, tr, x, t) {
  const rng = new RNG(tr.seed);
  const crownBase = tr.topY + tr.h * 0.42;
  const trunkTop = tr.topY + tr.h * 0.12;
  poly(c, [x - 15, tr.base, x - 9, trunkTop, x + 9, trunkTop, x + 15, tr.base], RGB(0x7B4A35).cg());
  poly(c, [x - 11, crownBase + tr.h * 0.5, x - 8, trunkTop, x + 8, trunkTop, x + 11, crownBase + tr.h * 0.5], RGB(0xD2792E).cg());
  poly(c, [x + 2, crownBase + tr.h * 0.5, x + 2, trunkTop, x + 8, trunkTop, x + 11, crownBase + tr.h * 0.5], RGB(0xB5601F).cg(0.7));
  const clumps = [[0, 0, 0.30], [-0.36, 0.22, 0.24], [0.34, 0.16, 0.25], [-0.12, 0.42, 0.2], [0.2, 0.46, 0.19]];
  for (let k = 0; k < clumps.length; k++) {
    const cl = clumps[k];
    const cx = x + cl[0] * tr.w, cy = tr.topY + cl[1] * tr.h + tr.h * 0.12, r = cl[2] * tr.w;
    seg(c, x, Math.min(crownBase + tr.h * 0.35, cy + r * 0.8), cx, cy + r * 0.2, 7, RGB(0x8A4F35).cg());
    for (let j = 0; j < 7; j++) {
      const a = rng.r(0, 6.28), d = rng.r(0, r * 0.7);
      ellipse(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.5, r * 0.5, r * 0.34, RGB(0x2D7A66).mix(RGB(0x1B5A4E), (j % 3) / 3).cg());
    }
    ellipse(c, cx, cy + r * 0.28, r * 0.9, r * 0.3, RGB(0x1B5A4E).cg(0.5));
    for (let j = 0; j < 6; j++) {
      const a = j / 5 * 3.0 - 1.5;
      circle(c, cx + a * r * 0.55, cy - r * 0.22 - Math.abs(a) * 3, r * 0.34, Pal.snow.cg());
    }
    ellipse(c, cx, cy - r * 0.05, r * 0.95, r * 0.2, Pal.snowShade.cg(0.55));
    if (k % 2 === 0) icicles(c, cy + r * 0.34, cx - r * 0.7, cx + r * 0.7, tr.seed + k, t, 20, 20);
    const tw = twinkle(t, tr.seed + k * 5, 1.5);
    if (tw > 0.1) sparkle(c, cx + r * 0.2, cy - r * 0.4, 9 + 8 * tw, Pal.snow, tw);
  }
}

/** Bare branching tree (oak, rowan) with snow along the boughs. */
function drawBare(c, tr, x, t, trunk, thick, berries) {
  const rng = new RNG(tr.seed);
  const trunkTop = tr.topY + tr.h * 0.58;
  const bw = 38 * thick;
  poly(c, [x - bw * 0.62, tr.base, x - bw * 0.3, trunkTop + 20, x + bw * 0.3, trunkTop + 20, x + bw * 0.62, tr.base], trunk.cg());
  let robin = null;
  function branch(x1, y1, ang, len, wid, depth) {
    const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len;
    seg(c, x1, y1, x2, y2, wid, trunk.mix(RGB(0x2C1E18), (5 - depth) * 0.06).cg());
    if (Math.sin(ang) < -0.15 && depth >= 1) {
      seg(c, x1, y1 - wid * 0.55, x2, y2 - wid * 0.55, Math.max(2.5, wid * 0.62), Pal.snow.cg());
    }
    if (depth > 0) {
      const kids = depth >= 4 ? 3 : (rng.chance(0.35) ? 3 : 2);
      for (let k = 0; k < kids; k++) {
        const spread = kids === 3 ? (k - 1) * 0.62 : (k === 0 ? -0.5 : 0.5);
        branch(x2, y2, ang + spread + rng.r(-0.2, 0.2), len * rng.r(0.7, 0.8), Math.max(1.8, wid * 0.66), depth - 1);
      }
    } else {
      if (berries) {
        for (let j = 0; j < 5; j++) {
          const bx = x2 + rng.r(-9, 9), by = y2 + rng.r(-3, 9);
          circle(c, bx, by, 4.4, RGB(0xF0522E).cg()); circle(c, bx - 1.2, by - 1.4, 1.5, RGB(0xFFB199).cg());
        }
      }
      circle(c, x2, y2 - 2, 3.4, Pal.snow.cg());
    }
    if (depth === 3 && robin === null && rng.chance(0.4)) robin = { x: x2, y: y2 };
  }
  const limbLen = tr.h * 0.3;
  const angs = [-1.0, -0.38, 0.38, 1.0];
  for (let k = 0; k < 4; k++) {
    const a = angs[k];
    branch(x + a * bw * 0.18, trunkTop + 24, -Math.PI / 2 + a * 0.62, limbLen * rng.r(0.85, 1.1), bw * 0.34, 4 + (k === 1 || k === 2 ? 1 : 0));
  }
  circle(c, x, trunkTop + 8, bw * 0.36, trunk.cg());
  circle(c, x, trunkTop + 2, bw * 0.3, Pal.snow.cg());
  if (tr.seed % 3 === 0 && robin) drawRobin(c, robin.x, robin.y - 2, t);
}

function drawRobin(c, x, y, t) {
  const bob = Math.sin(t * 3.1) * 1.2;
  seg(c, x - 8, y - 7 + bob, x - 20, y - 3 + bob, 4, RGB(0x6B4A36).cg());
  circle(c, x, y - 10 + bob, 10, RGB(0x7A573E).cg());
  circle(c, x + 3, y - 7 + bob, 8, RGB(0xFF6A3D).cg());
  circle(c, x + 5, y - 19 + bob, 7, RGB(0x7A573E).cg());
  circle(c, x + 8, y - 17 + bob, 5, RGB(0xFF6A3D).cg());
  poly(c, [x + 11, y - 20 + bob, x + 18, y - 18 + bob, x + 11, y - 16 + bob], RGB(0xFFC15E).cg());
  circle(c, x + 7, y - 21 + bob, 1.8, RGB(0x1B1B2F).cg());
  seg(c, x - 1, y - 1 + bob, x - 1, y + 4, 1.6, RGB(0x6B4A36).cg());
}

function drawBirch(c, tr, x, t) {
  const rng = new RNG(tr.seed);
  const trunkTop = tr.topY + tr.h * 0.5;
  poly(c, [x - 11, tr.base, x - 6, trunkTop, x + 6, trunkTop, x + 11, tr.base], RGB(0xF4F6FF).cg());
  poly(c, [x + 3, tr.base, x + 2, trunkTop, x + 6, trunkTop, x + 11, tr.base], RGB(0xC9C4EA).cg(0.8));
  let y = trunkTop + 20;
  while (y < 1060) { rrect(c, x - 9 + rng.r(0, 8), y, rng.r(5, 10), 2.6, 1.3, RGB(0x2B2B46).cg(0.85)); y += rng.r(18, 40); }
  function twig(x1, y1, ang, len, wid, depth) {
    const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len;
    const col = wid > 4.2 ? RGB(0xF0F2FF) : RGB(0x9A7FA8);
    curve(c, x1, y1, x1 + (x2 - x1) * 0.5, y1 + (y2 - y1) * 0.3, x2, y2 - 4, x2, y2 + (depth === 0 ? 20 : 0), wid, col.cg());
    if (depth > 0) {
      for (let k = 0; k < 2; k++) twig(x2, y2, ang + (k === 0 ? -0.55 : 0.55) + rng.r(-0.25, 0.25), len * rng.r(0.68, 0.8), Math.max(1.4, wid * 0.66), depth - 1);
    } else {
      circle(c, x2, y2 + 4, 3, Pal.snow.cg(0.95));
    }
  }
  for (const a of [-0.8, -0.3, 0.2, 0.7]) twig(x + a * 4, trunkTop + 30 - Math.abs(a) * 20, -Math.PI / 2 + a * 0.55, tr.h * 0.3, 7, 4);
  for (let k = 0; k < 4; k++) circle(c, x + rng.r(-tr.w * 0.3, tr.w * 0.3), tr.topY + rng.r(0, tr.h * 0.3), 5, Pal.snow.cg(0.9));
}

function drawBeech(c, tr, x, t) {
  const rng = new RNG(tr.seed);
  const cy = tr.topY + tr.h * 0.42;
  poly(c, [x - 14, tr.base, x - 8, cy + tr.h * 0.2, x + 8, cy + tr.h * 0.2, x + 14, tr.base], RGB(0x8E8AA6).cg());
  const cols = [RGB(0xB5612B), RGB(0xD58A3A), RGB(0xA14C23), RGB(0xC9722F)];
  const tops = [];
  for (let k = 0; k < 16; k++) {
    const a = rng.r(0, 6.28), d = Math.sqrt(rng.u());
    const cx = x + Math.cos(a) * d * tr.w * 0.38, cyy = cy + Math.sin(a) * d * tr.h * 0.36;
    const r = rng.r(0.16, 0.26) * tr.w;
    circle(c, cx, cyy, r, cols[k % 4].cg()); circle(c, cx + r * 0.22, cyy + r * 0.3, r * 0.78, RGB(0x6E3418).cg(0.28)); circle(c, cx - r * 0.28, cyy - r * 0.3, r * 0.42, RGB(0xF2B35E).cg(0.45)); tops.push([cx, cyy, r]);
  }
  for (const [cx, cyy, r] of tops) {
    if (!(cyy < cy + tr.h * 0.05)) continue;
    circle(c, cx, cyy - r * 0.55, r * 0.62, Pal.snow.cg());
    circle(c, cx + r * 0.3, cyy - r * 0.35, r * 0.4, Pal.snowMid.cg());
  }
  for (let k = 0; k < 26; k++) ellipse(c, x + rng.r(-tr.w * 0.4, tr.w * 0.4), cy + rng.r(-tr.h * 0.36, tr.h * 0.4), 3.2, 1.8, RGB(0xF0A94A).cg(0.8));
  const tw = twinkle(t, tr.seed, 1.3);
  if (tw > 0.1) sparkle(c, x + rng.r(-30, 30), tr.topY + tr.h * 0.12, 11 + 8 * tw, Pal.snow, tw);
}

function drawHolly(c, tr, x, t) {
  const rng = new RNG(tr.seed);
  const cy = tr.topY + tr.h * 0.5;
  poly(c, [x - 10, tr.base, x - 6, cy + tr.h * 0.3, x + 6, cy + tr.h * 0.3, x + 10, tr.base], Pal.bark.cg());
  for (let k = 0; k < 13; k++) {
    const a = rng.r(0, 6.28), d = Math.sqrt(rng.u());
    const cx = x + Math.cos(a) * d * tr.w * 0.36, cyy = cy + Math.sin(a) * d * tr.h * 0.4;
    const r = rng.r(0.15, 0.22) * tr.w;
    const pts = [];
    for (let j = 0; j < 14; j++) { const aa = j / 14 * 6.283; const rr = j % 2 === 0 ? r : r * 0.72; pts.push(cx + Math.cos(aa) * rr, cyy + Math.sin(aa) * rr * 0.9); }
    poly(c, pts, (k % 3 === 0 ? RGB(0x2E8A4E) : RGB(0x1B6B3C)).cg());
    circle(c, cx - r * 0.25, cyy - r * 0.28, r * 0.28, RGB(0x6CC78A).cg(0.55));
    if (cyy < cy) circle(c, cx, cyy - r * 0.62, r * 0.55, Pal.snow.cg());
  }
  for (let k = 0; k < 16; k++) {
    const bx = x + rng.r(-tr.w * 0.34, tr.w * 0.34), by = cy + rng.r(-tr.h * 0.3, tr.h * 0.34);
    circle(c, bx, by, 5, RGB(0xE63946).cg()); circle(c, bx - 1.4, by - 1.6, 1.7, RGB(0xFFC2C8).cg());
  }
}

// ---- Small snowy things

function drawSheep(c, x, y, s, t, seed) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const graze = Math.max(0, Math.sin(t * 0.9 + seed)) * 8;
  for (const lx of [-22.0, -10.0, 14.0, 26.0]) seg(c, lx, -16, lx, -2, 5, RGB(0x3B3550).cg());
  ellipse(c, 0, -36, 42, 27, Pal.snowShade.cg());
  for (const [cx, cy, r] of [[-26, -40, 17], [-10, -52, 19], [12, -53, 19], [28, -42, 17], [0, -34, 22], [-20, -28, 15], [22, -28, 15]]) {
    circle(c, cx, cy, r, RGB(0xF4F1FF).cg());
  }
  for (const [cx, cy, r] of [[-10, -60, 11], [12, -61, 11], [-24, -50, 9]]) circle(c, cx, cy, r, Pal.snow.cg());
  const hx = 42, hy = -34 + graze;
  seg(c, 30, -38, hx, hy, 12, RGB(0x4A4560).cg());
  ellipse(c, hx + 4, hy + 2, 11, 13, RGB(0x4A4560).cg());
  ellipse(c, hx - 6, hy - 6, 9, 4.5, RGB(0x3B3550).cg());
  circle(c, hx + 7, hy - 2, 2.4, RGB(0xFFFFFF).cg()); circle(c, hx + 7.5, hy - 2, 1.1, RGB(0x111122).cg());
  circle(c, hx, hy - 14, 6, Pal.snow.cg());
  c.restore();
}

function drawSnowman(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  ellipse(c, 0, 2, 56, 11, Pal.snowShade.cg(0.5));
  for (const [cy, r] of [[-44, 46], [-110, 34], [-160, 25]]) {
    circle(c, 0, cy, r, Pal.snow.cg()); circle(c, r * 0.22, cy + r * 0.12, r * 0.82, Pal.snowMid.cg(0.55));
  }
  seg(c, -30, -112, -78, -140 + Math.sin(t * 1.4) * 4, 5, Pal.bark.cg());
  seg(c, 30, -112, 76, -136, 5, Pal.bark.cg());
  rrect(c, -22, -140, 44, 12, 5, RGB(0xE63946).cg());
  const fl = Math.sin(t * 2.6) * 5;
  poly(c, [8, -132, 26 + fl, -118, 20 + fl, -102, 4, -126], RGB(0xE63946).cg());
  seg(c, 14, -128, 22 + fl, -112, 5, Pal.gold.cg());
  for (const dy of [-118.0, -102, -86]) circle(c, 0, dy, 3.2, RGB(0x23233F).cg());
  circle(c, -9, -166, 3.4, RGB(0x23233F).cg()); circle(c, 9, -166, 3.4, RGB(0x23233F).cg());
  poly(c, [0, -160, 26, -154, 0, -151], RGB(0xFF8A1F).cg());
  for (let k = 0; k < 5; k++) { const a = k / 4 * 1.8 + 0.7; circle(c, Math.cos(a) * 11, -150 + Math.sin(a) * 7, 1.8, RGB(0x23233F).cg()); }
  ellipse(c, 0, -182, 26, 7, RGB(0x2B2B4F).cg()); rrect(c, -16, -212, 32, 30, 4, RGB(0x2B2B4F).cg());
  rrect(c, -16, -194, 32, 6, 2, RGB(0xE63946).cg());
  circle(c, 0, -216, 6, Pal.snow.cg());
  c.restore();
}

function drawFence(c, x, y, len, t, seed) {
  let px = x;
  while (px <= x + len + 1) {
    rrect(c, px - 6, y - 56, 12, 60, 4, RGB(0x6B4A3A).cg());
    circle(c, px, y - 58, 9, Pal.snow.cg()); circle(c, px + 3, y - 54, 6, Pal.snowShade.cg(0.6));
    px += 64;
  }
  for (const ry of [y - 44, y - 22]) {
    rrect(c, x - 4, ry, len + 8, 8, 3, RGB(0x7C5A48).cg());
    rrect(c, x - 4, ry - 5, len + 8, 7, 3.5, Pal.snow.cg());
    icicles(c, ry + 8, x + 6, x + len - 6, seed + Math.trunc(ry), t, 24, 16);
  }
}

function drawWall(c, x, y, len, t, seed) {
  const rng = new RNG(seed);
  rrect(c, x, y - 50, len, 54, 6, Pal.stoneDark.cg());
  for (let row = 0; row < 3; row++) {
    let sx = x + (row % 2 === 0 ? 0 : -16);
    const sy = y - 50 + row * 17;
    while (sx < x + len) {
      const w = rng.r(26, 48);
      const l = Math.max(sx, x), r = Math.min(sx + w - 3, x + len);
      if (r > l) rrect(c, l, sy + 1, r - l, 15, 6, Pal.stone.mix(RGB(0x7E86A6), rng.u()).cg());
      sx += w;
    }
  }
  snowMounds(c, x + 6, y - 52, x + len - 6, y - 52, 13, seed + 1);
  icicles(c, y - 36, x + 10, x + len - 10, seed + 2, t, 20, 22);
}

function drawHedge(c, x, y, len, t, seed) {
  const rng = new RNG(seed);
  let px = x;
  while (px < x + len) {
    const r = rng.r(20, 30);
    circle(c, px, y - 24 - rng.r(0, 14), r, (rng.chance(0.5) ? RGB(0x1D5B3E) : RGB(0x2A7650)).cg()); px += r * 0.8;
  }
  rrect(c, x - 10, y - 30, len + 20, 34, 14, RGB(0x1D5B3E).cg());
  px = x;
  while (px < x + len) {
    circle(c, px, y - 52 - rng.r(0, 8), rng.r(10, 16), Pal.snow.cg());
    if (rng.chance(0.5)) circle(c, px + rng.r(-10, 10), y - 34, 3.8, RGB(0xE63946).cg());
    px += rng.r(18, 28);
  }
}

function drawGate(c, x, y, t, seed) {
  for (const gx of [x, x + 110]) {
    rrect(c, gx - 8, y - 92, 16, 96, 4, RGB(0x6B4A3A).cg());
    circle(c, gx, y - 94, 11, Pal.snow.cg());
  }
  for (let i = 0; i < 5; i++) {
    const by = y - 80 + i * 16;
    rrect(c, x + 6, by, 98, 7, 3, RGB(0x8A6450).cg());
    rrect(c, x + 6, by - 4, 98, 5, 2.5, Pal.snow.cg());
  }
  seg(c, x + 8, y - 12, x + 102, y - 78, 6, RGB(0x8A6450).cg());
  icicles(c, y - 6, x + 14, x + 100, seed, t, 26, 15);
}

function drawLamp(c, x, y, t) {
  rrect(c, x - 5, y - 190, 10, 194, 3, RGB(0x2D3556).cg());
  rrect(c, x - 14, y - 12, 28, 16, 5, RGB(0x2D3556).cg());
  glow(c, x, y - 214, 150, Pal.warm, 0.8);
  rrect(c, x - 15, y - 236, 30, 40, 7, Pal.window.cg());
  rrect(c, x - 15, y - 236, 30, 40, 7, RGB(0xFFFFFF).cg(0.15));
  seg(c, x, y - 236, x, y - 196, 3, RGB(0x2D3556).cg());
  poly(c, [x - 22, y - 236, x, y - 258, x + 22, y - 236], RGB(0x2D3556).cg());
  snowMounds(c, x - 14, y - 244, x + 8, y - 254, 8, Math.trunc(x));
  circle(c, x, y - 261, 6, Pal.snow.cg());
  sparkle(c, x, y - 214, 20 + 10 * twinkle(t, x, 1.1), Pal.window, 0.9);
}

function drawPond(c, x, y, w, t) {
  ellipse(c, x, y, w / 2 + 14, 24, Pal.snow.cg());
  ellipse(c, x, y + 2, w / 2, 17, RGB(0xA9D8FF).cg());
  ellipse(c, x - w * 0.08, y - 1, w * 0.36, 10, RGB(0xCDEBFF).cg(0.8));
  seg(c, x - w * 0.3, y - 4, x - w * 0.12, y - 6, 2.5, RGB(0xFFFFFF).cg(0.9));
  seg(c, x + w * 0.05, y + 5, x + w * 0.24, y + 3, 2, RGB(0xFFFFFF).cg(0.8));
  for (let k = 0; k < 5; k++) {
    const tw = twinkle(t, k * 1.7 + x, 1.6);
    sparkle(c, x - w * 0.3 + k * w * 0.15, y + (k % 2) * 6 - 2, 8 + 9 * tw, Pal.snow, 0.35 + tw);
  }
}

// ---- Distant tiny trees for the far forest line (col and snow are CSS colour strings)

function drawFarTree(c, x, base, h, col, snow) {
  const w = h * 0.42;
  poly(c, [x, base - h, x + w, base, x - w, base], col);
  poly(c, [x, base - h, x + w * 0.5, base - h * 0.5, x - w * 0.5, base - h * 0.5], snow);
}
