// The playtest: checks the rules, then lets bots play whole games and pins how long they take.
// Run: node tests/playtest.mjs   (bot games run side by side in worker threads)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { Game } from '../game/js/logic.js';
import { Board } from '../game/js/board.js';
import { LAYOUTS } from '../game/js/layouts.js';
import { MACHINES, MACHINE_UPS, HAND_UPS, REGULARS, PRIZES, PERKS, GOLD, payMul, rateFor } from '../game/js/data.js';
import { Saver } from '../game/js/save.js';
import { clock } from '../game/js/format.js';
import { run } from '../tools/balance.mjs';

if (!isMainThread) {
  const { job } = workerData;
  if (job.type === 'game') { const { g, marks } = run(job.skill, job.seed, job.hours); parentPort.postMessage({ won: g.won, time: g.time, nights: g.nights, bars: g.goldEver, jackpots: g.stats.jackpots, marks, prizes: g.prizes.length }); } else {
    // One machine for `sec` seconds at one dial: what a ball returns, and which jackpots came.
    const b = new Board(job.kind, 99, {}); let units = 0; let shots = 0; let bad = 0; const seen = {}; let feed = 0; let start = 0; let calm = 0;
    for (let t = 0; t < job.sec; t += 0.1) { feed += 0.1 * 1.7; while (feed >= 1) { feed--; if (b.launch(b.wantRight && !job.stay ? 98 : job.dial)) { shots++; if (!b.fever) calm++; } } b.step(0.1); for (const e of b.drain()) { seen[e.type] = (seen[e.type] || 0) + 1; if (e.type === 'pay') units += e.units; if (e.type === 'pocket' && e.kind === 'start' && !b.fever) start++; } for (const q of b.balls) if (!(q.x > -30 && q.x < 130 && q.y > -30 && q.y < 130)) bad++; }
    parentPort.postMessage({ ev: units / shots, start: start / calm, seen, bad, stuck: b.balls.length });
  }
} else {
  let fails = 0; let n = 0; const check = (ok, what) => { n++; if (!ok) { fails++; console.log(`FAIL ${what}`); } };
  const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));

  // ---------- data ----------
  check(MACHINES.length === 6 && REGULARS.length === 6, 'six machines, six regulars');
  check(MACHINES.every((m, i) => LAYOUTS[m.id] && (!i || (m.limit > MACHINES[i - 1].limit && m.base > MACHINES[i - 1].base))), 'every machine has a board, pays more and holds out longer than the last');
  check(PRIZES.every((p, i) => !i || p.cost > PRIZES[i - 1].cost), 'prizes get dearer along the shelf');

  // ---------- shooting ----------
  { const g = new Game(1); g.step(5); check(g.stats.shots === 0 && g.balls === 0, 'nothing is shot until the handle is held'); g.setHold(true); g.setDial(59); g.step(10); check(g.stats.shots >= 10 * rateFor(0) * 0.8 && g.stats.shots <= 10 * rateFor(0) + 2, `the handle fires at its rate (${g.stats.shots})`); g.step(50); check(g.balls > 0 && near(g.balls, g.tonight) && near(g.balls, g.machines[0].paid), 'winnings go to the tray, the night and the machine'); g.setDial(500); check(g.dial === 100, 'dial stops at 100'); g.setDial(-3); check(g.dial === 0, 'dial stops at 0'); }
  // ---------- buying ----------
  { const g = new Game(2); check(!g.buy('pay', 0), 'cannot buy with an empty tray'); g.balls = 1e4; const c = g.cost('pay', 0); const u = g.unit(0); check(g.buy('pay', 0) && near(g.balls, 1e4 - c) && g.unit(0) > u, 'buying takes the price and raises the payout'); check(g.cost('pay', 0) > c, 'the next level costs more'); check(!g.sit(1) && g.seat === 0, 'a closed machine cannot be played'); check(!g.canBuy('reg', 1), 'no regular on a closed machine');
    check(g.buy('coin') && g.hands.coin === 1, 'the coin can be bought'); if (!g.coinOn) g.toggleCoin(); g.step(5); check(g.stats.shots > 0, 'the coin fires the handle alone'); const s = g.stats.shots; g.toggleCoin(); g.step(5); check(g.stats.shots === s, 'and stops when it is taken out');
    g.balls = 1e30; for (const k of Object.keys(HAND_UPS)) { while (g.buy(k)); check(g.hands[k] === HAND_UPS[k].max, `${k} stops at its top level`); } while (g.buy('open', 0)); check(g.machines[0].open === MACHINE_UPS.open.max, 'nails stop at their top level'); const before = g.machines[0].pay; check(g.buyMany('pay', 0, 10) === 10 && g.machines[0].pay === before + 10, 'ten at once'); check(near(payMul(50) / payMul(49), payMul(25) / payMul(24), 0.1) && payMul(25) / payMul(24) > 1.8, 'payouts double every 25 levels'); }
  // ---------- beating a machine, regulars ----------
  { const g = new Game(3); g.machines[0].paid = MACHINES[0].limit - 1; g.setHold(true); g.setDial(59); let beaten = 0; for (let i = 0; i < 400 && !beaten; i++) { g.step(0.5); beaten += g.drain().filter((e) => e.type === 'beaten').length; } check(beaten === 1 && g.unlocked(1) && !g.unlocked(2), 'reaching the limit beats the machine and opens only the next'); check(g.sit(1) && g.seat === 1, 'and you can sit there'); g.setHold(false); g.balls = 1e6; check(g.buy('reg', 0) && g.idleRate > 0, 'a regular earns on the old seat'); const r = g.idleRate; g.sit(0); check(g.idleRate === 0, 'but waits while you sit there'); g.sit(1); const b0 = g.balls; g.service = 0; g.nextService = 999; g.attendant = 0; g.nextAttendant = 999; g.boards = {}; g.step(10); check(near(g.balls - b0, r * 10, 0.02), 'idle income is what the counter says');
    const o = g.applyOffline(3600); check(near(o.won, r * 3600, 0.02) && !o.capped, 'an hour away pays an hour of regulars'); const far = g.applyOffline(1e7); check(far.capped && far.used === 8 * 3600, 'away time stops at eight hours'); check(g.applyOffline(-50).won === 0 && g.applyOffline(NaN).won === 0, 'a clock turned back pays nothing'); }
  // ---------- prizes, closing time, perks ----------
  { const g = new Game(4); check(g.closeUp() === 0 || !g.closeUp(), 'no closing time on an empty night'); g.balls = PRIZES[1].cost; const p = g.payAll; check(g.buyPrize('choco') && near(g.payAll, p * 1.3) && !g.buyPrize('choco'), 'a prize works at once and is bought once'); g.tonight = 5e9; g.balls = 7; g.machines[0].beaten = g.machines[1].beaten = true; const bars = g.goldFor(); check(bars > 3 && g.canClose, 'a good night is worth gold'); check(g.goldFor(g.nextGoldAt() * 1.001) === bars + 1, 'the next bar comes where the page says'); g.setHold(true); const paid = g.closeUp(); check(paid === bars && g.gold === bars && g.balls === 0 && g.nights === 2 && !g.machines[0].beaten && g.has('choco') && g.tonight === 0, 'closing time trades the night for gold and keeps prizes'); check(near(g.payAll, 1.3 * (1 + GOLD.each * bars)), 'every bar adds to payouts'); g.gold = 1e6; for (const k of Object.keys(PERKS)) { while (g.buyPerk(k)); check(g.perks[k] === PERKS[k].max, `${k} can be bought to its top`); } g.tonight = 5e12; g.machines.forEach((m) => { m.beaten = true; }); g.closeUp(); check(g.seat === PERKS.seat.max && g.machines[g.seat - 1].beaten && g.hands.coin === 1, 'perks shape the next night'); }
  // ---------- extras ----------
  { const g = new Game(5); g.attendant = 10; g.recent = 5; const got = g.takeTray(); check(got > 0 && g.balls === got && g.attendant === 0 && g.takeTray() === 0, 'the tray is taken once'); const u = g.unit(0); g.service = 5; check(g.unit(0) > u, 'service time pays more'); }
  // ---------- saving ----------
  { const { g } = run('aim', 11, 0.4); const j = JSON.parse(JSON.stringify(g)); const h = Game.fromJSON(j); check(JSON.stringify(h.toJSON()) === JSON.stringify(j), 'a save comes back exactly'); const { game } = Saver.importCode(Saver.exportCode(g)); check(near(game.balls, g.balls) && game.prizes.length === g.prizes.length, 'a save code comes back'); let threw = 0; for (const c of ['', 'nonsense', 'eyJhIjoxfQ==']) try { Saver.importCode(c); } catch { threw++; } check(threw === 3, 'a wrong code is refused');
    for (const k of Object.keys(j)) for (const v of [null, 'x', -5, undefined]) { const d = { ...JSON.parse(JSON.stringify(j)), [k]: v }; if (k === 'machines') { check((() => { try { Game.fromJSON(d); return false; } catch { return true; } })(), 'a save without machines is refused'); continue; } const q = Game.fromJSON(d); q.setHold(true); q.step(2); check(Number.isFinite(q.balls) && q.balls >= 0 && Number.isFinite(q.income), `a save with a broken ${k} still plays`); } }
  // Same seed, same game.
  { const a = new Game(9); const b = new Game(9); for (const g of [a, b]) { g.setHold(true); g.setDial(59); g.step(30); } check(a.balls === b.balls && a.stats.shots === b.stats.shots, 'the same seed plays the same'); }
  console.log(`rules: ${n - fails} of ${n} checks pass`);

  // ---------- boards and whole games, in parallel ----------
  const jobs = [
    ...['aim', 'aim', 'aim', 'lazy'].map((skill, i) => ({ type: 'game', skill, seed: i + 1, hours: 4 })),
    ...MACHINES.flatMap((m) => [{ type: 'board', kind: m.id, dial: m.aim, sec: 700, good: true }, { type: 'board', kind: m.id, dial: 30, sec: 200 }, { type: 'board', kind: m.id, dial: 72, stay: true, sec: 200 }])];
  const out = []; let next = 0; await Promise.all([...Array(Math.min(jobs.length, Math.max(2, os.cpus().length)))].map(async () => { while (next < jobs.length) { const k = next++; out[k] = await new Promise((res, rej) => { const w = new Worker(new URL(import.meta.url), { workerData: { job: jobs[k] } }); w.on('message', res); w.on('error', rej); }); } }));
  const wins = { tulip: 'jackpot', wing: 'jackpot', bay: 'jackpot', matsuri: 'jackpot', raijin: 'thunder', ginga: 'jackpot' };
  for (const [k, m] of MACHINES.entries()) { const [good, weak, over] = out.slice(4 + k * 3, 7 + k * 3); console.log(`${m.name.padEnd(14)} aimed ${good.ev.toFixed(2)} a ball (${(good.start * 100).toFixed(0)}% start), dial 30 ${weak.ev.toFixed(2)}, dial 72 ${over.ev.toFixed(2)}, jackpots ${good.seen.jackpot || 0}`); check(good.ev > 0.9 && good.ev < 7, `${m.name} pays a fair amount when aimed`); check(good.ev > over.ev * 1.4, `${m.name} punishes shooting too hard`); if (['bay', 'matsuri', 'raijin'].includes(m.id)) check(good.start > weak.start * 1.5, `${m.name}: aiming finds the start pocket (${(good.start * 100).toFixed(1)}% against ${(weak.start * 100).toFixed(1)}%)`); else check(good.ev > weak.ev * 1.1, `${m.name} rewards aiming`); check(good.seen[wins[m.id]] > 0, `${m.name} hits its ${wins[m.id]}`); check(!good.bad && !weak.bad && !over.bad, `${m.name} keeps its balls on the board`); check(good.stuck < 60, `${m.name} leaves no balls stuck`); }
  jobs.slice(0, 4).forEach((j, i) => { const r = out[i]; console.log(`${j.skill} bot, seed ${j.seed}: ${r.won ? 'broke the house' : 'NOT DONE'} in ${clock(r.time)}, ${r.nights} nights, ${r.bars} bars, ${r.jackpots} jackpots, ${r.prizes} prizes  [${r.marks.slice(0, 2).join(', ')}]`); check(r.won, `the ${j.skill} bot finishes`); const min = r.time / 60; check(j.skill === 'aim' ? min > 30 && min < 75 : min > 40 && min < 130, `the ${j.skill} bot takes a sensible time (${min.toFixed(0)} min)`); check(r.nights >= 3, 'closing time matters'); });
  { const [a, b, c, z] = out; check(z.time > (a.time + b.time + c.time) / 3, 'aiming beats never touching the handle'); }
  console.log(fails ? `PLAYTEST FAIL (${fails} of ${n})` : `PLAYTEST PASS (${n} checks)`); process.exit(fails ? 1 : 0);
}
