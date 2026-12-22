// Browser smoke test: opens the real page, plays by hand (mouse, keys, wheel), then lets the playtest bot play
// through the real buttons to its first closing time, reloads, comes back from being away, and breaks the house.
// Fails on any script error. Saves screenshots to build/screens.
// ?manual stops the real-time clock: the test drives it with __pw.advance, so slow software 3D cannot change results.
// Four parts run side by side: 'play' (by hand, then the bot to closing time), 'return' (saving, being away, the
// ending) and 'phone' (an upright phone)
// and 'rest' (the picture is drawn less often when nobody needs it).
// Run: node tests/smoke.mjs [dir] [part]   (dir defaults to game/; verify.sh passes build/web)
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';

const part = process.argv[3];
if (!part) {
  const codes = await Promise.all(['play', 'return', 'phone', 'rest'].map((name) => new Promise((res) => { const c = spawn(process.execPath, [fileURLToPath(import.meta.url), process.argv[2] || 'game', name]); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => { console.log(`-- ${name}\n${out.trim()}`); res(code); }); })));
  console.log(codes.every((c) => c === 0) ? 'SMOKE PASS' : 'SMOKE FAIL'); process.exit(codes.every((c) => c === 0) ? 0 : 1);
}
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = process.argv[2] || 'game'; const OUT = process.env.SCREENS || 'build/screens'; fs.mkdirSync(OUT, { recursive: true });
const server = await serve(dir); const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const errors = []; const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
function watch(p) { p.setDefaultTimeout(60000); p.on('pageerror', (e) => errors.push(String(e.stack || e))); p.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|ReadPixels/.test(m.text())) errors.push(m.text()); }); p.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`)); }
const ready = (p) => p.waitForSelector('body[data-ready="1"]', { timeout: 90000 });
let page;
const st = (fn, arg) => page.evaluate(fn, arg); const advance = (sec) => st((s) => window.__pw.advance(s), sec);
// With ?manual the page draws nothing by itself; a picture lets the camera arrive and draws one frame.
const shot = async (name) => { await st(() => window.__pw.settle()); await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/${name}.png` }); };
const click = (sel) => page.locator(sel).first().click({ force: true });

if (part === 'play') {
page = await context.newPage(); watch(page); await page.goto(`${base}?seed=4242&manual`); await ready(page); await shot('01-title');
check(await page.locator('#card h1').innerText().then((t) => /Midnight\s+Pachinko/.test(t)), 'title screen');
await click('[data-act=start]'); await shot('02-seat');

// ---------- by hand ----------
const b = await page.locator('#shoot').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await advance(6); await page.mouse.up(); const s1 = await st(() => window.__pw.game.stats.shots); check(s1 > 5, `holding the button shoots (${s1} balls)`); await advance(3); check(await st(() => window.__pw.game.stats.shots) === s1, 'letting go stops');
await page.keyboard.down('Space'); await advance(3); await page.keyboard.up('Space'); check(await st(() => window.__pw.game.stats.shots) > s1, 'Space shoots');
const d0 = await st(() => window.__pw.game.dial); await page.mouse.move(400, 300); await page.mouse.wheel(0, -200); check(await page.waitForFunction((d) => window.__pw.game.dial > d, d0, { timeout: 5000 }).then(() => true, () => false), 'the wheel turns the handle'); for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowUp');
const db = await page.locator('#dial').boundingBox(); await page.mouse.click(db.x + db.width * 0.62, db.y + 6); const d1 = await st(() => window.__pw.game.dial); check(d1 > 50 && d1 < 68, `clicking the handle's edge turns it there (${d1.toFixed(0)})`);
await page.mouse.move(400, 300); await page.mouse.down(); await advance(1); const held = await st(() => window.__pw.game.hold); await page.mouse.up(); check(held && !(await st(() => window.__pw.game.hold)), 'holding the machine shoots too');

// ---------- the bot, through the page's own buttons ----------
await st(async () => {
  const { Bot } = await import(new URL('js/bot.js', location.href)); const bot = new Bot({ skill: 'aim' }); const $ = (q) => document.querySelector(q); const log = { clicks: 0, missed: 0, seats: new Set() };
  // Clicks what a person could click: on screen, not hidden, not covered.
  const press = (sel) => { const el = $(sel); if (!el) { log.missed++; return false; } el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!r.width || !top || !(el.contains(top) || top.contains(el))) { log.missed++; log.last = sel; return false; } el.click(); log.clicks++; return true; };
  const tab = (t) => { if (window.__pw.ui.tab !== t) press(`[data-tab=${t}]`); };
  window.__bot = { log, press, tab, step() {
    const g = window.__pw.game; const d = bot.decide(g); if (!d) return false;
    if (d.act === 'hold') { if (g.hands.coin) return press('#coin'); g.setHold(true); return true; } if (d.act === 'tray') return press('#trayBtn'); if (d.act === 'dial') { g.setDial(d.to); return true; } if (d.act === 'sit') return press(`[data-act=sit][data-i="${d.to}"]`);
    if (d.act === 'perk') { tab('gold'); return press(`[data-act=perk][data-id=${d.id}]`); } if (d.act === 'close') { log.wantClose = true; return false; } if (d.act === 'prize') { tab('prizes'); return press(`[data-act=prize][data-id=${d.id}]`); }
    tab(d.kind === 'reg' ? 'regulars' : 'machine'); return press(`[data-act=buy][data-kind=${d.kind}][data-i="${d.i}"]`);
  } };
});
const play = (sec) => st((n) => { const { log } = window.__bot; const g = window.__pw.game; for (let t = 0; t < n && !log.wantClose; t++) { window.__pw.advance(1); for (let k = 0; k < 12; k++) if (!window.__bot.step()) break; if (g.jackpot) log.jackpot = true; log.seats.add(g.seat); if (window.__wantFever && g.board.fever && g.board.fever.round > 1) { window.__wantFever = false; break; } } return { t: g.time, balls: g.balls, clicks: log.clicks, missed: log.missed, last: log.last, seats: log.seats.size, close: !!log.wantClose, beaten: g.machines.filter((m) => m.beaten).length, jackpots: g.stats.jackpots, regs: g.regs.filter(Boolean).length, prizes: g.prizes.length, seat: g.seat }; }, sec);
let r = await play(100); await st(() => window.__pw.ui.setTab('machine')); await shot('03-tulips'); let shots = 0;
for (let i = 0; i < 40 && !r.close; i++) { r = await play(60); if (r.seat === 1 && shots === 0) { shots = 1; await st(() => window.__pw.ui.setTab('machine')); await shot('04-wing'); } if (r.seat >= 2 && shots === 1) { shots = 2; await st(() => { window.__wantFever = true; }); r = await play(400); await shot('05-jackpot'); } }
console.log(JSON.stringify(r)); check(r.clicks > 60, `the bot played with ${r.clicks} real clicks`); check(r.missed < r.clicks * 0.05, `buttons were where they should be (${r.missed} misses, last ${r.last})`); check(r.beaten >= 2 && r.seats >= 3, `it beat ${r.beaten} machines and used ${r.seats} seats`); check(r.jackpots > 2 && r.regs > 0 && r.prizes > 0, `${r.jackpots} jackpots, ${r.regs} regulars, ${r.prizes} prizes`); check(r.close, 'and it wants to close up');

