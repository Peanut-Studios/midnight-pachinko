// The playtest bot: plays the real game through the same actions as the page. It aims the dial, shoots right
// during jackpots, buys what pays back soonest, moves to a new machine when one opens and closes up when a
// night is worth it. decide(game) returns one action, or null.
import { MACHINES, MACHINE_UPS, HAND_UPS, REGULARS, PRIZES, PERKS, payMul, regMul, rateFor } from './data.js';

export class Bot {
  // skill 'aim': finds each machine's good spot and shoots right. 'lazy': never touches the dial after the start.
  constructor({ skill = 'aim', prestige = true } = {}) { this.skill = skill; this.prestige = prestige; this.lastClose = 0; }

  // Rough balls a second gained by one more level, over its cost: the smaller the payback the better.
  offers(g) {
    const out = [];
    const you = Math.max(g.recent, g.unit(g.seat) * g.rate * 0.8);
    const add = (kind, i, gain) => { const c = g.cost(kind, i); if (g.level(kind, i) < g.max(kind, i) && gain > 0) out.push({ kind, i, cost: c, wait: c / gain }); };
    const s = g.seat; const m = g.machines[s];
    add('pay', s, you * (payMul(m.pay + 1) / payMul(m.pay) - 1));
    add('open', s, you * 0.16);
    add('special', s, you * 0.14);
    add('coin', s, you * 2);
    add('speed', s, you * (rateFor(1) / rateFor(0) - 1));
    add('gold', s, you * 0.09);
    add('right', s, MACHINES[s].no >= 3 ? you * 0.4 : 0);
    REGULARS.forEach((_, i) => {
      if (!g.unlocked(i) || i === s) return;
      const lv = g.regs[i]; const m1 = MACHINES[i];
      const now = g.regRate(i);
      const next = lv ? now * (regMul(lv + 1) / regMul(lv)) : 1.1 * m1.ev * m1.base * payMul(g.machines[i].pay) * g.regAll;
      add('reg', i, next - now);
    });
    const p = PRIZES.find((q) => !g.has(q.id));
    if (p) out.push({ kind: 'prize', id: p.id, cost: p.cost, wait: p.cost / Math.max(1, g.income * 0.3) });
    return out.sort((a, b) => a.wait - b.wait);
  }

  decide(g) {
    if (!g.hold && !(g.coinOn && g.hands.coin)) return { act: 'hold', on: true };
    if (g.attendant > 0 && g.attendant < 12) return { act: 'tray' };
    if (this.skill === 'aim') {
      const want = g.board.wantRight ? 98 : MACHINES[g.seat].aim;
      if (Math.abs(g.dial - want) > 1 && !(g.hands.right && g.board.wantRight)) return { act: 'dial', to: want };
    }
    // Sit at the newest open machine (finish a running jackpot first).
    let top = 0;
    MACHINES.forEach((_, i) => { if (g.unlocked(i)) top = i; });
    if (g.seat < top && !g.jackpot && !g.board.duel) return { act: 'sit', to: top };
    if (g.gold > 0) {
      const p = Object.keys(PERKS).filter((k) => g.canPerk(k)).sort((a, b) => g.perkCost(a) - g.perkCost(b))[0];
      if (p) return { act: 'perk', id: p };
    }
    if (this.prestige && !g.won && g.canClose && !g.jackpot) {
      const bars = g.goldFor();
      const stuck = !g.machines[g.seat].beaten && (MACHINES[g.seat].limit - g.machines[g.seat].paid) / Math.max(1, g.income) > 480;
      if (bars >= Math.max(5, g.goldEver * 0.9) && stuck && g.nightTime > 300) return { act: 'close' };
    }
    const best = this.offers(g).slice(0, 2).find((o) => g.balls >= o.cost);
    if (best) return best.kind === 'prize' ? { act: 'prize', id: best.id } : { act: 'buy', kind: best.kind, i: best.i };
    return null;
  }

  // Applies a decision straight to the rules (Node runs; the browser smoke test clicks instead).
  play(g) {
    for (let k = 0; k < 40; k++) {
      const d = this.decide(g);
      if (!d) return;
      if (d.act === 'hold') g.setHold(d.on);
      else if (d.act === 'tray') g.takeTray();
      else if (d.act === 'dial') g.setDial(d.to);
      else if (d.act === 'sit') g.sit(d.to);
      else if (d.act === 'perk') g.buyPerk(d.id);
      else if (d.act === 'close') { if (!g.closeUp()) return; } else if (d.act === 'prize') g.buyPrize(d.id);
      else if (d.act === 'buy') g.buy(d.kind, d.i);
    }
  }
}
