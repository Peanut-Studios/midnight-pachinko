// One pachinko machine in 3D: cabinet, painted board, nails, moving parts, screen, trays, handle and lamps.
// Reads a Board (board.js) every frame and never changes it.
import { THREE, TAU, box, mesh, mats, tex, paint, clamp, damp } from './kit3d.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MACHINES } from './data.js';
import { BOARD, LAYOUTS } from './layouts.js';
import { paintBoard, radial, cloud } from './boardart.js';
import { Lcd } from './lcd.js';
import { fmt } from './format.js';

const bx = (x) => (x - 50) / 100;
const by = (y) => (50 - y) / 100;
const BALL = BOARD.ball / 100;
const tmp = new THREE.Object3D();
const col = new THREE.Color();
export const PITCH = 1.42; // distance between seats
export const BOARD_Y = 2.7;

let G = null; // geometry shared by all machines
function geos() {
  if (G) return G;
  const plate = new THREE.Shape(); const s = 0.62; const r = 0.07;
  plate.moveTo(-s + r, -s); plate.lineTo(s - r, -s); plate.quadraticCurveTo(s, -s, s, -s + r); plate.lineTo(s, s - r); plate.quadraticCurveTo(s, s, s - r, s); plate.lineTo(-s + r, s); plate.quadraticCurveTo(-s, s, -s, s - r); plate.lineTo(-s, -s + r); plate.quadraticCurveTo(-s, -s, -s + r, -s);
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.5, 0, TAU, true); plate.holes.push(hole);
  const petal = new THREE.Shape(); petal.moveTo(0, 0); petal.bezierCurveTo(0.028, 0.004, 0.034, 0.034, 0.012, 0.062); petal.bezierCurveTo(0.004, 0.046, -0.004, 0.02, 0, 0);
  const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.bezierCurveTo(0.012, 0.004, 0.017, 0.018, 0.004, 0.027); blade.bezierCurveTo(-0.004, 0.02, -0.004, 0.008, 0, 0);
  const wing = new THREE.Shape(); wing.moveTo(0, -0.012); wing.lineTo(0.165, -0.02); wing.quadraticCurveTo(0.19, 0.004, 0.165, 0.018); wing.lineTo(0, 0.014); wing.closePath();
  const ext = (shape, depth, bevel = 0.002) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 40 });
  G = {
    plate: ext(plate, 0.05, 0.008),
    disc: new THREE.CircleGeometry(0.502, 72),
    ring: new THREE.TorusGeometry(0.508, 0.013, 12, 96),
    nail: mergeGeometries([new THREE.CylinderGeometry(0.0036, 0.0036, 0.034, 6, 1, true).rotateX(Math.PI / 2), new THREE.SphereGeometry(0.0062, 8, 3, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6).translate(0, 0, 0.018)]),
    ball: new THREE.SphereGeometry(BALL, 18, 14),
    lowBall: new THREE.SphereGeometry(0.019, 8, 6),
    bulb: new THREE.SphereGeometry(0.0125, 10, 8),
    petal: ext(petal, 0.022, 0.002), blade: ext(blade, 0.012, 0.001), wing: ext(wing, 0.03, 0.003),
    glow: new THREE.PlaneGeometry(0.11, 0.11),
    cabinet: box(1.34, 2.3, 0.5, 0.05), tray: box(1.16, 0.11, 0.3, 0.05), trayIn: box(0.98, 0.06, 0.2, 0.03),
    lampBox: box(1.24, 0.34, 0.3, 0.05),
  };
  return G;
}

