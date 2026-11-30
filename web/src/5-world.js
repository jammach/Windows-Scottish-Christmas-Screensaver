// Port of Sources/ChristmasScene.swift: Geo, WorldBuilder, ChristmasScene.
// The order of every rng call matches the Swift exactly (including calls inside argument lists), so the same
// seeds give the same houses and trees in the same places as on the Mac.
'use strict';

// ---- World description. thing: {k:'house',h} {k:'tree',tr} {k:'sheep',s} {k:'snowman'} {k:'fence',l} {k:'wall',l}
//      {k:'hedge',l} {k:'gate'} {k:'lamp'} {k:'pond',w} {k:'barn'}

function Item(wx, ext, thing, seed, y = null, layer = 0) { return { wx, ext, thing, seed, y, layer }; }
function MidItem(mx, kind, s) { return { mx, kind, s }; }   // kind: {k:'house',h} | {k:'tree',tr} | {k:'church'}

// ---- Geography: where each biome sits along the flight (world x, foreground units)

const Geo = {
  b1: 3660, b2: 6360, b3: 9360, b4: 12060,     // town | country | forest | village | town
  C: 16800,                                    // length of one whole journey in world px (112 s at 150 px/s)
  origin: -560,                                // where each journey begins, relative to its start
  /** Position inside the current journey. */
  local(x) { return x - Math.floor((x - this.origin) / this.C) * this.C; },
  weights(wxIn) {
    const wx = this.local(wxIn);
    const e = 230;
    const s1 = smooth(this.b1 - e, this.b1 + e, wx), s2 = smooth(this.b2 - e, this.b2 + e, wx), s3 = smooth(this.b3 - e, this.b3 + e, wx), s4 = smooth(this.b4 - e, this.b4 + e, wx);
    return { town: (1 - s1) + s4, country: s1 * (1 - s2), forest: s2 * (1 - s3), village: s3 * (1 - s4) };
  },
  groundY(wx) {
    const w = this.weights(wx);
    const town = 1054 + 5 * Math.sin(wx / 40);
    const country = 872 + 64 * Math.sin(wx / 260) + 30 * Math.sin(wx / 97 + 1);
    const village = 912 + 34 * Math.sin(wx / 210 + 2) + 16 * Math.sin(wx / 83);
    return w.town * town + w.country * country + w.village * village + w.forest * 1200;
  },
};

// ---- World builder

const BUILD_WALLS = [RGB(0xC4553C), RGB(0xE9CF9A), RGB(0x8FB69B), RGB(0xA08FD0), RGB(0xF0A58A), RGB(0x7FA7D9), RGB(0xE8B84F)];
const BUILD_ROOFS = [RGB(0x5C62A8), RGB(0xB8503A), RGB(0x3F7F8C), RGB(0x7A4E9B), RGB(0x6B6FC4)];

class WorldBuilder {
  constructor(seed) { this.rng = new RNG(seed); this.items = []; this.mid = []; }

  chimneys(w, roofH, apex, count, wide) {
    const rng = this.rng;
    const out = [];
    const used = [];
    let aerialDone = false;
    for (let k = 0; k < count; k++) {
      let dx = 0;
      for (let j = 0; j < 8; j++) {
        dx = wide ? (k === 0 ? -1 : 1) * w * rng.r(0.3, 0.38) : rng.r(-w * 0.3, w * 0.3);
        if (used.every(u => Math.abs(u - dx) > 90)) break;
      }
      used.push(dx);
      const cw = wide ? rng.r(50, 62) : rng.r(38, 48);
      const roofAt = apex + Math.min(1, Math.abs(dx) / (w / 2 + 16)) * roofH;
      const aerial = !aerialDone && rng.chance(wide ? 0.4 : 0.5);
      if (aerial) aerialDone = true;
      const topY = roofAt - rng.r(88, 125);
      const pots = wide ? 2 + rng.i(2) : 1 + rng.i(3);
      const smoke = rng.chance(0.65);
      out.push(new Chimney(dx, cw, topY, pots, smoke, aerial));
    }
    return out;
  }

  terrace(x0, x1, lights, cottages) {
    const rng = this.rng;
    let x = x0;
    let lastEnd = x0;
    while (x < x1) {
      const cottage = rng.chance(cottages);
      const w = cottage ? rng.r(350, 420) : rng.r(250, 335);
      const eave = rng.r(715, 790), roofH = cottage ? rng.r(120, 150) : rng.r(95, 135);
      const wall = cottage ? RGB(0x9A9FC8) : rng.pick(BUILD_WALLS);
      const ch = this.chimneys(w, roofH, eave - roofH, cottage ? 2 : (rng.chance(0.35) ? 2 : 1), cottage);
      const roof = rng.pick(BUILD_ROOFS);
      const lt = rng.chance(lights);
      const attic = !cottage && rng.chance(0.55);
      const seed = rng.i(100000);
      const h = new House({ w, eaveY: eave, roofH, baseY: 1062, wall, roof, stone: cottage, chimneys: ch, lights: lt, attic, seed });
      this.items.push(Item(x + w / 2, w / 2 + 60, { k: 'house', h }, h.seed));
      lastEnd = x + w;
      x += w + rng.r(-8, 22);
    }
    return lastEnd;
  }

