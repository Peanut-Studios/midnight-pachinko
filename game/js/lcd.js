// The little screens: reels, reach, jackpot, rounds and the "does it continue?" drum. Each LCD owns a canvas.
import { MACHINES } from './data.js';
import { radial, rays, waves2, fish, tomoe, bolt, rng } from './boardart.js';

const W = 480;
const TAU = Math.PI * 2;
const DIGIT = [null, '#ff5a4a', '#ffa23a', '#ffd83a', '#58d86a', '#3ac8e8', '#5a8bff', '#ff4fa0', '#c07aff', '#f4ecd8'];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export class Lcd {
  constructor(i, w, h) {
    this.i = i; this.m = MACHINES[i]; this.W = W; this.H = Math.round((W * h) / w);
    this.cv = document.createElement('canvas'); this.cv.width = this.W; this.cv.height = this.H;
    this.g = this.cv.getContext('2d');
    this.t = 0; this.flash = 0; this.msg = null; this.rnd = rng(5 + i);
    this.stars = Array.from({ length: 60 }, () => [this.rnd(), this.rnd(), this.rnd()]);
    this.digits = [3, 7, 5];
  }

  // Events from the board change what is shown for a moment.
  on(e) {
    if (e.type === 'jackpot') { this.flash = 1; this.msg = { kind: 'hit', t: 2.4, chain: e.chain }; }
    if (e.type === 'reach') this.msg = { kind: 'reach', t: 1.1 };
    if (e.type === 'duelEnd') this.msg = { kind: e.win ? 'go' : 'end', t: 1.6 };
    if (e.type === 'stop') this.digits = e.digits;
    if (e.type === 'thunder') this.flash = 0.8;
  }

  text(s, x, y, size, fill, { font = 'Shrikhand', stroke = '#1a0508', lw = 0.16, align = 'center', skew = 0, sx = 1 } = {}) {
    const g = this.g;
    g.save(); g.translate(x, y); g.transform(1, 0, skew, 1, 0, 0); g.scale(sx, 1);
    g.font = `${size}px "${font}", "Reggae One", sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (lw) { g.strokeStyle = stroke; g.lineWidth = size * lw; g.strokeText(s, 0, 0); }
    g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }

  back(hot) {
    const g = this.g; const { W: w, H: h, t } = this; const id = this.m.id;
    if (id === 'bay') {
      const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, hot ? '#ffb06a' : '#37c3c8'); f.addColorStop(1, hot ? '#e0406a' : '#07485f'); g.fillStyle = f; g.fillRect(0, 0, w, h);
      waves2(g, w, h, 34, t * 14, hot ? '#ffffff22' : '#0b6a7e77');
      for (let k = 0; k < 4; k++) { const d = k % 2 ? 1 : -1; const x = ((t * (26 + k * 9) * d + k * 170) % (w + 160) + w + 160) % (w + 160) - 80; fish(g, x, h * (0.18 + 0.22 * k) + Math.sin(t * 2 + k) * 6, 20 + k * 3, d > 0 ? Math.PI : 0, ['#ff8f6a', '#ffd257', '#ff7aa0', '#f7f2e4'][k], '#ffffffaa', '#0a2f4a'); }
    } else if (id === 'matsuri') {
      g.fillStyle = radial(g, w / 2, h / 2, 10, w * 0.7, [[0, hot ? '#ffcf4a' : '#c4262a'], [1, hot ? '#c4262a' : '#3d0710']]); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 5; k++) { // fireworks
        const p = (t * 0.45 + k * 0.23) % 1; const x = w * [0.18, 0.82, 0.5, 0.3, 0.7][k]; const y = h * [0.3, 0.26, 0.18, 0.7, 0.72][k]; const r = 70 * Math.sqrt(p);
        g.fillStyle = `rgba(255,${190 + k * 10},${90 + k * 20},${(1 - p) * 0.8})`;
        for (let q = 0; q < 14; q++) { const a = (q / 14) * TAU + k; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r + p * p * 26, 3.4 * (1 - p) + 0.6, 0, TAU); g.fill(); }
      }
    } else if (id === 'raijin') {
      g.fillStyle = hot ? '#5a2fd0' : '#1c1048'; g.fillRect(0, 0, w, h);
      g.save(); rays(g, w / 2, h / 2, 18, w, hot ? '#ffe14a44' : '#ffffff0d', '#00000022', t * 0.3); g.restore();
      tomoe(g, w / 2, h / 2, h * 0.62, hot ? '#ffe14a55' : '#8a6bff2e');
      if (Math.sin(t * 1.7) > 0.93 || (hot && Math.sin(t * 9) > 0.5)) bolt(g, w * (0.2 + 0.6 * ((t * 7) % 1)), 0, w * (0.2 + 0.6 * ((t * 3) % 1)), h, 5, '#ffe14a', '#9a6bff66', this.rnd);
    } else {
      g.fillStyle = radial(g, w / 2, h / 2, 6, w * 0.66, [[0, hot ? '#ff5fb0' : '#3a2a86'], [0.6, hot ? '#5a2fd0' : '#141a4a'], [1, '#04050d']]); g.fillRect(0, 0, w, h);
      for (const [a, b, c] of this.stars) { const z = (c + t * (hot ? 0.9 : 0.18)) % 1; const r = z * w * 0.7; const an = a * TAU; g.fillStyle = b > 0.5 ? '#ffffff' : '#9fdcff'; const s = z * 3.6; g.fillRect(w / 2 + Math.cos(an) * r, h / 2 + Math.sin(an) * r * 0.8, s, s); }
    }
  }

  digit(n, x, y, size, a = 1, sx = 1) {
    const g = this.g; g.globalAlpha = a;
    this.text(String(n), x + 3, y + 5, size, '#00000066', { lw: 0.2, stroke: '#00000055', sx });
    this.text(String(n), x, y, size, DIGIT[n] || '#fff', { lw: 0.2, stroke: '#fff7e0', sx });
    this.text(String(n), x, y, size, DIGIT[n] || '#fff', { lw: 0.06, stroke: '#1a0508', sx });
    g.globalAlpha = 1;
  }

  // One reel strip scrolled to `pos` (whole numbers are digits).
  reel(x, pos, size, blur) {
    const h = this.H; const base = Math.floor(pos); const f = pos - base;
    for (let k = -1; k <= 1; k++) { const n = (((base + k - 1) % 9) + 9) % 9 + 1; const y = h * 0.52 + (f - k) * size * 1.12; if (y > -size && y < h + size) this.digit(n, x, y, size, blur ? 0.72 : 1); }
  }

  draw(board, dt) {
    const g = this.g; const { W: w, H: h } = this;
    this.t += dt; this.flash = Math.max(0, this.flash - dt * 1.6);
    if (this.msg && (this.msg.t -= dt) <= 0) this.msg = null;
    const f = board && board.fever; const s = board && board.reels && board.reels.spin; const duel = board && board.duel;
    const reach = !!(s && s.called);
    const hot = !!(f || duel || (reach && s.t / s.dur > 0.45) || (this.msg && this.msg.kind === 'hit'));
    this.back(hot);
    const size = h * 0.62;
    const X = [w * 0.2, w * 0.5, w * 0.8];
    if (duel) {
      const p = 1 + 0.12 * Math.abs(Math.sin(this.t * 7));
      g.fillStyle = '#00000066'; g.fillRect(0, 0, w, h);
      this.text('つづく?', w / 2, h * 0.36, 78 * p, '#ffe08a', { font: 'Reggae One' });
      this.text('ONE MORE?', w / 2, h * 0.72, 44, '#fff', {});
      g.fillStyle = '#ffffff33'; g.fillRect(w * 0.2, h * 0.9, w * 0.6, 8); g.fillStyle = '#ffd23f'; g.fillRect(w * 0.2, h * 0.9, w * 0.6 * clamp(duel.t / 3), 8);
    } else if (f && !(this.msg && this.msg.kind === 'hit')) {
      const blink = Math.sin(this.t * 10) > -0.2;
      this.text(`ROUND ${Math.max(1, f.round)}`, w * 0.5, h * 0.24, 46, '#fff', {});
      this.text(`${Math.min(8, f.count)}/8`, w * 0.86, h * 0.24, 34, '#ffe08a', {});
      if (f.chain > 1) this.text(`x${f.chain}`, w * 0.13, h * 0.25, 58, '#ffe14a', { skew: -0.1 });
      if (blink) { this.text('右打ち', w * 0.36, h * 0.6, 74, '#ffe14a', { font: 'Reggae One' }); this.arrow(w * 0.8, h * 0.6, 60); }
      this.text('SHOOT RIGHT', w * 0.5, h * 0.88, 34, '#fff', {});
    } else if (s) {
      const t = s.t; const d = s.dur; const spinTo = (end, stop, turns) => { const u = clamp(t / stop); const e = 1 - (1 - u) ** 2.2; return end - (1 - e) * 9 * turns; };
      const L = d * (s.reach ? 0.22 : 0.45); const R = d * (s.reach ? 0.38 : 0.7);
      this.reel(X[0], spinTo(s.digits[0], L, 3), size, t < L * 0.8);
      this.reel(X[2], spinTo(s.digits[2], R, 4), size, t < R * 0.8);
      if (s.reach && t > R) { // the middle reel crawls and nearly stops, digit by digit
        const u = clamp((t - R) / (d - R)); const end = s.digits[1] + 9; const e = u < 0.75 ? u / 0.75 * 0.86 : 0.86 + 0.14 * ((u - 0.75) / 0.25) ** 0.6;
        this.reel(X[1], end - (1 - e) * 13, size * (1 + 0.1 * Math.sin(this.t * 12) * u), false);
        for (const k of [0, 2]) { g.strokeStyle = `rgba(255,240,160,${0.5 + 0.5 * Math.sin(this.t * 14)})`; g.lineWidth = 8; g.strokeRect(X[k] - w * 0.13, h * 0.12, w * 0.26, h * 0.76); }
      } else this.reel(X[1], spinTo(s.digits[1], d * 0.97, 6), size, t < d * 0.75);
    } else {
      this.digits.forEach((n, k) => this.digit(n, X[k], h * 0.52, size * (1 + (this.digits[0] === this.digits[1] && this.digits[1] === this.digits[2] ? 0.08 * Math.sin(this.t * 6 + k) : 0))));
    }
    if (this.msg) {
      const m = this.msg;
      if (m.kind === 'reach') { const q = Math.min(1, (1.1 - m.t) * 6); this.text('リーチ!', w / 2, h * 0.5, 120 * (2 - q), '#ffe14a', { font: 'Reggae One', skew: -0.15 }); }
      if (m.kind === 'hit') {
        rays(g, w / 2, h / 2, 26, w, '#ffe14add', '#ff4a3add', this.t * 1.5);
        const q = 1 + 0.08 * Math.sin(this.t * 16);
        this.text('大当り', w / 2, h * 0.38, 118 * q, '#fff', { font: 'Reggae One', stroke: '#8a0f1a' });
        this.text(m.chain > 1 ? `CHAIN x${m.chain}` : 'JACKPOT', w / 2, h * 0.78, 62 * q, '#ffe14a', { stroke: '#5a0a12' });
      }
      if (m.kind === 'go') this.text('続行!', w / 2, h * 0.5, 130, '#ffe14a', { font: 'Reggae One' });
      if (m.kind === 'end') this.text('See you again', w / 2, h * 0.5, 54, '#fff', {});
    }
    const q = board && board.reels ? board.reels.queue : 0; // held spins
    if (!f && !duel) for (let k = 0; k < 4; k++) { g.fillStyle = k < q ? '#ffe14a' : '#00000066'; g.strokeStyle = '#fff7e0'; g.lineWidth = 2; g.beginPath(); g.arc(w * 0.5 + (k - 1.5) * 24, h - 14, 7, 0, TAU); g.fill(); g.stroke(); }
    if (board && board.kind === 'raijin') { const c = board.charge / board.mods.thunder; g.fillStyle = '#00000088'; g.fillRect(10, 8, w - 20, 11); g.fillStyle = c > 0.8 ? '#fff' : '#ffe14a'; g.fillRect(12, 10, (w - 24) * clamp(c), 7); }
    if (this.flash > 0) { g.fillStyle = `rgba(255,255,255,${this.flash * 0.8})`; g.fillRect(0, 0, w, h); }
  }

  arrow(x, y, s) {
    const g = this.g; g.save(); g.translate(x + Math.sin(this.t * 9) * 10, y); g.fillStyle = '#ffe14a'; g.strokeStyle = '#1a0508'; g.lineWidth = 8; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-s * 0.7, -s * 0.24); g.lineTo(0, -s * 0.24); g.lineTo(0, -s * 0.6); g.lineTo(s * 0.7, 0); g.lineTo(0, s * 0.6); g.lineTo(0, s * 0.24); g.lineTo(-s * 0.7, s * 0.24); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
}

// The dot-matrix digits and small signs around the parlor.
export function signTexture(draw, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
