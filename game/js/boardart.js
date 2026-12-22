// The painted celluloid behind the nails: one 1024 px canvas per machine, drawn in code.
import { MACHINES } from './data.js';
import { LAYOUTS } from './layouts.js';

const S = 1024;
const TAU = Math.PI * 2;
const rng = (seed) => () => { seed = (seed * 16807 + 7) % 2147483647; return seed / 2147483647; };

function canvas(w = S, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function radial(g, x, y, r0, r1, stops) { const f = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([t, c]) => f.addColorStop(t, c)); return f; }
function linear(g, x0, y0, x1, y1, stops) { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, c]) => f.addColorStop(t, c)); return f; }
function rays(g, x, y, n, r, c0, c1, off = 0) {
  for (let i = 0; i < n; i++) {
    g.beginPath(); g.moveTo(x, y);
    g.arc(x, y, r, off + (i / n) * TAU, off + ((i + 1) / n) * TAU);
    g.fillStyle = i % 2 ? c0 : c1; g.fill();
  }
}
function cloud(g, x, y, s, fill, edge) {
  const parts = [[0, 0, 1], [-1.15, 0.3, 0.72], [1.15, 0.28, 0.76], [-2.1, 0.58, 0.44], [2.1, 0.55, 0.48]];
  for (const pass of [0, 1]) {
    g.fillStyle = pass ? fill : edge;
    for (const [dx, dy, r] of parts) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s + (pass ? 0 : 4), 0, TAU); g.fill(); }
  }
  for (const [dx, dy, r] of parts.slice(0, 3)) { // the swirl inside each puff
    g.strokeStyle = edge; g.lineWidth = Math.max(2, s * 0.09); g.beginPath();
    for (let a = 0; a < 4.2; a += 0.2) { const q = r * s * 0.72 * (1 - a / 5.2); g.lineTo(x + dx * s + Math.cos(a + 2.6) * q, y + dy * s + Math.sin(a + 2.6) * q); }
    g.stroke();
  }
}
function tulipFlower(g, x, y, s, a, c0, c1, line) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  g.lineWidth = 0.06; g.strokeStyle = line; g.lineJoin = 'round';
  const petal = (dx, rot, col) => {
    g.save(); g.translate(dx, 0); g.rotate(rot); g.beginPath(); g.moveTo(0, 0.55);
    g.bezierCurveTo(-0.62, 0.45, -0.52, -0.5, 0, -0.95); g.bezierCurveTo(0.52, -0.5, 0.62, 0.45, 0, 0.55); g.closePath();
    g.fillStyle = col; g.fill(); g.stroke(); g.restore();
  };
  petal(-0.3, -0.3, c1); petal(0.3, 0.3, c1); petal(0, 0, c0);
  g.restore();
}
function leaf(g, x0, y0, x1, y1, bend, w, col, line) {
  const mx = (x0 + x1) / 2; const my = (y0 + y1) / 2; const dx = x1 - x0; const dy = y1 - y0; const l = Math.hypot(dx, dy);
  const nx = -dy / l; const ny = dx / l;
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx * (bend + w), my + ny * (bend + w), x1, y1);
  g.quadraticCurveTo(mx + nx * (bend - w), my + ny * (bend - w), x0, y0); g.fillStyle = col; g.fill();
  if (line) { g.strokeStyle = line; g.lineWidth = 5; g.stroke(); }
}
function waves(g, r, cols, line, y0 = 0, y1 = S) { // seigaiha
  for (let row = 0, y = y0; y < y1 + r; y += r * 0.5, row++) {
    for (let x = (row % 2) * r; x < S + r; x += r * 2) {
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.arc(x, y, r * (1 - k * 0.25), Math.PI, 0); g.closePath(); g.fillStyle = cols[k % cols.length]; g.fill();
        if (line) { g.strokeStyle = line; g.lineWidth = 2; g.stroke(); }
      }
    }
  }
}
function waves2(g, w, h, r, shift, col) { // drifting wave lines for the screens
  g.strokeStyle = col; g.lineWidth = 3;
  for (let y = r, row = 0; y < h + r; y += r * 0.9, row++) for (let x = -r * 2 + ((shift * (row % 2 ? 1 : -1)) % (r * 2)); x < w + r * 2; x += r * 2) { g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.6, Math.PI, 0); g.stroke(); }
}
function bolt(g, x0, y0, x1, y1, w, col, glow, rnd) {
  const pts = [[x0, y0]]; const n = 7;
  for (let i = 1; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t + (rnd() - 0.5) * 110, y0 + (y1 - y0) * t + (rnd() - 0.5) * 34]); }
  pts.push([x1, y1]);
  g.lineJoin = 'miter'; g.lineCap = 'round';
  for (const [lw, c] of [[w * 3.4, glow], [w * 1.5, col], [w * 0.55, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
}
function tomoe(g, x, y, r, col) {
  for (let i = 0; i < 3; i++) {
    g.save(); g.translate(x, y); g.rotate((i / 3) * TAU); g.fillStyle = col;
    g.beginPath(); g.arc(0, -r * 0.5, r * 0.34, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(r * 0.34, -r * 0.5); g.quadraticCurveTo(r * 0.5, r * 0.02, r * 0.02, r * 0.16); g.quadraticCurveTo(r * 0.22, -r * 0.14, 0, -r * 0.3); g.closePath(); g.fill();
    g.restore();
  }
}
function fish(g, x, y, s, a, body, fin, line) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.lineWidth = 0.07; g.strokeStyle = line; g.lineJoin = 'round';
  g.fillStyle = fin;
  g.beginPath(); g.moveTo(0.8, 0); g.quadraticCurveTo(1.35, -0.75, 1.65, -0.6); g.quadraticCurveTo(1.35, 0, 1.65, 0.6); g.quadraticCurveTo(1.35, 0.75, 0.8, 0); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-0.3, -0.5); g.quadraticCurveTo(0.2, -1.15, 0.6, -0.7); g.lineTo(0.5, -0.3); g.fill(); g.stroke();
  g.fillStyle = body; g.beginPath(); g.moveTo(-1.15, 0); g.quadraticCurveTo(-0.3, -1, 0.95, 0); g.quadraticCurveTo(-0.3, 1, -1.15, 0); g.fill(); g.stroke();
  g.strokeStyle = fin; g.lineWidth = 0.13; g.beginPath(); g.arc(-0.95, 0, 0.62, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(-0.45, 0, 0.62, -0.75, 0.75); g.stroke();
  g.fillStyle = line; g.beginPath(); g.arc(-0.72, -0.1, 0.1, 0, TAU); g.fill();
  g.restore();
}

// A dragon's head in profile, looking left. About 200 px wide at s = 1.
function dragonHead(g, x, y, s) {
  const L = '#3d0710';
  g.save(); g.translate(x, y); g.rotate(0.12); g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = L;
  const shape = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => { if (!i) g.moveTo(...p); else if (p.length === 2) g.lineTo(...p); else g.quadraticCurveTo(...p); }); g.closePath(); g.fill(); g.stroke(); };
  // Mane, horns, ear.
  shape('#ff6a3a', [[10, -50], [60, -96, 118, -88], [84, -62], [140, -52], [96, -30], [146, -4], [94, 2], [128, 38], [76, 28], [84, 66], [38, 40]]);
  shape('#fff1c4', [[22, -46], [52, -100, 116, -122], [82, -86, 52, -36]]);
  shape('#fff1c4', [[-2, -52], [14, -104, 64, -134], [40, -92, 26, -44]]);
  // Lower jaw, mouth, upper jaw.
  shape('#e39a22', [[36, 20], [0, 58, -62, 50], [-80, 44, -84, 32], [-40, 34, -4, 6]]);
  shape('#7a1016', [[-78, 30], [-36, 34, 2, 4], [-60, 6]]);
  shape('#ffd166', [[52, 22], [70, -18, 40, -48], [6, -68, -24, -46], [-44, -34, -70, -36], [-108, -44, -112, -18], [-112, 4, -86, 8], [-40, 4, -8, 12], [16, 22, 52, 22]]);
  g.fillStyle = '#ffffff'; for (const [a, b, h] of [[-92, 6, 16], [-72, 6, 11], [-54, 6, 11], [-36, 7, 10]]) { g.beginPath(); g.moveTo(a - 6, b); g.lineTo(a, b + h); g.lineTo(a + 6, b); g.fill(); }
  for (const [a, b] of [[-66, 36], [-48, 37], [-30, 33]]) { g.beginPath(); g.moveTo(a - 5, b); g.lineTo(a, b - 10); g.lineTo(a + 5, b); g.fill(); }
  // Eye, brow, nostril, whiskers.
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-8, -24, 15, 12, -0.2, 0, TAU); g.fill(); g.stroke(); g.fillStyle = L; g.beginPath(); g.arc(-12, -23, 5.5, 0, TAU); g.fill();
  g.lineWidth = 9; g.strokeStyle = '#ff6a3a'; g.beginPath(); g.moveTo(-30, -38); g.quadraticCurveTo(-6, -50, 18, -30); g.stroke();
  g.fillStyle = L; g.beginPath(); g.ellipse(-94, -20, 7, 5, 0.3, 0, TAU); g.fill();
  for (const [w, c] of [[9, L], [5, '#ffe9b0']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(-98, -8); g.bezierCurveTo(-150, 0, -128, 56, -176, 60); g.stroke(); g.beginPath(); g.moveTo(-90, -32); g.bezierCurveTo(-134, -70, -146, -26, -186, -54); g.stroke(); }
  g.restore();
}

