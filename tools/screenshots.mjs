// Takes the store page screenshots (1280x720) from the real game into itch/screenshots/.
// Run after a visual change: node tools/screenshots.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = 'itch/screenshots'; fs.mkdirSync(OUT, { recursive: true });
const server = await serve('game');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(60000);
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${server.address().port}/?manual&fresh&seed=8&quality=high`); await page.waitForSelector('body[data-ready="1"]');
await page.evaluate(() => document.querySelector('[data-act=start]').click());

// A believable evening: machines beaten up to `seat`, upgrades bought along the way.
const evening = (o) => page.evaluate((q) => {
  const g = window.__pw.game, first = q.seat === 0; g.machines.forEach((m, i) => { m.beaten = i < q.seat; m.pay = i < q.seat ? 28 : first ? 6 : 17; m.open = first ? 1 : 3; m.special = first ? 1 : 3; m.paid = i < q.seat ? [3012, 111e3, 4.6e6, 421e6, 70.4e9][i] : 0; });
  g.regs = g.regs.map((_, i) => (i < q.seat ? 14 - i : 0)); Object.assign(g.hands, { coin: 1, speed: first ? 2 : 8, gold: first ? 0 : 6, right: 1 }); g.coinOn = true; g.prizes = q.prizes; g.gold = first ? 0 : 4; g.goldEver = first ? 0 : 11; g.nights = first ? 0 : 3; g.balls = q.balls; g.tonight = q.balls * 6; g.nightTime = 1100; g.stats.shots = 9000; g.stats.earned = 1e9; g.stats.jackpots = 31;
  window.__pw.sit(q.seat); g.setDial([59, 57, 56, 56, 54, 60][q.seat]); window.__pw.ui.setTab('machine'); window.__pw.advance(8); g.machines[q.seat].paid = q.paid;
}, o);
// Lets old notices fade, draws one frame, then plays a last moment so fresh numbers rise from the pockets.
// `quick` keeps what the reel screen shows right now (the jackpot card lasts two seconds).
const shot = async (name, quick = false) => {
  await page.evaluate((fast) => { const w = window.__pw; const some = (n) => { for (let i = 0; i < n; i++) w.scene.update(1 / 30, w.game, { closing: false, night: 0.4, jackpots: w.game.stats.jackpots }); }; document.getElementById('toasts').replaceChildren(); document.getElementById('banner').style.visibility = 'hidden'; if (fast) some(12); else w.settle(); for (let i = 0; i < 40; i++) w.fx.draw(0.1); w.advance(fast ? 0.5 : 0.75); if (fast) { some(8); w.scene.draw(); w.fx.draw(0.03); } else w.settle(); }, quick);
  await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/${name}.png` }); console.log(`saved ${OUT}/${name}.png`);
};
await evening({ seat: 3, balls: 2.4e7, paid: 1.63e8, prizes: ['coffee', 'choco', 'cat', 'radio'] });
await page.evaluate(() => { window.__pw.settle(); const g = window.__pw.game; for (let i = 0; i < 4000 && !(g.board.fever && g.board.fever.round === 1 && g.board.balls.length > 14); i++) window.__pw.advance(0.25); }); await shot('1-jackpot', true);
await page.evaluate(() => { document.querySelector('[data-tab=regulars]').click(); window.__pw.setView('left'); }); await shot('2-regulars');
await page.evaluate(() => { document.querySelector('[data-tab=prizes]').click(); }); await shot('3-prizes');
await evening({ seat: 0, balls: 640, paid: 1870, prizes: [] }); await shot('4-tulips');
await evening({ seat: 5, balls: 8.4e11, paid: 1.72e13, prizes: ['coffee', 'choco', 'cat', 'radio', 'shades', 'perfume', 'watch'] }); await shot('5-ginga');
await browser.close(); server.close();
