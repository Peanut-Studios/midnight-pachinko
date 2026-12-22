// Every sound in the parlor, made with Web Audio at the moment it happens: no files, nothing to load or decode.
// Ball and nail ticks are tiny buffers built once in unlock(), because dozens can play in a second.
//   effects -> sfx  \
//   songs   -> song  +-> master (volume, mute) -> compressor -> soft clipper -> speakers
//   parlor  -> room /        effects and songs also feed a short tiled-room reverb
// renderOffline() draws the same graph into a buffer, so tools/audio_check.mjs can measure loudness.
const STORE = 'midnight-pachinko.audio';
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
let rnd = Math.random; // seeded while measuring

// ---------- buffers ----------
function buffer(ctx, sec, fn, ch = 1) { const n = Math.floor(ctx.sampleRate * sec); const b = ctx.createBuffer(ch, n, ctx.sampleRate); for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); const f = fn(c); for (let i = 0; i < n; i++) d[i] = f(i / ctx.sampleRate, i, n); } return b; }
// A steel ball on a brass nail: a few inharmonic partials that die in 30 to 60 ms, and a click in front.
const tick = (ctx, f, len) => buffer(ctx, len, () => { const p = [[1, 1], [1.47, 0.6], [2.31, 0.45], [3.9, 0.22]].map(([r, a]) => [2 * Math.PI * f * r * (0.99 + rnd() * 0.02), a, 26 + r * 34]); return (t) => { let y = 0; for (const [w, a, k] of p) y += Math.sin(w * t) * a * Math.exp(-t * k * (0.06 / len)); return (y * 0.4 + (rnd() * 2 - 1) * 0.5 * Math.exp(-t * 900)) * Math.min(1, t * 6000) * Math.min(1, (len - t) * 400); }; });
// A handful of balls dropping into a steel tray.
function clatter(ctx, len, balls, hz) { const hits = Array.from({ length: balls }, () => [rnd() ** 1.3 * (len - 0.09), hz * (0.7 + rnd() * 0.9), 0.35 + rnd() * 0.65]).sort((a, b) => a[0] - b[0]); return buffer(ctx, len, () => (t) => { let y = 0; for (const [at, f, a] of hits) { if (at > t) break; const u = t - at; if (u < 0.09) y += a * Math.exp(-u * 75) * (Math.sin(6.283 * f * u) + 0.5 * Math.sin(6.283 * f * 2.43 * u)); } return y * 0.3; }); }
function makeBuffers(ctx) {
  const pink = () => { let a = 0; let b = 0; let c = 0; return () => { const w = rnd() * 2 - 1; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527; return (a + b + c + w * 0.185) * 0.2; }; };
  // The far end of the hall: a wash of many balls. It loops, so its ends are faded into each other.
  const far = (c) => { const n = 260; const L = 4; const h = Array.from({ length: n }, () => [rnd() * L, 2200 + rnd() * 3600, rnd() * (c ? 0.8 : 1)]).sort((x, y) => x[0] - y[0]); let from = 0; return (t) => { let y = 0; while (from < n && t - h[from][0] > 0.05) from++; for (let i = from; i < n && h[i][0] <= t; i++) { const u = t - h[i][0]; y += h[i][2] * Math.exp(-u * 110) * Math.sin(6.283 * h[i][1] * u); } return y * 0.2 * Math.min(1, t * 30, (L - t) * 30); }; };
  return {
    white: buffer(ctx, 1.5, () => () => rnd() * 2 - 1), pink: buffer(ctx, 4, pink, 2), far: buffer(ctx, 4, far, 2),
    nails: [2650, 2980, 3350, 3760, 4210, 4700].map((f) => tick(ctx, f, 0.05)), rail: tick(ctx, 1750, 0.09), tray: [0, 1, 2].map((i) => clatter(ctx, 0.34, 9 + i * 2, 2300 + i * 260)), pour: clatter(ctx, 1.1, 60, 2300),
    room: buffer(ctx, 1.3, () => { let lp = 0; return (t) => { lp += (0.6 - 0.4 * (t / 1.3)) * (rnd() * 2 - 1 - lp); return t < 0.008 ? 0 : lp * Math.exp(-t * 4.6); }; }, 2),
  };
}
const CLIP = (() => { const c = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = (i / 2047) * 2 - 1; const a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.62 ? a : 0.62 + 0.3 * Math.tanh((a - 0.62) / 0.3)); } return c; })();
function buildGraph(ctx, buf) {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const clip = ctx.createWaveShaper(); clip.curve = CLIP; clip.connect(ctx.destination); const post = gain(0.7, clip);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 10; comp.ratio.value = 3.2; comp.attack.value = 0.002; comp.release.value = 0.16; comp.connect(post);
  const master = gain(1, comp); const conv = ctx.createConvolver(); conv.buffer = buf.room; conv.connect(gain(0.8, master)); const rev = gain(1, conv);
  return { ctx, buf, master, rev, sfx: gain(1, master), song: gain(1, master), room: gain(0, master) };
}