  village(x0, x1) {
    const rng = this.rng;
    let x = x0;
    while (x < x1) {
      const w = rng.r(340, 420);
      const wx = x + w / 2;
      const g = Geo.groundY(wx);
      const eave = g - rng.r(250, 290), roofH = rng.r(120, 150);
      const ch = this.chimneys(w, roofH, eave - roofH, 2, true);
      const wall = rng.pick([RGB(0x9A9FC8), RGB(0xA8A4C0), RGB(0x8E98B8)]);
      const roof = rng.pick([RGB(0x4A5090), RGB(0x58609C)]);
      const lt = rng.chance(0.7);
      const seed = rng.i(100000);
      const h = new House({ w, eaveY: eave, roofH, baseY: g + 26, wall, roof, stone: true, chimneys: ch, lights: lt, attic: false, seed });
      this.items.push(Item(wx, w / 2 + 60, { k: 'house', h }, h.seed));
      let gx = x + w + 20;
      const gapEnd = x + w + rng.r(80, 190);
      while (gx < gapEnd - 60) {
        const pick = rng.i(5);
        const gy = Geo.groundY(gx);
        if (pick === 0) this.items.push(Item(gx + 40, 80, { k: 'wall', l: 100 }, rng.i(9999)));
        else if (pick === 1) this.items.push(Item(gx + 40, 80, { k: 'fence', l: 120 }, rng.i(9999)));
        else if (pick === 2) {
          const tseed = rng.i(9999), dec = rng.chance(0.4);
          this.items.push(Item(gx + 30, 120, { k: 'tree', tr: Tree('spruce', gy - 300, 290, 190, tseed, dec, gy + 4) }, 1));
        }
        else if (pick === 3) this.items.push(Item(gx + 20, 60, { k: 'lamp' }, 1));
        else this.items.push(Item(gx + 30, 100, { k: 'sheep', s: 1 }, rng.i(99)));
        gx += rng.r(110, 160);
      }
      x = gapEnd;
    }
  }

  country(x0, x1) {
    const rng = this.rng;
    let x = x0;
    let n = 0;
    while (x < x1) {
      n += 1;
      const g = Geo.groundY(x);
      if (n % 3 !== 0 && g < 1000) {
        const wx = x + rng.r(20, 90);
        const kind = rng.pick(['spruce', 'spruce', 'oak', 'pine', 'rowan']);
        const topY = g - rng.r(200, 300), h = rng.r(190, 260), w = rng.r(150, 210), seed = rng.i(9999), dec = rng.chance(0.2);
        this.items.push(Item(wx, 120, { k: 'tree', tr: Tree(kind, topY, h, w, seed, dec, g + 4) }, 1));
      }
      switch (n % 9) {
        case 0: {
          const seed = rng.i(9999);
          this.items.push(Item(x, 200, { k: 'tree', tr: Tree('oak', g - 380, 330, 320, seed, false, g + 6) }, 1)); x += rng.r(230, 320);
          break;
        }
        case 1:
          this.items.push(Item(x + 60, 110, { k: 'hedge', l: 220 }, rng.i(9999))); x += 250;
          break;
        case 2: {
          const nS = 2 + rng.i(2);
          for (let k = 0; k < nS; k++) { const s = rng.r(0.9, 1.15); this.items.push(Item(x + k * 96, 80, { k: 'sheep', s }, rng.i(99))); }
          x += nS * 96 + 120;
          break;
        }
        case 3: {
          const w = rng.r(360, 420), eave = Geo.groundY(x + w / 2) - 260, rh = rng.r(120, 140);
          const ch = this.chimneys(w, rh, eave - rh, 2, true);
          const seed = rng.i(9999);
          const h = new House({ w, eaveY: eave, roofH: rh, baseY: Geo.groundY(x + w / 2) + 24, wall: RGB(0xE9CF9A), roof: RGB(0x5C62A8), stone: true, chimneys: ch, lights: true, attic: false, seed });
          this.items.push(Item(x + w / 2, w / 2 + 60, { k: 'house', h }, 1)); x += w + 40;
          break;
        }
        case 4:
          this.items.push(Item(x + 100, 180, { k: 'barn' }, 1)); x += 330;
          break;
        case 5:
          this.items.push(Item(x + 80, 140, { k: 'fence', l: 260 }, rng.i(9999))); x += 300;
          break;
        case 6:
          this.items.push(Item(x + 80, 140, { k: 'wall', l: 300 }, rng.i(9999)));
          this.items.push(Item(x + 420, 90, { k: 'gate' }, rng.i(9999))); x += 600;
          break;
        case 7:
          this.items.push(Item(x + 30, 150, { k: 'pond', w: 260 }, 1)); x += 250;
          break;
        default:
          if (n % 18 === 8) { this.items.push(Item(x + 20, 100, { k: 'snowman' }, 1)); x += 180; }
          else {
            const kind = rng.pick(['pine', 'spruce', 'oak']);
            const seed = rng.i(9999);
            this.items.push(Item(x, 160, { k: 'tree', tr: Tree(kind, g - 330, 300, 250, seed, false, g + 6) }, 1)); x += rng.r(180, 260);
          }
      }
    }
  }

  forest(x0, x1) {
    const rng = this.rng;
    let x = x0;
    const kinds = [['spruce', 0.27], ['pine', 0.15], ['oak', 0.16], ['birch', 0.14], ['beech', 0.10], ['holly', 0.06], ['rowan', 0.12]];
    while (x < x1) {
      let u = rng.u(), kind = 'spruce';
      for (const [k, p] of kinds) { if (u < p) { kind = k; break; } u -= p; }
      let h, w;
      switch (kind) {
        case 'spruce': h = rng.r(340, 420); w = rng.r(230, 290); break;
        case 'pine': h = rng.r(320, 380); w = rng.r(300, 340); break;
        case 'oak': h = rng.r(320, 380); w = rng.r(300, 350); break;
        case 'birch': h = rng.r(340, 400); w = rng.r(200, 240); break;
        case 'beech': h = rng.r(280, 330); w = rng.r(260, 300); break;
        case 'holly': h = rng.r(210, 250); w = rng.r(190, 220); break;
        default: h = rng.r(280, 330); w = rng.r(240, 280); break;   // rowan
      }
      const top = rng.r(560, 760) + (kind === 'holly' ? 120 : 0);
      const seed = rng.i(99999);
      const dec = kind === 'spruce' && rng.chance(0.2);
      this.items.push(Item(x, w * 0.6, { k: 'tree', tr: Tree(kind, top, h, w, seed, dec) }, 1));
      x += rng.r(120, 185);
    }
  }