export class Machine3D {
  constructor(i, shared) {
    this.i = i; this.shared = shared;
    const m = MACHINES[i]; const g = geos(); const M = mats();
    this.ink = m.ink;
    this.group = new THREE.Group();
    this.t = i * 1.7; this.lampMode = 'idle'; this.power = 0; this.pour = []; this.fill = 0;
    const face = new THREE.Group(); face.position.y = BOARD_Y; this.group.add(face); this.face = face;

    const body = new THREE.MeshStandardMaterial({ color: new THREE.Color(m.ink.b).lerp(new THREE.Color('#0c0608'), 0.35), metalness: 0.35, roughness: 0.32 });
    this.group.add(mesh(g.cabinet, body, 0, BOARD_Y - 0.12, -0.3));
    const trim = new THREE.MeshStandardMaterial({ color: m.ink.c, metalness: 0.55, roughness: 0.25, emissive: m.ink.c, emissiveIntensity: 0.05 });
    this.plateMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(m.ink.b).lerp(new THREE.Color('#1a0a0a'), 0.25), metalness: 0.45, roughness: 0.3 });
    face.add(mesh(g.plate, this.plateMat, 0, 0, 0.012));
    face.add(mesh(g.ring, M.chrome, 0, 0, 0.074));

    // The painted board, lit from behind.
    this.map = tex(paintBoard(i));
    this.boardMat = new THREE.MeshStandardMaterial({ map: this.map, emissiveMap: this.map, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.4, metalness: 0 });
    face.add(mesh(g.disc, this.boardMat, 0, 0, 0));

    this.layout = LAYOUTS[m.id]();
    this.buildNails();
    this.buildRail();
    this.buildParts();
    this.buildLamps(trim);
    this.buildTrays(body, trim);

    // Balls in play, their glows, and the glass.
    this.balls = new THREE.InstancedMesh(g.ball, M.chrome.clone(), 96); this.balls.material.color.set('#ffffff');
    this.balls.count = 0; this.balls.frustumCulled = false; face.add(this.balls);
    this.balls.setColorAt(0, col.set('#fff'));
    this.glows = new THREE.InstancedMesh(g.glow, new THREE.MeshBasicMaterial({ map: shared.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 96);
    this.glows.count = 0; this.glows.frustumCulled = false; this.glows.renderOrder = 3; face.add(this.glows); this.glows.setColorAt(0, col.set('#fff'));
    this.glass = mesh(g.disc, new THREE.MeshBasicMaterial({ map: shared.glare, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, 0.078);
    this.glass.renderOrder = 4; face.add(this.glass);

    // 打止: the house's surrender.
    const plaque = paint(256, 320, (c, w, h) => { c.fillStyle = '#f7efdc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c0202a'; c.lineWidth = 16; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#c0202a'; c.font = '122px "Reggae One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('打', w / 2, h * 0.32); c.fillText('止', w / 2, h * 0.7); });
    this.plaque = new THREE.Group();
    this.plaque.add(mesh(box(0.2, 0.25, 0.014, 0.01), [M.ivory, M.ivory, M.ivory, M.ivory, M.ivory, M.ivory][0], 0, 0, 0), mesh(new THREE.PlaneGeometry(0.19, 0.24), new THREE.MeshStandardMaterial({ map: plaque, roughness: 0.6, emissive: '#ffffff', emissiveMap: plaque, emissiveIntensity: 0.25 }), 0, 0, 0.0085));
    this.plaque.position.set(-0.5, 0.5, 0.1); this.plaque.rotation.z = 0.1; this.plaque.visible = false; face.add(this.plaque);
  }

  buildNails() {
    const g = geos(); const M = mats();
    this.nails = new THREE.InstancedMesh(g.nail, M.brass, 420); this.nails.frustumCulled = false;
    this.face.add(this.nails);
    this.placeNails(this.layout.nails.concat(this.layout.guards.map(({ p, side }) => [p.x + side * (p.w / 2 + 0.75), p.y - (p.kind === 'tulip' ? 4.6 : 2.9)])).map(([x, y]) => ({ x, y })));
  }
  placeNails(list) {
    this.nailList = list; tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
    list.forEach((n, k) => { tmp.position.set(bx(n.x), by(n.y), 0.018); tmp.updateMatrix(); this.nails.setMatrixAt(k, tmp.matrix); });
    this.nails.count = list.length; this.nails.instanceMatrix.needsUpdate = true;
  }

  buildRail() {
    const pts = []; const M = mats();
    for (let a = BOARD.railFrom; a <= BOARD.railTo + 1; a += 3) { const r = BOARD.railR / 100; pts.push(new THREE.Vector3(r * Math.sin((a * Math.PI) / 180), r * Math.cos((a * Math.PI) / 180), 0.02)); }
    this.face.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0042, 8), M.chrome));
    const stop = mesh(box(0.012, 0.05, 0.03, 0.005), M.red, 0.478 * Math.sin((BOARD.stop + 2) * Math.PI / 180), 0.478 * Math.cos((BOARD.stop + 2) * Math.PI / 180), 0.02); stop.rotation.z = -(BOARD.stop + 2) * Math.PI / 180 + Math.PI / 2; this.face.add(stop);
    this.face.add(mesh(new THREE.CircleGeometry(0.034, 24), M.hole, 0, by(97), 0.004));
  }

  buildParts() {
    const g = geos(); const M = mats(); const L = this.layout;
    this.parts = {};
    for (const p of L.pockets) {
      const n = new THREE.Group(); n.position.set(bx(p.x), by(p.y), 0); this.face.add(n);
      const w = p.w / 100; const mat = p.kind === 'start' ? M.gold : p.kind === 'heaven' || p.kind === 'warp' ? M.blue : p.kind === 'split' ? M.black : p.kind === 'tulip' ? M.yellow : M.ivory;
      const cup = new THREE.CylinderGeometry(w / 2 + 0.004, w / 2 - 0.006, 0.03, 20, 1, false, -Math.PI / 2, Math.PI);
      n.add(mesh(cup, mat, 0, -0.014, 0.004));
      n.add(mesh(new THREE.TorusGeometry(w / 2 + 0.003, 0.0028, 8, 20, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI), M.chrome, 0, 0.001, 0.004));
      const part = { p, n, open: 0 };
      if (p.kind === 'tulip') {
        part.petals = [1, -1].map((side) => { const q = new THREE.Mesh(g.petal, M.red); const h = new THREE.Group(); h.position.set(side * (w / 2 - 0.002), -0.004, 0.008); q.scale.x = side; h.add(q); n.add(h); return { h, side }; });
      }
      if (p.kind === 'split') { part.hole = mesh(new THREE.CircleGeometry(0.05, 40), new THREE.MeshBasicMaterial({ map: this.shared.hole, transparent: true }), 0, -0.01, 0.002); n.add(part.hole); }
      if (p.kind === 'start') { const tag = mesh(new THREE.PlaneGeometry(0.07, 0.02), new THREE.MeshBasicMaterial({ map: this.shared.startTag, transparent: true }), 0, -0.044, 0.02); n.add(tag); }
      part.flash = mesh(g.glow, new THREE.MeshBasicMaterial({ map: this.shared.glow, color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, 0.045); part.flash.scale.setScalar(1.5); n.add(part.flash);
      this.parts[p.id] = part;
    }
    this.mills = (L.mills || []).map((m) => {
      const n = new THREE.Group(); n.position.set(bx(m.x), by(m.y), 0.01);
      for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(g.blade, k % 2 ? M.yellow : M.red); b.rotation.z = (k / 6) * TAU; n.add(b); }
      n.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 12).rotateX(Math.PI / 2), M.brass, 0, 0, 0.012)); this.face.add(n); return n;
    });
    if (L.unit) this.buildUnit(L.unit);
    if (L.attacker) {
      const a = L.attacker; const n = new THREE.Group(); n.position.set(bx(a.x), by(a.y), 0.004); this.face.add(n);
      const w = a.w / 100;
      n.add(mesh(box(w + 0.02, 0.055, 0.02, 0.008), M.gold, 0, -0.02, 0));
      this.gateGlow = mesh(new THREE.PlaneGeometry(w, 0.034), new THREE.MeshBasicMaterial({ color: '#ffb02a' }), 0, -0.016, 0.0115); n.add(this.gateGlow);
      this.gate = new THREE.Group(); this.gate.position.set(0, -0.034, 0.013); this.gate.add(mesh(box(w, 0.036, 0.006, 0.003), new THREE.MeshStandardMaterial({ color: '#e0302a', metalness: 0.4, roughness: 0.25, emissive: '#6a0a08', emissiveIntensity: 0.7 }), 0, 0.018, 0)); n.add(this.gate);
    }
  }

  buildUnit(u) {
    const M = mats(); const w = (u.x1 - u.x0) / 100; const h = (u.y1 - u.y0) / 100; const x = bx((u.x0 + u.x1) / 2); const y = by((u.y0 + u.y1) / 2);
    const n = new THREE.Group(); n.position.set(x, y, 0); this.face.add(n);
    const round = (W, H, r, s = new THREE.Shape()) => { s.moveTo(-W / 2 + r, -H / 2); s.lineTo(W / 2 - r, -H / 2); s.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + r); s.lineTo(W / 2, H / 2 - r); s.quadraticCurveTo(W / 2, H / 2, W / 2 - r, H / 2); s.lineTo(-W / 2 + r, H / 2); s.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - r); s.lineTo(-W / 2, -H / 2 + r); s.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + r, -H / 2); return s; };
    const frame = round(w, h, 0.03); frame.holes.push(round(w - 0.036, h - 0.036, 0.016, new THREE.Path()));
    n.add(mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.032, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 }), M.gold, 0, 0, 0.002));
    if (!u.wings) {
      this.lcd = new Lcd(this.i, w - 0.036, h - 0.036);
      this.lcdTex = tex(this.lcd.cv, { mip: false });
      this.screenMat = new THREE.MeshBasicMaterial({ map: this.lcdTex });
      n.add(mesh(new THREE.PlaneGeometry(w - 0.034, h - 0.034), this.screenMat, 0, 0, 0.008));
      return;
    }
    // The hangar: a drum with a V in the middle, and two wings on the roof.
    const art = paint(512, 432, (g, W, H) => {
      g.fillStyle = radial(g, W / 2, H * 0.3, 10, W * 0.7, [[0, '#ffd98a'], [0.6, '#e8763a'], [1, '#8a2a2a']]); g.fillRect(0, 0, W, H);
      cloud(g, 90, 110, 26, '#fff3d6', '#b8502a'); cloud(g, 430, 90, 24, '#fff3d6', '#b8502a');
      g.fillStyle = '#17344d'; g.fillRect(0, H * 0.74, W, H * 0.26);
      for (const [k, X] of [[0, 0.235], [1, 0.5], [2, 0.765]]) { g.fillStyle = k === 1 ? '#ffd23f' : '#3c5a72'; g.beginPath(); g.roundRect(W * X - 52, H * 0.72, 104, H * 0.26, 14); g.fill(); g.strokeStyle = '#fff3d6'; g.lineWidth = 6; g.stroke(); g.fillStyle = k === 1 ? '#c0202a' : '#9fb6c6'; g.font = '84px Shrikhand'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k === 1 ? 'V' : '×', W * X, H * 0.86); }
    });
    this.unitMat = new THREE.MeshStandardMaterial({ map: art, emissiveMap: art, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.5 });
    n.add(mesh(new THREE.PlaneGeometry(w - 0.034, h - 0.034), this.unitMat, 0, 0, 0.003));
    this.vee = mesh(geos().glow, new THREE.MeshBasicMaterial({ map: this.shared.glow, color: '#ffe14a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0, -h * 0.36, 0.03); this.vee.scale.setScalar(2.2); n.add(this.vee);
    this.wings = [1, -1].map((side) => { const q = new THREE.Mesh(geos().wing, M.red); const p = new THREE.Group(); p.position.set(side * 0.012, h / 2 + 0.014, 0.004); q.scale.x = side; p.add(q); n.add(p); return { p, side, a: 0 }; });
    n.add(mesh(new THREE.SphereGeometry(0.024, 20, 14), M.chrome, 0, h / 2 + 0.018, 0.02));
  }

  buildLamps(trim) {
    const g = geos();
    this.bulbs = new THREE.InstancedMesh(g.bulb, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 36); this.bulbs.frustumCulled = false; this.face.add(this.bulbs);
    for (let k = 0; k < 36; k++) { const a = (k / 36) * TAU; const r = 0.553; tmp.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.075); tmp.scale.setScalar(1); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); this.bulbs.setMatrixAt(k, tmp.matrix); this.bulbs.setColorAt(k, col.set('#000')); }
    // The data counter over the machine: its name, jackpots and spins, and the call lamp.
    const lamp = new THREE.Group(); lamp.position.set(0, 0.85, 0.0); this.face.add(lamp);
    lamp.add(mesh(g.lampBox, mats().black, 0, 0, -0.05));
    this.dataCv = document.createElement('canvas'); this.dataCv.width = 640; this.dataCv.height = 160; this.dataTex = tex(this.dataCv, { mip: false });
    lamp.add(mesh(new THREE.PlaneGeometry(1.16, 0.29), new THREE.MeshBasicMaterial({ map: this.dataTex }), 0, 0, 0.1015));
    this.domeMat = new THREE.MeshBasicMaterial({ color: '#331010' });
    const dome = mesh(new THREE.CapsuleGeometry(0.045, 0.62, 8, 20).rotateZ(Math.PI / 2), this.domeMat, 0, 0.19, 0.02); lamp.add(dome);
    lamp.add(mesh(box(0.86, 0.03, 0.14, 0.01), trim, 0, 0.165, 0.02));
    this.dataKey = '';
  }

  drawData(info) {
    const key = `${info.jackpots}|${info.shown}|${info.state}`;
    if (key === this.dataKey) return; this.dataKey = key;
    const g = this.dataCv.getContext('2d'); const m = MACHINES[this.i];
    g.fillStyle = '#0b0606'; g.fillRect(0, 0, 640, 160); g.strokeStyle = `${m.ink.lamp}55`; g.lineWidth = 4; g.strokeRect(6, 6, 628, 148);
    const off = info.state === 'locked';
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = off ? '#5a3a34' : m.ink.lamp2; g.font = '46px Shrikhand'; g.fillText(m.name, 26, 44);
    g.textAlign = 'right'; g.font = '30px "Reggae One"'; g.fillStyle = off ? '#5a3a34' : m.ink.lamp; g.fillText(m.jp, 614, 45, 210);
    g.font = '24px "Reggae One"'; g.fillStyle = '#e8d6b8'; g.textAlign = 'left'; g.fillText('大当り', 26, 112); g.fillText('出玉', 300, 112);
    g.textAlign = 'right'; g.font = '50px DSEG7'; g.fillStyle = '#2a0d0a'; g.fillText('888', 262, 114); g.fillStyle = off ? '#4a1a14' : '#ff4a2a'; g.fillText(String(Math.min(999, info.jackpots)), 262, 114);
    g.font = '40px "Barlow Condensed"'; g.fillStyle = off ? '#4a3a14' : '#ffd23f'; g.fillText(off ? 'CLOSED' : info.shown, 614, 114);
    this.dataTex.needsUpdate = true;
  }

  buildTrays(body, trim) {
    const g = geos(); const M = mats();
    const lay = (n, w, d, y, z, seed) => { // a heap of balls, filled from the middle
      const im = new THREE.InstancedMesh(g.lowBall, M.chrome, n); im.frustumCulled = false; const list = []; let s = seed;
      const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let k = 0; k < n; k++) { const layer = Math.floor((k / n) * 4); const q = 1 - layer * 0.16; list.push([(r() - 0.5) * w * q, y + layer * 0.019 + r() * 0.006, z + (r() - 0.5) * d * q]); }
      list.forEach((p, k) => { tmp.position.set(...p); tmp.updateMatrix(); im.setMatrixAt(k, tmp.matrix); }); im.count = 0; return im;
    };
    const top = new THREE.Group(); top.position.set(0, -0.72, 0.13); this.face.add(top);
    top.add(mesh(g.tray, body, 0, -0.03, 0), mesh(g.trayIn, M.black, 0, 0.004, 0.01));
    top.add(mesh(box(1.18, 0.02, 0.03, 0.008), M.chrome, 0, 0.03, 0.145));
    this.heapTop = lay(240, 0.94, 0.19, 0.036, 0.015, 11); top.add(this.heapTop); this.trayTop = top;
    this.chute = mesh(box(0.16, 0.05, 0.05, 0.01), M.black, 0, 0.1, -0.09); top.add(this.chute); top.add(mesh(box(0.18, 0.012, 0.06, 0.005), M.chrome, 0, 0.13, -0.09));
    const low = new THREE.Group(); low.position.set(-0.14, -0.9, 0.2); this.face.add(low);
    low.add(mesh(box(0.86, 0.14, 0.36, 0.06), body, 0, -0.03, 0), mesh(box(0.74, 0.06, 0.25, 0.03), M.black, 0, 0.02, 0.01));
    low.add(mesh(box(0.88, 0.018, 0.03, 0.008), M.chrome, 0, 0.045, 0.175));
    this.heapLow = lay(260, 0.68, 0.22, 0.045, 0.01, 23); low.add(this.heapLow);
    this.pourMesh = new THREE.InstancedMesh(g.lowBall, M.chrome, 40); this.pourMesh.count = 0; this.pourMesh.frustumCulled = false; top.add(this.pourMesh);
    // The handle.
    const h = new THREE.Group(); h.position.set(0.47, -0.89, 0.22); this.face.add(h); this.handle = h;
    h.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 40).rotateX(Math.PI / 2), M.black, 0, 0, -0.03));
    h.add(mesh(new THREE.TorusGeometry(0.1, 0.012, 12, 48), M.chrome, 0, 0, 0.012));
    this.knob = new THREE.Group(); this.knob.position.z = 0.04; h.add(this.knob);
    this.knob.add(mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.05, 40).rotateX(Math.PI / 2), trim));
    for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; const rib = mesh(new THREE.CapsuleGeometry(0.0075, 0.03, 4, 8).rotateX(Math.PI / 2), trim, Math.cos(a) * 0.087, Math.sin(a) * 0.087, 0); this.knob.add(rib); }
    const lever = mesh(new THREE.CapsuleGeometry(0.017, 0.07, 8, 14), M.ivory, 0, 0.115, 0.004); this.knob.add(lever); // the thumb lever shows where the dial points
    h.add(mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.02, 36).rotateX(Math.PI / 2), M.chrome, 0, 0, 0.072), mesh(new THREE.SphereGeometry(0.05, 24, 16).scale(1, 1, 0.3), trim, 0, 0, 0.08));
    this.coin = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.007, 28), M.gold, -0.075, 0.075, 0.06); this.coin.rotation.set(0.5, 0, 0.8); this.coin.visible = false; h.add(this.coin);
  }

  on(e) {
    if (this.lcd) this.lcd.on(e);
    if (e.type === 'pocket' && this.parts[e.id]) this.parts[e.id].f = 1;
    if (e.type === 'vee') this.veeT = 1;
    if (e.type === 'pay') this.addPour(Math.min(6, 1 + Math.floor(e.units / 4)));
    if (e.type === 'thunder') this.shock = 1;
  }
  addPour(n) { for (let k = 0; k < n && this.pour.length < 40; k++) this.pour.push({ x: (Math.random() - 0.5) * 0.12, y: 0.1, z: -0.05 + Math.random() * 0.02, vx: (Math.random() - 0.5) * 0.7, vy: -0.1 - Math.random() * 0.4, vz: 0.3 + Math.random() * 0.3, t: -k * 0.04 }); }

  // state: { board, active, live (lit), locked, beaten, dial, coin, fill 0..1, jackpots, paid, detail }
  update(dt, st) {
    this.t += dt;
    const { board } = st;
    const lit = st.locked ? 0 : 1;
    this.power = damp(this.power, lit, 2.5, dt);
    const party = board && (board.fever || board.bloomT > 0);
    this.boardMat.emissiveIntensity = 0.03 + this.power * (st.active ? 0.62 : 0.42) + (this.shock || 0) * 1.2;
    this.boardMat.color.setScalar(0.35 + 0.65 * this.power);
    if (this.unitMat) this.unitMat.emissiveIntensity = 0.02 + 0.45 * this.power;
    this.shock = Math.max(0, (this.shock || 0) - dt * 3);
    this.lamps(party, st);
    this.plaque.visible = !!st.beaten;
    if (this.plaque.visible) this.plaque.rotation.z = 0.1 + Math.sin(this.t * 1.3) * 0.015;
    this.drawData({ jackpots: st.jackpots || 0, shown: fmt(st.paid || 0), state: st.locked ? 'locked' : 'on' });
    if (!st.detail) return;

    if (board && board.nails !== this.nailList) this.placeNails(board.nails);
    // Moving parts follow the rules' state.
    for (const id of Object.keys(this.parts)) {
      const q = this.parts[id]; const p = board && board.pockets.find((k) => k.id === id);
      if (q.petals) { q.open = damp(q.open, p && p.open ? 1 : 0, 16, dt); for (const { h, side } of q.petals) h.rotation.z = side * (0.12 - q.open * 1.05); }
      q.f = Math.max(0, (q.f || 0) - dt * 3.2); q.flash.material.opacity = q.f * 0.9;
      if (q.hole) q.hole.rotation.z -= dt * 2.4;
    }
    if (board) board.mills.forEach((m, k) => { this.mills[k].rotation.z = -m.a; });
    if (this.gate) { const open = board && board.attacker.open; this.gateA = damp(this.gateA || 0, open ? 1 : 0, 18, dt); this.gate.rotation.x = this.gateA * 1.45; this.gateGlow.material.color.set(open && Math.sin(this.t * 22) > 0 ? '#ffffff' : '#ffb02a').multiplyScalar(open ? 1.8 : 0.4); }
    if (this.wings) { const open = board && board.wings.open; for (const w of this.wings) { w.a = damp(w.a, open ? 1 : 0, 20, dt); w.p.rotation.z = w.side * w.a * 0.95; } this.veeT = Math.max(0, (this.veeT || 0) - dt); this.vee.material.opacity = Math.max(this.veeT, party ? 0.5 + 0.4 * Math.sin(this.t * 14) : 0.12); }
    if (this.lcd && !st.locked) { this.lcdT = (this.lcdT || 0) + dt; if (this.lcdT > (st.active ? 0.03 : 0.16)) { this.lcd.draw(board, this.lcdT); this.lcdTex.needsUpdate = true; this.lcdT = 0; } }
    if (this.screenMat) this.screenMat.color.setScalar(0.04 + 0.96 * this.power);
    this.drawBalls(board);
    this.trays(dt, st);
    // The handle turns with the dial.
    this.knobA = damp(this.knobA || 0, -0.5 - ((st.dial || 0) / 100) * 1.5, 14, dt); this.knob.rotation.z = this.knobA + 0.9;
    this.coin.visible = !!st.coin;
  }

  lamps(party, st) {
    const m = this.ink; const t = this.t;
    for (let k = 0; k < 36; k++) {
      let v; // chase, rainbow or a slow breath
      if (st.locked) col.set('#1a0c0a');
      else if (party) { col.setHSL((k / 36 + t * 1.1) % 1, 1, 0.56); v = 1.7; col.multiplyScalar(v); } else {
        const run = ((k / 36) * 3 + t * 0.35) % 1; v = 0.35 + 1.1 * clamp(1 - Math.abs(run - 0.5) * 4); col.set(k % 2 ? m.lamp : m.lamp2).multiplyScalar(v * (st.active ? 1 : 0.7));
      }
      this.bulbs.setColorAt(k, col);
    }
    this.bulbs.instanceColor.needsUpdate = true;
    if (party) this.domeMat.color.setHSL((t * 0.9) % 1, 1, 0.58).multiplyScalar(2.2);
    else this.domeMat.color.set(st.locked ? '#160808' : m.lamp).multiplyScalar(st.locked ? 1 : 0.55 + 0.2 * Math.sin(t * 1.6));
  }

  drawBalls(board) {
    let n = 0; let q = 0;
    if (board) for (const b of board.balls) {
      if (n >= 96) break;
      const inHouse = b.mode === 'house';
      tmp.position.set(bx(b.x), by(b.y), inHouse ? 0.03 : 0.021); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix();
      this.balls.setMatrixAt(n, tmp.matrix); this.balls.setColorAt(n, col.set(b.gold ? '#ffb01e' : b.hot ? '#fff27a' : '#f4f7ff')); n++;
      const born = b.born && board.time - b.born < 0.25;
      if (b.gold || b.hot || born) { tmp.position.z = 0.04; tmp.scale.setScalar(b.hot ? 1.25 : 0.85); tmp.updateMatrix(); this.glows.setMatrixAt(q, tmp.matrix); this.glows.setColorAt(q, col.set(b.hot ? '#a88aff' : b.gold ? '#ffae2a' : '#8fd8ff').multiplyScalar(b.hot ? 1.5 : 0.9)); q++; }
    }
    this.balls.count = n; this.glows.count = q;
    if (n) { this.balls.instanceMatrix.needsUpdate = true; this.balls.instanceColor.needsUpdate = true; }
    if (q) { this.glows.instanceMatrix.needsUpdate = true; this.glows.instanceColor.needsUpdate = true; }
  }

  trays(dt, st) {
    this.fill = damp(this.fill, st.fill || 0, 3, dt);
    this.heapTop.count = Math.floor(240 * clamp(this.fill * 2)); this.heapLow.count = Math.floor(260 * clamp(this.fill * 2 - 0.7));
    let n = 0;
    for (let k = this.pour.length - 1; k >= 0; k--) {
      const p = this.pour[k]; p.t += dt; if (p.t < 0) continue;
      p.vy -= 3.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) { if (p.hit) { this.pour.splice(k, 1); continue; } p.hit = true; p.y = 0.05; p.vy = 0.3 + Math.random() * 0.25; p.vz *= 0.2; }
      tmp.position.set(p.x, p.y, Math.min(0.1, p.z)); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); this.pourMesh.setMatrixAt(n++, tmp.matrix);
    }
    this.pourMesh.count = n; if (n) this.pourMesh.instanceMatrix.needsUpdate = true;
  }
}