const PAINT = {
  tulip(g, k, rnd) {
    g.fillStyle = '#efdcae'; g.fillRect(0, 0, S, S);
    // Seventies stripes round the middle.
    const rings = ['#c8542c', '#e08b32', '#ecb84a', '#f4e6c0', '#3f8063', '#24583f', '#f0dcae'];
    for (let i = rings.length - 1; i >= 0; i--) { g.fillStyle = rings[i]; g.beginPath(); g.arc(S / 2, S * 0.5, 178 + i * 27, 0, TAU); g.fill(); }
    g.fillStyle = radial(g, S / 2, S * 0.48, 20, 180, [[0, '#fff6da'], [1, '#f2dba2']]); g.beginPath(); g.arc(S / 2, S * 0.5, 178, 0, TAU); g.fill();
    for (let i = 0; i < 24; i++) { g.save(); g.translate(S / 2, S * 0.5); g.rotate((i / 24) * TAU); g.fillStyle = i % 2 ? '#e9b04a55' : '#d8483a33'; g.beginPath(); g.ellipse(0, -118, 11, 48, 0, 0, TAU); g.fill(); g.restore(); }
    const L = '#1d3f30';
    for (const m of [1, -1]) {
      const X = (x) => (m > 0 ? x : S - x);
      leaf(g, X(180), 1010, X(60), 520, 60 * m, 34, '#2f7d5b', L); leaf(g, X(230), 1010, X(330), 640, -46 * m, 30, '#4a9a68', L);
      g.strokeStyle = L; g.lineWidth = 20; g.beginPath(); g.moveTo(X(210), 1010); g.quadraticCurveTo(X(150), 760, X(190), 610); g.stroke(); g.strokeStyle = '#4a9a68'; g.lineWidth = 11; g.stroke();
      tulipFlower(g, X(192), 545, 92, 0.12 * m, '#e2503c', '#b8322c', '#4a1512');
      tulipFlower(g, X(95), 330, 62, -0.25 * m, '#f3a93c', '#d9782c', '#4a2a12');
      tulipFlower(g, X(300), 830, 60, 0.2 * m, '#f7c9b0', '#e88f7a', '#4a1512');
    }
    tulipFlower(g, S / 2, 160, 66, 0, '#e2503c', '#b8322c', '#4a1512');
    leaf(g, 512, 215, 420, 120, 20, 14, '#2f7d5b', L); leaf(g, 512, 215, 604, 120, -20, 14, '#2f7d5b', L);
    void k; void rnd;
  },
  wing(g) {
    rays(g, S / 2, S * 0.62, 40, S, '#8fd0de', '#a9dfe6');
    g.fillStyle = radial(g, S / 2, S * 0.62, 60, 560, [[0, '#fff4cfcc'], [0.4, '#ffe6a755'], [1, '#ffffff00']]); g.fillRect(0, 0, S, S);
    // The runway, seen from the cockpit.
    g.fillStyle = '#3f7f56'; g.fillRect(0, S * 0.72, S, S * 0.28);
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#4f9464' : '#3f7f56'; g.fillRect(0, S * 0.72 + i * i * 3.6, S, 6 + i * 7); }
    g.fillStyle = '#4b5a66'; g.beginPath(); g.moveTo(470, S * 0.72); g.lineTo(554, S * 0.72); g.lineTo(860, S); g.lineTo(164, S); g.fill();
    g.fillStyle = '#f6efd8'; for (let i = 0; i < 6; i++) { const y = S * (0.735 + i * i * 0.0085); const w = 4 + i * 5; g.fillRect(S / 2 - w / 2, y, w, 8 + i * 8); }
    cloud(g, 170, 330, 56, '#ffffff', '#5fa9c0'); cloud(g, 872, 262, 50, '#ffffff', '#5fa9c0'); cloud(g, 120, 600, 38, '#eefaff', '#5fa9c0'); cloud(g, 905, 560, 42, '#eefaff', '#5fa9c0');
    // A stubby propeller plane over the unit.
    g.save(); g.translate(S / 2, 188); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#17344d';
    g.fillStyle = '#e8573a'; g.beginPath(); g.roundRect(-250, -14, 500, 40, 20); g.fill(); g.stroke();
    g.fillStyle = '#fff1d0'; for (const x of [-178, 178]) { g.beginPath(); g.arc(x, 6, 15, 0, TAU); g.fill(); g.stroke(); }
    g.fillStyle = '#f08a3c'; g.beginPath(); g.ellipse(0, 6, 66, 62, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#bfe9f5'; g.beginPath(); g.ellipse(0, -28, 40, 25, 0, Math.PI, TAU); g.fill(); g.stroke();
    g.fillStyle = '#fff1d0'; g.beginPath(); g.arc(0, 14, 21, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#17344d'; for (const a of [0.5, 0.5 + Math.PI]) { g.save(); g.translate(0, 14); g.rotate(a); g.beginPath(); g.ellipse(0, -48, 9, 40, 0, 0, TAU); g.fill(); g.restore(); }
    g.restore();
  },
  bay(g, k, rnd) {
    g.fillStyle = linear(g, 0, 0, 0, S, [[0, '#ff9a7c'], [0.2, '#ffc79a'], [0.34, '#5fc4bd'], [0.5, '#137f8e'], [1, '#07304a']]); g.fillRect(0, 0, S, S);
    g.save(); g.beginPath(); g.rect(0, 0, S, 300); g.clip(); rays(g, S / 2, 300, 34, 620, '#ffffff14', '#ff6a5a26'); g.fillStyle = '#fff0c2'; g.beginPath(); g.arc(S / 2, 300, 150, Math.PI, 0); g.fill(); g.restore();
    waves(g, 66, ['#1a8d98', '#0f6d80', '#2bb3b0', '#0c5a70'], '#083a50aa', 330, S);
    g.fillStyle = linear(g, 0, 330, 0, S, [[0, '#07304a00'], [1, '#04182ccc']]); g.fillRect(0, 330, S, S);
    fish(g, 190, 690, 74, 0.25, '#ff8f6a', '#ffd9a0', '#3a1420'); fish(g, 850, 420, 52, Math.PI + 0.2, '#ffd257', '#fff0b8', '#3a2412'); fish(g, 300, 880, 48, -0.2, '#f7f2e4', '#ff7a5a', '#3a1420'); fish(g, 700, 905, 56, Math.PI - 0.15, '#ff7aa0', '#ffc6d2', '#3a1430');
    for (let i = 0; i < 70; i++) { const x = rnd() * S; const y = 360 + rnd() * 640; const r = 3 + rnd() * 10; g.strokeStyle = '#d6fff855'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, TAU); g.fill(); }
  },
  matsuri(g, k, rnd) {
    g.fillStyle = radial(g, S / 2, S * 0.45, 60, 760, [[0, '#e33a25'], [0.45, '#ad1720'], [1, '#470812']]); g.fillRect(0, 0, S, S);
    g.strokeStyle = '#ffc13d22'; g.lineWidth = 3; // hemp-leaf lattice
    const q = 74; const h = q * 0.866;
    for (let r = -1; r < S / h + 1; r++) for (let c = -1; c < S / q + 1; c++) {
      const x = c * q + (r % 2 ? q / 2 : 0); const y = r * h;
      for (let a = 0; a < 6; a++) { const t = (a / 6) * TAU + TAU / 12; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * q * 0.577, y + Math.sin(t) * q * 0.577); g.stroke(); }
    }
    // The dragon: a gold body that coils behind the screen and looks out on the left.
    const path = []; for (let t = 0; t <= 1; t += 0.004) { const a = -0.55 + t * 7.4; const r = 395 - 40 * Math.sin(t * 9); path.push([S / 2 + Math.cos(a) * r * (0.96 - t * 0.08), S * 0.5 + Math.sin(a) * r * 0.9, Math.min(1, 0.8 + t * 3) * (1.06 - t * 1.05)]); }
    const body = path.slice(0, 215);
    for (const [w, c] of [[1.24, '#3d0710'], [1.08, '#e39a22'], [0.72, '#ffd166']]) for (const [x, y, s] of body) { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(6, 50 * s * w), 0, TAU); g.fill(); }
    body.forEach(([x, y, s], i) => { if (i % 5 || i < 3) return; const [x2, y2] = path[i + 1]; const a = Math.atan2(y2 - y, x2 - x); g.strokeStyle = '#b3541e'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 34 * Math.max(0.2, s), a - 1.2, a + 1.2); g.stroke();
      if (i % 10 === 0) { const nx = Math.cos(a - Math.PI / 2); const ny = Math.sin(a - Math.PI / 2); g.fillStyle = '#ff6a3a'; g.strokeStyle = '#3d0710'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + nx * 46 * s - ny * 14, y + ny * 46 * s + nx * 14); g.lineTo(x + nx * 88 * s, y + ny * 88 * s); g.lineTo(x + nx * 46 * s + ny * 14, y + ny * 46 * s - nx * 14); g.fill(); g.stroke(); } });
    dragonHead(g, path[0][0] - 8, path[0][1] - 26, 1.18);
    for (const [x, y, s] of [[150, 850, 48], [870, 850, 52], [512, 965, 44], [130, 190, 40], [935, 150, 30]]) cloud(g, x, y, s, '#ffcf6a', '#7a1016');
    for (const x of [300, 430, 594, 724]) { const y = 92 + Math.abs(x - 512) * 0.12; g.fillStyle = '#ff5a3a'; g.strokeStyle = '#3d0710'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, 34, 42, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#ffd9a0aa'; g.beginPath(); g.ellipse(x, y, 17, 32, 0, 0, TAU); g.fill(); g.fillStyle = '#3d0710'; g.fillRect(x - 17, y - 48, 34, 10); g.fillRect(x - 17, y + 38, 34, 10); }
    for (let i = 0; i < 60; i++) { g.save(); g.translate(rnd() * S, rnd() * S); g.rotate(rnd() * 6); g.fillStyle = ['#ffe08a', '#ff9a4a', '#fff4d0'][i % 3] + 'aa'; g.fillRect(-7, -3, 14, 6); g.restore(); }
  },
  raijin(g, k, rnd) {
    g.fillStyle = radial(g, S / 2, S * 0.42, 40, 740, [[0, '#7a54d8'], [0.4, '#3d2a86'], [1, '#0f0828']]); g.fillRect(0, 0, S, S);
    rays(g, S / 2, S * 0.44, 28, 900, '#ffffff0a', '#0000001a');
    for (let i = 0; i < 9; i++) { // the ring of thunder drums
      const a = Math.PI * (1.02 + (i / 8) * 0.96); const x = S / 2 + Math.cos(a) * 372; const y = S * 0.52 + Math.sin(a) * 392; const r = 60;
      g.fillStyle = '#120722'; g.beginPath(); g.arc(x, y, r + 9, 0, TAU); g.fill(); g.fillStyle = '#c73a3a'; g.beginPath(); g.arc(x, y, r + 3, 0, TAU); g.fill();
      for (let q = 0; q < 14; q++) { const t = (q / 14) * TAU; g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(x + Math.cos(t) * (r - 4), y + Math.sin(t) * (r - 4), 4.4, 0, TAU); g.fill(); }
      g.fillStyle = '#f7ecd2'; g.beginPath(); g.arc(x, y, r - 12, 0, TAU); g.fill(); tomoe(g, x, y, 36, '#2a1458');
    }
    const puffs = [[90, 760, 78], [930, 740, 82], [250, 900, 84], [770, 910, 86], [512, 975, 90], [60, 560, 48], [965, 545, 50]];
    for (const [x, y, s] of puffs) cloud(g, x, y, s, '#5a46a8', '#1a0f3c');
    bolt(g, 250, 420, 120, 880, 10, '#ffe14a', '#ffb0205a', rnd); bolt(g, 780, 420, 900, 880, 10, '#ffe14a', '#ffb0205a', rnd); bolt(g, 420, 640, 330, 990, 8, '#ffe14a', '#ffb0205a', rnd); bolt(g, 620, 640, 720, 990, 8, '#ffe14a', '#ffb0205a', rnd);
  },
  ginga(g, k, rnd) {
    g.fillStyle = '#04050d'; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, c] of [[300, 330, 420, '#3a1a7a'], [760, 300, 420, '#0f4a8a'], [250, 780, 400, '#8a1a6a'], [800, 800, 420, '#1a3a9a'], [512, 512, 380, '#5a2a8a'], [640, 160, 240, '#a03a7a']]) { g.fillStyle = radial(g, x, y, 10, r, [[0, `${c}cc`], [0.5, `${c}55`], [1, `${c}00`]]); g.fillRect(0, 0, S, S); }
    for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 1500; i++) { // the spiral
      const t = i / 1500; const a = arm * (TAU / 3) + t * 5.4 + (rnd() - 0.5) * 0.7 * (1 - t * 0.3); const r = 60 + t * 440 + (rnd() - 0.5) * 60;
      const c = ['#ff8fd0', '#8fd8ff', '#ffe9b0', '#c8a0ff'][Math.floor(rnd() * 4)]; g.fillStyle = `${c}${t > 0.7 ? '55' : '88'}`; const s = rnd() * 3 + 0.6; g.beginPath(); g.arc(S / 2 + Math.cos(a) * r, S * 0.47 + Math.sin(a) * r * 0.86, s, 0, TAU); g.fill();
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < 0.5 ? '#ffffffcc' : '#ffe6b0aa'; g.beginPath(); g.arc(rnd() * S, rnd() * S, rnd() * 2.2 + 0.4, 0, TAU); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    for (const [x, y, r, c0, c1, tilt] of [[168, 640, 64, '#ffb0d8', '#8a2a7a', -0.35], [868, 380, 48, '#a0f0ff', '#1a5a9a', 0.4]]) {
      g.fillStyle = radial(g, x - r * 0.35, y - r * 0.35, 4, r * 1.3, [[0, c0], [1, c1]]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.save(); g.translate(x, y); g.rotate(tilt); g.strokeStyle = '#ffe9b0'; g.lineWidth = 8; g.beginPath(); g.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0.12, Math.PI - 0.12); g.stroke(); g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, r * 2.05, r * 0.52, 0, 0.1, Math.PI - 0.1); g.stroke(); g.restore();
    }
    for (const [x, y, s] of [[300, 210, 26], [735, 215, 22], [330, 905, 20], [900, 640, 24], [655, 940, 18]]) { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; const r = i % 2 ? s * 0.16 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
  },
};