  /** A low band of walls, hedges and fences along the very front, so open snow never looks empty. */
  foreground(x0, x1) {
    const rng = this.rng;
    let x = x0;
    while (x < x1) {
      const seed = rng.i(9999);
      switch (rng.i(5)) {
        case 0: case 1: this.items.push(Item(x + 160, 220, { k: 'wall', l: 300 }, seed, 1068, 1)); x += rng.r(360, 460); break;
        case 2: this.items.push(Item(x + 130, 200, { k: 'fence', l: 260 }, seed, 1062, 1)); x += rng.r(330, 420); break;
        case 3: this.items.push(Item(x + 120, 200, { k: 'hedge', l: 240 }, seed, 1074, 1)); x += rng.r(320, 420); break;
        default: x += rng.r(150, 260);
      }
    }
  }

  midRow(k) {
    const rng = this.rng, mid = this.mid;
    const off = k * Geo.C * 0.55;
    const first = mid.length;
    let mx = k === 0 ? -300 : 124;
    while (mx < 124 + Geo.C * 0.55) {
      const wxEq = (mx - 960) / 0.55 + 960;
      const w = Geo.weights(wxEq);
      // dominant biome; on a tie the first maximum wins (as Swift's max(by:) does)
      let dominant = 'town', best = w.town;
      for (const [name, v] of [['country', w.country], ['forest', w.forest], ['village', w.village]]) if (best < v) { dominant = name; best = v; }
      const s = 0.55;
      switch (dominant) {
        case 'town': case 'village':
          if (rng.chance(0.6)) {
            const hw = rng.r(190, 250), eave = -rng.r(120, 150), rh = rng.r(80, 105);
            const wall = dominant === 'town' ? rng.pick(BUILD_WALLS) : RGB(0x9A9FC8);
            const roof = rng.pick(BUILD_ROOFS);
            const chim = new Chimney(rng.r(-hw * 0.25, hw * 0.25), 36, eave - rh - 40, 1 + rng.i(2), true, rng.chance(0.4));
            const seed = rng.i(9999);
            const h = new House({ w: hw, eaveY: eave, roofH: rh, baseY: 0, wall, roof, stone: dominant === 'village', chimneys: [chim], lights: false, attic: false, seed });
            mid.push(MidItem(mx, { k: 'house', h }, s)); mx += hw * s + rng.r(10, 70);
          } else {
            const kind = rng.pick(['spruce', 'spruce', 'pine']);
            const topY = -rng.r(250, 330), seed = rng.i(999), dec = rng.chance(0.3);
            mid.push(MidItem(mx, { k: 'tree', tr: Tree(kind, topY, 230, 170, seed, dec, 0) }, s)); mx += rng.r(70, 130);
          }
          break;
        case 'country': {
          const kind = rng.pick(['oak', 'pine', 'spruce']);
          const topY = -rng.r(260, 340), seed = rng.i(999);
          mid.push(MidItem(mx, { k: 'tree', tr: Tree(kind, topY, 250, 230, seed, false, 0) }, s)); mx += rng.r(110, 210);
          break;
        }
        default: {
          const kind = rng.pick(['spruce', 'spruce', 'pine', 'birch', 'oak']);
          const topY = -rng.r(280, 380), seed = rng.i(999);
          mid.push(MidItem(mx, { k: 'tree', tr: Tree(kind, topY, 300, 220, seed, false, 0) }, s)); mx += rng.r(70, 120);
        }
      }
    }
    mid.push(MidItem((4900 - 960) * 0.55 + 960, { k: 'church' }, 0.5));
    mid.push(MidItem((10700 - 960) * 0.55 + 960, { k: 'church' }, 0.5));
    for (let i = first; i < mid.length; i++) mid[i].mx += off;
    mid.sort((a, b) => a.mx - b.mx);
  }
}

// ---- Scene

let _layerCanvas = null;   // scratch picture for the mid row (stands in for CGContext.beginTransparencyLayer)

