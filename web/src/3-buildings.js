// Port of Sources/Buildings.swift: windows, doors, aerials, smoke, chimneys, houses, church, barn.
'use strict';

class Chimney {
  constructor(dx, w, topY, pots, smoke, aerial) { this.dx = dx; this.w = w; this.topY = topY; this.pots = pots; this.smoke = smoke; this.aerial = aerial; }
  get rimY() { return this.topY - 36; }
  potDX(i) { return this.pots === 1 ? 0 : (i / (this.pots - 1) - 0.5) * (this.w - 30); }
}

class House {
  constructor(o) { Object.assign(this, o); }   // w, eaveY, roofH, baseY, wall, roof, stone, chimneys, lights, attic, seed
  get apexY() { return this.eaveY - this.roofH; }
  roofY(dx) { return this.apexY + Math.min(1, Math.abs(dx) / (this.w / 2 + 16)) * this.roofH; }
}

// ---- Windows, doors, aerials, smoke

/** r = {x, y, w, h} */
function drawWindow(c, r, style, t, seed) {
  const midX = r.x + r.w / 2, midY = r.y + r.h / 2, maxX = r.x + r.w, maxY = r.y + r.h;
  glow(c, midX, midY, r.w * 1.9, Pal.warm, 0.5);
  rrect(c, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 7, RGB(0xF3E7C9).cg());
  c.save();
  rrectPath(c, r.x, r.y, r.w, r.h, 5); c.clip();
  vgrad(c, r.x, r.y, r.w, r.h, [[Pal.window.lighter(0.25), 0], [Pal.window, 0.45], [Pal.windowHot, 1]]);
  switch (style) {
    case 1: { // a decorated Christmas tree in the window
      const cx = midX, bot = maxY - 3;
      const th = r.h * 0.86, tw = r.w * 0.5;
      poly(c, [cx, bot - th, cx + tw, bot, cx - tw, bot], RGB(0x1F7A5C).cg());
      const cols = [RGB(0xFF4D6D), RGB(0x4CC9F0), RGB(0xFFD23F), RGB(0xB5E48C)];
      for (let k = 0; k < 7; k++) {
        const fy = k / 6, bx = cx + (hashF(seed, k) - 0.5) * tw * fy * 1.5, by = bot - th * 0.12 - fy * th * 0.7;
        circle(c, bx, by, 2.6, cols[k % 4].cg()); bulbGlow(c, bx, by, 11, cols[k % 4], 0.6, k + seed, 2.4, 0.5, t);
      }
      sparkle(c, cx, bot - th, 8, Pal.gold, 1);
      break;
    }
    case 2: { // curtains
      const col = RGB(0xC0392B);
      poly(c, [r.x, r.y, r.x + r.w * 0.32, r.y, r.x + r.w * 0.2, maxY, r.x, maxY], col.cg());
      poly(c, [maxX, r.y, maxX - r.w * 0.32, r.y, maxX - r.w * 0.2, maxY, maxX, maxY], col.cg());
      break;
    }
    case 3: { // sleepy cat on the sill
      const cx = midX, by = maxY;
      ellipse(c, cx, by - 9, 14, 10, RGB(0x2A2342).cg()); circle(c, cx + 12, by - 17, 7.5, RGB(0x2A2342).cg());
      poly(c, [cx + 6, by - 22, cx + 8, by - 30, cx + 12, by - 23], RGB(0x2A2342).cg());
      poly(c, [cx + 13, by - 23, cx + 17, by - 29, cx + 18, by - 20], RGB(0x2A2342).cg());
      break;
    }
    default: break;
  }
  c.restore();
  c.strokeStyle = RGB(0x5A3B2E).cg(); c.lineWidth = 4;
  c.beginPath();
  c.moveTo(midX, r.y); c.lineTo(midX, maxY);
  c.moveTo(r.x, midY); c.lineTo(maxX, midY);
  c.stroke();
  rrect(c, r.x - 9, maxY + 2, r.w + 18, 8, 4, RGB(0xE9D9B5).cg());
  snowMounds(c, r.x - 4, maxY + 1, maxX + 4, maxY + 1, 6.5, seed + 3, false);
}