// ---------- instruments: each plays into a bus at time t ----------
class Voice {
  constructor(g, bus, t, level = 1, wet = 0.15) { this.g = g; this.c = g.ctx; this.t = t; this.out = this.c.createGain(); this.out.gain.value = level; this.out.connect(bus); if (wet) { const w = this.c.createGain(); w.gain.value = wet; this.out.connect(w); w.connect(g.rev); } }
  env(at, a, hold, d, v) { const e = this.c.createGain(); const s = this.t + at; e.gain.setValueAtTime(0.0001, s); e.gain.linearRampToValueAtTime(v, s + a); e.gain.setValueAtTime(v, s + a + hold); e.gain.exponentialRampToValueAtTime(0.0001, s + a + hold + d); e.connect(this.out); return e; }
  tone(f, at, { type = 'sine', a = 0.003, hold = 0, d = 0.2, v = 0.3, to = 0, glide = 0.1, cut = 0, vib = 0 } = {}) {
    const s = this.t + at; const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + glide);
    let dst = this.env(at, a, hold, d, v); if (cut) { const l = this.c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; l.connect(dst); dst = l; } o.connect(dst);
    if (vib) { const l = this.c.createOscillator(); l.frequency.value = 5.5; const q = this.c.createGain(); q.gain.value = f * vib; l.connect(q); q.connect(o.frequency); l.start(s); l.stop(s + a + hold + d + 0.02); }
    o.start(s); o.stop(s + a + hold + d + 0.02); return this;
  }
  noise(at, { a = 0.001, hold = 0, d = 0.1, v = 0.3, type = 'bandpass', f = 2000, to = 0, q = 1, pink = false } = {}) { const s = this.t + at; const n = this.c.createBufferSource(); n.buffer = pink ? this.g.buf.pink : this.g.buf.white; n.loop = true; const l = this.c.createBiquadFilter(); l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, s); if (to) l.frequency.exponentialRampToValueAtTime(to, s + a + hold + d); n.connect(l); l.connect(this.env(at, a, hold, d, v)); n.start(s, rnd()); n.stop(s + a + hold + d + 0.02); return this; }
  buf(b, at, { v = 1, rate = 1 } = {}) { const n = this.c.createBufferSource(); n.buffer = b; n.playbackRate.value = rate; const e = this.c.createGain(); e.gain.value = v; n.connect(e); e.connect(this.out); n.start(this.t + at); return this; }
  bell(m, at, { v = 0.22, d = 0.7 } = {}) { const f = mtof(m); this.tone(f, at, { v, d }); this.tone(f * 2.76, at, { v: v * 0.35, d: d * 0.4 }); return this.tone(f * 5.4, at, { v: v * 0.14, d: d * 0.16 }); }
  brass(m, at, len, v = 0.13) { const f = mtof(m); this.tone(f, at, { type: 'sawtooth', a: 0.012, hold: len * 0.6, d: len * 0.4, v, cut: Math.min(9000, 900 + f * 3.2), vib: len > 0.3 ? 0.004 : 0 }); return this.tone(f * 1.004, at, { type: 'square', a: 0.012, hold: len * 0.6, d: len * 0.4, v: v * 0.4, cut: 2600 }); }
  kick(at, v = 0.5) { return this.tone(130, at, { to: 45, glide: 0.09, d: 0.16, v }); }
  snare(at, v = 0.2) { this.noise(at, { f: 2600, q: 0.6, d: 0.09, v }); return this.tone(210, at, { d: 0.05, v: v * 0.6 }); }
}

