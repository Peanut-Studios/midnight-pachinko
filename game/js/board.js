// One pachinko board: ball physics on real nails, pockets, tulips, wings, reels, thunder and jackpots.
// Pure rules (no DOM). Payouts are in "units" (1 unit = 1 ball at base pay); logic.js multiplies them.
import { BOARD, LAYOUTS } from './layouts.js';
import { makeRng } from './rng.js';

const { cx, cy, R, ball: BR, nail: NR, railR, railFrom, railTo, stop } = BOARD;
const RAD = Math.PI / 180;
const G = 175;
const DT = 1 / 120;
const RAIL_R = R - BR; // the ball's centre line on the outer rail
const CELL = 5;
const COLS = 20;
const HIT = BR + NR;
export const MAX_BALLS = 90;

// How a board behaves before upgrades. logic.js passes overrides through setMods().
export const BASE_MODS = {
  open: 0, // 0..6: how far the nails over the start pockets are bent apart
  odds: 24, // reels: 1 in `odds` spins is a jackpot
  rounds: 5, // jackpot rounds
  gatePay: 8, // units per ball in the jackpot gate
  chain: 0, // chance that a jackpot continues (Dragon Matsuri, Ginga)
  chainMax: 8,
  hold: 1, // balls an open tulip catches before it shuts
  bloom: 9, // seconds a full bloom lasts
  flap: 0.85, // seconds the wings stay open per flap
  vee: 0.3, // chance that a ball on the wings finds the V
  thunder: 700, // nail hits per thunder strike
  bolt: 5, // pay multiplier of a struck ball
  split: 3, // balls that come out of the black hole
  spinSpeed: 1,
};

// The handle: fine control over the soft shots on the left, then a fast ramp for shooting right.
export const speedForDial = (dial) => {
  const d = Math.max(0, Math.min(100, dial));
  return d <= 60 ? 154.5 + 0.42 * d : 179.7 + (d - 60) * 1.7;
};

export class Board {
  constructor(kind, seed = 1, mods = {}) {
    this.kind = kind;
    this.rng = makeRng(seed || 1);
    this.layout = LAYOUTS[kind]();
    this.mods = { ...BASE_MODS, ...mods };
    this.balls = [];
    this.events = [];
    this.nextId = 1;
    this.acc = 0;
    this.time = 0;
    this.pockets = this.layout.pockets.map((p) => ({ ...p, w0: p.w, open: false, left: 0, hits: 0, flash: 0 }));
    this.attacker = this.layout.attacker ? { ...this.layout.attacker, open: false } : null;
    this.mills = (this.layout.mills || []).map((m) => ({ ...m, a: 0, va: 0 }));
    this.reels = this.layout.unit && !this.layout.unit.wings ? { queue: 0, spin: null, shown: [7, 7, 7] } : null;
    this.wings = this.layout.unit && this.layout.unit.wings ? { flaps: 0, t: 0, gap: 0, open: false } : null;
    this.fever = null; // { round, rounds, count, t, gap, chain, delay }
    this.duel = null; // the "does it continue?" moment
    this.bloomT = 0;
    this.charge = 0;
    this.launched = 0;
    this.returned = 0;
    this.build();
  }

  setMods(mods) {
    const reopen = mods.open !== undefined && mods.open !== this.mods.open;
    Object.assign(this.mods, mods);
    if (reopen) this.build();
  }

  // Lays out the nails (guards move with the "open" upgrade) and indexes them on a grid.
  build() {
    const o = this.mods.open;
    for (const p of this.pockets) if (p.kind === 'start' || p.kind === 'tulip') p.w = p.w0 + o * 0.42;
    const guards = this.layout.guards.map(({ p, side }) => {
      const q = this.pockets.find((x) => x.id === p.id);
      return [q.x + side * (q.w / 2 + 0.75), q.y - (q.kind === 'tulip' ? 4.6 : 2.9)];
    });
    this.nails = this.layout.nails.concat(guards).map(([x, y]) => ({ x, y, hit: 0 }));
    this.guardFrom = this.layout.nails.length;
    this.grid = Array.from({ length: COLS * COLS }, () => []);
    this.nails.forEach((n) => {
      const x0 = Math.floor((n.x - HIT) / CELL); const x1 = Math.floor((n.x + HIT) / CELL);
      const y0 = Math.floor((n.y - HIT) / CELL); const y1 = Math.floor((n.y + HIT) / CELL);
      for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) if (gx >= 0 && gy >= 0 && gx < COLS && gy < COLS) this.grid[gy * COLS + gx].push(n);
    });
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  pay(units, x, y, src, ball) {
    const mul = ball ? (ball.gold || 1) * (ball.hot || 1) : 1;
    this.emit('pay', { units: units * mul, x, y, src, gold: !!(ball && ball.gold), hot: !!(ball && ball.hot) });
  }

