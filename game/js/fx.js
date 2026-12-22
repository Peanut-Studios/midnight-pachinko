// The flat layer over the 3D view: payout numbers that rise from the pockets, and silver rain on a jackpot.
import { fmt } from './format.js';

export class Fx {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.pops = []; this.rain = []; this.dpr = 1; }
  resize(w, h) { this.dpr = Math.min(1.5, window.devicePixelRatio || 1); this.w = w; this.h = h; this.cv.width = w * this.dpr; this.cv.height = h * this.dpr; }
  // Payouts from the same pocket add up instead of piling on top of each other.
  pay(key, x, y, amount, { gold = false, hot = false, gate = false } = {}) {
    const p = this.pops.find((q) => q.key === key && q.t < (gate ? 0.5 : 0.28));
    if (p) { p.amount += amount; p.t = Math.min(p.t, 0.08); p.gold = p.gold || gold; p.hot = p.hot || hot; p.n++; return; }
    if (this.pops.length > 24) this.pops.shift();
    this.pops.push({ key, x, y, amount, t: 0, gold, hot, gate, n: 1 });
  }
  shower(n = 90, right = 0) { for (let i = 0; i < n && this.rain.length < 260; i++) this.rain.push({ x: Math.random() * (this.w - right), y: -20 - Math.random() * this.h * 0.9, vy: 260 + Math.random() * 260, vx: (Math.random() - 0.5) * 50, r: 4 + Math.random() * 7, gold: Math.random() < 0.18, b: 0 }); }
  draw(dt) {
    const g = this.g; if (!this.w) return; if (!this.pops.length && !this.rain.length) { if (this.dirty) { g.clearRect(0, 0, this.cv.width, this.cv.height); this.dirty = false; } return; }
    this.dirty = true; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h);
    for (let i = this.rain.length - 1; i >= 0; i--) {
      const b = this.rain[i]; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > this.h - b.r && b.b < 1) { b.y = this.h - b.r; b.vy *= -0.38; b.b++; } if (b.y > this.h + 30) { this.rain.splice(i, 1); continue; }
      const f = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r); f.addColorStop(0, '#fff'); f.addColorStop(0.35, b.gold ? '#ffd257' : '#cfd6e2'); f.addColorStop(1, b.gold ? '#7a4408' : '#3c4250'); g.fillStyle = f; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill();
    }
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]; p.t += dt; const life = p.gate ? 1.1 : 0.85; if (p.t > life) { this.pops.splice(i, 1); continue; }
      const k = p.t / life; const s = (p.gate ? 26 : 19) * (p.gold || p.hot ? 1.35 : 1) * (1 + 0.35 * Math.max(0, 1 - p.t * 9)); g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; g.font = `${s}px "Barlow Condensed"`;
      const y = p.y - 12 - 30 * (1 - (1 - k) ** 2); const t = `+${fmt(p.amount)}`; g.strokeStyle = '#1a0806'; g.lineWidth = 5; g.strokeText(t, p.x, y); g.fillStyle = p.hot ? '#cdb4ff' : p.gold ? '#ffd23f' : p.gate ? '#ffe89a' : '#fff6e4'; g.fillText(t, p.x, y);
    }
    g.globalAlpha = 1;
  }
}