const C5 = [72, 76, 79, 84]; const n = (o, ...ms) => ms.map((m) => m + o);
// name: [level, wet, length for measuring, (voice, opts) => ...]
const SOUNDS = {
  click: [1.3, 0.05, 0.3, (k) => k.tone(1250, 0, { type: 'triangle', to: 820, glide: 0.03, d: 0.05, v: 0.5 }).noise(0, { f: 3800, d: 0.012, v: 0.5 })],
  ratchet: [1.0, 0.03, 0.2, (k) => k.noise(0, { f: 3100, q: 5, d: 0.018, v: 1.5 }).tone(720, 0, { type: 'square', d: 0.014, v: 0.16 })],
  error: [0.6, 0.05, 0.4, (k) => k.tone(196, 0, { type: 'square', d: 0.09, v: 0.3, cut: 1400 }).tone(147, 0.09, { type: 'square', d: 0.14, v: 0.3, cut: 1400 })],
  shot: [0.85, 0.04, 0.3, (k, o) => { k.tone(150, 0, { to: 70, glide: 0.04, d: 0.06, v: 0.8 }).noise(0, { f: 1500, q: 1.4, d: 0.03, v: 0.8 }).buf(k.g.buf.rail, 0.004, { v: 0.4, rate: 0.9 + rnd() * 0.2 }); if (o.gold) k.bell(91, 0, { v: 0.3, d: 0.25 }); }],
  nail: [0.8, 0.08, 0.2, (k, o) => k.buf(k.g.buf.nails[Math.floor(rnd() * 6)], 0, { v: 0.35 + 0.65 * Math.min(1, (o.v || 70) / 90), rate: 0.94 + rnd() * 0.12 })],
  rail: [0.75, 0.06, 0.2, (k) => k.buf(k.g.buf.rail, 0, { v: 0.9, rate: 0.95 + rnd() * 0.1 })],
  pocket: [0.55, 0.2, 0.7, (k, o) => { const m = 79 + (o.step || 0); k.bell(m, 0, { v: 0.4, d: 0.3 }).bell(m + 5, 0.055, { v: 0.34, d: 0.36 }); }],
  tray: [1.0, 0.08, 0.5, (k) => k.buf(k.g.buf.tray[Math.floor(rnd() * 3)], 0, { v: 1, rate: 0.95 + rnd() * 0.12 })],
  pour: [0.8, 0.12, 1.3, (k) => k.buf(k.g.buf.pour, 0, { v: 0.9 })],
  tulip: [0.55, 0.2, 0.6, (k, o) => (o.open === false ? k.tone(620, 0, { type: 'triangle', to: 330, glide: 0.1, d: 0.12, v: 0.5 }) : k.tone(520, 0, { type: 'triangle', to: 1050, glide: 0.09, d: 0.14, v: 0.5 }).bell(88, 0.08, { v: 0.24, d: 0.3 }))],
  wings: [1.1, 0.12, 0.5, (k) => k.noise(0, { f: 700, to: 2400, q: 1.4, a: 0.03, d: 0.13, v: 0.9 }).tone(330, 0, { type: 'square', to: 495, glide: 0.06, d: 0.1, v: 0.2, cut: 2200 })],
  mill: [2.2, 0.05, 0.2, (k) => k.noise(0, { f: 1900, q: 6, d: 0.03, v: 1.3 })],
  gate: [0.8, 0.12, 0.6, (k, o) => { k.buf(k.g.buf.tray[Math.floor(rnd() * 3)], 0, { v: 0.6 }).bell(84 + [0, 2, 4, 7, 9, 12][(o.step || 0) % 6], 0, { v: 0.34, d: 0.22 }); }],
  spin: [0.45, 0.05, 0.5, (k) => { for (let i = 0; i < 5; i++) k.tone(480 + i * 60, i * 0.045, { type: 'square', d: 0.03, v: 0.3, cut: 2600 }); }],
  stop: [1.25, 0.08, 0.3, (k) => k.tone(300, 0, { type: 'square', to: 190, glide: 0.03, d: 0.06, v: 0.45, cut: 1800 }).noise(0, { f: 1200, d: 0.03, v: 0.4 })],
  reach: [0.55, 0.25, 1.4, (k) => { [76, 79, 83, 86].forEach((m, i) => k.brass(m, i * 0.075, 0.13, 0.22)); k.brass(88, 0.32, 0.6, 0.24).brass(83, 0.32, 0.6, 0.15).noise(0, { type: 'highpass', f: 5000, a: 0.35, d: 0.5, v: 0.13 }); }],
  miss: [0.38, 0.12, 0.6, (k) => k.tone(392, 0, { type: 'triangle', d: 0.13, v: 0.5 }).tone(311, 0.12, { type: 'triangle', to: 277, glide: 0.2, d: 0.25, v: 0.5 })],
  jackpot: [0.66, 0.3, 2.2, (k) => { [[72, 0, 0.12], [72, 0.13, 0.12], [72, 0.26, 0.12], [76, 0.39, 0.24], [72, 0.65, 0.12], [76, 0.78, 0.12], [79, 0.91, 0.85]].forEach(([m, t, l]) => k.brass(m, t, l, 0.24).brass(m - 5 + (m === 76 ? 1 : 0), t, l, 0.13)); k.kick(0).kick(0.39).kick(0.91, 0.7).noise(0.91, { type: 'highpass', f: 4500, d: 0.9, v: 0.25 }); for (let i = 0; i < 14; i++) k.bell(84 + C5[i % 4] - 72, 0.91 + i * 0.055, { v: 0.12, d: 0.22 }); }],
  chain: [0.66, 0.3, 1.8, (k, o) => { const up = Math.min(7, o.step || 0); n(up, 72, 76, 79, 84, 88).forEach((m, i) => k.brass(m, i * 0.08, i === 4 ? 0.8 : 0.1, 0.24).bell(m + 12, i * 0.08, { v: 0.12, d: 0.4 })); k.kick(0).kick(0.32, 0.7).noise(0.32, { type: 'highpass', f: 4500, d: 0.7, v: 0.22 }); }],
  round: [0.5, 0.2, 0.7, (k) => { [79, 84, 88].forEach((m, i) => k.bell(m, i * 0.06, { v: 0.3, d: 0.35 })); }],
  feverEnd: [0.5, 0.25, 1.3, (k) => { [84, 79, 76, 72].forEach((m, i) => k.bell(m, i * 0.12, { v: 0.32, d: 0.5 })); }],
  thunder: [0.8, 0.35, 1.6, (k) => { k.noise(0, { type: 'highpass', f: 2500, d: 0.12, v: 0.9 }).noise(0.02, { type: 'lowpass', f: 900, to: 90, a: 0.01, d: 1.1, v: 1.2, pink: true }).tone(90, 0, { to: 34, glide: 0.5, d: 0.7, v: 0.6 }); for (let i = 0; i < 5; i++) k.tone(1800 - i * 240, i * 0.03, { type: 'sawtooth', to: 240, glide: 0.05, d: 0.06, v: 0.2 }); }],
  duel: [0.55, 0.25, 1.1, (k) => { for (let i = 0; i < 6; i++) k.kick(i * 0.13, 0.5 + i * 0.06); k.brass(64, 0, 0.75, 0.2).brass(70, 0, 0.75, 0.16); }],
  buy: [0.55, 0.12, 0.5, (k) => k.noise(0, { f: 2600, q: 2, d: 0.02, v: 0.7 }).bell(84, 0.012, { v: 0.36, d: 0.16 }).bell(91, 0.07, { v: 0.36, d: 0.26 })],
  prize: [0.55, 0.28, 1.1, (k) => { [79, 83, 86, 91].forEach((m, i) => k.bell(m, i * 0.07, { v: 0.3, d: 0.5 })); }],
  gold: [0.55, 0.3, 1.2, (k) => { [72, 79, 84, 91].forEach((m, i) => k.bell(m, i * 0.06, { v: 0.26, d: 0.8 })); k.tone(110, 0, { d: 0.2, v: 0.35 }); }],
  sit: [0.95, 0.1, 0.4, (k) => k.tone(105, 0, { to: 62, glide: 0.08, d: 0.13, v: 0.8 }).noise(0, { type: 'lowpass', f: 700, d: 0.14, v: 0.6, pink: true }).noise(0.12, { f: 1700, q: 3, d: 0.03, v: 0.5 })],
  service: [0.52, 0.3, 1.5, (k) => { [79, 84, 88, 84, 91].forEach((m, i) => k.bell(m, i * 0.14, { v: 0.32, d: 0.6 })); }],
  attendant: [0.5, 0.2, 0.9, (k) => k.bell(88, 0, { v: 0.4, d: 0.5 }).bell(84, 0.2, { v: 0.4, d: 0.6 })],
  beaten: [0.66, 0.35, 3.4, (k) => { [[67, 0, 0.2], [72, 0.2, 0.2], [76, 0.4, 0.2], [79, 0.6, 0.5], [76, 1.1, 0.2], [79, 1.3, 0.2], [84, 1.5, 1.5]].forEach(([m, t, l]) => k.brass(m, t, l, 0.24)); [[60, 0.6], [64, 0.6], [65, 1.1], [60, 1.5], [67, 1.5], [76, 1.5]].forEach(([m, t]) => k.brass(m, t, t < 1.5 ? 0.45 : 1.5, 0.11)); k.kick(0).kick(0.6).kick(1.5, 0.8).noise(1.5, { type: 'highpass', f: 4000, d: 1.3, v: 0.3 }).buf(k.g.buf.pour, 1.5, { v: 0.7 }); }],
};
export const SOUND_NAMES = Object.keys(SOUNDS);
// The shortest time between two of the same sound, so a full tray never turns into a drill.
const GAP = { nail: 0.028, rail: 0.05, shot: 0.055, pocket: 0.05, tray: 0.11, gate: 0.09, mill: 0.12, tulip: 0.07, wings: 0.1, ratchet: 0.03, spin: 0.2, stop: 0.08, thunder: 0.5, buy: 0.05 };