function drawDoor(c, x, top, bottom, t, seed) {
  const cols = [RGB(0xC0392B), RGB(0x1F7A5C), RGB(0x2E5BBA), RGB(0x7A3FA0)];
  const col = cols[seed % 4];
  const rx = x - 29, rw = 58, rh = bottom - top;
  glow(c, x, top + 10, 90, Pal.warm, 0.45);
  rrect(c, rx - 5, top - 5, rw + 10, rh + 10, 24, RGB(0xF3E7C9).cg());
  rrect(c, rx, top, rw, rh, 24, col.cg());
  rrect(c, x - 20, top + 8, 40, 26, 14, Pal.window.cg());
  rrect(c, x - 20, top + 44, 17, 30, 4, col.darker(0.18).cg());
  rrect(c, x + 3, top + 44, 17, 30, 4, col.darker(0.18).cg());
  circle(c, x + 20, top + 78, 3.5, Pal.gold.cg());
  c.strokeStyle = RGB(0x2E9B58).cg(); c.lineWidth = 8; c.beginPath(); c.ellipse(x, top + 55, 15, 15, 0, 0, TAU); c.stroke();
  for (let k = 0; k < 6; k++) { const a = k * 1.05; circle(c, x + Math.cos(a) * 15, top + 55 + Math.sin(a) * 15, 2.6, RGB(0xE63946).cg()); }
  poly(c, [x - 2, top + 72, x - 10, top + 84, x - 3, top + 80], RGB(0xE63946).cg());
  poly(c, [x + 2, top + 72, x + 10, top + 84, x + 3, top + 80], RGB(0xE63946).cg());
  rrect(c, x - 36, bottom - 6, 72, 12, 6, Pal.snow.cg());
}

function drawAerial(c, x, y, t, seed) {
  const top = y - 112;
  const metal = RGB(0xB7BFDA), metalDark = RGB(0x7C86B0);
  seg(c, x, y, x, top, 4.5, metalDark.cg());
  seg(c, x - 1.2, y, x - 1.2, top, 1.6, metal.cg());
  for (const [dy, len] of [[0, 58], [15, 50], [30, 43], [45, 36], [60, 29]]) {
    seg(c, x - len / 2, top + dy, x + len / 2, top + dy, 3.4, metal.cg());
    seg(c, x - len / 2 + 4, top + dy - 3, x + len / 2 - 4, top + dy - 3, 3, Pal.snow.cg());
  }
  rrect(c, x - 5, top + 20, 10, 12, 3, metalDark.cg());
  const tw = twinkle(t, seed, 1.2);
  sparkle(c, x, top - 8, 7 + 10 * tw, Pal.snow, 0.3 + tw);
}

function drawSmoke(c, x, y, t, seed, strength = 1) {
  const b = Bake.current;
  if (b && b.record) {
    const d = b.design(c, x, y);
    b.emitters.push({ kind: 2, x: d.px + b.originX, y: d.py, r: strength, cr: Pal.snow.r, cg: Pal.snow.g, cb: Pal.snow.b, a: 1, phase: 0, rate: 0, base: 0, seed, sc: d.scale });
    return;
  }
  const h3 = hashF(seed, 3) * 3;
  for (let k = 0; k < 7; k++) {
    const age = (t * 0.22 + k / 7 + h3) % 1;
    const px = x + age * 70 + Math.sin(age * 7 + seed) * 8;
    const py = y - age * 150;
    const r = 9 + age * 30;
    circle(c, px, py, r, SMOKE_A.cg((1 - age) * 0.5 * strength));
    circle(c, px - r * 0.2, py - r * 0.2, r * 0.6, SMOKE_B.cg((1 - age) * 0.25 * strength));
  }
}
const SMOKE_A = RGB(0xE4DFFA), SMOKE_B = RGB(0xFFFFFF);