class ChristmasScene {
  /** journeys: first (inclusive) and last (exclusive) journey index. Each journey is generated from its own seed. */
  constructor(from = 0, to = 3) {
    this.camSpeed = 150;
    this.duration = 90;
    const allItems = [], allMid = [];
    const vs = [];
    const tc = Geo.C / 150;
    for (let k = from; k < to; k++) {
      const o = k * Geo.C;
      const b = new WorldBuilder(20261125 + k * 7919);
      b.terrace(o - 560, o + Geo.b1 + 200, 0.4, 0.12);
      b.country(o + Geo.b1 + 260, o + Geo.b2 + 100);
      b.forest(o + Geo.b2 - 60, o + Geo.b3 + 120);
      b.village(o + Geo.b3 + 240, o + Geo.b4 + 150);
      const end = b.terrace(o + Geo.b4 + 230, o + 15900, 0.8, 0.18);
      // a snowy lane with a lamp between the last house of this journey and the first of the next
      const next = o + Geo.C - 560;
      if (next - end > 100) b.items.push(Item((end + next) / 2, 60, { k: 'lamp' }, 1));
      b.foreground(o + Geo.b1 + 260, o + Geo.b2 - 100);
      b.foreground(o + Geo.b3 + 260, o + Geo.b4 - 100);
      b.midRow(k);
      for (const it of b.items) allItems.push(it);
      for (const m of b.mid) allMid.push(m);
      for (const v of ChristmasScene.baseVisits) vs.push([v[0] + k * tc, v[1] + k * tc, v[2] + k * tc, v[3] + k * tc]);
    }
    allItems.sort((a, b) => (a.layer - b.layer) || (a.wx - b.wx));
    allMid.sort((a, b) => a.mx - b.mx);
    this.items = allItems;
    this.mid = allMid;
    this.visits = vs;
    // schedule presents for every pot Santa can reach while he hovers
    const ds = [];
    const x0 = ChristmasScene.holdX - 60;
    for (const it of allItems) {
      if (it.thing.k !== 'house') continue;
      const h = it.thing.h;
      for (const ch of h.chimneys) {
        for (let i = 0; i < Math.min(ch.pots, 2); i++) {
          const wxPot = it.wx + ch.dx + ch.potDX(i);
          const tL = (wxPot - x0) / 150;
          const tD = tL - ChristmasScene.fall;
          for (const v of vs) {
            if (tD >= v[1] + 0.3 && tD <= v[2] - 0.2) {
              // everything about a present comes from where its chimney is, so it looks the same whichever window of the world builds it
              const pk = roundAway(wxPot);
              ds.push({ tDrop: tD, tLand: tL, wxPot, rimY: ch.rimY, size: 52 + 22 * hashF(pk, 11),
                paper: Pal.presentPapers[Math.trunc(hashF(pk, 12) * 8) % 8], ribbon: hashF(pk, 13) < 0.5 ? Pal.gold : Pal.silver,
                pattern: Math.trunc(hashF(pk, 14) * 4) % 4, seed: Math.trunc(hashF(pk, 15) * 999) });
            }
          }
        }
      }
    }
    this.drops = ds;
  }

  cam(t) { return this.camSpeed * t; }
  santaY(t) { return 238 + 14 * Math.sin(t * 1.3); }

  /** Sleigh centre and bank angle, if Santa is on screen. */
  santaPose(t, width) {
    for (const v of this.visits) {
      if (t >= v[0] && t <= v[3]) {
        const S = ChristmasScene.holdX;
        if (t < v[1]) {
          const u = (t - v[0]) / (v[1] - v[0]), e = 1 - Math.pow(1 - u, 3);
          return { x: lerp(-950, S, e), y: lerp(80, this.santaY(t), e), tilt: -0.12 * (1 - e) };
        } else if (t <= v[2]) {
          return { x: S, y: this.santaY(t), tilt: 0.02 * Math.sin(t * 1.3) };
        } else {
          const u = (t - v[2]) / (v[3] - v[2]), e = u * u;
          return { x: lerp(S, width + 1200, e), y: lerp(this.santaY(t), 40, e), tilt: -0.26 * e };
        }
      }
    }
    return null;
  }

  // ---- Drawing (the film composition: used by ?still=)

  draw(c, t, W, fadeInOut = true) {
    const H = 1080;
    const cm = this.cam(t);
    this.drawSky(c, t, cm, W);
    this.drawFarHills(c, t, cm, W);
    this.drawSnowfall(c, t, cm, W, 0);
    this.drawMidRow(c, t, cm, W);
    this.drawMidHillsFront(c, cm, W);
    // Santa, magic dust and falling presents sit between the distance and the rooftops
    this.drawSantaLayer(c, t, cm, W);
    this.drawSnowfall(c, t, cm, W, 1);
    this.drawFront(c, t, cm, W);
    this.drawPotBursts(c, t, cm);
    this.drawSnowfall(c, t, cm, W, 2);
    // vignette
    this.drawVignette(c, W);
    if (fadeInOut) {
      const fade = Math.max(1 - t / 1.4, 0, (t - (this.duration - 1.6)) / 1.6);
      if (fade > 0) { c.fillStyle = RGB(0x06071E).cg(clamp(fade)); c.fillRect(0, 0, W, H); }
    }
  }

