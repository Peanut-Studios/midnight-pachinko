// The twelve prizes as small models: on the counter's shelves, and as pictures in the prize list.
import { THREE, mesh, mats, box, paint, TAU } from './kit3d.js';

const mat = (color, roughness = 0.4, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const cyl = (r0, r1, h, seg = 32) => new THREE.CylinderGeometry(r0, r1, h, seg);
const label = (w, h, draw) => new THREE.MeshStandardMaterial({ map: paint(w, h, draw), roughness: 0.4 });
const txt = (g, s, x, y, size, color, font = 'Shrikhand') => { g.font = `${size}px "${font}", "Reggae One"`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };

const BUILD = {
  coffee(g, M) {
    const wrap = label(512, 256, (c, w, h) => { c.fillStyle = '#4a1f12'; c.fillRect(0, 0, w, h); c.fillStyle = '#f1dcb2'; c.fillRect(0, 26, w, 14); c.fillRect(0, h - 40, w, 14); for (const x of [128, 384]) { c.fillStyle = '#f1dcb2'; c.beginPath(); c.arc(x, h / 2, 74, 0, TAU); c.fill(); txt(c, 'Kohi', x, h / 2 - 8, 54, '#a3271f'); txt(c, '珈琲', x, h / 2 + 40, 28, '#4a1f12', 'Reggae One'); } });
    g.add(mesh(cyl(0.13, 0.13, 0.36), wrap, 0, 0.2, 0), mesh(cyl(0.115, 0.13, 0.03), M.steel, 0, 0.395, 0), mesh(cyl(0.13, 0.115, 0.03), M.steel, 0, 0.015, 0), mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 20).rotateX(Math.PI / 2), M.chrome, 0.02, 0.415, 0.03)); g.children[0].rotation.y = Math.PI;
  },
  choco(g, M) {
    const f = label(256, 400, (c, w, h) => { c.fillStyle = '#b01f2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd98a'; c.fillRect(0, h * 0.3, w, h * 0.4); txt(c, 'Milk', w / 2, h * 0.42, 74, '#5a1a10'); txt(c, 'チョコ', w / 2, h * 0.58, 50, '#5a1a10', 'Reggae One'); });
    const b = mesh(box(0.27, 0.42, 0.04, 0.008), mat('#b01f2a')); b.position.y = 0.21; g.add(b, mesh(new THREE.PlaneGeometry(0.26, 0.41), f, 0, 0.21, 0.0215), mesh(box(0.24, 0.05, 0.03, 0.006), M.gold, 0, 0.43, 0)); g.rotation.x = -0.12;
  },
  cat(g, M) {
    const w = mat('#fbf6ea', 0.3); const s = (r, x, y, z, sx = 1, sy = 1, sz = 1, m = w) => { const q = mesh(new THREE.SphereGeometry(r, 24, 18), m, x, y, z); q.scale.set(sx, sy, sz); return q; };
    g.add(s(0.15, 0, 0.14, 0, 1, 1, 0.9), s(0.125, 0, 0.335, 0.01, 1.12, 0.95, 0.95));
    for (const k of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.045, 0.08, 4), w, k * 0.085, 0.455, 0); e.rotation.z = -k * 0.2; g.add(e, s(0.014, k * 0.045, 0.35, 0.125, 1, 1.4, 0.5, M.black), s(0.045, k * 0.07, 0.04, 0.1, 1, 0.7, 1.3)); }
    const arm = mesh(new THREE.CapsuleGeometry(0.036, 0.15, 6, 12), w, 0.145, 0.34, 0.05); arm.rotation.z = -0.15; g.add(arm, s(0.045, 0.16, 0.44, 0.06));
    g.add(s(0.012, 0, 0.32, 0.135, 1, 0.8, 1, mat('#e0605a')), mesh(new THREE.TorusGeometry(0.095, 0.014, 8, 26).rotateX(Math.PI / 2), mat('#c9262e'), 0, 0.235, 0.01), s(0.024, 0, 0.215, 0.11, 1, 1, 1, M.gold)); const coin = mesh(cyl(0.055, 0.055, 0.014), M.gold, -0.02, 0.13, 0.145); coin.rotation.x = Math.PI / 2 - 0.1; coin.scale.z = 1.35; g.add(coin);
  },
  radio(g, M) {
    g.add(mesh(box(0.42, 0.25, 0.1, 0.025), mat('#e2572b', 0.35), 0, 0.14, 0), mesh(cyl(0.082, 0.082, 0.012).rotateX(Math.PI / 2), M.steel, -0.1, 0.13, 0.05), mesh(cyl(0.07, 0.07, 0.016).rotateX(Math.PI / 2), M.black, -0.1, 0.13, 0.05), mesh(box(0.16, 0.05, 0.012, 0.004), mat('#fff0cc'), 0.095, 0.19, 0.05), mesh(cyl(0.032, 0.032, 0.03).rotateX(Math.PI / 2), M.chrome, 0.06, 0.09, 0.055), mesh(cyl(0.022, 0.022, 0.03).rotateX(Math.PI / 2), M.chrome, 0.14, 0.09, 0.055));
    const a = mesh(cyl(0.005, 0.005, 0.32), M.chrome, 0.24, 0.4, -0.02); a.rotation.z = -0.4; g.add(a, mesh(new THREE.TorusGeometry(0.11, 0.01, 8, 24, Math.PI), M.chrome, 0, 0.26, 0));
  },
  shades(g, M) {
    const lens = mat('#1a0c10', 0.08, 0.4); g.add(mesh(box(0.3, 0.05, 0.2, 0.02), mat('#7a2a2a'), 0, 0.025, 0));
    for (const k of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.095, 28, 18), lens, k * 0.105, 0.19, 0.03); l.scale.set(1, 0.82, 0.22); g.add(l, mesh(new THREE.TorusGeometry(0.093, 0.009, 8, 32).scale(1, 0.82, 1), M.gold, k * 0.105, 0.19, 0.035)); const t = mesh(cyl(0.006, 0.006, 0.24).rotateX(Math.PI / 2), M.gold, k * 0.2, 0.205, -0.09); g.add(t); }
    const br = mesh(cyl(0.007, 0.007, 0.05).rotateZ(Math.PI / 2), M.gold, 0, 0.215, 0.04); g.add(br);
  },
  perfume(g, M) {
    const glass = new THREE.MeshStandardMaterial({ color: '#ff8fb0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.78, emissive: '#7a1a3a', emissiveIntensity: 0.4 });
    g.add(mesh(new THREE.OctahedronGeometry(0.17, 1).scale(1, 1, 0.55), glass, 0, 0.17, 0), mesh(cyl(0.04, 0.04, 0.05), M.gold, 0, 0.35, 0), mesh(new THREE.OctahedronGeometry(0.065, 0), glass, 0, 0.43, 0));
  },
  watch(g, M) {
    g.add(mesh(box(0.26, 0.07, 0.24, 0.02), mat('#1d3a5a'), 0, 0.035, 0)); const w = new THREE.Group(); w.position.set(0, 0.2, 0.02); w.rotation.x = -0.35; g.add(w);
    const face = label(256, 256, (c) => { c.fillStyle = '#f7efda'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.strokeStyle = '#2a1a14'; c.lineWidth = 8; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, -112); c.lineTo(0, -92); c.stroke(); } c.lineCap = 'round'; c.lineWidth = 12; c.beginPath(); c.moveTo(0, 0); c.lineTo(-44, -50); c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(20, -88); c.stroke(); });
    w.add(mesh(cyl(0.105, 0.105, 0.035).rotateX(Math.PI / 2), M.gold), mesh(new THREE.CircleGeometry(0.09, 40), face, 0, 0, 0.0185), mesh(box(0.12, 0.13, 0.016, 0.006), mat('#5a2a18'), 0, 0.15, -0.012), mesh(box(0.12, 0.13, 0.016, 0.006), mat('#5a2a18'), 0, -0.15, -0.012), mesh(cyl(0.013, 0.013, 0.03).rotateZ(Math.PI / 2), M.gold, 0.115, 0, 0));
  },
  camera(g, M) {
    g.add(mesh(box(0.38, 0.22, 0.12, 0.02), M.black, 0, 0.13, 0), mesh(box(0.38, 0.06, 0.122, 0.012), M.steel, 0, 0.235, 0), mesh(box(0.13, 0.07, 0.11, 0.015), M.steel, 0, 0.285, 0), mesh(cyl(0.085, 0.09, 0.1).rotateX(Math.PI / 2), M.black, 0, 0.13, 0.1), mesh(new THREE.TorusGeometry(0.078, 0.009, 8, 32), M.chrome, 0, 0.13, 0.15), mesh(new THREE.SphereGeometry(0.066, 24, 16).scale(1, 1, 0.35), mat('#2a4a8a', 0.03, 0.6), 0, 0.13, 0.145), mesh(cyl(0.025, 0.025, 0.03), M.chrome, 0.13, 0.275, 0), mesh(cyl(0.03, 0.03, 0.025), M.chrome, -0.13, 0.275, 0));
  },
  deck(g, M) {
    g.add(mesh(box(0.56, 0.3, 0.13, 0.02), mat('#b9bfc8', 0.25, 0.7), 0, 0.16, 0)); for (const k of [-1, 1]) g.add(mesh(cyl(0.1, 0.1, 0.014).rotateX(Math.PI / 2), M.black, k * 0.175, 0.13, 0.066), mesh(new THREE.TorusGeometry(0.1, 0.01, 8, 32), M.chrome, k * 0.175, 0.13, 0.07), mesh(new THREE.SphereGeometry(0.035, 16, 12).scale(1, 1, 0.5), mat('#e2572b'), k * 0.175, 0.13, 0.072));
    g.add(mesh(box(0.13, 0.1, 0.012, 0.006), M.black, 0, 0.1, 0.068), mesh(box(0.3, 0.03, 0.012, 0.004), mat('#ffcf6a'), 0, 0.27, 0.066)); const h = mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 30, Math.PI), M.chrome, 0, 0.31, 0); h.scale.set(1.3, 0.6, 1); g.add(h);
  },
  bag(g, M) {
    const r = mat('#8a1a2a', 0.3); const b = mesh(box(0.4, 0.27, 0.16, 0.05), r, 0, 0.145, 0); g.add(b, mesh(box(0.41, 0.13, 0.17, 0.04), mat('#a3243a', 0.28), 0, 0.225, 0.003), mesh(box(0.06, 0.05, 0.02, 0.008), M.gold, 0, 0.17, 0.09)); const h = mesh(new THREE.TorusGeometry(0.12, 0.013, 10, 30, Math.PI), r, 0, 0.28, 0); g.add(h); for (const k of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 16), M.gold, k * 0.12, 0.28, 0));
  },
  bike(g, M) {
    const f = mat('#1f7fb8', 0.25, 0.3); const bar = (a, b, r = 0.011, m = f) => { const d = b.clone().sub(a); const q = new THREE.Mesh(cyl(r, r, d.length(), 10), m); q.position.copy(a).addScaledVector(d, 0.5); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(q); };
    const P = (x, y, z = 0) => new THREE.Vector3(x, y, z); for (const k of [-1, 1]) { g.add(mesh(new THREE.TorusGeometry(0.15, 0.011, 8, 40), M.black, k * 0.22, 0.16, 0), mesh(new THREE.TorusGeometry(0.139, 0.005, 6, 40), M.chrome, k * 0.22, 0.16, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; bar(P(k * 0.22 + Math.cos(a) * 0.14, 0.16 + Math.sin(a) * 0.14), P(k * 0.22 - Math.cos(a) * 0.14, 0.16 - Math.sin(a) * 0.14), 0.0018, M.chrome); } }
    bar(P(-0.22, 0.16), P(-0.03, 0.15)); bar(P(-0.03, 0.15), P(0.15, 0.36)); bar(P(-0.08, 0.37), P(0.15, 0.37)); bar(P(-0.03, 0.15), P(-0.09, 0.4)); bar(P(-0.22, 0.16), P(-0.08, 0.36)); bar(P(0.22, 0.16), P(0.145, 0.42)); g.add(mesh(box(0.12, 0.022, 0.05, 0.01), M.black, -0.095, 0.415, 0)); bar(P(0.145, 0.42, -0.07), P(0.145, 0.42, 0.07), 0.008, M.chrome); for (const z of [-0.07, 0.07]) { bar(P(0.145, 0.42, z), P(0.205, 0.41, z), 0.009, M.black); bar(P(0.205, 0.41, z), P(0.2, 0.36, z), 0.009, M.black); }
    g.add(mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 24), M.chrome, -0.03, 0.15, 0.015));
  },
  tv(g, M) {
    const scr = new THREE.MeshBasicMaterial({ map: paint(256, 200, (c, w, h) => { const cs = ['#f4f0e0', '#f0d020', '#20c8c8', '#30c040', '#d040b0', '#d83030', '#3040c0']; cs.forEach((k, i) => { c.fillStyle = k; c.fillRect((i * w) / 7, 0, w / 7 + 1, h * 0.72); }); c.fillStyle = '#141020'; c.fillRect(0, h * 0.72, w, h * 0.28); txt(c, 'Ch 7', w / 2, h * 0.86, 38, '#f4f0e0'); }) });
    g.add(mesh(box(0.54, 0.4, 0.3, 0.03), mats().wood, 0, 0.25, 0), mesh(box(0.38, 0.32, 0.02, 0.03), M.black, -0.06, 0.25, 0.145), mesh(new THREE.PlaneGeometry(0.33, 0.265), scr, -0.06, 0.25, 0.157)); for (const y of [0.34, 0.25]) g.add(mesh(cyl(0.03, 0.03, 0.03).rotateX(Math.PI / 2), M.chrome, 0.2, y, 0.155)); for (const k of [-1, 1]) { const a = mesh(cyl(0.005, 0.005, 0.3), M.chrome, k * 0.07, 0.58, 0); a.rotation.z = -k * 0.5; g.add(a); const l = mesh(cyl(0.012, 0.008, 0.06), M.black, k * 0.2, 0.025, 0); g.add(l); }
  },
};
export function prizeModel(id) { const g = new THREE.Group(); BUILD[id](g, mats()); return g; }