function drawChimney(c, ch, h, hx, t, entering = 0) {
  const x = hx + ch.dx;
  const base = h.roofY(ch.dx) + 34;
  const brick = h.stone ? Pal.stone : Pal.brick;
  rrect(c, x - ch.w / 2, ch.topY, ch.w, base - ch.topY, 3, brick.cg());
  poly(c, [x + ch.w * 0.15, ch.topY, x + ch.w / 2, ch.topY, x + ch.w / 2, base, x + ch.w * 0.15, base], brick.darker(0.22).cg());
  c.strokeStyle = brick.darker(0.3).cg(0.5); c.lineWidth = 1.6;
  c.beginPath();
  let y = ch.topY + 12;
  while (y < base) { c.moveTo(x - ch.w / 2, y); c.lineTo(x + ch.w / 2, y); y += 13; }
  c.stroke();
  rrect(c, x - ch.w / 2 - 6, ch.topY - 12, ch.w + 12, 15, 4, Pal.stone.lighter(0.15).cg());
  snowMounds(c, x - ch.w / 2 - 2, ch.topY - 14, x + ch.w / 2 + 2, ch.topY - 14, 8.5, h.seed + Math.trunc(ch.dx));
  for (let i = 0; i < ch.pots; i++) {
    const px = x + ch.potDX(i);
    const top = ch.topY - 38;
    poly(c, [px - 10, ch.topY - 11, px - 13, top + 6, px + 13, top + 6, px + 10, ch.topY - 11], RGB(0xD9743C).cg());
    poly(c, [px + 3, ch.topY - 11, px + 4, top + 6, px + 13, top + 6, px + 10, ch.topY - 11], RGB(0xB85A2B).cg());
    rrect(c, px - 15, top, 30, 9, 4, RGB(0xE88A4E).cg());
    ellipse(c, px, top + 1, 12, 3.6, RGB(0x2A1B22).cg());
  }
  circle(c, x - ch.w / 2 - 3, h.roofY(ch.dx) + 6, 13, Pal.snow.cg()); circle(c, x + ch.w / 2 + 3, h.roofY(ch.dx) + 6, 13, Pal.snow.cg());
  circle(c, x - ch.w / 2 + 8, h.roofY(ch.dx) - 1, 10, Pal.snowShade.cg(0.5));
  if (ch.aerial) drawAerial(c, x - ch.w * 0.2, ch.topY - 12, t, h.seed + Math.trunc(ch.dx));
  if (ch.smoke) drawSmoke(c, x + ch.potDX(0), ch.topY - 44, t, h.seed + Math.trunc(ch.dx));
}

// ---- Houses

