// Nail lab: how a board pays for each dial position. Run it after moving nails.
// Usage: node tools/board_lab.mjs [kind|all] [balls=1500] [mods JSON] [aim=follow|fixed]
import { Board } from '../game/js/board.js';
import { LAYOUTS } from '../game/js/layouts.js';

const which = process.argv[2] || 'all';
const N = Number(process.argv[3] || 1500);
const mods = JSON.parse(process.argv[4] || '{}');
const follow = process.argv[5] !== 'fixed';
export function measure(kind, dial, n, m = {}, { right = true, rate = 2 } = {}) {
  const b = new Board(kind, 7 + dial, m);
  const hits = {}; let units = 0; let jackpots = 0; let gate = 0; let foul = 0; let out = 0; let life = 0;
  let next = 0; let fired = 0;
  while (fired < n || b.balls.length) {
    if (b.time >= next && fired < n) { b.launch(right && b.wantRight ? 96 : dial); fired++; next = b.time + 1 / rate; }
    b.tick(1 / 120); life += b.balls.length;
    for (const e of b.drain()) {
      if (e.type === 'pay') { units += e.units; if (e.src === 'gate') gate += e.units; }
      if (e.type === 'pocket') hits[e.id] = (hits[e.id] || 0) + 1;
      if (e.type === 'jackpot') jackpots++;
      if (e.type === 'foul') foul++;
      if (e.type === 'out') out++;
    }
  }
  return { dial, ev: units / n, gate: gate / n, jackpots, foul, out, hits, sec: b.time, life: life / 120 / n };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const kind of which === 'all' ? Object.keys(LAYOUTS) : [which]) {
    console.log(`== ${kind}`);
    for (let d = 0; d <= 100; d += 10) {
      const r = measure(kind, d, N, mods, { right: follow });
      const h = Object.entries(r.hits).map(([k, v]) => `${k}:${(v / N * 100).toFixed(1)}%`).join(' ');
      console.log(`dial ${String(d).padStart(3)}  ev ${r.ev.toFixed(2)} (gate ${r.gate.toFixed(2)})  jp/100s ${(r.jackpots / r.sec * 100).toFixed(2)}  foul ${(r.foul / N * 100).toFixed(0)}%  life ${r.life.toFixed(1)}s  ${h}`);
    }
  }
}
