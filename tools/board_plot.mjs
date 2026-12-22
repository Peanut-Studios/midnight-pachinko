// Draws the boards with ball trails to build/boards/<kind>.png, to check nails by eye.
// Usage: node tools/board_plot.mjs [kind|all] [dial=30]
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { Board } from '../game/js/board.js';
import { LAYOUTS } from '../game/js/layouts.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const kinds = !process.argv[2] || process.argv[2] === 'all' ? Object.keys(LAYOUTS) : [process.argv[2]];
const dial = Number(process.argv[3] || 30);
let html = '<body style="margin:0;display:flex;flex-wrap:wrap;background:#eee">';
for (const kind of kinds) {
  const b = new Board(kind, 3);
  const trails = {};
  let next = 0;
  while (b.time < 30) {
    if (b.time > next && b.time < 24) { b.launch(b.fever && b.attacker ? 96 : dial); next += 1; }
    b.tick(1 / 120); b.drain();
    for (const q of b.balls) (trails[q.id] = trails[q.id] || []).push(`${q.x.toFixed(1)},${q.y.toFixed(1)}`);
  }
  const u = b.layout.unit; const a = b.attacker;
  html += `<svg width="520" height="520" viewBox="-1 -1 102 102"><circle cx="50" cy="50" r="49" fill="#fff" stroke="#000" stroke-width=".4"/>
  ${Object.values(trails).map((t, i) => `<polyline points="${t.join(' ')}" fill="none" stroke="hsl(${i * 47} 80% 45%)" stroke-width=".25"/>`).join('')}
  ${u ? `<rect x="${u.x0}" y="${u.y0}" width="${u.x1 - u.x0}" height="${u.y1 - u.y0}" rx="3" fill="#cde8"/>` : ''}
  ${a ? `<rect x="${a.x - a.w / 2}" y="${a.y}" width="${a.w}" height="4" fill="#f80"/>` : ''}
  ${b.mills.map((m) => `<circle cx="${m.x}" cy="${m.y}" r="${m.r}" fill="#8c8"/>`).join('')}
  ${b.pockets.map((p) => `<rect x="${p.x - p.w / 2}" y="${p.y}" width="${p.w}" height="4" fill="#d33"/><text x="${p.x}" y="${p.y + 7}" font-size="2.5" text-anchor="middle">${p.id}</text>`).join('')}
  ${b.nails.map((n) => `<circle cx="${n.x}" cy="${n.y}" r=".5" fill="#a80"/>`).join('')}<text x="1" y="5" font-size="4">${kind}</text></svg>`;
}
fs.mkdirSync('build/boards', { recursive: true });
const br = await chromium.launch();
const page = await br.newPage({ viewport: { width: kinds.length > 1 ? 1560 : 520, height: kinds.length > 1 ? 1040 : 520 } });
await page.setContent(html);
await page.screenshot({ path: `build/boards/${kinds.length > 1 ? 'all' : kinds[0]}.png` });
await br.close();
