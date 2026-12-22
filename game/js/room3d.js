// Parlor Ginga: the aisle, the island of machines, the row behind you, the prize counter and the front door.
import { THREE, TAU, box, mesh, mats, paint, tex, clamp } from './kit3d.js';
import { MACHINES, PRIZES } from './data.js';
import { PITCH, BOARD_Y } from './machine3d.js';
import { stool, seated, ballBox } from './people3d.js';
import { prizeModel } from './prizes3d.js';

export const seatX = (i) => (i - 2.5) * PITCH;
export const BACK_Z = 5.6; // the row behind you
export const LEFT_X = -8.4; export const RIGHT_X = 9.6; const CEIL = 5.9;

const std = (o) => new THREE.MeshStandardMaterial(o);

function neon(text, w, h, color, { font = 'Shrikhand', size = 0.7, sub, subColor } = {}) {
  const t = paint(1024, Math.round((1024 * h) / w), (g, W, H) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const put = (s, y, px, c, f) => { g.font = `${px}px "${f}", "Reggae One"`; for (const [blur, a] of [[46, 0.8], [20, 1]]) { g.shadowColor = c; g.shadowBlur = blur; g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = px * 0.05; g.strokeText(s, W / 2, y); } g.shadowBlur = 6; g.strokeStyle = '#fff'; g.lineWidth = px * 0.018; g.strokeText(s, W / 2, y); };
    put(text, sub ? H * 0.38 : H / 2, H * size * (sub ? 0.62 : 1), color, font);
    if (sub) put(sub, H * 0.8, H * 0.25, subColor || color, 'Reggae One');
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.material.color.setScalar(1.5); return m;
}

function carpet() {
  const t = paint(512, 512, (g) => {
    g.fillStyle = '#5a1420'; g.fillRect(0, 0, 512, 512);
    for (const [x, y] of [[0, 0], [512, 0], [0, 512], [512, 512], [256, 256]]) for (const [r, c] of [[178, '#7c2026'], [150, '#c9702c'], [122, '#5a1420'], [96, '#e0a04a'], [66, '#8c2a2a'], [34, '#f0c878']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    for (const [x, y] of [[256, 0], [0, 256], [512, 256], [256, 512]]) for (const [r, c] of [[72, '#24443c'], [50, '#3f6f5c'], [24, '#e0a04a']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    const im = g.getImageData(0, 0, 512, 512); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - 0.5) * 26; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 4.4); return t;
}

export class Room {
  constructor(shared) {
    this.shared = shared; this.group = new THREE.Group(); this.t = 0; this.dim = 1; this.glowMats = [];
    this.shell(); this.fillers(); this.signs(); this.counter(); this.door(); this.lights(); this.people(); this.boxes();
  }
  add(...m) { this.group.add(...m); return m[0]; }
  // A material that dims at closing time.
  lit(m, k = 1) { this.glowMats.push({ m, base: m.color.clone().multiplyScalar(k) }); return m; }

  shell() {
    const M = mats(); const L = RIGHT_X - LEFT_X; const cx = (RIGHT_X + LEFT_X) / 2;
    const floor = mesh(new THREE.PlaneGeometry(L, 7).rotateX(-Math.PI / 2), std({ map: carpet(), roughness: 0.62, metalness: 0.08 }), cx, 0, 2.6); this.add(floor);
    const tiles = paint(256, 256, (g) => { g.fillStyle = '#1b0d0e'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#7a5526'; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256); g.fillStyle = '#ffffff0a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(0, 256); g.fill(); }); tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(16, 6);
    this.add(mesh(new THREE.PlaneGeometry(L, 7).rotateX(Math.PI / 2), std({ map: tiles, roughness: 0.16, metalness: 0.7 }), cx, CEIL, 2.6)); // smoked mirror tiles
    const tube = this.lit(new THREE.MeshBasicMaterial({ color: '#fff0d0' }), 1.5);
    for (let x = LEFT_X + 1.2; x < RIGHT_X; x += 2.84) this.add(mesh(box(1.7, 0.06, 0.16, 0.03), tube, x, CEIL - 0.05, 2.8), mesh(box(1.9, 0.05, 0.34, 0.02), M.brass, x, CEIL - 0.01, 2.8));
    // The two islands: base, ledge, bulkhead.
    for (const [z, s] of [[0, 1], [BACK_Z, -1]]) {
      const w = PITCH * 10.2; const x = z ? 0.3 : 0.05;
      this.add(mesh(box(w, 1.52, 0.7, 0.02), M.darkwood, x, 0.76, z - s * 0.2), mesh(box(w, 0.06, 0.95, 0.02), M.wood, x, 1.53, z - s * 0.06), mesh(box(w, 0.025, 0.02, 0.005), M.brass, x, 1.53, z + s * 0.42), mesh(box(w, 0.05, 0.03, 0.01), M.brass, x, 0.24, z + s * 0.16));
      this.add(mesh(box(w, 2.2, 0.5, 0.02), M.darkwood, x, 4.86, z - s * 0.32));
      const strip = this.lit(new THREE.MeshBasicMaterial({ map: paint(2048, 128, (g, W, H) => { const c = ['#c8542c', '#e08b32', '#f0c060', '#f7e6bf']; g.fillStyle = '#f7e6bf'; g.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const q = (i / 26) * W; c.forEach((k, j) => { g.fillStyle = k; g.beginPath(); g.arc(q + W / 52, H, 62 - j * 14, Math.PI, 0); g.fill(); }); } }) }), 0.72);
      const p = mesh(new THREE.PlaneGeometry(w, 0.62), strip, x, 4.62, z - s * 0.06); if (s < 0) p.rotation.y = Math.PI; this.add(p);
      this.add(mesh(box(w, 0.04, 0.06, 0.01), M.brass, x, 4.95, z - s * 0.04), mesh(box(w, 0.04, 0.06, 0.01), M.brass, x, 4.29, z - s * 0.04));
    }
    // End walls: walnut panels.
    const wall = paint(512, 512, (g) => { g.fillStyle = '#3b1f15'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#442519' : '#371c13'; g.fillRect(i * 64, 0, 62, 512); for (let k = 0; k < 12; k++) { g.fillStyle = '#00000014'; g.fillRect(i * 64 + Math.random() * 60, 0, 1.5, 512); } } }); wall.wrapS = THREE.RepeatWrapping; wall.repeat.set(4, 1);
    for (const [x, r] of [[LEFT_X, Math.PI / 2], [RIGHT_X, -Math.PI / 2]]) { const w = mesh(new THREE.PlaneGeometry(16, CEIL), std({ map: wall, roughness: 0.5 }), x, CEIL / 2, 2.7); w.rotation.y = r; this.add(w); }
  }

  // Machines nobody plays: the row behind you and the ends of your own row.
  fillers() {
    const S = this.shared; const M = mats(); this.fill = [];
    const cab = box(1.34, 2.3, 0.5, 0.05); const disc = new THREE.CircleGeometry(0.5, 48); const ring = new THREE.TorusGeometry(0.52, 0.03, 8, 48); const lamp = box(1.24, 0.34, 0.3, 0.04); const tray = box(1.1, 0.12, 0.3, 0.05); const dome = new THREE.CapsuleGeometry(0.045, 0.6, 6, 14).rotateZ(Math.PI / 2);
    const put = (x, z, back, k) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); if (back) g.rotation.y = Math.PI; const m = MACHINES[k % 6];
      const body = std({ color: new THREE.Color(m.ink.b).lerp(new THREE.Color('#140a0c'), 0.4), roughness: 0.35, metalness: 0.35 });
      const face = this.lit(new THREE.MeshBasicMaterial({ map: S.boards[k % 6] }), 0.62); const dm = this.lit(new THREE.MeshBasicMaterial({ color: m.ink.lamp }), 0.9); const rm = this.lit(new THREE.MeshBasicMaterial({ color: m.ink.lamp2 }), 0.8);
      g.add(mesh(cab, body, 0, BOARD_Y - 0.12, -0.3), mesh(disc, face, 0, BOARD_Y, 0.01), mesh(ring, rm, 0, BOARD_Y, 0.02), mesh(lamp, M.black, 0, BOARD_Y + 0.85, -0.05), mesh(dome, dm, 0, BOARD_Y + 1.04, 0.02), mesh(tray, body, 0, BOARD_Y - 0.72, 0.12), mesh(tray, body, 0, BOARD_Y - 0.92, 0.2));
      this.group.add(g); this.fill.push({ dm, rm, m, p: k * 1.3 });
    };
    [[-2, 1], [-1, 3], [6, 2]].forEach(([i, k]) => put(seatX(i), 0, false, k));
    for (let i = -2; i <= 6; i++) put(seatX(i) + 0.3, BACK_Z, true, i + 4);
    for (let i = -2; i <= 6; i++) { for (const z of [1.18, BACK_Z - 1.18]) { if (z > 3 && [0, 1, 3, 4].includes(i)) continue; if (z < 3 && i >= 0 && i < 6) continue; const s = new THREE.Group(); s.add(...stool()); s.position.set(seatX(i) + (z > 3 ? 0.3 : 0), 0, z); this.group.add(s); } }
  }

  signs() {
    const name = neon('Parlor Ginga', 4.6, 1.5, '#ff5fa8', { sub: 'パーラー銀河', subColor: '#5fd8ff' }); name.position.set(LEFT_X + 0.06, 4.45, 2.75); name.rotation.y = Math.PI / 2; this.add(name); this.name = name;
    this.no = MACHINES.map((m, i) => { const p = mesh(new THREE.PlaneGeometry(0.34, 0.34), this.lit(new THREE.MeshBasicMaterial({ transparent: true, map: paint(128, 128, (g) => { g.fillStyle = '#1a0a0c'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill(); g.strokeStyle = '#ffcf6a'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#ffe3a8'; g.font = '80px Shrikhand'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(m.no), 62, 68); }) })), seatX(i), 4.08, 0.0); this.add(p); return p; });
    // The wall clock: evening runs towards midnight as the night goes on.
    this.clockCv = document.createElement('canvas'); this.clockCv.width = this.clockCv.height = 256; this.clockTex = tex(this.clockCv, { mip: false });
    const c = mesh(new THREE.CircleGeometry(0.42, 48), this.lit(new THREE.MeshBasicMaterial({ map: this.clockTex }), 0.95), RIGHT_X - 0.05, 5.0, 4.35); c.rotation.y = -Math.PI / 2; this.add(c); const r = mesh(new THREE.TorusGeometry(0.43, 0.035, 10, 48), mats().brass, RIGHT_X - 0.05, 5.0, 4.35); r.rotation.y = Math.PI / 2; this.add(r); this.setClock(17);
  }
  setClock(h) { // h: 17 .. 24
    const key = Math.floor(h * 60); if (key === this.clockKey) return; this.clockKey = key;
    const g = this.clockCv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fbf1d8'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.strokeStyle = '#2a1410'; g.fillStyle = '#2a1410'; g.font = '34px Shrikhand'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * TAU; g.fillText(String(i), Math.sin(a) * 98, -Math.cos(a) * 98); }
    const hand = (a, l, w, c) => { g.save(); g.rotate(a); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -l); g.stroke(); g.restore(); }; hand((h / 12) * TAU, 52, 11, '#2a1410'); hand((h % 1) * TAU, 80, 7, '#2a1410'); g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fillStyle = '#c0202a'; g.fill(); this.clockTex.needsUpdate = true;
  }

  counter() {
    const M = mats(); const n = new THREE.Group(); n.position.set(RIGHT_X, 0, 2.7); n.rotation.y = -Math.PI / 2; this.group.add(n); this.counterGroup = n;
    n.add(mesh(box(4.6, 1.75, 0.9, 0.04), M.wood, 0, 0.87, 1.35), mesh(box(4.75, 0.07, 1.05, 0.02), std({ color: '#c9a06a', roughness: 0.25 }), 0, 1.78, 1.35), mesh(box(4.6, 0.03, 0.03, 0.01), M.brass, 0, 1.2, 1.81));
    const back = this.lit(new THREE.MeshBasicMaterial({ color: '#ffcf8a' }), 0.42); n.add(mesh(new THREE.PlaneGeometry(4.3, 2.5), back, 0, 3.12, 0.06));
    for (const y of [2.02, 2.82, 3.62]) n.add(mesh(box(4.4, 0.04, 0.5, 0.01), M.darkwood, 0, y, 0.3), mesh(box(4.4, 0.03, 0.02, 0.005), M.brass, 0, y, 0.555));
    for (const x of [-2.2, 2.2]) n.add(mesh(box(0.07, 2.6, 0.52, 0.01), M.darkwood, x, 3.1, 0.3));
    n.add(mesh(box(4.6, 0.07, 0.56, 0.01), M.darkwood, 0, 4.4, 0.3));
    this.prizeSpots = PRIZES.map((p, i) => { const g = new THREE.Group(); const m = prizeModel(p.id); m.scale.setScalar(1.12); g.add(m); g.position.set(-1.62 + (i % 4) * 1.08, 3.64 - Math.floor(i / 4) * 0.8, 0.34); n.add(g); const tag = mesh(new THREE.PlaneGeometry(0.34, 0.13), new THREE.MeshBasicMaterial({ map: paint(128, 48, (c) => { c.fillStyle = '#c0202a'; c.fillRect(0, 0, 128, 48); c.fillStyle = '#fff3d6'; c.font = '30px Shrikhand'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Yours', 64, 26); }) }), 0, -0.02, 0.24); tag.visible = false; g.add(tag); return { g, m, tag, id: p.id, spin: 0 }; });
    const s = neon('Prizes', 2.3, 0.8, '#ffb83a', { sub: '景品', subColor: '#ff6a5a' }); s.position.set(-1.0, 4.95, 0.1); n.add(s);
    // Gold bars in their plastic cases, on the counter.
    this.bars = []; for (let k = 0; k < 24; k++) { const b = mesh(box(0.2, 0.05, 0.1, 0.012), M.gold, 1.15 + (k % 4) * 0.23, 1.845 + Math.floor(k / 12) * 0.055, 1.18 + (Math.floor(k / 4) % 3) * 0.13); b.visible = false; n.add(b); this.bars.push(b); }
    n.add(mesh(box(0.7, 0.42, 0.5, 0.04), std({ color: '#b9a98a', roughness: 0.4 }), -1.6, 2.02, 1.3), mesh(box(0.5, 0.18, 0.03, 0.01), M.black, -1.6, 2.1, 1.56));
  }

  door() { // the front door, with rain on the glass and the street behind it
    this.rain = document.createElement('canvas'); this.rain.width = 384; this.rain.height = 384; this.rainTex = tex(this.rain, { mip: false }); this.drops = Array.from({ length: 70 }, () => [Math.random() * 384, Math.random() * 384, 1 + Math.random() * 3]);
    const g = mesh(new THREE.PlaneGeometry(2.7, 3), new THREE.MeshBasicMaterial({ map: this.rainTex }), LEFT_X + 0.03, 1.72, 2.75); g.rotation.y = Math.PI / 2; this.add(g); const M = mats();
    for (const z of [-1.38, 0, 1.38]) this.add(mesh(box(0.08, 3.1, 0.09, 0.01), M.brass, LEFT_X + 0.06, 1.72, 2.75 + z)); for (const y of [0.2, 3.24]) this.add(mesh(box(0.08, 0.09, 2.85, 0.01), M.brass, LEFT_X + 0.06, y, 2.75)); for (const z of [-0.14, 0.14]) this.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 14), M.chrome, LEFT_X + 0.16, 1.7, 2.75 + z)); this.drawRain(0);
  }
  drawRain(dt) {
    const g = this.rain.getContext('2d'); const f = g.createLinearGradient(0, 0, 0, 384); f.addColorStop(0, '#0a0f24'); f.addColorStop(0.7, '#1a1c3c'); f.addColorStop(1, '#0c0a14'); g.fillStyle = f; g.fillRect(0, 0, 384, 384);
    for (const [x, y, r, c] of [[60, 120, 46, '#ff4f8a'], [140, 90, 30, '#ffc04a'], [230, 130, 40, '#3ad0e8'], [320, 100, 50, '#ff7a3a'], [100, 210, 24, '#8a6bff'], [280, 210, 30, '#ffe08a']]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `${c}cc`); q.addColorStop(1, `${c}00`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle = `${c}22`; g.fillRect(x - 8, 300, 16, 84); }
    g.strokeStyle = '#cfe4ff77'; for (const d of this.drops) { d[1] += dt * 260 * d[2] * 0.6; if (d[1] > 384) { d[1] = -20; d[0] = Math.random() * 384; } g.lineWidth = d[2] * 0.6; g.beginPath(); g.moveTo(d[0], d[1]); g.lineTo(d[0] - 3, d[1] + 14 * d[2] * 0.5); g.stroke(); } this.rainTex.needsUpdate = true;
  }

  lights() {
    this.hemi = new THREE.HemisphereLight('#ffe2b8', '#4a1620', 0.7); this.add(this.hemi);
    this.lamps = [[-5.6, '#ffd9a0'], [0, '#ffe4bc'], [5.8, '#ffd9a0']].map(([x, c]) => { const l = new THREE.PointLight(c, 13, 13, 1.7); l.position.set(x, 5.2, 2.8); this.add(l); return { l, k: 13 }; });
    this.counterLight = new THREE.PointLight('#ffc27a', 3.4, 6, 1.6); this.counterLight.position.set(RIGHT_X - 1.4, 4.3, 2.7); this.add(this.counterLight); this.lamps.push({ l: this.counterLight, k: 3.4 });
    this.seatLight = new THREE.PointLight('#ffd0a0', 6, 5, 1.6); this.seatLight.position.set(0, 3.9, 1.7); this.add(this.seatLight);
  }

  people() {
    this.regs = ['ume', 'sato', 'ken', 'rei', 'gen', 'mama'].map((id, i) => { const p = seated(id); p.position.set(seatX(i), 0, 1.18); p.visible = false; this.group.add(p); return p; });
    this.empty = MACHINES.map((_, i) => { const s = new THREE.Group(); s.add(...stool()); s.position.set(seatX(i), 0, 1.18); this.group.add(s); return s; });
    this.crowd = [['sato', 0], ['mama', 1], ['ken', 3], ['gen', 4]].map(([id, i]) => { const p = seated(id); p.position.set(seatX(i) + 0.3, 0, BACK_Z - 1.18); p.rotation.y = Math.PI; this.group.add(p); return p; });
  }

  // Ball boxes pile up by your seat: a trolley to the left of the machine, then stacks on the floor behind.
  boxes() {
    this.pile = new THREE.Group(); this.group.add(this.pile); this.crates = [];
    const colors = ['#c9262e', '#c9262e', '#e08b22', '#1f7f5a', '#1f5fae', '#7a3fae', '#d9a520'];
    this.crateColors = colors; this.pileKey = '';
    this.trolley = new THREE.Group(); this.trolley.add(mesh(box(0.66, 0.05, 0.46, 0.015), mats().steel, 0, 1.0, 0)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.trolley.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 10), mats().chrome, x * 0.29, 0.5, z * 0.19)); this.pile.add(this.trolley);
  }
  setBoxes(n, tier) {
    const key = `${n}|${tier}`; if (key === this.pileKey) return; this.pileKey = key;
    for (const c of this.crates) this.pile.remove(c); this.crates = []; this.trolley.visible = n > 0;
    for (let k = 0; k < n; k++) { const b = ballBox(this.crateColors[Math.min(this.crateColors.length - 1, tier)]); const col = Math.floor(k / 9); const row = k % 9; if (col === 0) b.position.set(0, 1.03 + row * 0.16, 0); else b.position.set(0.05 + (col - 1) * 0.72, row * 0.16, 2.0); b.rotation.y = Math.sin(k * 7.3) * 0.06; this.pile.add(b); this.crates.push(b); }
  }

  // info: { seat, regs (levels), night (0..1), prizes, bars, boxes, tier, closing 0..1 }
  update(dt, info) {
    this.t += dt; const t = this.t; this.dim = 1 - info.closing * 0.93; const d = this.dim;
    if (d !== this.lastDim) { for (const { m, base } of this.glowMats) m.color.copy(base).multiplyScalar(d); this.hemi.intensity = 0.14 + 0.56 * d; for (const { l, k } of this.lamps) l.intensity = k * (0.04 + 0.96 * d); this.lastDim = d; }
    for (const f of this.fill) { const v = 0.55 + 0.45 * Math.max(0, Math.sin(t * 2 + f.p * 3)); f.dm.color.set(f.m.ink.lamp).multiplyScalar(v * d); f.rm.color.set(f.m.ink.lamp2).multiplyScalar((0.45 + 0.3 * Math.sin(t * 3 + f.p)) * d); }
    this.name.material.color.setScalar((1.5 + (Math.sin(t * 31) > 0.985 ? -0.9 : 0)) * (0.25 + 0.75 * d));
    this.rainT = (this.rainT || 0) + dt; if (this.rainT > 0.05) { this.drawRain(this.rainT); this.rainT = 0; }
    this.setClock(17 + 7 * clamp(info.night));
    this.regs.forEach((p, i) => { p.visible = info.regs[i] > 0 && i !== info.seat && info.closing < 0.6; this.empty[i].visible = !p.visible && !(i === info.seat && info.seated); this.idle(p, t); }); for (const p of this.crowd) { this.idle(p, t); p.visible = info.closing < 0.4; }
    for (const s of this.prizeSpots) { const own = info.prizes.includes(s.id); s.tag.visible = own; s.m.rotation.y = -0.25 + (own ? 0.35 * Math.sin(t * 0.8 + s.g.position.x) : 0); }
    this.bars.forEach((b, k) => { b.visible = k < info.bars; });
    this.pile.position.x += (seatX(info.seat) - 0.98 - (info.aside || 0) * 1.6 - this.pile.position.x) * (1 - Math.exp(-dt * 6)); this.pile.position.z = 0.6; this.setBoxes(info.boxes, info.tier);
  }
  idle(p, t) { const u = p.userData; u.head.rotation.x = 0.1 + Math.sin(t * 0.7 + u.phase) * 0.05; u.head.rotation.y = Math.sin(t * 0.33 + u.phase * 2) * 0.14; u.body.rotation.z = Math.sin(t * 0.5 + u.phase) * 0.012; }
}