  drawVignette(c, W) {
    const H = 1080;
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    g.addColorStop(0.55, RGB(0x05061F).cg(0)); g.addColorStop(1, RGB(0x05061F).cg(0.38));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  drawSky(c, t, cam, W) {
    vgrad(c, 0, 0, W, 1080, ChristmasScene.skyStops);
    // stars
    for (let i = 0; i < 170; i++) {
      const x = (hashF(i, 1) * (W + 200) - cam * 0.012) % (W + 200);
      const sx = x < 0 ? x + W + 200 : x;
      const y = hashF(i, 2) * 620;
      const tw = twinkle(t, hashF(i, 3) * 6.28, 0.8 + hashF(i, 4) * 1.8);
      const base = 0.35 + 0.65 * hashF(i, 5);
      circle(c, sx - 100, y, 0.9 + 1.6 * hashF(i, 6), RGB(0xFFFFFF).cg(base * (0.6 + 0.4 * (1 - tw))));
      if (i % 9 === 0) sparkle(c, sx - 100, y, 6 + 10 * tw, i % 2 === 0 ? RGB(0xFFF1B8) : RGB(0xCFE6FF), 0.4 + tw * 0.6);
    }
    // moon
    const mx = 1480 - cam * 0.004, my = 210;
    this.drawMoon(c, mx, my);
    // soft clouds
    for (let i = 0; i < 7; i++) {
      const cx = (hashF(i, 40) * (W + 700) - cam * 0.03 - t * (6 + 3 * hashF(i, 41))) % (W + 700);
      const sx = (cx < 0 ? cx + W + 700 : cx) - 350;
      const y = 120 + hashF(i, 42) * 330;
      c.save(); c.translate(sx, y); this.drawCloud(c, i); c.restore();
    }
  }

  drawMoon(c, mx, my) {
    glow(c, mx, my, 420, RGB(0xFFF1C8), 0.38);
    circle(c, mx, my, 78, RGB(0xFFF7DC).cg()); circle(c, mx - 22, my + 14, 17, RGB(0xF0E1B8).cg()); circle(c, mx + 26, my - 22, 11, RGB(0xF0E1B8).cg()); circle(c, mx + 14, my + 34, 8, RGB(0xF0E1B8).cg());
    circle(c, mx + 12, my - 8, 66, RGB(0xFFFFFF).cg(0.12));
  }

  // ---- Live-render pieces of the sky

  /** The unchanging sky: gradient, star dots and the moon. */
  drawSkyBase(c, W) {
    vgrad(c, 0, 0, W, 1080, ChristmasScene.skyStops);
    for (let i = 0; i < 170; i++) {
      const sx = hashF(i, 1) * (W + 200) - 100;
      const y = hashF(i, 2) * 620;
      circle(c, sx, y, 0.9 + 1.6 * hashF(i, 6), RGB(0xFFFFFF).cg((0.35 + 0.65 * hashF(i, 5)) * 0.85));
    }
    this.drawMoon(c, W * 0.77, 210);
  }

  /** The bigger stars that twinkle. */
  drawSkyTwinkles(c, t, W) {
    for (let i = 0; i < 170; i += 9) {
      const sx = hashF(i, 1) * (W + 200) - 100;
      const y = hashF(i, 2) * 620;
      const tw = twinkle(t, hashF(i, 3) * 6.28, 0.8 + hashF(i, 4) * 1.8);
      if (tw > 0.04) sparkle(c, sx, y, 6 + 10 * tw, i % 2 === 0 ? RGB(0xFFF1B8) : RGB(0xCFE6FF), 0.4 + tw * 0.6);
    }
  }

  /** Cloud i drawn around its own centre; returns the picture's bounds in design units relative to that centre. */
  static cloudBounds(i) {
    const s = 0.8 + hashF(i, 43) * 0.8;
    return { x: -175 * s, y: -52 * s, w: 350 * s, h: 104 * s };
  }
  drawCloud(c, i) {
    const s = 0.8 + hashF(i, 43) * 0.8;
    for (const [dx, dy, rx, ry] of [[-70, 8, 70, 24], [0, -6, 90, 32], [70, 6, 74, 26], [20, 16, 100, 22]]) {
      ellipse(c, dx * s, dy * s, rx * s, ry * s, RGB(0x7B62BC).cg(0.5));
      ellipse(c, dx * s, (dy - 8) * s, rx * s * 0.85, ry * s * 0.7, RGB(0xC98BD0).cg(0.28));
    }
  }
  /** Where cloud i sits (design units, centre) for a given time and camera. */
  cloudPosition(i, t, cam, W) {
    const cx = (hashF(i, 40) * (W + 700) - cam * 0.03 - t * (6 + 3 * hashF(i, 41))) % (W + 700);
    return { x: (cx < 0 ? cx + W + 700 : cx) - 350, y: 120 + hashF(i, 42) * 330 };
  }

  // ---- Hills, anchored by layer position u (so any tile of the world can be drawn on its own)

  /** How mountainous the far hills are at layer position u: Highlands in the Scottish stretch of every journey. */
  mountainWeight(u) {
    const lc = Geo.local((u - 960) / 0.08);
    return smooth(7600, 9000, lc) * (1 - smooth(12500, 13400, lc));
  }

  hillLine(c, u0, W, base, amp, mountainsFn, fill, top, seed) {
    function h(sx) {
      const wx = (sx + u0) + seed;
      const mountains = mountainsFn(sx + u0);
      const smoothH = 0.55 * Math.sin(wx / 330) + 0.3 * Math.sin(wx / 140 + 1.2) + 0.15 * Math.sin(wx / 61);
      const ridge = 1 - Math.abs(Math.sin(wx / 190) + 0.6 * Math.sin(wx / 83 + 1.3) + 0.3 * Math.sin(wx / 37)) / 1.9;
      return base - amp * (smoothH * (1 - mountains) + (ridge * 2.0 - 0.6) * mountains);
    }
    const xs = [], ys = [];
    for (let x = -10; x <= W + 10; x += 8) { xs.push(x); ys.push(h(x)); }
    c.save();
    c.beginPath(); c.moveTo(-10, 1100);
    for (let i = 0; i < xs.length; i++) c.lineTo(xs[i], ys[i]);
    c.lineTo(W + 10, 1100); c.closePath(); c.clip();
    vgrad(c, 0, base - amp * 2.4, W, amp * 2.4 + 400, fill);
    c.restore();
    c.strokeStyle = top.cg(0.9); c.lineWidth = 5; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(xs[0], ys[0]);
    for (let i = 1; i < xs.length; i++) c.lineTo(xs[i], ys[i]);
    c.stroke();
    return h;
  }

  drawFarHills(c, t, cam, W) { this.drawFarHillsTile(c, cam * 0.08, W); }

  drawFarHillsTile(c, u0, W) {
    const h = this.hillLine(c, u0, W, 660, 120, u => this.mountainWeight(u), [[RGB(0x8E86D4), 0], [RGB(0x6D63B9), 1]], RGB(0xE8E4FF), 0);
    // Highland castle glimmering on a far crag, once in every journey
    const k0 = Math.trunc(((u0 - 960) / 0.08 - Geo.origin) / Geo.C);
    for (let k = k0 - 1; k <= k0 + 1; k++) {
      const uc = 1760 + 0.08 * k * Geo.C;
      const mtn = this.mountainWeight(uc);
      const cx = uc - u0;
      if (mtn > 0.3 && cx > -200 && cx < W + 200) {
        const by = h(cx) + 6;
        rrect(c, cx - 46, by - 62, 92, 66, 2, RGB(0x4C4A9C).cg(mtn));
        for (const dx of [-44, 0, 44]) { rrect(c, cx + dx - 11, by - 98, 22, 40, 2, RGB(0x4C4A9C).cg(mtn)); poly(c, [cx + dx - 14, by - 98, cx + dx, by - 120, cx + dx + 14, by - 98], RGB(0x3A3880).cg(mtn)); }
        for (const dx of [-30, -8, 14, 34]) rrect(c, cx + dx - 3, by - 40, 6, 10, 1, Pal.window.cg(mtn));
      }
    }
  }

  drawMidHillsFront(c, cam, W) { this.drawMidHillsTile(c, cam * 0.22, W); }

  drawMidHillsTile(c, u0, W) {
    // low rolling hills with a far line of little trees and the odd lit cottage
    const h = this.hillLine(c, u0, W, 770, 52, () => 0, [[RGB(0xA9A3EA), 0], [RGB(0x7C74CE), 1]], RGB(0xF3F1FF), 400);
    let x = Math.floor((u0 - 40) / 34) * 34 - u0;
    while (x < W + 40) {
      const id = roundAway((x + u0) / 34);
      const w = Geo.weights((x + u0 - 960) / 0.22 + 960);
      const r = hashF(id, 77);
      if (r < 0.5 + 0.3 * w.forest) {
        drawFarTree(c, x + hashF(id, 78) * 18, h(x) + 8, 26 + 26 * hashF(id, 79), RGB(0x2D3C8C).cg(0.85), RGB(0xE9E8FF).cg(0.9));
      } else if (r > 0.93 && (w.village > 0.3 || w.town > 0.5)) {
        const by = h(x) + 6;
        rrect(c, x - 8, by - 14, 16, 14, 1, RGB(0x4A4A9A).cg());
        poly(c, [x - 11, by - 13, x, by - 24, x + 11, by - 13], RGB(0xE8E6FF).cg());
        rrect(c, x - 3, by - 10, 6, 7, 1, Pal.window.cg());
        glow(c, x, by - 7, 22, Pal.warm, 0.5);
      }
      x += 34;
    }
  }

  drawMidRow(c, t, cam, W) { this.drawMidRowTile(c, t, cam * 0.55, W); }

  drawMidRowTile(c, t, u0, W) {
    // everything is drawn on a scratch picture with the same transform, hazed where it was drawn, then put back
    const pw = c.canvas.width, ph = c.canvas.height;
    if (!_layerCanvas || _layerCanvas.width !== pw || _layerCanvas.height !== ph) _layerCanvas = new OffscreenCanvas(pw, ph);
    const lc = _layerCanvas.getContext('2d');
    const T = c.getTransform();
    lc.save();
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, pw, ph); lc.setTransform(T);
    const groundMid = 800;
    // a snowy ridge behind the row so its feet are hidden
    lc.beginPath(); lc.moveTo(-10, 1100);
    for (let x = -10; x <= W + 10; x += 10) lc.lineTo(x, groundMid + 6 * Math.sin((x + u0) / 120));
    lc.lineTo(W + 10, 1100); lc.closePath();
    lc.fillStyle = Pal.snowMid.cg(); lc.fill();
    for (const m of this.mid) {
      const sx = m.mx - u0;
      if (sx < -400 || sx > W + 400) continue;
      const gy = groundMid + 6 * Math.sin(m.mx / 120);
      lc.save(); lc.translate(sx, gy); lc.scale(m.s, m.s);
      switch (m.kind.k) {
        case 'house': drawHouse(lc, m.kind.h, 0, t); break;
        case 'tree': drawTree(lc, m.kind.tr, 0, t); break;
        case 'church': drawChurch(lc, 0, 0, t); break;
      }
      lc.restore();
    }
    // push the whole row towards the haze, but only where it was drawn
    lc.globalCompositeOperation = 'source-atop'; lc.fillStyle = Pal.haze.cg(0.42); lc.fillRect(0, 0, W, 1100); lc.globalCompositeOperation = 'source-over';
    lc.restore();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(_layerCanvas, 0, 0); c.restore();
  }