// ---------- songs: [midi, start beat, beats]; both tunes are safe to use ----------
// The jackpot march is our own. The closing song is Auld Lang Syne (traditional), as in every Japanese shop.
const MARCH = { bpm: 152, beats: 32, lead: [[79, 0, 1], [76, 1, 0.5], [79, 1.5, 0.5], [84, 2, 1.5], [83, 3.5, 0.5], [81, 4, 1], [77, 5, 0.5], [81, 5.5, 0.5], [84, 6, 2], [83, 8, 1], [79, 9, 0.5], [83, 9.5, 0.5], [86, 10, 1.5], [84, 11.5, 0.5], [83, 12, 0.5], [81, 12.5, 0.5], [79, 13, 0.5], [77, 13.5, 0.5], [76, 14, 2], [79, 16, 1], [76, 17, 0.5], [79, 17.5, 0.5], [84, 18, 1.5], [86, 19.5, 0.5], [88, 20, 1], [86, 21, 0.5], [84, 21.5, 0.5], [81, 22, 2], [77, 24, 0.5], [81, 24.5, 0.5], [84, 25, 1], [83, 26, 0.5], [81, 26.5, 0.5], [79, 27, 1], [81, 28, 0.5], [83, 28.5, 0.5], [84, 29, 0.5], [86, 29.5, 0.5], [84, 30, 1.5]], chords: [60, 60, 65, 65, 55, 55, 67, 60, 60, 60, 57, 65, 65, 60, 55, 60], minor: { 57: 1 } };
const SYNE = { bpm: 92, beats: 32, lead: [[67, 0, 1], [72, 1, 1.5], [72, 2.5, 0.5], [72, 3, 1], [76, 4, 1], [74, 5, 1.5], [72, 6.5, 0.5], [74, 7, 1], [76, 8, 1], [72, 9, 1.5], [72, 10.5, 0.5], [76, 11, 1], [79, 12, 1], [81, 13, 3], [81, 16, 1], [79, 17, 1.5], [76, 18.5, 0.5], [76, 19, 1], [72, 20, 1], [74, 21, 1.5], [72, 22.5, 0.5], [74, 23, 1], [76, 24, 1], [72, 25, 1.5], [69, 26.5, 0.5], [69, 27, 1], [67, 28, 1], [72, 29, 3]] };
const bass = { // chord roots for Auld Lang Syne, from beat 1, two beats each
  syne: [60, 60, 55, 55, 60, 60, 65, 65, 60, 60, 55, 55, 57, 65, 60, 60] };
