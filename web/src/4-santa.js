// Port of Sources/Santa.swift: presents, reindeer, sleigh team, magic dust.
'use strict';

function drawPresent(c, x, y, s, angle, paper, ribbon, pattern, t, seed) {
  c.save();
  c.translate(x, y); c.rotate(angle);
  const w = s, h = s * 0.82;
  glow(c, 0, 0, s * 1.7, paper.lighter(0.45), 0.4);
  const bx = -w / 2, by = -h / 2;
  rrect(c, bx, by, w, h, 5, paper.cg());
  c.save();
  rrectPath(c, bx, by, w, h, 5); c.clip();
  poly(c, [-w / 2, h / 2, w / 2, -h / 2, w / 2, h / 2], paper.darker(0.16).cg(0.55));
  switch (pattern) {
    case 1: {
      let py = -h / 2 + 6;
      let row = 0;
      while (py < h / 2) { let px = -w / 2 + (row % 2 === 0 ? 5 : 11); while (px < w / 2) { circle(c, px, py, 2.6, paper.lighter(0.65).cg(0.8)); px += 12; } py += 11; row++; }
      break;
    }
    case 2: {
      c.strokeStyle = paper.lighter(0.55).cg(0.7); c.lineWidth = s * 0.07;
      c.beginPath();
      let d = -w;
      while (d < w * 2) { c.moveTo(-w / 2 + d, -h / 2); c.lineTo(-w / 2 + d - h, h / 2); d += s * 0.24; }
      c.stroke();
      break;
    }
    case 3:
      for (let k = 0; k < 5; k++) sparkle(c, -w / 2 + hashF(seed, k) * w, -h / 2 + hashF(seed, k + 9) * h, 5, RGB(0xFFFFFF), 0.9);
      break;
    default:
      poly(c, [-w / 2, -h / 2, w * 0.1, -h / 2, -w / 2, h * 0.1], paper.lighter(0.4).cg(0.5));
  }
  c.restore();
  rrect(c, -w / 2 - 3, -h / 2 - 3, w + 6, h * 0.24, 4, paper.lighter(0.1).cg());
  rrect(c, -w * 0.09, -h / 2 - 3, w * 0.18, h + 3, 1, ribbon.cg());
  rrect(c, -w / 2 - 3, -h * 0.08, w + 6, h * 0.18, 1, ribbon.cg());
  rrect(c, -w * 0.045, -h / 2 - 3, w * 0.04, h + 3, 1, ribbon.lighter(0.55).cg(0.9));
  for (const sx of [-1, 1]) {
    c.save(); c.translate(sx * s * 0.2, -h / 2 - s * 0.14); c.rotate(sx * 0.55);
    ellipse(c, 0, 0, s * 0.22, s * 0.12, ribbon.cg());
    ellipse(c, 0, 0, s * 0.13, s * 0.06, ribbon.darker(0.25).cg());
    c.restore();
  }
  circle(c, 0, -h / 2 - s * 0.07, s * 0.085, ribbon.lighter(0.15).cg());
  const tw = twinkle(t, seed, 3.0);
  sparkle(c, w * 0.46, -h * 0.5, 7 + 9 * tw, RGB(0xFFF4B8), 0.5 + tw);
  sparkle(c, -w * 0.5, h * 0.32, 5 + 6 * twinkle(t, seed + 2, 3.4), Pal.snow, 0.5 + tw);
  c.restore();
}

// ---- Reindeer

const REINDEER = { fur: RGB(0xA0602F), furDark: RGB(0x7A4421), belly: RGB(0xE0B07C) };