  drawSantaLayer(c, t, cam, W, halo = true) {
    const pose = this.santaPose(t, W);
    if (!pose) return;
    const S = ChristmasScene.santaScale;
    // dust trail follows the sleigh in the world (so it streams behind as the camera moves on)
    drawMagicDust(c, t, te => {
      const p = this.santaPose(te, W);
      return p ? { x: p.x - 70 * S, y: p.y - 10 } : null;
    }, tt => this.cam(tt));
    if (halo) glow(c, pose.x + 250, pose.y, 640, RGB(0xFFD9A0), 0.16);
    drawSantaTeam(c, pose.x, pose.y, pose.tilt, S, t);
    // presents in flight
    for (const d of this.drops) {
      if (!(t >= d.tDrop && t <= d.tLand + 0.3)) continue;
      const sx0 = ChristmasScene.holdX - 60;
      const y0 = this.santaY(d.tDrop) - 60 * S;
      let x, y, sc = 1, a;
      if (t < d.tLand) {
        const u = (t - d.tDrop) / ChristmasScene.fall;
        x = sx0 + 14 * Math.sin(u * 5) * (1 - u);
        y = lerp(y0, d.rimY - 20, Math.pow(u, 1.55));
        sc = 1 - 0.7 * smooth(0.8, 1.0, u);
        a = (t - d.tDrop) * 2.6 + d.seed;
      } else {
        const u = (t - d.tLand) / 0.3;
        x = d.wxPot - cam; y = d.rimY - 20 + 36 * u;
        sc = 0.3 * (1 - u); a = 0.4;
      }
      if (sc > 0.02) drawPresent(c, x, y, d.size * sc, a, d.paper, d.ribbon, d.pattern, t, d.seed);
    }
  }