  // Fires one ball. Returns false when the board is full.
  launch(dial, { gold = 0 } = {}) {
    if (this.balls.length >= MAX_BALLS) return false;
    const v = speedForDial(dial) * (1 + (this.rng.next() - 0.5) * 0.016);
    this.balls.push({ id: this.nextId++, mode: 'rail', phi: railFrom * RAD, v, x: cx + RAIL_R * Math.sin(railFrom * RAD), y: cy - RAIL_R * Math.cos(railFrom * RAD), vx: 0, vy: 0, gold, hot: 0, age: 0, slow: 0, tick: 0 });
    this.launched++;
    return true;
  }

  step(dt) {
    this.acc += dt;
    let n = 0;
    while (this.acc >= DT - 1e-9 && n < 2400) { this.acc -= DT; this.tick(DT); n++; }
  }

  tick(dt) {
    this.time += dt;
    this.mechanics(dt);
    for (let i = this.balls.length - 1; i >= 0; i--) {
      if (this.moveBall(this.balls[i], dt)) this.balls.splice(i, 1);
    }
  }

  // Returns true when the ball leaves the board.
  moveBall(b, dt) {
    b.age += dt;
    if (b.mode === 'rail') {
      b.v += G * Math.sin(b.phi) * dt; // slows on the way up (phi < 0), speeds up past the top
      b.phi += (b.v / RAIL_R) * dt;
      b.x = cx + RAIL_R * Math.sin(b.phi); b.y = cy - RAIL_R * Math.cos(b.phi);
      b.vx = b.v * Math.cos(b.phi); b.vy = b.v * Math.sin(b.phi);
      if (b.v <= 0 || b.phi < railFrom * RAD) { this.returned++; this.emit('foul', { x: b.x, y: b.y }); return true; }
      if (b.phi > railTo * RAD) b.mode = 'free';
      return false;
    }
    if (b.mode === 'house') return this.houseBall(b, dt);
    const py = b.y;
    b.vy += G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;

    // Outer rail, inner rail and the rubber stop.
    let dx = b.x - cx; let dy = b.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 > 1900) {
      const d = Math.sqrt(d2);
      const phi = Math.atan2(dx, -dy) / RAD;
      const inner = phi < railTo && phi > railFrom;
      const lim = (inner ? railR : R) - BR;
      if (d > lim) {
        const nx = dx / d; const ny = dy / d;
        const push = Math.min(d - lim, 0.6);
        b.x -= nx * push; b.y -= ny * push;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) {
          const e = vn > 25 && b.y > 30 ? 1.35 : 1.02;
          b.vx -= e * vn * nx; b.vy -= e * vn * ny;
          if (vn > 40 && b.y > 30) this.emit('rail', { x: b.x, y: b.y, v: vn });
        }
        dx = b.x - cx; dy = b.y - cy;
      }
      if (d > 43 && b.y < 35) {
        const vt = b.vx * Math.cos(phi * RAD) + b.vy * Math.sin(phi * RAD);
        if (phi > stop && phi < stop + 8 && vt > 0) { // the rubber stop at the top right
          b.vx -= 1.28 * vt * Math.cos(phi * RAD); b.vy -= 1.28 * vt * Math.sin(phi * RAD);
          if (vt > 30) this.emit('rubber', { x: b.x, y: b.y });
        } else if (phi < railTo + 3 && vt < 0) { // the one-way flap over the rail mouth
          b.vx -= 1.5 * vt * Math.cos(phi * RAD); b.vy -= 1.5 * vt * Math.sin(phi * RAD);
        }
      }
    }

    this.hitNails(b);
    if (this.layout.unit) { if (this.hitUnit(b)) return false; }
    for (const m of this.mills) this.hitMill(b, m);

    // Pockets.
    if (b.vy > 0) {
      for (const p of this.pockets) {
        const wide = p.open ? p.wide : p.w;
        const y = p.open ? p.y - 2.4 : p.y;
        if (py <= y && b.y > y && Math.abs(b.x - p.x) < wide / 2 - 0.35) { this.enter(p, b); return true; }
      }
      const a = this.attacker;
      if (a && a.open && py <= a.y && b.y > a.y && Math.abs(b.x - a.x) < a.w / 2) { this.gateBall(b, a.x, a.y); return true; }
    }
    if (b.y > 95.2 && Math.abs(b.x - cx) < 5) { this.emit('out', { x: b.x, y: b.y }); return true; }

    // Nothing hangs forever: a slow ball gets a nudge, a very old one is let go.
    if (b.vx * b.vx + b.vy * b.vy < 30) {
      b.slow += dt;
      if (b.slow > 0.35) { b.slow = 0; b.vx += (this.rng.next() - 0.5) * 34; b.vy -= 8 * this.rng.next(); }
    } else b.slow = 0;
    if (b.age > 16) { this.emit('out', { x: b.x, y: b.y }); return true; }
    return false;
  }

  bounce(b, nx, ny, e, friction) {
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return 0;
    const tx = -ny; const ty = nx;
    const vt = (b.vx * tx + b.vy * ty) * friction;
    const out = -vn * e;
    b.vx = nx * out + tx * vt; b.vy = ny * out + ty * vt;
    return -vn;
  }

  hitNails(b) {
    const gx = Math.floor(b.x / CELL); const gy = Math.floor(b.y / CELL);
    if (gx < 0 || gy < 0 || gx >= COLS || gy >= COLS) return;
    const cell = this.grid[gy * COLS + gx];
    for (let i = 0; i < cell.length; i++) {
      const n = cell[i];
      const dx = b.x - n.x; const dy = b.y - n.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= HIT * HIT || d2 === 0) continue;
      const d = Math.sqrt(d2);
      let nx = dx / d; let ny = dy / d;
      b.x = n.x + nx * HIT; b.y = n.y + ny * HIT;
      const j = (this.rng.next() - 0.5) * 0.22; // brass nails flex: no two bounces are the same
      const c = 1 - j * j / 2;
      [nx, ny] = [nx * c - ny * j, nx * j + ny * c];
      const v = this.bounce(b, nx, ny, 0.44, 0.99);
      if (v > 9) {
        n.hit = this.time;
        if (v > 16) this.emit('nail', { x: n.x, y: n.y, v });
        this.nailHit();
      }
    }
  }

  nailHit() {
    if (this.kind !== 'raijin') return;
    this.charge += 1;
    if (this.charge < this.mods.thunder) return;
    this.charge = 0;
    const struck = this.balls.filter((b) => b.mode === 'free' && !b.hot);
    for (const b of struck) b.hot = this.mods.bolt;
    this.emit('thunder', { at: struck.map((b) => ({ x: b.x, y: b.y })) });
  }

  // The centre unit: a rounded box that sheds balls to its sides. Returns true when the wings swallow the ball.
  hitUnit(b) {
    const u = this.layout.unit;
    const mx = (u.x0 + u.x1) / 2;
    const w = this.wings;
    if (w && w.open && b.vy > 0 && b.y > u.y0 - 5 && b.y < u.y0 + 1.5 && Math.abs(b.x - mx) < (u.x1 - u.x0) / 2 + 3.5) { this.intoHouse(b); return true; }
    const qx = Math.max(u.x0 + 3, Math.min(u.x1 - 3, b.x)); const qy = Math.max(u.y0 + 3, Math.min(u.y1 - 3, b.y));
    const dx = b.x - qx; const dy = b.y - qy;
    const lim = 3 + BR;
    const d2 = dx * dx + dy * dy;
    if (d2 >= lim * lim) return false;
    const d = Math.sqrt(d2) || 0.001;
    let nx = dx / d; let ny = dy / d;
    if (d2 === 0) { nx = 0; ny = -1; }
    b.x = qx + nx * lim; b.y = qy + ny * lim;
    if (ny < -0.6) { nx += Math.sign(b.x - mx || 1) * 0.28; const l = Math.hypot(nx, ny); nx /= l; ny /= l; }
    const v = this.bounce(b, nx, ny, 0.38, 0.99);
    if (v > 18) this.emit('unit', { x: b.x, y: b.y, v });
    return false;
  }

  hitMill(b, m) {
    const dx = b.x - m.x; const dy = b.y - m.y;
    const lim = m.r + BR * 0.75;
    const d2 = dx * dx + dy * dy;
    if (d2 >= lim * lim) return;
    const d = Math.sqrt(d2) || 0.001;
    const nx = dx / d; const ny = dy / d;
    b.x = m.x + nx * lim; b.y = m.y + ny * lim;
    const side = b.vx * -ny + b.vy * nx;
    m.va = m.va * 0.4 + side * 0.32 + (this.rng.next() - 0.5) * 8;
    this.bounce(b, nx, ny, 0.45, 0.8);
    b.vx += -ny * m.va * 0.5; b.vy += nx * m.va * 0.35;
    this.emit('mill', { x: m.x, y: m.y });
  }

  // ---------------------------------------------------------------- pockets

  enter(p, b) {
    p.hits++; p.flash = this.time;
    this.emit('pocket', { id: p.id, kind: p.kind, x: p.x, y: p.y });
    if (p.kind === 'warp') {
      this.balls.push({ ...b, id: this.nextId++, mode: 'free', x: p.to.x + (this.rng.next() - 0.5) * 5, y: p.to.y, vx: (this.rng.next() - 0.5) * 12, vy: 0, age: 0, slow: 0, born: this.time });
      this.emit('warp', { x: p.to.x, y: p.to.y });
    }
    this.pay(p.pay, p.x, p.y, p.kind, b);
    if (p.kind === 'tulip') {
      if (this.bloomT > 0) return;
      if (p.open) { if (--p.left <= 0) this.setTulip(p, false); } else { this.setTulip(p, true); this.checkBloom(); }
    } else if (p.kind === 'heaven') {
      const shut = this.pockets.filter((q) => q.kind === 'tulip' && !q.open);
      for (const q of this.rng.pickDistinct(shut, 2)) this.setTulip(q, true);
      this.checkBloom();
    } else if (p.kind === 'start') {
      if (this.wings) { if (!this.fever) this.wings.flaps = Math.min(6, this.wings.flaps + p.flaps); } else if (this.reels && this.reels.queue < 4) this.reels.queue++;
    } else if (p.kind === 'split') {
      const u = this.layout.unit;
      const n = this.mods.split;
      for (let i = 0; i < n && this.balls.length < MAX_BALLS; i++) {
        const s = i % 2 ? 1 : -1;
        this.balls.push({ id: this.nextId++, mode: 'free', phi: 0, v: 0, x: s < 0 ? u.x0 - 3 - i : u.x1 + 3 + i, y: u.y0 + 2, vx: s * (6 + 26 * this.rng.next()), vy: -30 * this.rng.next(), gold: b.gold, hot: b.hot, age: 0, slow: 0, tick: 0, born: this.time });
      }
      this.emit('split', { x: p.x, y: p.y, n });
    }
  }

  setTulip(p, open) {
    p.open = open; p.left = open ? this.mods.hold : 0;
    this.emit('tulip', { id: p.id, open, x: p.x, y: p.y });
  }

  // All five tulips open at once: Tulip Garden's jackpot.
  checkBloom() {
    if (this.kind !== 'tulip' || this.bloomT > 0) return;
    const t = this.pockets.filter((p) => p.kind === 'tulip');
    if (!t.every((p) => p.open)) return;
    this.bloomT = this.mods.bloom;
    this.emit('jackpot', { kind: 'bloom', chain: 1 });
  }

  // ---------------------------------------------------------------- wings

  intoHouse(b) {
    const u = this.layout.unit;
    b.mode = 'house'; b.age = 0;
    b.vee = !this.fever && this.rng.next() < this.mods.vee;
    b.hx = b.x; b.hy = b.y; b.slot = b.vee ? 1 : (this.rng.next() < 0.5 ? 0 : 2);
    b.mid = u.x0 + 6 + (u.x1 - u.x0 - 12) * this.rng.next();
    this.emit('caught', { x: b.x, y: b.y });
    if (this.fever) this.gateBall(b, b.x, b.y); else this.pay(5, b.x, b.y, 'wing', b);
  }

  houseBall(b, dt) {
    const u = this.layout.unit;
    const T = 1.35;
    const t = Math.min(1, b.age / T);
    const mx = (u.x0 + u.x1) / 2;
    const end = mx + (b.slot - 1) * 8.5;
    const s = t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55;
    const e = s * s * (3 - 2 * s);
    if (t < 0.45) { b.x = b.hx + (b.mid - b.hx) * e; b.y = b.hy + (u.y0 + 13 - b.hy) * s * s; }
    else { b.x = b.mid + (end - b.mid) * e + Math.sin(s * 9) * 2.4 * (1 - s); b.y = u.y0 + 13 + (u.y1 - 4 - u.y0 - 13) * s; }
    if (b.age < T) return false;
    if (b.vee) { this.emit('vee', { x: b.x, y: b.y }); this.startFever(1); }
    return true;
  }

  // ---------------------------------------------------------------- jackpots

  startFever(chain) {
    if (this.fever) { this.fever.rounds += 2; return; }
    this.fever = { round: 0, rounds: this.mods.rounds, count: 0, t: 0, gap: 1.1, chain, won: 0 };
    if (this.wings) this.wings.flaps = 0;
    this.emit('jackpot', { kind: this.wings ? 'wing' : 'reels', chain });
  }

  gateBall(b, x, y) {
    const f = this.fever;
    if (!f) return;
    f.count++; f.won++;
    this.emit('gate', { x, y, round: f.round });
    this.pay(this.mods.gatePay * f.chain, x, y, 'gate', b);
  }

  setGate(open) {
    if (this.wings) { if (this.wings.open !== open) { this.wings.open = open; this.emit('wings', { open }); } } else if (this.attacker.open !== open) { this.attacker.open = open; this.emit('door', { open }); }
  }

  mechanics(dt) {
    for (const m of this.mills) { m.a += m.va * dt; m.va *= 0.985; }
    if (this.bloomT > 0) {
      this.bloomT -= dt;
      if (this.bloomT <= 0) {
        this.bloomT = 0;
        for (const p of this.pockets) if (p.kind === 'tulip') this.setTulip(p, false);
        this.emit('feverEnd', { kind: 'bloom' });
      }
    }
    const f = this.fever;
    if (f) {
      if (f.gap > 0) {
        f.gap -= dt;
        if (f.gap <= 0) {
          if (f.round >= f.rounds) this.endFever();
          else { f.round++; f.count = 0; f.t = 0; this.setGate(true); this.emit('round', { round: f.round, rounds: f.rounds }); }
        }
      } else {
        f.t += dt;
        if (f.count >= 8 || f.t > 5.5) { this.setGate(false); f.gap = f.round >= f.rounds ? 0.8 : 0.35; }
      }
    } else if (this.duel) {
      this.duel.t -= dt;
      if (this.duel.t <= 0) {
        const { win, chain } = this.duel;
        this.duel = null;
        this.emit('duelEnd', { win, chain });
        if (win) this.startFever(chain);
      }
    } else if (this.wings) this.flap(dt);
    if (this.reels && !f && !this.duel) this.spinReels(dt);
  }

  endFever() {
    const f = this.fever;
    this.fever = null;
    this.emit('feverEnd', { kind: this.wings ? 'wing' : 'reels', chain: f.chain });
    if (this.mods.chain > 0 && f.chain < this.mods.chainMax) {
      this.duel = { t: 3, win: this.rng.next() < this.mods.chain, chain: f.chain + 1 };
      this.emit('duel', { chain: f.chain });
    }
  }

  flap(dt) {
    const w = this.wings;
    if (w.open) {
      w.t -= dt;
      if (w.t <= 0) { this.setGate(false); w.gap = 0.3; }
    } else if (w.gap > 0) w.gap -= dt;
    else if (w.flaps > 0) { w.flaps--; w.t = this.mods.flap; this.setGate(true); }
  }

  spinReels(dt) {
    const r = this.reels;
    if (!r.spin) {
      if (r.queue <= 0) return;
      r.queue--;
      const win = this.rng.next() < 1 / this.mods.odds;
      const reach = win || this.rng.next() < 0.11;
      const a = this.rng.int(1, 9);
      let digits;
      if (win) digits = [a, a, a];
      else if (reach) { const m = this.rng.next() < 0.6 ? (a % 9) + 1 : this.rng.int(1, 9); digits = [a, m === a ? (a % 9) + 1 : m, a]; } else {
        const b = this.rng.int(1, 9); const c = this.rng.int(1, 9);
        digits = [a, b, c === a ? (c % 9) + 1 : c];
      }
      const dur = (reach ? 5.4 : r.queue > 2 ? 1.5 : 2.4) / this.mods.spinSpeed;
      r.spin = { t: 0, dur, win, reach, digits, called: false };
      this.emit('spin', { reach });
      return;
    }
    const s = r.spin;
    s.t += dt;
    if (s.reach && !s.called && s.t > s.dur * 0.42) { s.called = true; this.emit('reach', {}); }
    if (s.t < s.dur) return;
    r.shown = s.digits; r.spin = null;
    this.emit('stop', { win: s.win, reach: s.reach, digits: s.digits });
    if (s.win) this.startFever(1);
  }

  // What the player should aim at right now: 'right' while the attacker is open for business.
  get wantRight() { return !!(this.attacker && this.fever); }
}