// ---------- looking around, closing time ----------
await click('[data-tab=regulars]'); await click('[data-act=look-left]'); await shot('06-regulars'); await click('[data-act=seat]').catch(() => {}); await click('[data-tab=prizes]'); await shot('07-prizes');
await click('[data-tab=gold]'); await shot('08-gold'); const bars = await st(() => window.__pw.game.goldFor()); await click('[data-act=closeup]'); await click('[data-act=closeup-yes]'); const n2 = await st(() => ({ n: window.__pw.game.nights, gold: window.__pw.game.gold, balls: window.__pw.game.balls })); check(n2.n === 2 && n2.gold === bars && n2.balls === 0, `closing time paid ${n2.gold} gold bars`);
const perk = await page.locator('[data-act=perk].can').first(); if (await perk.count()) await perk.click({ force: true }); check(await st(() => window.__pw.game.gold) < bars, 'gold buys a perk'); await advance(30);

await page.close();
}

// ---------- saving, coming back two hours later ----------
if (part === 'return') {
page = await context.newPage(); watch(page); await page.goto(`${base}?seed=77&manual`); await ready(page); await click('[data-act=start]');
const rec = await st(() => { const g = window.__pw.game; g.goldEver = g.gold = 6; g.nights = 2; g.prizes = ['coffee', 'choco']; g.machines[0].beaten = true; g.regs[0] = 10; window.__pw.sit(1); g.balls = 500; window.__pw.save(); return localStorage.getItem('midnight-pachinko.save.v1'); });
check(!!rec, 'the game saves'); await page.close(); const aged = JSON.stringify({ ...JSON.parse(rec), savedAt: Date.now() - 2 * 3600e3 });
const later = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await later.addInitScript((r) => { if (!localStorage.getItem('midnight-pachinko.save.v1')) localStorage.setItem('midnight-pachinko.save.v1', r); }, aged);
page = await later.newPage(); watch(page); await page.goto(`${base}?manual`); await ready(page); check(await page.locator('[data-act=start]').innerText() === 'Back to your seat', 'the title offers your seat back'); await click('[data-act=start]'); await shot('09-away');
const back = await st(() => ({ gold: window.__pw.game.goldEver, balls: Math.floor(window.__pw.game.balls), prizes: window.__pw.game.prizes.length, modal: document.getElementById('modal').dataset.kind })); check(back.gold === 6 && back.prizes === 2, 'gold and prizes came back'); check(back.modal === 'away' && back.balls > 5000, `regulars earned while away (${back.balls} balls)`); await click('#card [data-act=close]');

// ---------- settings, breaking the house ----------
await click('[data-act=settings]'); check((await page.locator('#code').inputValue()).length > 100, 'settings show a save code'); await shot('10-settings'); await click('#card [data-act=set][data-v=low]'); await click('#card [data-act=close]');
await st(() => { const g = window.__pw.game; g.machines.forEach((m, i) => { m.beaten = i < 5; m.pay = 60; }); g.hands.coin = 1; g.hands.speed = 10; g.coinOn = true; g.regs = [40, 40, 40, 30, 20, 0]; window.__pw.sit(5); g.setDial(60); window.__pw.ui.setTab('machine'); g.balls = 3e12; g.tonight = 4e12; window.__pw.advance(20); }); await shot('11-ginga');
await st(() => { const g = window.__pw.game; g.machines[5].paid = 40e12 - 5; for (let i = 0; i < 60 && !g.won; i++) window.__pw.advance(1); }); await page.waitForTimeout(200); check(await st(() => document.getElementById('modal').dataset.kind) === 'won', 'beating Ginga wins the game'); await shot('12-won'); await click('#card [data-act=close]'); await page.close();

}

