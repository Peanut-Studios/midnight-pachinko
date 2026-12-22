// The 3D view of the parlor: renderer, bloom, the camera that walks between seats, and everything that
// reacts to the rules' events. Reads the game state and never changes it.
import { THREE, clamp, lerp, damp, smooth, tex, paint, makeEnvironment, glowTexture, mats, TAU } from './kit3d.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Machine3D, BOARD_Y } from './machine3d.js';
import { Room, seatX, RIGHT_X, BACK_Z } from './room3d.js';
import { attendant } from './people3d.js';
import { prizePictures } from './prizes3d.js';
import { MACHINES, PRIZES } from './data.js';
import { Board } from './board.js';

const FOV = 45;
// The most pixels drawn in one frame, however large or dense the screen is. Bigger windows are scaled up from this.
const PIXELS = { high: 2.1e6, low: 0.9e6, software: 0.35e6 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Scene {
  constructor(canvas, { quality = 'high' } = {}) {
    this.canvas = canvas; this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', powerPreference: 'default' }); // the everyday graphics chip is enough
    const gl = this.renderer.getContext(); const info = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''; this.software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(this.gpu); this.starved = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.02;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#0d0607'); this.scene.fog = new THREE.FogExp2('#1c0c0c', 0.045);
    this.env = makeEnvironment(this.renderer); this.scene.environment = this.env; this.scene.environmentIntensity = 0.62;
    this.camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.08, 40);
    this.shared = { glow: glowTexture(), glare: this.glare(), hole: this.holeTex(), startTag: paint(128, 36, (g) => { g.fillStyle = '#c0202a'; g.beginPath(); g.roundRect(0, 0, 128, 36, 12); g.fill(); g.fillStyle = '#fff3d6'; g.font = '26px Shrikhand'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('START', 64, 20); }) };
    this.machines = MACHINES.map((_, i) => { const m = new Machine3D(i, this.shared); m.group.position.x = seatX(i); this.scene.add(m.group); return m; });
    this.shared.boards = this.machines.map((m) => m.map);
    this.room = new Room(this.shared); this.scene.add(this.room.group);
    this.staff = attendant(); this.staff.visible = false; this.scene.add(this.staff); this.staffK = 0;
    this.demo = {}; // boards that the regulars play, for show
    this.view = 'title'; this.seat = 0; this.t = 0; this.mouse = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.insets = { right: 0, bottom: 0, top: 0 };
    this.from = null; this.k = 1; this.shake = 0; this.closing = 0; this.closeTo = 0; this.jackpots = MACHINES.map(() => 0);
    this.cur = this.pose(); this.w = 0; this.h = 0;
    this.pictures = prizePictures(this.renderer, this.env, PRIZES.map((p) => p.id));
    this.buildComposer();
  }

  buildComposer() {
    if (this.quality === 'low') { this.composer = null; return; }
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.3, 1.05);
    const size = this.bloom.setSize; this.bloom.setSize = (w, h) => size.call(this.bloom, w / 2, h / 2); // glow is soft anyway: work it out at half size
    this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
  }
  setQuality(q) { if (q === this.quality) return; this.quality = q; if (this.composer) this.composer.dispose(); this.buildComposer(); const { w, h } = this; this.w = 0; this.resize(w, h); }

  glare() {
    return paint(512, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.save(); g.translate(256, 256); g.rotate(-0.5); const f = g.createLinearGradient(-256, 0, 256, 0); [[0, 0], [0.18, 0], [0.24, 0.14], [0.33, 0.14], [0.36, 0], [0.39, 0.08], [0.42, 0.08], [0.45, 0], [1, 0]].forEach(([t, a]) => f.addColorStop(t, `rgba(255,240,214,${a})`)); g.fillStyle = f; g.fillRect(-400, -400, 800, 800); g.restore(); const r = g.createRadialGradient(256, 256, 190, 256, 256, 256); r.addColorStop(0, 'rgba(255,220,180,0)'); r.addColorStop(1, 'rgba(255,220,180,.16)'); g.fillStyle = r; g.fillRect(0, 0, 512, 512); });
  }
  holeTex() {
    return paint(256, 256, (g) => { g.translate(128, 128); for (let a = 0; a < 3; a++) for (let i = 0; i < 220; i++) { const t = i / 220; const an = a * TAU / 3 + t * 5; const r = 34 + t * 88; g.fillStyle = ['rgba(255,143,208,', 'rgba(143,216,255,', 'rgba(255,233,176,'][a] + (1 - t) * 0.8 + ')'; g.beginPath(); g.arc(Math.cos(an) * r, Math.sin(an) * r, 7 * (1 - t) + 1.5, 0, TAU); g.fill(); } const f = g.createRadialGradient(0, 0, 20, 0, 0, 46); f.addColorStop(0, '#000'); f.addColorStop(0.75, '#000'); f.addColorStop(1, 'rgba(255,180,230,0)'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.fill(); });
  }

  resize(w, h) {
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h; const cap = this.quality === 'high' ? 1.5 : 1; const r = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(PIXELS[this.starved ? 'software' : this.quality] / (w * h)));
    this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(r); this.composer.setSize(w, h); }
    this.camera.aspect = w / h; this.applyInsets();
  }
  // The panels cover the right (or bottom) of the canvas: shift the picture so the machine sits in the free part.
  setInsets(i) { Object.assign(this.insets, i); if (this.w) this.applyInsets(); }
  applyInsets() { const { right, bottom, top } = this.insets; const k = this.view === 'title' ? 0 : 1; this.shiftX = right / 2 * k; this.shiftY = (bottom - top) / 2 * k; }

  pose(view = this.view, seat = this.seat) {
    const x = seatX(seat);
    const freeW = Math.max(200, this.w - this.insets.right) || 940; const freeH = Math.max(200, this.h - this.insets.bottom - this.insets.top) || 720; const H = this.h || 720;
    const tan = Math.tan((FOV * Math.PI) / 360); const need = Math.max(1.66 * (H / freeH), 1.34 * (H / freeW)); const d = need / (2 * tan);
    const cy = BOARD_Y - 0.2;
    if (view === 'seat') return { p: V(x, cy + 0.12, 0.09 + d), l: V(x, cy, 0.09), roll: 0 };
    if (view === 'left') return { p: V(x + 0.2, 3.25, 2.5), l: V(x - 3.4, 2.35, 0.55) };
    if (view === 'right') return { p: V(x - 0.2, 3.25, 2.5), l: V(x + 3.4, 2.35, 0.55) };
    if (view === 'behind') return { p: V(x, 3.2, 1.5), l: V(x - 0.35, 2.3, BACK_Z) };
    if (view === 'counter') return { p: V(RIGHT_X - 5.9, 3.5, 2.7), l: V(RIGHT_X, 3.32, 2.7) };
    return { p: V(6.3, 3.35, 3.05), l: V(-6, 2.9, 2.3) }; // title: looking down the aisle to the door
  }
  setView(view, seat = this.seat) {
    if (view === this.view && seat === this.seat) return;
    this.from = { p: this.camera.position.clone(), l: this.cur.l.clone(), x0: this.shiftX, y0: this.shiftY };
    const far = Math.abs(seatX(seat) - this.camera.position.x); this.walk = view === 'seat' && this.view === 'seat' ? 1 : 0;
    this.view = view; this.seat = seat; this.k = 0; this.dur = clamp(0.55 + far * 0.13, 0.6, 1.7); this.applyInsets();
  }
  get moving() { return this.k < 1; }
  // Draw fewer pixels still, for a browser that paints without the graphics card.
  starve() { this.starved = true; const { w, h } = this; this.w = 0; this.resize(w, h); }
  // From the stool you see your own machine and the edges of its neighbours; the rest is not drawn.
  inSight(i) { if (this.view !== 'seat' || this.moving || !this.w) return true; const need = (this.cur.p.z - 0.09) * 2 * Math.tan((FOV * Math.PI) / 360); const dx = seatX(i) - seatX(this.seat) - (this.shiftX / this.h) * need; return Math.abs(dx) - 0.75 < (need * this.w) / this.h / 2 + 0.2; }

  handle(events, game) {
    const m = this.machines[game.seat];
    for (const e of events) {
      m.on(e);
      if (e.type === 'jackpot') { this.shake = Math.max(this.shake, 0.5); }
      if (e.type === 'thunder') this.shake = 0.35;
      if (e.type === 'beaten') this.shake = 1;
      if (e.type === 'attendant') this.staffIn = true;
      if (e.type === 'attendantEnd') this.staffIn = false;
      if (e.type === 'closed') this.demo = {};
    }
  }

  // Regulars really play: a small board of their own, for show only.
  demoBoard(i, game, dt) {
    let d = this.demo[i]; if (!d) { d = { b: new Board(MACHINES[i].id, 100 + i * 7 + Math.floor(this.t), {}), next: 0 }; this.demo[i] = d; }
    d.next -= dt; if (d.next <= 0) { d.b.launch(d.b.wantRight ? 98 : MACHINES[i].aim - Math.random() * 14); d.next = 0.55 + Math.random() * 0.3; }
    d.b.step(Math.min(dt, 0.05)); for (const e of d.b.drain()) { this.machines[i].on(e); if (e.type === 'jackpot') this.jackpots[i]++; } return d.b;
  }

  update(dt, game, extra = {}) {
    dt = Math.min(dt, 0.1); this.t += dt; const seat = game.seat; if (seat !== this.seat && this.view === 'seat') this.setView('seat', seat);
    this.closing = damp(this.closing, extra.closing ? 1 : 0, 1.4, dt); if (this.closing < 0.004) this.closing = 0;
    const seatedView = this.view !== 'title';
    this.machines.forEach((m, i) => {
      const locked = !game.unlocked(i) || this.closing > 0.15 + ((i * 5) % 6) * 0.13; const active = i === seat && seatedView; const near = Math.abs(i - this.seat) <= 1; const wide = this.view !== 'seat' || this.moving; const staffed = game.regs[i] > 0 && i !== seat;
      m.group.visible = this.inSight(i); if (!m.group.visible) return;
      let board = null; if (i === seat) board = game.boards[i] || null; else if (staffed && !locked && (near || wide) && this.quality !== 'low') board = this.demoBoard(i, game, dt); else if (this.demo[i]) board = this.demo[i].b;
      m.update(dt, { board: locked ? null : board, active, locked, beaten: game.machines[i].beaten, dial: i === seat ? (game.hands.right && board && board.wantRight ? 98 : game.dial) : 60, coin: i === seat ? game.coinOn : staffed, fill: i === seat ? clamp(Math.log10(1 + game.balls / MACHINES[i].base) / 5) : staffed ? 0.55 : 0, jackpots: i === seat ? extra.jackpots || 0 : this.jackpots[i], paid: game.machines[i].paid, detail: near || wide });
    });
    const lg = Math.log10(Math.max(1, game.tonight));
    this.room.update(dt, { seat, seated: seatedView, regs: game.regs, night: extra.night || 0, prizes: game.prizes, bars: Math.min(24, Math.ceil(Math.sqrt(game.gold) * 2)), boxes: clamp(Math.floor((lg - 2.2) * 2.3), 0, 26), tier: clamp(Math.floor((lg - 2) / 2), 0, 6), closing: this.closing, aside: this.staffK });
    // Seat light takes the colour of the machine, and goes wild during a jackpot.
    const ink = MACHINES[seat].ink; const sl = this.room.seatLight; sl.position.x = damp(sl.position.x, seatX(seat), 5, dt); if (game.jackpot) { sl.color.setHSL((this.t * 0.8) % 1, 0.9, 0.6); sl.intensity = 2.6; } else { sl.color.set(ink.lamp2); sl.intensity = 1.0 * (1 - this.closing); }
    // The attendant steps in from the left with a tray.
    this.staffK = damp(this.staffK, this.staffIn && game.attendant > 0 ? 1 : 0, 4.5, dt); this.staff.visible = this.staffK > 0.02; if (this.staff.visible) { const x = seatX(seat); this.staff.position.set(x - 0.98 - (1 - this.staffK) * 2.6, -0.72, 0.3); this.staff.rotation.y = -Math.PI / 2 - 1.0 * this.staffK; this.staff.userData.up.rotation.x = -0.06 - 0.16 * this.staffK * (0.6 + 0.4 * Math.sin(this.t * 2)); }
    this.moveCamera(dt);
  }

  moveCamera(dt) {
    const target = this.pose(); let { p, l } = target; let sx = this.shiftX; let sy = this.shiftY;
    if (this.k < 1 && this.from) { this.k = Math.min(1, this.k + dt / this.dur); const e = smooth(this.k); p = this.from.p.clone().lerp(p, e); l = this.from.l.clone().lerp(l, e); const arc = Math.sin(this.k * Math.PI); if (this.walk) { p.z += arc * 0.9; p.y += arc * 0.28 + Math.abs(Math.sin(this.k * 11)) * 0.03 * arc; l.z += arc * 0.4; } sx = lerp(this.from.x0, sx, e); sy = lerp(this.from.y0, sy, e); }
    this.look.x = damp(this.look.x, this.mouse.x, 4, dt); this.look.y = damp(this.look.y, this.mouse.y, 4, dt); const sway = this.view === 'title' ? 1.6 : 1;
    this.cur = { p, l }; const c = this.camera; c.position.copy(p); c.position.x += this.look.x * 0.07 * sway + Math.sin(this.t * 0.4) * 0.006 * sway; c.position.y += -this.look.y * 0.045 * sway + Math.sin(this.t * 0.9) * 0.004;
    this.shake = Math.max(0, this.shake - dt * 1.6); if (this.shake > 0) { const s = this.shake * this.shake * 0.014; c.position.x += Math.sin(this.t * 71) * s; c.position.y += Math.sin(this.t * 83) * s; }
    c.lookAt(l); if (this.w) c.setViewOffset(this.w, this.h, sx, sy, this.w, this.h); this.shared.glare.offset.set(-this.look.x * 0.05, this.look.y * 0.03);
  }

  draw() { if (!this.w) return; if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); }

  // Board units (0..100) of the machine you sit at -> CSS pixels on the canvas.
  project(x, y, z = 0.04) { const v = V(seatX(this.seat) + (x - 50) / 100, BOARD_Y + (50 - y) / 100, z).project(this.camera); return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h }; }
  handlePoint() { return this.project(97, 139, 0.28); }
  // The machine under a point of the canvas in the wide views (or -1).
  pick(px, py) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((px / this.w) * 2 - 1, 1 - (py / this.h) * 2), this.camera); let best = -1; let d = 1e9; this.machines.forEach((m, i) => { const b = new THREE.Box3(V(seatX(i) - 0.66, 1.2, -0.5), V(seatX(i) + 0.66, 4, 0.6)); const hit = r.ray.intersectBox(b, V(0, 0, 0)); if (hit) { const q = hit.distanceTo(r.ray.origin); if (q < d) { d = q; best = i; } } void m; }); return best; }
}
void mats; void tex;