export function paintBoard(i) {
  const m = MACHINES[i];
  const c = canvas(); const g = c.getContext('2d');
  PAINT[m.id](g, m.ink, rng(97 + i * 31));
  const layout = LAYOUTS[m.id]();
  const u = S / 100;
  // A plate under each pocket so the mouths read against the art.
  for (const p of layout.pockets) {
    g.fillStyle = '#00000055'; g.beginPath(); g.arc(p.x * u, (p.y + 1.6) * u, 3.9 * u, 0, TAU); g.fill();
    g.fillStyle = radial(g, p.x * u, (p.y + 1) * u, 4, 3.6 * u, [[0, '#fff3cf'], [0.7, '#e2a93a'], [1, '#8a5514']]); g.beginPath(); g.arc(p.x * u, (p.y + 1.4) * u, 3.4 * u, 0, TAU); g.fill();
  }
  if (layout.attacker) { const a = layout.attacker; g.fillStyle = '#1a0a08'; g.beginPath(); g.roundRect((a.x - a.w / 2 - 1.6) * u, (a.y - 2) * u, (a.w + 3.2) * u, 8.4 * u, 2 * u); g.fill(); }
  // Soft shade towards the rim, so the glass circle feels deep.
  g.fillStyle = radial(g, S / 2, S / 2, S * 0.36, S * 0.5, [[0, '#00000000'], [0.75, '#0000001f'], [1, '#000000a0']]); g.fillRect(0, 0, S, S);
  return c;
}

export { canvas, waves2, radial, linear, rays, cloud, tulipFlower, bolt, tomoe, fish, rng };