  drawPotBursts(c, t, cam) {
    for (const d of this.drops) {
      if (!(t >= d.tLand && t <= d.tLand + 0.9)) continue;
      const u = (t - d.tLand) / 0.9;
      const x = d.wxPot - cam, y = d.rimY + 2;
      glow(c, x, y, 90 * (1 - u * 0.4), RGB(0xFFD25E), 0.9 * (1 - u));
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * 6.283 + d.seed;
        const r = 10 + u * 60 * (0.6 + hashF(d.seed, k));
        sparkle(c, x + Math.cos(a) * r, y - u * 30 + Math.sin(a) * r * 0.7, (5 + 8 * hashF(d.seed, k + 20)) * (1 - u), k % 3 === 0 ? Pal.snow : RGB(0xFFD25E), 1 - u);
      }
    }
  }

  drawFront(c, t, cam, W) {
    // forest canopy mass and ground
    this.drawGround(c, t, cam, W);
    for (const it of this.items) {
      const sx = it.wx - cam;
      if (sx + it.ext < -80 || sx - it.ext > W + 80) continue;
      const g = (it.y !== null ? it.y : (Geo.groundY(it.wx) + 6)) - 6;
      c.save();
      if (it.layer === 1) { c.translate(sx, g + 6); c.scale(1.25, 1.25); c.translate(-sx, -(g + 6)); }
      const th = it.thing;
      switch (th.k) {
        case 'house': drawHouse(c, th.h, sx, t); break;
        case 'tree': drawTree(c, th.tr, sx, t); break;
        case 'sheep': if (Bake.current === null) drawSheep(c, sx, g + 8, th.s, t, it.seed); break;
        case 'snowman': if (Bake.current === null) drawSnowman(c, sx, g + 6, 1.0, t); break;
        case 'fence': drawFence(c, sx - th.l / 2, g + 6, th.l, t, it.seed); break;
        case 'wall': drawWall(c, sx - th.l / 2, g + 6, th.l, t, it.seed); break;
        case 'hedge': drawHedge(c, sx - th.l / 2, g + 8, th.l, t, it.seed); break;
        case 'gate': drawGate(c, sx - 55, g + 6, t, it.seed); break;
        case 'lamp': drawLamp(c, sx, g + 6, t); break;
        case 'pond': drawPond(c, sx, g + 16, th.w, t); break;
        case 'barn': drawBarn(c, sx, g + 10, t); break;
      }
      c.restore();
    }
  }

  /** Sheep and the snowman move a little (grazing, a fluttering scarf), so they are drawn live rather than cached. */
  drawFrontDynamic(c, t, cam, W) {
    for (const it of this.items) {
      const sx = it.wx - cam;
      if (sx + it.ext < -80 || sx - it.ext > W + 80) continue;
      const g = (it.y !== null ? it.y : (Geo.groundY(it.wx) + 6)) - 6;
      const th = it.thing;
      if (th.k === 'sheep') drawSheep(c, sx, g + 8, th.s, t, it.seed);
      else if (th.k === 'snowman') drawSnowman(c, sx, g + 6, 1.0, t);
    }
  }

  drawGround(c, t, cam, W) {
    // forest canopy mass (so the tree tops float on a dark sea of branches)
    const fx = [], fy = [];
    let anyForest = false;
    let x = -20;
    while (x <= W + 20) {
      const wx = cam + x;
      const wf = Geo.weights(wx).forest;
      if (wf > 0.01) anyForest = true;
      fx.push(x); fy.push(lerp(1200, 790 + 22 * Math.sin(wx / 70), wf));
      x += 12;
    }
    if (anyForest) {
      c.save();
      c.beginPath(); c.moveTo(-20, 1100);
      for (let i = 0; i < fx.length; i++) c.lineTo(fx[i], fy[i]);
      c.lineTo(W + 20, 1100); c.closePath(); c.clip();
      vgrad(c, 0, 700, W, 400, [[RGB(0x174F4C), 0], [RGB(0x1F6A5A), 0.5], [RGB(0x2A8068), 1]]);
      c.restore();
      const rows = [[-70, 150, RGB(0x174F4C), 40], [10, 125, RGB(0x1F6A5A), 36], [100, 115, RGB(0x2A8068), 34], [190, 110, RGB(0x33917A), 32]];
      for (let ri = 0; ri < rows.length; ri++) {
        const row = rows[ri];
        let px = -40 + ri * 13;
        while (px < W + 40) {
          const id = roundAway((px + cam) / row[3]) + ri * 7919;
          const idx = Math.min(fx.length - 1, Math.max(0, Math.trunc((px + 20) / 12)));
          const wf = Geo.weights(cam + px).forest;
          if (wf > 0.2) {
            const tipH = row[1] * (0.7 + 0.6 * hashF(id, 3)) * wf;
            const base = fy[idx] + row[0] + tipH * 0.5;
            const col = row[2].mix(RGB(0x0F3B3A), hashF(id, 4) * 0.5);
            const hw = tipH * 0.34;
            poly(c, [px, base - tipH, px + hw, base, px - hw, base], col.cg());
            poly(c, [px, base - tipH, px - hw * 0.45, base - tipH * 0.5, px - hw, base], RGB(0x0A2F34).cg(0.35));
            snowMounds(c, px, base - tipH + 6, px + hw * 0.7, base - tipH * 0.45, 5, id, false);
            snowMounds(c, px, base - tipH + 6, px - hw * 0.7, base - tipH * 0.45, 5, id + 1, false);
          }
          px += row[3];
        }
      }
    }
    // snowfield
    const px = [], py = [];
    let minY = 2000;
    x = -20;
    while (x <= W + 20) { const y = Geo.groundY(cam + x); minY = Math.min(minY, y); px.push(x); py.push(y); x += 12; }
    if (!(minY < 1090)) return;
    c.save();
    c.beginPath(); c.moveTo(-20, 1100);
    for (let i = 0; i < px.length; i++) c.lineTo(px[i], py[i]);
    c.lineTo(W + 20, 1100); c.closePath(); c.clip();
    vgrad(c, 0, Math.max(0, minY - 20), W, 1100 - Math.max(0, minY - 20), [[Pal.snow, 0], [Pal.snowMid, 0.18], [Pal.snowShade, 1]]);
    // soft drift bands
    for (let k = 1; k <= 3; k++) {
      c.strokeStyle = Pal.snow.cg(0.55); c.lineWidth = 10; c.lineCap = 'round';
      c.beginPath(); c.moveTo(px[0], py[0] + k * 26);
      for (let i = 0; i < px.length; i++) c.lineTo(px[i], py[i] + k * 26 + 8 * Math.sin((px[i] + cam) / (50 + k * 20)));
      c.stroke();
    }
    c.restore();
    c.strokeStyle = RGB(0xFFFFFF).cg(0.95); c.lineWidth = 6; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(px[0], py[0]);
    for (let i = 1; i < px.length; i++) c.lineTo(px[i], py[i]);
    c.stroke();
    glitter(c, cam - 20, cam + W + 20, wx => Geo.groundY(wx), 150, t, 40);
  }

  /** Falling snow in three depth layers. Flakes are soft-disc sprites; per-flake constants come from hashF once and are cached. */
  drawSnowfall(c, t, cam, W, layer) {
    let count, rmin, rmax, speed, par, alpha;
    switch (layer) {
      case 0: count = 230; rmin = 1.0; rmax = 1.9; speed = 45; par = 0.18; alpha = 0.7; break;
      case 1: count = 120; rmin = 1.8; rmax = 3.2; speed = 85; par = 0.6; alpha = 0.85; break;
      default: count = 44; rmin = 4.0; rmax = 8.0; speed = 150; par = 1.25; alpha = 0.8; break;
    }
    const tb = ChristmasScene.snowTable(layer, count, rmin, rmax, speed);
    const span = W + 300;
    const sp = snowSprite(layer === 2 ? 64 : 32);
    const k = sp.width / (sp.width - 1);
    c.save();
    c.imageSmoothingEnabled = true;
    for (let i = 0; i < count; i++) {
      const sway = Math.sin(t * tb.swRate[i] + tb.swPhase[i]) * tb.swAmp[i];
      let x = (tb.xSeed[i] * span - cam * par - t * tb.xDrift[i]) % span;
      if (x < 0) x += span;
      const y = (tb.ySeed[i] + t * tb.ySpd[i]) % 1200 - 60;
      const px = x - 150 + sway;
      const r = tb.r[i];
      c.globalAlpha = alpha * tb.aK[i];
      c.drawImage(sp, px - r * k, y - r * k, 2 * r * k, 2 * r * k);
      if (layer === 2) { c.globalAlpha = 0.18; c.drawImage(sp, px - r * 1.8 * k, y - r * 1.8 * k, 2 * r * 1.8 * k, 2 * r * 1.8 * k); }
    }
    c.restore();
  }

  static snowTable(layer, count, rmin, rmax, speed) {
    let tb = ChristmasScene._snow[layer];
    if (tb) return tb;
    tb = { r: new Float64Array(count), swRate: new Float64Array(count), swPhase: new Float64Array(count), swAmp: new Float64Array(count),
      xSeed: new Float64Array(count), xDrift: new Float64Array(count), ySeed: new Float64Array(count), ySpd: new Float64Array(count), aK: new Float64Array(count) };
    for (let i = 0; i < count; i++) {
      const seed = i + layer * 1000;
      tb.r[i] = rmin + (rmax - rmin) * hashF(seed, 1);
      tb.swRate[i] = 0.6 + hashF(seed, 2);
      tb.swPhase[i] = hashF(seed, 3) * 6.28;
      tb.swAmp[i] = 10 + 14 * hashF(seed, 4);
      tb.xSeed[i] = hashF(seed, 5);
      tb.xDrift[i] = 22 * hashF(seed, 9);
      tb.ySeed[i] = hashF(seed, 6) * 1200;
      tb.ySpd[i] = speed * (0.7 + 0.6 * hashF(seed, 7));
      tb.aK[i] = 0.6 + 0.4 * hashF(seed, 8);
    }
    ChristmasScene._snow[layer] = tb;
    return tb;
  }
}

ChristmasScene._snow = [];
ChristmasScene.skyStops = [[RGB(0x090D38), 0], [RGB(0x1B2874), 0.3], [RGB(0x4A3B98), 0.58], [RGB(0xB05AA2), 0.8], [RGB(0xF2A3A0), 1.0]];
ChristmasScene.cloudCount = 7;
// Santa's appearances in each journey: (enters, hovers from, hovers until, gone), in seconds from that journey's start.
ChristmasScene.baseVisits = [[1.0, 5.0, 17.0, 21.0], [52.0, 57.0, 68.0, 72.0], [73.0, 77.0, 86.0, 90.0]];
ChristmasScene.holdX = 620;
ChristmasScene.santaScale = 0.85;
ChristmasScene.fall = 1.25;

const _snowSprites = new Map();
/** A white soft disc, made once per size. */
function snowSprite(n) {
  let s = _snowSprites.get(n);
  if (!s) {
    const cv = new OffscreenCanvas(n, n), x = cv.getContext('2d');
    x.fillStyle = '#fff'; x.beginPath(); x.arc(n / 2, n / 2, n / 2 - 0.5, 0, TAU); x.fill();
    _snowSprites.set(n, cv); s = cv;
  }
  return s;
}