function drawHouse(c, h, x, t) {
  const hw = h.w / 2;
  const apexY = h.apexY;
  // walls
  vgrad(c, x - hw, h.eaveY, h.w, h.baseY - h.eaveY + 40, [[h.wall.lighter(0.08), 0], [h.wall.darker(0.3), 1]]);
  const rng = new RNG(h.seed);
  if (h.stone) {
    const rows = Math.trunc((h.baseY - h.eaveY) / 22);
    for (let row = 0; row < rows; row++) {
      let sx = x - hw - (row % 2 === 0 ? 0 : 14);
      while (sx < x + hw) {
        const w = rng.r(24, 46);
        const l = Math.max(sx, x - hw), r = Math.min(sx + w - 3, x + hw);
        if (r > l) rrect(c, l, h.eaveY + row * 22 + 2, r - l, 18, 7, h.wall.mix(RGB(0x5F6690), rng.r(0, 0.45)).cg(0.9));
        sx += w;
      }
    }
  } else {
    c.strokeStyle = h.wall.darker(0.4).cg(0.22); c.lineWidth = 1.5;
    c.beginPath();
    let y = h.eaveY + 14;
    while (y < h.baseY) { c.moveTo(x - hw, y); c.lineTo(x + hw, y); y += 14; }
    c.stroke();
  }
  // windows and door
  const n = Math.max(1, Math.trunc(h.w / 105));
  const gap = h.w / n;
  for (let k = 0; k < n; k++) {
    const wx = x - hw + gap * (k + 0.5);
    drawWindow(c, { x: wx - 25, y: h.eaveY + 50, w: 50, h: 74 }, (h.seed + k) % 4, t, h.seed + k * 7);
  }
  if (h.baseY - h.eaveY > 190) {
    const doorIdx = Math.trunc(n / 2);
    for (let k = 0; k < n; k++) {
      const wx = x - hw + gap * (k + 0.5);
      if (k === doorIdx && n % 2 === 1) drawDoor(c, wx, h.eaveY + 190, h.baseY + 4, t, h.seed);
      else drawWindow(c, { x: wx - 25, y: h.eaveY + 196, w: 50, h: 72 }, (h.seed + k + 1) % 4, t, h.seed + k * 11);
    }
  }
  // roof
  const Lx = x - hw - 18, Ly = h.eaveY, Rx = x + hw + 18, Ry = h.eaveY, Ax = x, Ay = apexY;
  c.save();
  c.beginPath(); c.moveTo(Lx, Ly); c.lineTo(Ax, Ay); c.lineTo(Rx, Ry); c.closePath(); c.clip();
  vgrad(c, Lx, apexY, Rx - Lx, h.roofH, [[h.roof.lighter(0.16), 0], [h.roof, 1]]);
  c.strokeStyle = h.roof.darker(0.35).cg(0.55); c.lineWidth = 2.2;
  c.beginPath();
  let ry = apexY + 16;
  let row = 0;
  while (ry < h.eaveY) {
    let rx = Lx - (row % 2 === 0 ? 0 : 10);
    while (rx < Rx + 10) { c.moveTo(rx, ry); c.arc(rx + 10, ry, 10, Math.PI, 0, true); rx += 20; }
    ry += 15; row++;
  }
  c.stroke();
  c.restore();
  rrect(c, Lx - 2, h.eaveY - 4, Rx - Lx + 4, 10, 4, RGB(0xF3E7C9).cg());
  seg(c, Lx, Ly, Ax, Ay, 7, RGB(0xF3E7C9).cg()); seg(c, Ax, Ay, Rx, Ry, 7, RGB(0xF3E7C9).cg());
  if (h.attic) {
    const cy = apexY + h.roofH * 0.6;
    glow(c, x, cy, 70, Pal.warm, 0.55);
    circle(c, x, cy, 23, RGB(0xF3E7C9).cg()); circle(c, x, cy, 17, Pal.window.cg());
    seg(c, x - 17, cy, x + 17, cy, 3, RGB(0x5A3B2E).cg()); seg(c, x, cy - 17, x, cy + 17, 3, RGB(0x5A3B2E).cg());
    circle(c, x, cy + 24, 12, Pal.snow.cg());
  }
  // snow on the roof
  snowMounds(c, Lx + 4, Ly - 3, Ax, Ay, 17, h.seed + 1, true, -6);
  snowMounds(c, Rx - 4, Ry - 3, Ax, Ay, 17, h.seed + 2, true, -6);
  circle(c, x, apexY - 6, 19, Pal.snow.cg()); circle(c, x - 6, apexY - 9, 11, Pal.snowMid.cg());
  // eave: fairy lights and icicles
  icicles(c, h.eaveY + 6, Lx + 8, Rx - 8, h.seed + 9, t, 44, 14);
  if (h.lights) {
    const cols = [RGB(0xFF4D6D), RGB(0xFFD23F), RGB(0x4CC9F0), RGB(0x8AFF80), RGB(0xFF9F1C)];
    const sw = 5;
    for (let s = 0; s < sw; s++) {
      const x0 = Lx + (Rx - Lx) * s / sw, x1 = Lx + (Rx - Lx) * (s + 1) / sw;
      c.strokeStyle = RGB(0x23233F).cg(0.8); c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x0, h.eaveY + 6); c.quadraticCurveTo((x0 + x1) / 2, h.eaveY + 36, x1, h.eaveY + 6); c.stroke();
      for (let b = 1; b <= 3; b++) {
        const u = b / 4;
        const bx = lerp(x0, x1, u), by = h.eaveY + 6 + 4 * u * (1 - u) * 15 * 2 * 0.5 + (u * (1 - u)) * 60 * 0.5;
        const col = cols[(s * 3 + b + h.seed) % 5];
        circle(c, bx, by + 4, 4.2, col.cg()); bulbGlow(c, bx, by + 4, 26, col, 0.7, s * 3 + b + h.seed, 2.0 + hashF(h.seed, s + b), 0.45, t);
      }
    }
  }
  for (const ch of h.chimneys) drawChimney(c, ch, h, x, t);
  glitter(c, x - hw, x + hw, px => apexY + Math.abs(px - x) / hw * h.roofH * 0.9, 30, t, 52, h.seed);
}