function drawReindeer(c, x, y, s, phase, rudolph, t) {
  const ph = t * 9 + phase;
  c.save(); c.translate(x, y + Math.sin(ph * 0.5) * 4); c.scale(s, s);
  const fur = REINDEER.fur, furDark = REINDEER.furDark, belly = REINDEER.belly;

  function leg(hx, hy, p, col) {
    const aU = 0.75 * Math.sin(p);
    const aL = aU - 0.35 - 0.8 * Math.max(0, Math.sin(p + 1.3));
    const kx = hx + Math.sin(aU) * 27, ky = hy + Math.cos(aU) * 27;
    const fx = kx + Math.sin(aL) * 25, fy = ky + Math.cos(aL) * 25;
    seg(c, hx, hy, kx, ky, 10, col.cg()); seg(c, kx, ky, fx, fy, 8, col.cg());
    circle(c, fx, fy, 5, RGB(0x2B1F2E).cg());
  }
  leg(30, 12, ph + 0.8, furDark); leg(-30, 12, ph + 2.6, furDark);
  ellipse(c, -46, -9, 9, 7, RGB(0xFFFFFF).cg());
  ellipse(c, 0, 0, 47, 24, fur.cg());
  ellipse(c, 0, 11, 35, 11, belly.cg());
  circle(c, 33, -6, 13, RGB(0xF6E7D0).cg());
  leg(30, 14, ph, fur); leg(-30, 14, ph + 1.8, fur);
  seg(c, 30, -12, 58, -42, 24, fur.cg());
  seg(c, 14, -17, 46, -22, 5, RGB(0xD62839).cg());
  circle(c, 40, -19, 5.5, Pal.gold.cg()); circle(c, 40, -14, 2, RGB(0x8A5F10).cg());
  // antlers
  const sway = Math.sin(ph * 0.5) * 2;
  for (const [dx, col] of [[-5, RGB(0xCBA56B)], [6, RGB(0xE8C98F)]]) {
    const bx = 62 + dx, by = -56;
    curve(c, bx, by, bx - 4, by - 22, bx - 14, by - 34 + sway, bx - 8, by - 52 + sway, 5, col.cg());
    seg(c, bx - 8, by - 30 + sway, bx + 8, by - 40 + sway, 4, col.cg());
    seg(c, bx - 10, by - 42 + sway, bx - 26, by - 48 + sway, 4, col.cg());
    seg(c, bx - 6, by - 20, bx + 10, by - 24, 3.5, col.cg());
  }
  c.save(); c.translate(68, -48); c.rotate(-0.3);
  ellipse(c, 0, 0, 21, 13, fur.cg());
  ellipse(c, -8, -12, 6, 10, furDark.cg());
  ellipse(c, 18, 3, 12, 9.5, RGB(0xE8C096).cg());
  circle(c, 4, -3, 4.8, RGB(0xFFFFFF).cg()); circle(c, 5.2, -3, 2.4, RGB(0x1B1530).cg()); circle(c, 5.8, -4, 0.9, RGB(0xFFFFFF).cg());
  if (rudolph) {
    glow(c, 27, 4, 78, RGB(0xFF3B30), 0.95);
    circle(c, 27, 4, 7.4, RGB(0xFF3B30).cg()); circle(c, 25, 2, 2.4, RGB(0xFFC2BC).cg());
  } else {
    circle(c, 27, 4, 4.6, RGB(0x2B1F2E).cg());
  }
  c.restore();
  c.restore();
}

// ---- Santa's sleigh and team (sleigh centre at x, y; the team flies to the right)