function marchBeat(g, bus, t, half, lvl = 1) { // plays the half-beat number `half`
  const s = MARCH; const spb = 60 / s.bpm; const b = (half / 2) % s.beats; const k = new Voice(g, bus, t, 0.5 * lvl, 0.12);
  for (const [m, at, len] of s.lead) if (at === b) k.brass(m, 0, len * spb * 0.92, 0.2);
  const root = s.chords[Math.floor(b / 2)]; const third = s.minor[root] ? 3 : 4;
  if (Number.isInteger(b)) k.tone(mtof(root - 24 + (b % 2 ? 7 : 0)), 0, { type: 'triangle', hold: 0.08, d: 0.14, v: 0.42 }).kick(0, 0.4); else { for (const o of [0, third, 7]) k.tone(mtof(root + o), 0, { type: 'square', d: 0.07, v: 0.06, cut: 2400 }); k.snare(0, 0.13); }
}
function syneBeat(g, bus, t, half) { const s = SYNE; const spb = 60 / s.bpm; const b = half / 2; const k = new Voice(g, bus, t, 0.62, 0.45); for (const [m, at, len] of s.lead) if (at === b) { k.tone(mtof(m), 0, { type: 'triangle', a: 0.02, hold: len * spb * 0.6, d: len * spb * 0.6, v: 0.3, vib: 0.004 }).tone(mtof(m + 12), 0, { a: 0.02, hold: len * spb * 0.4, d: len * spb * 0.5, v: 0.08 }); } if (b >= 1 && b % 2 === 1) { const r = bass.syne[(b - 1) / 2 | 0]; if (r) for (const o of [-12, 0, r === 57 ? 3 : 4, 7]) k.tone(mtof(r + o), 0, { a: 0.05, hold: spb, d: spb * 1.1, v: 0.09 }); } }