// ---- Church (distant) and barn

function drawChurch(c, x, base, t) {
  const stone = RGB(0x9AA2CC), shade = RGB(0x7C86B4);
  rrect(c, x - 40, base - 330, 80, 340, 3, stone.cg());
  rrect(c, x + 10, base - 330, 30, 340, 3, shade.cg(0.7));
  rrect(c, x + 30, base - 170, 190, 180, 3, stone.cg());
  poly(c, [x + 20, base - 170, x + 125, base - 250, x + 230, base - 170], RGB(0x5C62A8).cg());
  snowMounds(c, x + 24, base - 172, x + 125, base - 250, 11, 3, true, -4);
  snowMounds(c, x + 226, base - 172, x + 125, base - 250, 11, 4, true, -4);
  poly(c, [x - 48, base - 330, x, base - 500, x + 48, base - 330], RGB(0x5C62A8).cg());
  snowMounds(c, x - 44, base - 334, x, base - 496, 10, 5, true, -3);
  snowMounds(c, x + 44, base - 334, x, base - 496, 10, 6, true, -3);
  seg(c, x, base - 500, x, base - 540, 3, Pal.gold.cg());
  seg(c, x - 9, base - 524, x + 9, base - 524, 3, Pal.gold.cg());
  sparkle(c, x, base - 530, 14 + 6 * twinkle(t, 1, 1.3), Pal.gold, 1);
  circle(c, x, base - 280, 22, RGB(0xF3E7C9).cg()); circle(c, x, base - 280, 17, Pal.window.cg());
  seg(c, x, base - 280, x, base - 294, 2.4, RGB(0x3A2A44).cg()); seg(c, x, base - 280, x + 9, base - 276, 2.4, RGB(0x3A2A44).cg());
  for (const wx of [x, x + 66, x + 125, x + 184]) {
    const top = wx === x ? base - 230 : base - 130;
    glow(c, wx, top + 30, 60, Pal.warm, 0.5);
    poly(c, [wx - 13, top + 60, wx - 13, top + 14, wx, top - 6, wx + 13, top + 14, wx + 13, top + 60], Pal.window.cg());
    seg(c, wx, top, wx, top + 60, 2.4, RGB(0x5A3B2E).cg());
  }
}

function drawBarn(c, x, base, t) {
  const red = RGB(0xC0392B);
  rrect(c, x - 120, base - 150, 240, 156, 3, red.cg());
  poly(c, [x - 132, base - 148, x - 92, base - 215, x + 92, base - 215, x + 132, base - 148], RGB(0x4A4F94).cg());
  snowMounds(c, x - 128, base - 150, x - 92, base - 215, 14, 11, true, -4);
  snowMounds(c, x - 92, base - 218, x + 92, base - 218, 14, 12);
  snowMounds(c, x + 128, base - 150, x + 92, base - 215, 14, 13, true, -4);
  glow(c, x, base - 175, 60, Pal.warm, 0.5);
  rrect(c, x - 20, base - 195, 40, 32, 5, Pal.window.cg());
  rrect(c, x - 45, base - 94, 90, 100, 3, RGB(0x8E2B20).cg());
  c.strokeStyle = RGB(0xF3E7C9).cg(); c.lineWidth = 5;
  c.beginPath();
  c.moveTo(x - 45, base - 94); c.lineTo(x + 45, base + 6); c.moveTo(x + 45, base - 94); c.lineTo(x - 45, base + 6);
  c.stroke();
  c.lineWidth = 5; c.strokeRect(x - 45, base - 94, 90, 100);
  icicles(c, base - 146, x - 124, x + 124, 21, t, 30, 17);
}