function drawSantaTeam(c, x, y, tilt, s, t) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  const n = 4;
  const collars = [];
  for (let i = 0; i < n; i++) collars.push([190 + i * 118 + 38, -14 - i * 8 + Math.sin(t * 4.5 + i) * 2]);
  // reins and traces
  let prevX = 52, prevY = -66;
  c.strokeStyle = Pal.gold.cg(0.95); c.lineWidth = 2.6;
  for (let i = 0; i < collars.length; i++) {
    const p = collars[i];
    c.beginPath(); c.moveTo(prevX, prevY);
    c.quadraticCurveTo((prevX + p[0]) / 2, (prevY + p[1]) / 2 + 12 + Math.sin(t * 3 + i) * 3, p[0], p[1]);
    c.stroke();
    prevX = p[0]; prevY = p[1];
  }
  for (let i = n - 1; i >= 0; i--) drawReindeer(c, 190 + i * 118, -i * 8 + 6, 0.9, i * 1.7, i === n - 1, t);
  for (let i = 0; i < collars.length; i++) sparkle(c, collars[i][0] + 4, collars[i][1] + 8, 7 + 5 * twinkle(t, i * 1.9, 3.5), Pal.gold, 0.9);
  // runners
  curve(c, -98, 8, -40, 18, 50, 18, 100, 8, 7, Pal.gold.cg());
  curve(c, 100, 8, 130, 2, 134, -22, 116, -34, 7, Pal.gold.cg());
  seg(c, -60, 12, -56, -6, 5, Pal.gold.cg()); seg(c, 52, 14, 48, -6, 5, Pal.gold.cg());
  // presents in the sack
  const sack = RGB(0x8B5E3C);
  ellipse(c, -70, -70, 40, 34, sack.cg());
  const sackPresents = [[-86, -98, 26], [-60, -104, 24], [-98, -78, 22], [-70, -86, 28]];
  for (let k = 0; k < 4; k++) {
    const q = sackPresents[k];
    drawPresent(c, q[0], q[1], q[2], k * 0.25 - 0.3, Pal.presentPapers[(k * 3 + 1) % 8], k % 2 === 0 ? Pal.gold : Pal.silver, k % 4, t, k + 3);
  }
  // sleigh body
  const p = new Path2D();
  p.moveTo(-100, -80);
  p.bezierCurveTo(-108, -42, -98, -14, -72, -4);
  p.lineTo(68, -2);
  p.bezierCurveTo(104, -2, 126, -30, 118, -62);
  p.bezierCurveTo(116, -78, 98, -76, 96, -62);
  p.bezierCurveTo(94, -48, 86, -36, 70, -34);
  p.lineTo(-64, -34); p.lineTo(-82, -80); p.closePath();
  c.fillStyle = RGB(0xD62839).cg(); c.fill(p);
  c.save(); c.clip(p);
  vgrad(c, -110, -34, 240, 40, [[RGB(0xA4161A), 0], [RGB(0xD62839), 1]], 0.7);
  c.restore();
  c.strokeStyle = Pal.gold.cg(); c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(p);
  seg(c, -88, -22, 80, -20, 3.5, Pal.gold.cg());
  circle(c, 104, -58, 6, Pal.gold.lighter(0.3).cg());
  // Santa
  const t4 = Math.sin(t * 4);
  rrect(c, -36, -112, 50, 64, 18, RGB(0xE63946).cg());
  rrect(c, -36, -78, 50, 9, 3, RGB(0x23233F).cg()); rrect(c, -15, -80, 11, 13, 2, Pal.gold.cg());
  rrect(c, -38, -52, 54, 10, 5, RGB(0xFFFFFF).cg());
  seg(c, 4, -100, 50, -64, 11, RGB(0xE63946).cg()); circle(c, 52, -62, 7, RGB(0xFFFFFF).cg());
  const hx = 8 + Math.cos(-0.95 + 0.5 * t4) * 36, hy = -102 + Math.sin(-0.95 + 0.5 * t4) * 36;
  seg(c, 6, -102, hx, hy, 11, RGB(0xE63946).cg()); circle(c, hx, hy, 7.5, RGB(0xFFFFFF).cg());
  circle(c, -9, -128, 17, RGB(0xFFD2B0).cg());
  circle(c, -2, -126, 4, RGB(0xFF9AA2).cg(0.9)); circle(c, -3, -134, 2.1, RGB(0x1B1530).cg()); circle(c, 7, -134, 2.1, RGB(0x1B1530).cg());
  circle(c, -3, -116, 16, RGB(0xFFFFFF).cg()); ellipse(c, -3, -108, 14, 12, RGB(0xFFFFFF).cg()); ellipse(c, -3, -123, 12, 5, RGB(0xF4F4FF).cg());
  circle(c, -3, -126, 4.2, RGB(0xFFB3A7).cg());
  poly(c, [-29, -138, 14, -140, -14, -176, -48, -150 + t4 * 3], RGB(0xE63946).cg());
  ellipse(c, -8, -139, 24, 7.5, RGB(0xFFFFFF).cg());
  circle(c, -48, -150 + t4 * 3, 7.5, RGB(0xFFFFFF).cg());
  c.restore();
}

// ---- Magic dust

const DUST_COLS = [RGB(0xFFE066), RGB(0xFFFFFF), RGB(0xFF9AD5), RGB(0x9AE6FF)];

/** origin(t) -> {x, y} | null; cam(t) -> camera position */
function drawMagicDust(c, t, origin, cam) {
  const life = 1.7;
  const camNow = cam(t);
  for (let k = 0; k < 46; k++) {
    const age = life * k / 46 + (t * 0.31) % (life / 46);
    const te = t - age;
    const o = origin(te);
    if (!o) continue;
    const u = age / life;
    const q = Math.trunc(te * 10);
    const jx = hashF(k, q) - 0.5, jy = hashF(k + 99, q) - 0.5;
    const wx = o.x + cam(te) + jx * 26;
    const sx = wx - camNow;
    const sy = o.y + jy * 18 + u * u * 120;
    sparkle(c, sx, sy, (4 + 8 * hashF(k, 5)) * (1 - u * 0.6), DUST_COLS[k % 4], (1 - u) * 0.95);
  }
}