class ParlorAudio {
  constructor() {
    this.volume = 0.8; this.muted = false; this.ambienceOn = true; this.musicOn = true; this.g = null; this.last = {}; this.want = false; this.song = null; this.step = {};
    try { const s = JSON.parse(localStorage.getItem(STORE)); if (s) { if (Number.isFinite(s.volume)) this.volume = Math.max(0, Math.min(1, s.volume)); this.muted = !!s.muted; this.ambienceOn = s.ambience !== false; this.musicOn = s.music !== false; } } catch { /* blocked: defaults */ }
  }
  get ctx() { return this.g && this.g.ctx; }
  store() { try { localStorage.setItem(STORE, JSON.stringify({ volume: this.volume, muted: this.muted, ambience: this.ambienceOn, music: this.musicOn })); } catch { /* blocked */ } }
  unlock() {
    if (this.g) { if (this.ctx.state === 'suspended' && !this.asleep) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ctx = new AC({ latencyHint: 'interactive' }); this.g = buildGraph(ctx, makeBuffers(ctx)); this.applyVolume(); if (ctx.state === 'suspended') ctx.resume(); this.ambience(this.want);
  }
  suspend(on) { this.asleep = on; if (this.g) { if (on) this.ctx.suspend(); else this.ctx.resume(); } }
  applyVolume() { if (this.g) this.g.master.gain.setTargetAtTime(this.muted ? 0 : this.volume ** 1.5 * 1.3, this.ctx.currentTime, 0.015); }
  setVolume(v) { this.volume = Math.max(0, Math.min(1, v)); this.applyVolume(); this.store(); }
  setMuted(m) { this.muted = !!m; this.applyVolume(); this.store(); }
  setAmbience(on) { this.ambienceOn = on; this.store(); this.ambience(this.want); }
  setMusic(on) { this.musicOn = on; this.store(); if (!on && this.song === 'march') this.stopSong(); }

  // Starts a sound now. Returns nothing and never waits.
  play(name, opts = {}) {
    if (name === 'closing') { this.startSong('syne'); return; } if (name === 'ending') { this.play('beaten', { force: true }); return; }
    if (!this.g || this.muted || this.ctx.state !== 'running') return; const s = SOUNDS[name]; const t = this.ctx.currentTime; if (!opts.force && t - (this.last[name] ?? -9) < (GAP[name] || 0.04)) return; this.last[name] = t;
    s[3](new Voice(this.g, this.g.sfx, t, s[0], s[1]), opts);
  }

  // The hall around you: other people's machines, a low murmur, now and then somebody else's chime.
  ambience(on) {
    this.want = on; if (!this.g) return; const g = this.g; const t = this.ctx.currentTime; const live = on && this.ambienceOn;
    if (live && !this.bed) { this.bed = [['pink', 'lowpass', 420, 0.5], ['far', 'highpass', 1800, 0.55]].map(([b, type, f, v]) => { const n0 = this.ctx.createBufferSource(); n0.buffer = g.buf[b]; n0.loop = true; const l = this.ctx.createBiquadFilter(); l.type = type; l.frequency.value = f; const e = this.ctx.createGain(); e.gain.value = v; n0.connect(l); l.connect(e); e.connect(g.room); n0.start(); return n0; }); clearInterval(this.far); this.far = setInterval(() => { if (this.ctx.state === 'running' && !this.muted && Math.random() < 0.5) { const m = 72 + [0, 4, 7, 12][Math.floor(Math.random() * 4)]; const k = new Voice(g, g.room, this.ctx.currentTime, 0.5, 0.05); for (let i = 0; i < 4; i++) k.bell(m + [0, 4, 7, 12][i], i * 0.09, { v: 0.12, d: 0.3 }); } }, 5200); }
    g.room.gain.setTargetAtTime(live ? 0.13 : 0, t, live ? 0.8 : 0.5); if (!live && this.bed) { for (const b of this.bed) b.stop(t + 3); this.bed = null; clearInterval(this.far); }
  }

  startSong(name, delay = 0.02) {
    this.stopSong(); if (!this.g) return; this.song = name; const bus = this.ctx.createGain(); bus.gain.value = 1; bus.connect(this.g.song); this.songBus = bus; const spb = 60 / (name === 'march' ? MARCH : SYNE).bpm; let half = 0; const t0 = this.ctx.currentTime + delay;
    const run = () => { while (t0 + (half * spb) / 2 < this.ctx.currentTime + 0.35) { const t = Math.max(this.ctx.currentTime, t0 + (half * spb) / 2); if (name === 'syne' && half >= SYNE.beats * 2) { clearInterval(this.songTimer); return; } if (!this.muted) (name === 'march' ? marchBeat : syneBeat)(this.g, bus, t, half); half++; } };
    run(); this.songTimer = setInterval(run, 90);
  }
  stopSong() { clearInterval(this.songTimer); this.song = null; if (this.songBus) { const b = this.songBus; b.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); setTimeout(() => b.disconnect(), 900); this.songBus = null; } }

