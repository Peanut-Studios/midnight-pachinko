// Prints a bot game's timeline. Usage: node tools/balance.mjs [aim|lazy] [seed=1] [hours=4] [quiet]
import { Game } from '../game/js/logic.js';
import { Bot } from '../game/js/bot.js';
import { MACHINES } from '../game/js/data.js';
import { fmt, clock } from '../game/js/format.js';

export function run(skill, seed, hours, log = () => {}) {
  const g = new Game(seed); const bot = new Bot({ skill });
  const marks = [];
  while (g.time < hours * 3600 && !g.won) {
    g.step(0.5); bot.play(g);
    for (const e of g.drain()) {
      if (e.type === 'beaten') { marks.push(`N${g.nights} M${e.machine + 1} ${clock(g.time)}`); log(`${clock(g.time).padStart(8)}  night ${g.nights} (${clock(g.nightTime)})  beat ${MACHINES[e.machine].name}  income ${fmt(g.income)}/s idle ${fmt(g.idleRate)}/s  hands ${JSON.stringify(g.hands)} regs ${g.regs} pay ${g.machines.map((m) => m.pay)}`); }
      if (e.type === 'closed') log(`${clock(g.time).padStart(8)}  CLOSED UP: ${e.bars} bars (${g.goldEver} ever), night ${e.night}`);
      if (e.type === 'prize') log(`${clock(g.time).padStart(8)}  prize ${e.id}`);
    }
  }
  return { g, marks };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { g } = run(process.argv[2] || 'aim', Number(process.argv[3] || 1), Number(process.argv[4] || 4), console.log);
  console.log(`${g.won ? 'WON' : 'not yet'} at ${clock(g.time)}, nights ${g.nights}, bars ${g.goldEver}, jackpots ${g.stats.jackpots}, perks ${JSON.stringify(g.perks)}`);
  console.log(`tonight ${fmt(g.tonight)}, seat ${g.seat + 1}, paid ${g.machines.map((m) => fmt(m.paid))}`);
}
