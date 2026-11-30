// Sound, made entirely in code with the Web Audio API (no recordings, nothing to license, nothing added to the download).
// Every sound is scheduled from the scene's own clock, so it lines up with the picture. The same code plays live
// (AudioContext) and renders a whole journey to a .wav (OfflineAudioContext, see tools/audio-preview.mjs).
// "Silent Night" (Gruber, 1818) is in the public domain.
//
// Levels: 1 effects only (bells, landing chimes, robins) | 2 + winter wind ambience | 3 + Silent Night on a music box.
'use strict';

// ---- Silent Night. Note names are written pitch; the music box plays an octave above. Lengths are in quavers.
const SILENT_NIGHT = {
  quaver: 0.4,                 // a dotted crotchet at 50 bpm: three quavers per 1.2 s
  bars: [
    { chords: [['C']], notes: [['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3]] },                    // 1  Si-lent night
    { chords: [['C']], notes: [['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3]] },                    // 2  Ho-ly night
    { chords: [['G']], notes: [['D5', 2], ['D5', 1], ['B4', 3]] },                                   // 3  All is calm
    { chords: [['C']], notes: [['C5', 2], ['C5', 1], ['G4', 3]] },                                   // 4  All is bright
    { chords: [['F']], notes: [['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', 0.5], ['A4', 1]] },         // 5  Round yon vir-gin
    { chords: [['C']], notes: [['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3]] },                    // 6  Mo-ther and child
    { chords: [['F']], notes: [['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', 0.5], ['A4', 1]] },         // 7  Ho-ly in-fant so
    { chords: [['C']], notes: [['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3]] },                    // 8  ten-der and mild
    { chords: [['G']], notes: [['D5', 2], ['D5', 1], ['F5', 1.5], ['D5', 0.5], ['B4', 1]] },         // 9  Sleep in hea-ven-ly
    { chords: [['C']], notes: [['C5', 3], ['E5', 3]] },                                              // 10 peace
    { chords: [['C'], ['G']], notes: [['C5', 1.5], ['G4', 0.5], ['E4', 1], ['G4', 1.5], ['F4', 0.5], ['D4', 1]] }, // 11 Sleep in hea-ven-ly (C, then G for the second half)
    { chords: [['C']], notes: [['C4', 6]] },                                                         // 12 peace
  ],
  bass: { C: 130.81, G: 98.0, F: 87.31 },    // chord root, soft, at 25 % of the melody's volume
};

const NOTE_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function noteFreq(name) {
  const midi = 12 * (parseInt(name.slice(1), 10) + 1) + NOTE_SEMI[name[0]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** The whole verse as a flat list: {t (seconds from the start of the verse), f (Hz), bass}. */
function silentNightEvents() {
  const q = SILENT_NIGHT.quaver, out = [];
  let t = 0;
  for (const bar of SILENT_NIGHT.bars) {
    const barStart = t;
    bar.chords.forEach((c, i) => out.push({ t: barStart + i * 3 * q, f: SILENT_NIGHT.bass[c[0]], bass: true }));
    for (const [n, len] of bar.notes) { out.push({ t, f: noteFreq(n) * 2, bass: false, len: len * q }); t += len * q; }
  }
  out.total = t;
  return out;
}

const SN_START = 50;            // seconds into each 112 s journey, as the Scottish village comes into view
const JOURNEY_SECONDS = Geo.C / 150;
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];   // C major pentatonic, two octaves

class JourneyAudio {
  /**
   * ctx: AudioContext or OfflineAudioContext. opts: { level 1..3, volume 0..100, silentNight 0|1 (every journey | every other), W design width, scenes SceneCache }
   */
  constructor(ctx, opts) {
    this.ctx = ctx;
    this.level = opts.level || 1;
    this.volume = opts.volume == null ? 40 : opts.volume;
    this.everyOther = opts.silentNight == null ? true : !!opts.silentNight;
    this.W = opts.W || 1920;
    this.scenes = opts.scenes || new SceneCache();
    this.offset = 0;                       // context time = scene time + offset
    this.verse = silentNightEvents();
    this.robins = new Map(); this.creaks = new Map();
    this.duck = 1; this.lastWind = -1;
    this.buildGraph();
  }

  // ---- graph: effects / music -> (dry + 25 % reverb) -> master -> compressor -> out;  wind -> master (no reverb)
  buildGraph() {
    const c = this.ctx, sr = c.sampleRate;
    this.master = c.createGain(); this.master.gain.value = 0;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 18; this.comp.ratio.value = 6; this.comp.attack.value = 0.005; this.comp.release.value = 0.25;
    this.makeup = c.createGain(); this.makeup.gain.value = 1.8;      // the mix is gentle: bring it up after the compressor (peaks stay below -1 dBFS)
    this.master.connect(this.comp); this.comp.connect(this.makeup); this.makeup.connect(c.destination);

    this.dry = c.createGain(); this.dry.gain.value = 1; this.dry.connect(this.master);
    this.conv = c.createConvolver(); this.conv.buffer = this.impulse(2.5);
    this.wet = c.createGain(); this.wet.gain.value = 0.25; this.conv.connect(this.wet); this.wet.connect(this.master);
    this.fx = c.createGain(); this.fx.gain.value = 0.9; this.fx.connect(this.dry); this.fx.connect(this.conv);
    this.music = c.createGain(); this.music.gain.value = 1; this.music.connect(this.dry); this.music.connect(this.conv);

    // wind: two layers of filtered noise, about 18 dB below the effects
    this.wind = c.createGain(); this.wind.gain.value = 0.126; this.wind.connect(this.master);
    this.windLP = c.createBiquadFilter(); this.windLP.type = 'lowpass'; this.windLP.frequency.value = 3000; this.windLP.connect(this.wind);
    const noise = this.noiseBuffer(6);
    const mk = () => { const s = c.createBufferSource(); s.buffer = noise; s.loop = true; return s; };
    this.rumbleSrc = mk(); this.whistleSrc = mk();
    this.rumbleF = c.createBiquadFilter(); this.rumbleF.type = 'lowpass'; this.rumbleF.frequency.value = 250;
    this.rumbleG = c.createGain(); this.rumbleG.gain.value = 0;
    this.whistleF = c.createBiquadFilter(); this.whistleF.type = 'bandpass'; this.whistleF.frequency.value = 1100; this.whistleF.Q.value = 5;
    this.whistleG = c.createGain(); this.whistleG.gain.value = 0;
    this.rumbleSrc.connect(this.rumbleF); this.rumbleF.connect(this.rumbleG); this.rumbleG.connect(this.windLP);
    this.whistleSrc.connect(this.whistleF); this.whistleF.connect(this.whistleG); this.whistleG.connect(this.windLP);
    if (this.level >= 2) { this.rumbleSrc.start(0, 0); this.whistleSrc.start(0, 2.7); }
    this.noiseOnce = this.noiseBuffer(1);
  }

  /** 2.5 s of decaying stereo noise: the shared reverb. */
  impulse(seconds) {
    const c = this.ctx, len = Math.floor(seconds * c.sampleRate), b = c.createBuffer(2, len, c.sampleRate);
    let s = 12345;
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = ((s / 2147483648) - 1) * Math.pow(1 - i / len, 3.2); }
    }
    return b;
  }
  noiseBuffer(seconds) {
    const c = this.ctx, len = Math.floor(seconds * c.sampleRate), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    let s = 987654321;
    for (let i = 0; i < len; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 2147483648) - 1; }
    return b;
  }

  when(t) { return t + this.offset; }
  pan(x) { const p = this.ctx.createStereoPanner(); p.pan.value = clamp(x, -0.8, 0.8); return p; }

  // ---- everything is scheduled in scene time, a short window at a time
  scheduleStep(t0, t1) {
    this.scheduleBells(t0, t1);
    this.scheduleLandings(t0, t1);
    this.scheduleRobins(t0, t1);
    if (this.level >= 2) { this.scheduleCreaks(t0, t1); this.updateWind(t1); }
    if (this.level >= 3) this.scheduleMusic(t0, t1);
    this.updateDuck(t0);
  }

  /** Sleigh bells: follow santaPose(); one jingle cluster per reindeer stride (their legs run on t * 9). */
  scheduleBells(t0, t1) {
    const scene = this.scenes.forTime(t0), c = this.ctx, step = Math.PI * 2 / 9;
    for (let n = Math.ceil(t0 / step); n * step < t1; n++) {
      const t = n * step;
      const pose = scene.santaPose(t, this.W);
      if (!pose) continue;
      let g = 1, pitch = 1;
      for (const v of scene.visits) {
        if (t < v[0] || t > v[3]) continue;
        if (t < v[1]) { const u = (t - v[0]) / (v[1] - v[0]); g = 0.15 + 0.85 * smooth(0, 1, u); }
        else if (t > v[2]) { const u = (t - v[2]) / (v[3] - v[2]); g = 1 - smooth(0, 1, u); pitch = 1 + 0.12 * u; }
      }
      if (g < 0.02) continue;
      const out = this.pan(pose.x / this.W * 2 - 1); out.connect(this.fx);
      const bursts = 3 + Math.floor(hashF(n, 5) * 3);
      for (let i = 0; i < bursts; i++) {
        const bt = this.when(t) + i * 0.05 + hashF(n, 7 + i) * 0.03;      // jittered, so it never sounds mechanical
        const amp = 0.05 * g * (0.6 + 0.4 * hashF(n, 20 + i));
        const decay = 0.08 + 0.07 * hashF(n, 30 + i);
        [2400, 3100, 4700, 6200].forEach((f, j) => {
          const o = c.createOscillator(), e = c.createGain();
          o.frequency.value = f * pitch * (0.985 + 0.03 * hashF(n * 7 + i, 40 + j));
          e.gain.setValueAtTime(0.0001, bt); e.gain.linearRampToValueAtTime(amp / (1 + j * 0.5), bt + 0.003); e.gain.exponentialRampToValueAtTime(0.0001, bt + decay * (1 - j * 0.1));
          o.connect(e); e.connect(out); o.start(bt); o.stop(bt + decay + 0.02);
        });
        const ns = c.createBufferSource(), bp = c.createBiquadFilter(), ne = c.createGain();
        ns.buffer = this.noiseOnce; bp.type = 'bandpass'; bp.frequency.value = 3500 * pitch; bp.Q.value = 2;
        ne.gain.setValueAtTime(amp * 0.6, bt); ne.gain.exponentialRampToValueAtTime(0.0001, bt + 0.04);
        ns.connect(bp); bp.connect(ne); ne.connect(out); ns.start(bt, hashF(n, 50 + i) * 0.5); ns.stop(bt + 0.05);
      }
    }
  }

  /** Present landing: a soft low "whoomph", then a rising three-note chime, panned to the chimney. */
  scheduleLandings(t0, t1) {
    const scene = this.scenes.forTime(t0), c = this.ctx;
    for (const d of scene.drops) {
      if (!(d.tLand >= t0 && d.tLand < t1)) continue;
      const bt = this.when(d.tLand);
      const out = this.pan((d.wxPot - 150 * d.tLand) / this.W * 2 - 1); out.connect(this.fx);
      const ns = c.createBufferSource(), lp = c.createBiquadFilter(), ne = c.createGain();
      ns.buffer = this.noiseOnce; lp.type = 'lowpass';
      lp.frequency.setValueAtTime(400, bt); lp.frequency.exponentialRampToValueAtTime(120, bt + 0.3);
      ne.gain.setValueAtTime(0.0001, bt); ne.gain.linearRampToValueAtTime(0.5, bt + 0.01); ne.gain.exponentialRampToValueAtTime(0.0001, bt + 0.35);
      ns.connect(lp); lp.connect(ne); ne.connect(out); ns.start(bt); ns.stop(bt + 0.4);
      const i0 = Math.floor(hashF(d.seed, 21) * 6);                      // each chimney has its own three notes
      for (let k = 0; k < 3; k++) {
        const f = PENTATONIC[i0 + k], nt = bt + 0.05 + k * 0.11;
        [[f, 0.12], [f * 2.76, 0.025]].forEach(([ff, a]) => {
          const o = c.createOscillator(), e = c.createGain();
          o.frequency.value = ff;
          e.gain.setValueAtTime(0.0001, nt); e.gain.linearRampToValueAtTime(a, nt + 0.005); e.gain.exponentialRampToValueAtTime(0.0001, nt + 0.9);
          o.connect(e); e.connect(out); o.start(nt); o.stop(nt + 0.95);
        });
      }
    }
  }

  /** Per-journey event times, seeded so the same journey always sounds the same. */
  eventTimes(map, k, seed, lo, hi) {
    let a = map.get(k);
    if (!a) {
      const rng = new RNG(seed + k * 31), start = k * JOURNEY_SECONDS;
      a = []; let t = start + rng.r(lo, hi);
      while (t < start + JOURNEY_SECONDS) { a.push({ t, h: rng.u(), h2: rng.u() }); t += rng.r(lo, hi); }
      map.set(k, a);
    }
    return a;
  }
  weightsAt(t) { return Geo.weights(150 * t + 960); }   // the biome under the middle of the screen

  /** Robin: occasional two- or three-note chirps over the countryside and the village. */
  scheduleRobins(t0, t1) {
    const c = this.ctx;
    for (const k of new Set([Math.floor(t0 / JOURNEY_SECONDS), Math.floor(t1 / JOURNEY_SECONDS)])) {
      for (const e of this.eventTimes(this.robins, k, 900, 8, 20)) {
        if (!(e.t >= t0 && e.t < t1)) continue;
        const w = this.weightsAt(e.t);
        if (w.country + w.village <= 0.5) continue;
        const out = this.pan(e.h2 * 2 - 1); out.connect(this.fx);
        const notes = 2 + (e.h < 0.5 ? 0 : 1);
        for (let i = 0; i < notes; i++) {
          const bt = this.when(e.t) + i * 0.13, f0 = 3000 + 1500 * hashF(Math.round(e.t * 10), i), f1 = f0 * (1.3 + 0.3 * hashF(Math.round(e.t * 10), i + 9));
          const o = c.createOscillator(), g = c.createGain();
          o.frequency.setValueAtTime(f0, bt); o.frequency.exponentialRampToValueAtTime(f1, bt + 0.07);
          g.gain.setValueAtTime(0.0001, bt); g.gain.linearRampToValueAtTime(0.05, bt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, bt + 0.09);
          o.connect(g); g.connect(out); o.start(bt); o.stop(bt + 0.1);
        }
      }
    }
  }

  /** A faint creak of branches now and then in the forest. */
  scheduleCreaks(t0, t1) {
    const c = this.ctx;
    for (const k of new Set([Math.floor(t0 / JOURNEY_SECONDS), Math.floor(t1 / JOURNEY_SECONDS)])) {
      for (const e of this.eventTimes(this.creaks, k, 1300, 6, 14)) {
        if (!(e.t >= t0 && e.t < t1)) continue;
        if (this.weightsAt(e.t).forest <= 0.5) continue;
        const bt = this.when(e.t), o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(), out = this.pan(e.h2 * 2 - 1);
        o.type = 'sawtooth'; o.frequency.setValueAtTime(70 + 30 * e.h, bt); o.frequency.exponentialRampToValueAtTime(48 + 20 * e.h, bt + 0.5);
        bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 7;
        g.gain.setValueAtTime(0.0001, bt); g.gain.linearRampToValueAtTime(0.03, bt + 0.15); g.gain.linearRampToValueAtTime(0.0001, bt + 0.55);
        o.connect(bp); bp.connect(g); g.connect(out); out.connect(this.fx); o.start(bt); o.stop(bt + 0.6);
      }
    }
  }

  /** Gusts: seeded, smooth, only really audible over open countryside (swells of 4-8 s). */
  gust(t) {
    const k = Math.floor(t / JOURNEY_SECONDS), p1 = hashF(k, 61) * 6.283, p2 = hashF(k, 62) * 6.283;
    const g = Math.sin(t * 0.37 + p1) * Math.sin(t * 0.23 + p2);
    return Math.pow(Math.max(0, g), 1.5) * 1.6;
  }

  nightActive(t) {
    const k = Math.floor(t / JOURNEY_SECONDS);
    if (this.level < 3 || (this.everyOther && k % 2 !== 0)) return false;
    const s = k * JOURNEY_SECONDS + SN_START;
    return t >= s && t < s + this.verse.total + 1.5;
  }

  /** The wind follows the biome under the middle of the screen, crossfading over about 3 s (the weights do that themselves). */
  updateWind(t) {
    if (t - this.lastWind < 0.25) return;
    this.lastWind = t;
    const w = this.weightsAt(t), at = this.when(t), g = this.gust(t) * w.country;
    const mix = (a, b, c2, d) => w.country * a + w.forest * b + w.village * c2 + w.town * d;
    const duck = this.nightActive(t) ? 0.5 : 1;                         // 6 dB lower while Silent Night plays
    const rumble = mix(0.9, 0.5, 0.25, 0.12) * (1 + 1.2 * g) * duck;
    const whistle = mix(0.6, 0.15, 0.08, 0.04) * (1 + 2.0 * g) * duck;
    const lp = Math.exp(w.country * Math.log(6000) + w.forest * Math.log(600) + w.village * Math.log(2500) + w.town * Math.log(1200));
    const wf = 1100 + 300 * Math.sin(t * 0.21 + 1.3) + 400 * g;
    const set = (p, v) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, 0.2); };
    set(this.rumbleG.gain, rumble * 0.6); set(this.whistleG.gain, whistle * 0.5);
    set(this.windLP.frequency, lp); set(this.whistleF.frequency, wf);
  }

  /** Silent Night on a music box: sine plus quieter partials at x2 and x5.4, soft attack, about 1.6 s decay, slightly detuned, through the reverb. */
  scheduleMusic(t0, t1) {
    const k = Math.floor(t0 / JOURNEY_SECONDS);
    if (this.everyOther && k % 2 !== 0) return;
    const start = k * JOURNEY_SECONDS + SN_START, c = this.ctx;
    for (const e of this.verse) {
      const t = start + e.t;
      if (!(t >= t0 && t < t1)) continue;
      const bt = this.when(t), det = Math.pow(2, (hashF(k * 1000 + Math.round(e.t * 10), 3) - 0.5) * 6 / 1200);   // +-3 cents
      const amp = e.bass ? 0.25 * 0.16 : 0.16;
      [[1, 1], [2, 0.35], [5.4, 0.12]].forEach(([m, a]) => {
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = e.f * det * m;
        const dec = e.bass ? 2.2 : 1.6;
        g.gain.setValueAtTime(0.0001, bt); g.gain.linearRampToValueAtTime(amp * a, bt + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, bt + dec / (1 + (m > 1 ? (m - 1) * 0.15 : 0)));
        o.connect(g); g.connect(this.music); o.start(bt); o.stop(bt + dec + 0.05);
      });
    }
  }

  /** The music drops by 30 % while the sleigh bells play. */
  updateDuck(t) {
    if (this.level < 3) return;
    const scene = this.scenes.forTime(t), d = scene.santaPose(t, this.W) ? 0.7 : 1;
    if (d === this.duck) return;
    this.duck = d;
    const at = this.when(t); this.music.gain.cancelScheduledValues(at); this.music.gain.setTargetAtTime(d, at, 0.4);
  }

  // ---- live playback
  /**
   * getTime(): the current scene time in seconds. Fades the master volume up over 2 s, beginning `delay` seconds from now.
   * A look-ahead scheduler runs every 50 ms and schedules the next 250 ms of events; it never runs inside requestAnimationFrame.
   */
  start(getTime, delay = 1) {
    const c = this.ctx;
    if (c.state === 'suspended') c.resume();
    const sync = () => { this.offset = c.currentTime - getTime(); };
    sync(); this.syncedAt = performance.now();
    const now = c.currentTime + delay;
    this.master.gain.cancelScheduledValues(0); this.master.gain.setValueAtTime(0, now); this.master.gain.linearRampToValueAtTime(this.volume / 100, now + 2);
    this.until = getTime();
    this.timer = setInterval(() => {
      if (performance.now() - this.syncedAt > 60000) { sync(); this.syncedAt = performance.now(); }   // the scene-to-audio clock mapping is redone every minute
      const t1 = getTime() + 0.25;
      if (t1 > this.until) { this.scheduleStep(this.until, t1); this.until = t1; }
    }, 50);
  }

  /** Sound must not carry on after the picture has gone, or cut off with a click. */
  fadeOut(ms) {
    clearInterval(this.timer);
    const c = this.ctx, now = c.currentTime;
    this.master.gain.cancelScheduledValues(now); this.master.gain.setValueAtTime(this.master.gain.value, now); this.master.gain.linearRampToValueAtTime(0, now + ms / 1000);
    setTimeout(() => { try { c.close(); } catch (e) { /* already closed */ } }, ms + 100);
  }
}

// ---- offline rendering (tools/audio-preview.mjs): one whole journey of sound to a 16-bit stereo WAV

async function renderJourneyWav(opts = {}) {
  const sr = opts.sampleRate || 44100, t0 = opts.start || 0, dur = opts.seconds || JOURNEY_SECONDS;
  const ctx = new OfflineAudioContext(2, Math.floor(sr * dur), sr);
  const a = new JourneyAudio(ctx, { level: opts.level || 3, volume: opts.volume == null ? 100 : opts.volume, silentNight: opts.silentNight == null ? 0 : opts.silentNight, W: 1920 });
  a.offset = -t0;
  a.master.gain.setValueAtTime(0, 0); a.master.gain.linearRampToValueAtTime(a.volume / 100, 0.05);
  for (let t = t0; t < t0 + dur; t += 0.25) a.scheduleStep(t, Math.min(t + 0.25, t0 + dur));
  const buf = await ctx.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true);
    out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true);
  }
  const bytes = new Uint8Array(out.buffer);
  let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