  handle(events, game) {
    let hits = 0; const p = (name, o) => this.play(name, o);
    for (const e of events) {
      switch (e.type) {
        case 'nail': if (hits++ < 2) p('nail', { v: e.v }); break;
        case 'rail': case 'rubber': p('rail'); break; case 'shot': p('shot', { gold: e.gold }); break; case 'unit': if (hits++ < 2) p('nail', { v: e.v }); break; case 'mill': p('mill'); break;
        case 'pocket': this.step.p = ((this.step.p || 0) + 2) % 8; if (e.kind !== 'start') p('pocket', { step: this.step.p }); else p('pocket', { step: 0 }); break; case 'caught': p('pocket', { step: 5 }); break; case 'vee': p('reach'); break; case 'warp': p('tulip', { open: true }); break; case 'split': p('service'); break;
        case 'pay': if (e.src !== 'gate') p('tray'); break; case 'gate': this.step.g = (this.step.g || 0) + 1; p('gate', { step: this.step.g }); break;
        case 'tulip': p('tulip', { open: e.open }); break; case 'wings': if (e.open) p('wings'); break; case 'door': p('wings'); break; case 'round': p('round'); break; case 'spin': p('spin'); break; case 'reach': p('reach'); break; case 'stop': p(e.reach && !e.win ? 'miss' : 'stop'); break; case 'thunder': p('thunder'); break;
        case 'jackpot': p(e.chain > 1 ? 'chain' : 'jackpot', { step: e.chain }); if (this.musicOn && !this.muted) this.startSong('march', e.chain > 1 ? 0.9 : 1.6); break; case 'feverEnd': if (this.song === 'march') this.stopSong(); p('feverEnd'); break; case 'duel': p('duel'); break; case 'duelEnd': if (!e.win) p('miss'); break;
        case 'sit': p('sit'); if (this.song === 'march') this.stopSong(); if (game.jackpot && this.musicOn) this.startSong('march', 0.4); break; case 'buy': p('buy'); break; case 'prize': p('prize'); break; case 'perk': p('gold'); break; case 'closed': p('gold'); break; case 'service': p('service'); break; case 'attendant': p('attendant'); break; case 'attendantEnd': if (e.taken) p('pour'); break; case 'beaten': p('beaten'); break; default:
      }
    }
  }
}
export const audio = new ParlorAudio();

