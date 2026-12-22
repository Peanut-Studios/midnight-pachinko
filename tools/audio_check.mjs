// Measures every synthesized sound and checks that play() is instant.
// Offline: each sound goes through the real mix; it must be audible and must not clip. Peaks must sit
// within 18 dB of each other: ticks of a few milliseconds and long fanfares only compare fairly by peak.
// Live: after a click, every play() must start at the context's own clock and cost almost no main thread time.
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve('.'); const browser = await chromium.launch(); const page = await browser.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/tools/audio_check.html`); await page.waitForSelector('body[data-ready="1"]');
let fail = 0; const bad = (m) => { console.log(`FAIL ${m}`); fail++; }; const f = (x) => x.toFixed(1).padStart(6);
const names = await page.evaluate(() => window.SOUND_NAMES); const loud = []; const peaks = [];
console.log('sound        peak dB  loudest 100 ms');
for (const name of names) {
  const r = await page.evaluate((x) => window.measure(x), name); loud.push(r.st); peaks.push(r.peak); console.log(`${name.padEnd(12)} ${f(r.peak)}  ${f(r.st)}`);
  if (r.peak < -26) bad(`${name} is too quiet (${r.peak.toFixed(1)} dBFS peak)`); if (r.peak > -0.2) bad(`${name} clips`);
}
const spread = Math.max(...peaks) - Math.min(...peaks); const avg = loud.reduce((a, b) => a + b, 0) / loud.length; console.log(`peak spread ${spread.toFixed(1)} dB, average ${avg.toFixed(1)}`); if (spread > 18) bad(`effects are ${spread.toFixed(1)} dB apart`);
for (const name of ['march', 'syne', 'hall']) { const r = await page.evaluate((x) => window.measure(x), name); console.log(`${name.padEnd(12)} ${f(r.peak)}  ${f(r.st)}  rms ${f(r.rms)}`); if (r.peak < -34 || r.peak > -0.2) bad(`${name} level`); if (name === 'hall' && r.rms > avg - 8) bad('the hall drowns the effects'); }
await page.click('#unlock'); await page.waitForFunction(() => window.audio.ctx && window.audio.ctx.state === 'running', null, { timeout: 5000 }).catch(() => bad('sound did not start after a click'));
const live = await page.evaluate(() => {
  const rows = window.SOUND_NAMES.map((name) => { window.__starts.length = 0; const t = performance.now(); window.audio.play(name, { force: true }); return { name, ms: performance.now() - t, nodes: window.__starts.length, lag: Math.min(...window.__starts.map((s) => (s.when === 0 ? 0 : s.when - s.now))) }; });
  window.__starts.length = 0; window.audio.last = {}; window.audio.handle([...Array(60)].map(() => ({ type: 'nail', v: 60 })), {}); const burst = window.__starts.length;
  window.audio.setMuted(true); window.__starts.length = 0; window.audio.play('buy', { force: true }); const muted = window.__starts.length; window.audio.setMuted(false); return { rows, burst, muted };
});
for (const r of live.rows) { if (!r.nodes) bad(`${r.name} made no sound`); if (r.lag > 0.002) bad(`${r.name} starts ${(r.lag * 1000).toFixed(1)} ms late`); if (r.ms > 15) bad(`${r.name} took ${r.ms.toFixed(1)} ms to start`); }
console.log(`slowest play() ${Math.max(...live.rows.map((r) => r.ms)).toFixed(2)} ms, worst delay ${(Math.max(...live.rows.map((r) => r.lag)) * 1000).toFixed(2)} ms, 60 nails in a frame make ${live.burst} ticks`);
if (live.burst > 3) bad('too many ticks at once'); if (live.muted) bad('muted sound still plays'); if (errors.length) bad(errors.join('; '));
await browser.close(); server.close(); console.log(fail ? `AUDIO CHECK FAIL (${fail})` : 'AUDIO CHECK PASS'); process.exit(fail ? 1 : 0);
