// The rules of the parlor: firing, payouts, upgrades, regulars, prizes, closing time. Pure (no DOM).
import { Board, BASE_MODS } from './board.js';
import { MACHINES, MACHINE_UPS, HAND_UPS, REGULARS, REG, PRIZES, PERKS, GOLD, EVENTS, OFFLINE_HOURS, payMul, regMul, rateFor } from './data.js';
import { makeRng } from './rng.js';

const zero = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const RIGHT_DIAL = 98;

export class Game {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.time = 0;
    this.events = [];
    this.boards = {};
    // For good:
    this.gold = 0; // gold bars in hand
    this.goldEver = 0;
    this.nights = 1;
    this.perks = zero(Object.keys(PERKS));
    this.prizes = [];
    this.won = false;
    this.wonAt = 0;
    this.stats = { shots: 0, earned: 0, jackpots: 0, bestChain: 0, bestJackpot: 0, goldBalls: 0, blooms: 0, services: 0, byMachine: MACHINES.map(() => 0) };
    this.openNight();
  }

  // Everything that starts over when the doors open.
  openNight() {
    const p = this.perks;
    this.balls = 0;
    this.tonight = 0; // balls won since the doors opened
    this.nightTime = 0;
    this.seat = 0;
    this.dial = this.dial ?? 38;
    this.hold = false;
    this.machines = MACHINES.map((m, i) => ({ pay: 0, open: 0, special: 0, paid: i < p.seat ? m.limit : 0, beaten: i < p.seat }));
    this.regs = REGULARS.map(() => 0);
    this.hands = { coin: p.pocket ? 1 : 0, speed: p.hands * 2, gold: 0, right: p.pocket ? 1 : 0 };
    this.coinOn = !!this.hands.coin;
    this.feed = 0;
    this.service = 0;
    this.nextService = this.between(EVENTS.service.every);
    this.attendant = 0;
    this.nextAttendant = this.between([50, 80]);
    this.recent = 0; // smoothed balls a second from your own seat
    this.run = 0; // balls won in the jackpot that is running
    this.boards = {};
    if (p.seat) this.seat = Math.min(p.seat, MACHINES.length - 1);
  }

  between([a, b]) { return a + (b - a) * this.rng.next(); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }
  has(prize) { return this.prizes.includes(prize); }

  // ---------------------------------------------------------------- multipliers

  get payAll() {
    let m = 1.5 ** this.perks.face * (1 + GOLD.each * this.goldEver);
    if (this.has('choco')) m *= 1.3;
    if (this.has('shades')) m *= 1.5;
    if (this.has('deck')) m *= 2;
    if (this.has('tv')) m *= 3;
    return m;
  }
  unit(i) { return MACHINES[i].base * payMul(this.machines[i].pay) * this.payAll * (this.service > 0 ? EVENTS.service.mul : 1); }
  get rate() { return rateFor(this.hands.speed) * (this.has('coffee') ? 1.1 : 1) * (this.has('bike') ? 1.15 : 1); }
  get goldChance() { return 0.01 * this.hands.gold + 0.02 * this.perks.touch; }
  get goldPay() { return this.has('camera') ? 20 : 10; }

  modsFor(i) {
    const s = this.machines[i].special; const p = this.perks; const id = MACHINES[i].id;
    const m = { open: Math.min(8, this.machines[i].open + p.nails), rounds: BASE_MODS.rounds + 2 * p.rounds,
      gatePay: BASE_MODS.gatePay * (this.has('watch') ? 1.5 : 1), odds: BASE_MODS.odds * 0.88 ** p.lucky, spinSpeed: this.has('radio') ? 1.3 : 1, bloom: BASE_MODS.bloom + 2 * p.rounds };
    if (id === 'tulip') m.hold = 1 + s;
    if (id === 'wing') { m.flap = 0.85 + 0.12 * s; m.vee = 0.3 + 0.04 * s; }
    if (id === 'bay') m.odds *= 0.9 ** s;
    if (id === 'matsuri') m.chain = 0.45 + 0.05 * s;
    if (id === 'raijin') { m.thunder = Math.round(700 * 0.9 ** s); m.bolt = 5 + s; }
    if (id === 'ginga') { m.split = 3 + s; m.chain = 0.5; m.hold = 2; m.odds *= 0.8; }
    return m;
  }

  get board() {
    let b = this.boards[this.seat];
    if (!b) { b = new Board(MACHINES[this.seat].id, this.rng.int(1, 1e9), this.modsFor(this.seat)); this.boards[this.seat] = b; }
    return b;
  }

  unlocked(i) { return i === 0 || this.machines[i - 1].beaten; }
  get jackpot() { const b = this.boards[this.seat]; return !!(b && (b.fever || b.bloomT > 0)); }

  // Balls a second from regular i on machine i (0 while you sit there).
  regRate(i, ignoreSeat = false) {
    if (!this.regs[i] || (!ignoreSeat && i === this.seat)) return 0;
    const m = MACHINES[i];
    const s = this.machines[i];
    const extra = 1 + 0.08 * s.special + 0.06 * s.open;
    return REG.rate * m.ev * m.base * payMul(s.pay) * regMul(this.regs[i]) * extra * this.regAll;
  }
  get regAll() { return this.payAll * 2 ** this.perks.loyal * (this.has('perfume') ? 2 : 1) * (this.has('bag') ? 3 : 1); }
  get idleRate() { return REGULARS.reduce((n, _, i) => n + this.regRate(i), 0); }
  get income() { return this.recent + this.idleRate * (this.service > 0 ? EVENTS.service.mul : 1); }

  // ---------------------------------------------------------------- time

  step(dt) {
    dt = Math.min(dt, 3600);
    while (dt > 1e-9) { const d = Math.min(dt, 0.05); this.tick(d); dt -= d; }
  }

  tick(dt) {
    this.time += dt; this.nightTime += dt;
    const b = this.board;
    // The handle.
    if (this.hold || (this.coinOn && this.hands.coin)) {
      this.feed += dt * this.rate;
      while (this.feed >= 1) {
        this.feed -= 1;
        const gold = this.rng.next() < this.goldChance ? this.goldPay : 0;
        const dial = this.hands.right && b.wantRight ? RIGHT_DIAL : this.dial;
        if (b.launch(dial, { gold })) { this.stats.shots++; if (gold) this.stats.goldBalls++; this.emit('shot', { gold: !!gold }); }
      }
    } else this.feed = Math.min(0.999, this.feed + dt * this.rate); // the first shot is always ready
    b.step(dt);
    let won = 0;
    for (const e of b.drain()) won += this.onBoard(e);
    const k = Math.exp(-dt / 12);
    this.recent = this.recent * k + (won / dt) * (1 - k);
    // Regulars.
    const idle = this.idleRate * dt * (this.service > 0 ? EVENTS.service.mul : 1);
    if (idle > 0) this.earn(idle);
    this.clock(dt);
  }

  clock(dt) {
    if (this.service > 0) {
      this.service -= dt;
      if (this.service <= 0) { this.service = 0; this.nextService = this.between(EVENTS.service.every); this.emit('serviceEnd'); }
    } else if (this.tonight > 300) {
      this.nextService -= dt;
      if (this.nextService <= 0) { this.service = EVENTS.service.last; this.stats.services++; this.emit('service'); }
    }
    if (this.attendant > 0) {
      this.attendant -= dt;
      if (this.attendant <= 0) { this.attendant = 0; this.nextAttendant = this.between(EVENTS.attendant.every); this.emit('attendantEnd', { taken: false }); }
    } else {
      this.nextAttendant -= dt * (this.has('cat') ? 2 : 1);
      if (this.nextAttendant <= 0) { this.attendant = EVENTS.attendant.last; this.emit('attendant'); }
    }
  }

  earn(n) { this.balls += n; this.tonight += n; this.stats.earned += n; }

  // Turns a board event into balls and passes it on. Returns the balls won.
  onBoard(e) {
    if (e.type === 'pay') {
      const amount = e.units * this.unit(this.seat);
      this.earn(amount);
      this.stats.byMachine[this.seat] += amount;
      const m = this.machines[this.seat];
      m.paid += amount;
      if (this.jackpot) this.run += amount;
      this.emit('pay', { ...e, amount });
      if (!m.beaten && m.paid >= MACHINES[this.seat].limit) this.beat(this.seat);
      return amount;
    }
    if (e.type === 'jackpot') {
      if (e.chain === 1) this.run = 0;
      this.stats.jackpots++;
      if (e.kind === 'bloom') this.stats.blooms++;
      this.stats.bestChain = Math.max(this.stats.bestChain, e.chain);
    }
    if (e.type === 'feverEnd') this.stats.bestJackpot = Math.max(this.stats.bestJackpot, this.run);
    this.emit(e.type, { ...e, run: this.run });
    return 0;
  }

  beat(i) {
    this.machines[i].beaten = true;
    this.emit('beaten', { machine: i });
    if (i === MACHINES.length - 1 && !this.won) { this.won = true; this.wonAt = this.time; this.emit('won'); }
  }

  // ---------------------------------------------------------------- what the player does

  setDial(v) { this.dial = clamp(num(v, 50), 0, 100); }
  setHold(on) { this.hold = !!on; }
  toggleCoin() { if (!this.hands.coin) return false; this.coinOn = !this.coinOn; return true; }

  sit(i) {
    if (!(i >= 0 && i < MACHINES.length) || i === this.seat || !this.unlocked(i)) return false;
    this.seat = i; this.hold = false; this.recent = 0; this.run = 0;
    this.board.setMods(this.modsFor(i));
    this.emit('sit', { machine: i });
    return true;
  }

  // Prices. `kind`: 'pay' | 'open' | 'special' (this machine), a hand upgrade, or ['reg', i].
  cost(kind, i = this.seat) {
    const m = MACHINES[i];
    if (kind === 'reg') return Math.ceil(m.base * REG.cost * REG.grow ** Math.max(0, this.regs[i]));
    if (HAND_UPS[kind]) {
      const free = kind === 'speed' ? this.perks.hands * 2 : 0; // levels from Warm hands do not raise the price
      return Math.ceil(HAND_UPS[kind].cost * HAND_UPS[kind].grow ** Math.max(0, this.hands[kind] - free));
    }
    const up = kind === 'special' ? m.special : MACHINE_UPS[kind];
    return Math.ceil(m.base * up.cost * up.grow ** this.machines[i][kind]);
  }
  level(kind, i = this.seat) { return kind === 'reg' ? this.regs[i] : HAND_UPS[kind] ? this.hands[kind] : this.machines[i][kind]; }
  max(kind, i = this.seat) {
    if (kind === 'reg') return Infinity;
    if (HAND_UPS[kind]) return HAND_UPS[kind].max + (kind === 'speed' ? 0 : 0);
    return (kind === 'special' ? MACHINES[i].special.max : MACHINE_UPS[kind].max) || Infinity;
  }
  canBuy(kind, i = this.seat) { return this.level(kind, i) < this.max(kind, i) && this.balls >= this.cost(kind, i) && this.unlocked(i); }

  buy(kind, i = this.seat) {
    if (!this.canBuy(kind, i)) return false;
    this.balls -= this.cost(kind, i);
    if (kind === 'reg') this.regs[i]++;
    else if (HAND_UPS[kind]) { this.hands[kind]++; if (kind === 'coin') this.coinOn = true; } else {
      this.machines[i][kind]++;
      if (this.boards[i]) this.boards[i].setMods(this.modsFor(i));
    }
    this.emit('buy', { kind, machine: i });
    return true;
  }
  // Buys as many levels as the balls allow (at most n). Returns how many.
  buyMany(kind, i = this.seat, n = 1) { let k = 0; while (k < n && this.buy(kind, i)) k++; return k; }

  buyPrize(id) {
    const p = PRIZES.find((q) => q.id === id);
    if (!p || this.has(id) || this.balls < p.cost) return false;
    this.balls -= p.cost; this.prizes.push(id);
    this.refreshMods();
    this.emit('prize', { id });
    return true;
  }

  takeTray() {
    if (this.attendant <= 0) return 0;
    const n = Math.max(EVENTS.attendant.min * this.unit(this.seat) / (this.service > 0 ? EVENTS.service.mul : 1), this.income * EVENTS.attendant.seconds);
    this.attendant = 0; this.nextAttendant = this.between(EVENTS.attendant.every);
    this.earn(n);
    this.emit('attendantEnd', { taken: true, amount: n });
    return n;
  }

  refreshMods() { for (const i of Object.keys(this.boards)) this.boards[i].setMods(this.modsFor(Number(i))); }

  // ---------------------------------------------------------------- closing time

  get canClose() { return this.goldEver > 0 || this.machines.filter((m) => m.beaten).length > this.perks.seat + (this.nights === 1 ? GOLD.unlock - 1 : 0) || this.tonight > 200e3; }
  goldFor(balls = this.tonight) { return balls < GOLD.from ? 0 : Math.floor((balls / GOLD.from) ** GOLD.pow); }
  // Balls you still need to win tonight for one more bar.
  nextGoldAt() { return GOLD.from * (this.goldFor() + 1) ** (1 / GOLD.pow); }

  closeUp() {
    const bars = this.goldFor();
    if (!this.canClose || bars < 1) return 0;
    this.gold += bars; this.goldEver += bars; this.nights++;
    this.openNight();
    this.emit('closed', { bars, night: this.nights });
    return bars;
  }

  perkCost(id) { return Math.ceil(PERKS[id].cost * PERKS[id].grow ** this.perks[id]); }
  canPerk(id) { return this.perks[id] < PERKS[id].max && this.gold >= this.perkCost(id); }
  buyPerk(id) {
    if (!this.canPerk(id)) return false;
    this.gold -= this.perkCost(id); this.perks[id]++;
    // A perk helps tonight too, not only from tomorrow.
    if (id === 'pocket') { this.hands.coin = 1; this.hands.right = 1; this.coinOn = true; }
    if (id === 'hands') this.hands.speed = Math.min(HAND_UPS.speed.max, this.hands.speed + 2);
    if (id === 'seat') {
      const i = this.perks.seat - 1;
      if (!this.machines[i].beaten) { this.machines[i].paid = Math.max(this.machines[i].paid, MACHINES[i].limit); this.machines[i].beaten = true; }
    }
    this.refreshMods();
    this.emit('perk', { id });
    return true;
  }

  // ---------------------------------------------------------------- away, save, load

  applyOffline(sec) {
    const cap = (OFFLINE_HOURS + 8 * this.perks.train) * 3600;
    const used = clamp(num(sec), 0, cap);
    let rate = 0;
    for (let i = 0; i < REGULARS.length; i++) rate += this.regRate(i, true);
    const won = rate * used;
    if (won > 0) this.earn(won);
    return { sec: num(sec), used, capped: sec > cap, won };
  }

  toJSON() {
    const { seed, time, balls, tonight, nightTime, seat, dial, machines, regs, hands, coinOn, gold, goldEver, nights, perks, prizes, won, wonAt, stats } = this;
    return { v: 1, seed, time, balls, tonight, nightTime, seat, dial, machines, regs, hands, coinOn, gold, goldEver, nights, perks, prizes, won, wonAt, stats };
  }

  // Reads any save, old or damaged: missing or broken fields fall back to a fresh night.
  static fromJSON(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.machines)) throw new Error('not a save');
    const g = new Game(num(d.seed, 1));
    const pos = (v, dflt = 0) => Math.max(0, num(v, dflt));
    for (const k of Object.keys(g.perks)) g.perks[k] = clamp(Math.floor(pos(d.perks && d.perks[k])), 0, PERKS[k].max);
    g.gold = pos(d.gold); g.goldEver = pos(d.goldEver); g.nights = Math.max(1, Math.floor(pos(d.nights, 1)));
    g.prizes = PRIZES.map((p) => p.id).filter((id) => Array.isArray(d.prizes) && d.prizes.includes(id));
    g.openNight();
    for (const k of ['time', 'balls', 'tonight', 'nightTime', 'wonAt']) g[k] = pos(d[k]);
    g.won = !!d.won;
    g.dial = clamp(num(d.dial, 38), 0, 100);
    g.machines = g.machines.map((m, i) => {
      const s = d.machines[i] || {};
      const lv = (v, max) => clamp(Math.floor(pos(v)), 0, max);
      return { pay: lv(s.pay, 1000), open: lv(s.open, MACHINE_UPS.open.max), special: lv(s.special, MACHINES[i].special.max), paid: Math.max(m.paid, pos(s.paid)), beaten: m.beaten || !!s.beaten };
    });
    g.regs = g.regs.map((_, i) => Math.floor(pos(d.regs && d.regs[i])));
    for (const k of Object.keys(g.hands)) g.hands[k] = clamp(Math.floor(pos(d.hands && d.hands[k], g.hands[k])), 0, HAND_UPS[k].max);
    g.coinOn = !!g.hands.coin && d.coinOn !== false;
    const seat = Math.floor(pos(d.seat));
    g.seat = seat < MACHINES.length && g.unlocked(seat) ? seat : 0;
    if (d.stats) {
      for (const k of Object.keys(g.stats)) if (k !== 'byMachine') g.stats[k] = pos(d.stats[k]);
      g.stats.byMachine = g.stats.byMachine.map((_, i) => pos(d.stats.byMachine && d.stats.byMachine[i]));
    }
    g.rng = makeRng((num(d.seed, 1) + Math.floor(g.time * 1000)) >>> 0);
    return g;
  }
}