// The same graph into a buffer: one sound, or a stretch of 'march', 'syne' or 'hall'.
export async function renderOffline(name, opts = {}) {
  let s = 7; const was = rnd; rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  try {
    const len = SOUNDS[name] ? SOUNDS[name][2] : name === 'syne' ? 12 : 8; const ctx = new OfflineAudioContext(2, 44100 * len, 44100); const g = buildGraph(ctx, makeBuffers(ctx)); g.master.gain.value = 0.8 ** 1.5 * 1.3;
    if (SOUNDS[name]) SOUNDS[name][3](new Voice(g, g.sfx, 0, SOUNDS[name][0], SOUNDS[name][1]), opts); else if (name === 'hall') { g.room.gain.value = 0.13; for (const [b, type, f, v] of [['pink', 'lowpass', 420, 0.5], ['far', 'highpass', 1800, 0.55]]) { const q = ctx.createBufferSource(); q.buffer = g.buf[b]; q.loop = true; const l = ctx.createBiquadFilter(); l.type = type; l.frequency.value = f; const e = ctx.createGain(); e.gain.value = v; q.connect(l); l.connect(e); e.connect(g.room); q.start(); } } else { const spb = 60 / (name === 'march' ? MARCH : SYNE).bpm; for (let h = 0; (h * spb) / 2 < len; h++) (name === 'march' ? marchBeat : syneBeat)(g, g.song, (h * spb) / 2, h); }
    return await ctx.startRendering();
  } finally { rnd = was; }
}