// ---------- a phone held upright ----------
if (part === 'phone') {
const phone = await context.newPage(); watch(phone); await phone.setViewportSize({ width: 390, height: 844 }); await phone.goto(`${base}?manual&fresh&seed=7`); await ready(phone); await phone.locator('[data-act=start]').click({ force: true }); await phone.evaluate(() => { const g = window.__pw.game; g.balls = 900; g.stats.earned = 900; g.setDial(59); g.setHold(true); window.__pw.advance(12); }); await phone.evaluate(() => window.__pw.settle()); await phone.waitForTimeout(350); await phone.screenshot({ path: `${OUT}/13-phone.png` });
const off = await phone.evaluate(() => [...document.querySelectorAll('#hud button, #tabs button, .seat, #dial, #balls')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && getComputedStyle(e).pointerEvents !== 'none' && getComputedStyle(e).visibility !== 'hidden' && (q.left < -1 || q.right > innerWidth + 1 || q.top < -1 || q.bottom > innerHeight + 1); }).map((e) => e.id || e.textContent)); check(!off.length, `everything fits on a phone ${off.join(', ')}`);
}

// ---------- resting: frames are counted with drawing switched off, so software 3D does not slow the clock ----------
if (part === 'rest') {
page = await context.newPage(); watch(page); await page.goto(`${base}?manual&fresh&seed=7`); await ready(page);
const rate = () => st(() => window.__pw.rate); const count = () => st(async () => { const a = window.__pw.frames; const t = performance.now(); await new Promise((r) => { setTimeout(r, 2500); }); return ((window.__pw.frames - a) / (performance.now() - t)) * 1000; });
check(await rate() === 30, 'the title draws 30 times a second'); await click('[data-act=start]'); await st(() => window.__pw.settle()); await page.mouse.move(300, 300); check(await rate() === 60, 'playing draws 60 times a second');
await click('[data-act=settings]'); check(await rate() === 30, 'an open card slows it down'); await click('#card [data-act=set][data-name=fps][data-v="30"]'); await click('#card [data-act=close]'); check(await rate() === 30, 'the player can choose 30'); await click('[data-act=settings]'); await click('#card [data-act=set][data-name=fps][data-v="60"]'); await click('#card [data-act=close]'); check(await rate() === 60, 'and go back to 60');
await st(() => { const real = performance.now.bind(performance); performance.now = () => real() + 21000; }); check(await rate() === 30, 'watching for 20 seconds slows it down'); await page.mouse.move(320, 300); check(await rate() === 60, 'a move of the mouse wakes it'); await st(() => { document.hasFocus = () => false; }); check(await rate() === 15, 'another window in front slows it further'); const n = await count(); check(n > 4 && n < 20, `frames really are skipped (${n.toFixed(0)} a second)`);
await page.close(); page = await context.newPage(); watch(page); await page.goto(`${base}?fresh&seed=7`); await ready(page); check(await st(() => window.__pw.scene.starved && window.__pw.scene.quality === 'low' && window.__pw.scene.canvas.width * window.__pw.scene.canvas.height < 4e5), 'a browser without a graphics card gets a small, light picture');
}

check(!errors.length, `no script errors ${errors.slice(0, 5).join(' | ')}`); await browser.close(); server.close(); console.log(failures.length ? `part ${part}: FAIL (${failures.length}): ${failures.join('; ')}` : `part ${part}: ok`); process.exit(failures.length ? 1 : 0);