// Renders every prize once and returns { id: dataURL } for the HTML list.
export function prizePictures(renderer, env, ids, size = 160) {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight('#fff1d8', '#5a2a20', 1.6)); const k = new THREE.DirectionalLight('#fff4e0', 2.4); k.position.set(1.5, 2.5, 3); scene.add(k);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 10); const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }); const out = {}; const px = new Uint8Array(size * size * 4);
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'); const prev = renderer.getRenderTarget(); const alpha = renderer.getClearAlpha(); const cc = renderer.getClearColor(new THREE.Color()).clone(); renderer.setClearColor('#000000', 0);
  for (const id of ids) {
    const m = prizeModel(id); m.rotation.y = -0.35; scene.add(m); const b = new THREE.Box3().setFromObject(m); const c = b.getCenter(new THREE.Vector3()); const r = b.getSize(new THREE.Vector3()).length() / 2; const d = (r * 0.98) / Math.tan((13 * Math.PI) / 180);
    cam.position.set(c.x, c.y + d * 0.2, c.z + d); cam.lookAt(c); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    const im = g.createImageData(size, size); const enc = (v) => { const x = v / 255; return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055); };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const s = ((size - 1 - y) * size + x) * 4; const t = (y * size + x) * 4; for (let q = 0; q < 3; q++) im.data[t + q] = enc(px[s + q]); im.data[t + 3] = px[s + 3]; }
    g.putImageData(im, 0, 0); out[id] = cv.toDataURL(); scene.remove(m);
  }
  renderer.setRenderTarget(prev); renderer.setClearColor(cc, alpha); rt.dispose(); return out;
}
