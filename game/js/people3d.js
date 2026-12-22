// The regulars and the attendant: smooth little figures built from capsules and spheres, one look each.
import { THREE, mesh, mats, box, TAU } from './kit3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
function limb(a, b, r, m) {
  const d = b.clone().sub(a); const q = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 6, 14), m);
  q.position.copy(a).addScaledVector(d, 0.5); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return q;
}
const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const q = mesh(new THREE.SphereGeometry(r, 26, 20), m, x, y, z); q.scale.set(sx, sy, sz); return q; };

export const LOOKS = {
  ume: { skin: '#e9bf9c', hair: '#d9d3cf', top: '#7a4a8c', bottom: '#4a4a55', style: 'bun', wide: 0.94, glasses: true, small: 0.93 },
  sato: { skin: '#e6b48c', hair: '#1c1614', top: '#5a6472', bottom: '#4a525e', style: 'comb', shirt: '#f2efe6', tie: '#b3282d', glasses: true },
  ken: { skin: '#dfa678', hair: '#17100f', top: '#c3202b', bottom: '#1f2a44', style: 'pomp', collar: '#f3d27a', wide: 1.04 },
  rei: { skin: '#f0c9a8', hair: '#120d12', top: '#1f8a86', bottom: '#2a2430', style: 'bob', pads: true, lips: '#c92a3e', earring: true },
  gen: { skin: '#cf9870', hair: '#efeae2', top: '#b59b6a', bottom: '#5b5240', style: 'cap', cap: '#2f4a3c', small: 0.97 },
  mama: { skin: '#efc3a0', hair: '#7a2f1c', top: '#d8527c', bottom: '#3a1a2a', style: 'perm', lips: '#d01f3c', earring: true, pads: true, wide: 1.05 },
  staff: { skin: '#ecc09a', hair: '#1d1512', top: '#f6f1e6', bottom: '#1c1a20', style: 'neat', vest: '#a51d26', bow: true },
};

function head(L) {
  const h = new THREE.Group(); const skin = mat(L.skin, 0.6); const hair = mat(L.hair, 0.42); const ink = mat('#1a1110', 0.4);
  h.add(ball(0.235, skin, 0, 0, 0, 0.92, 1.06, 0.98)); // faces -z
  h.add(ball(0.04, skin, 0, -0.03, -0.235, 0.8, 0.9, 1));
  for (const s of [-1, 1]) {
    h.add(ball(0.045, skin, s * 0.215, -0.01, 0.01, 0.5, 1, 0.8));
    h.add(ball(0.023, ink, s * 0.082, 0.02, -0.212, 1, 1.35, 0.5));
    const brow = mesh(new THREE.CapsuleGeometry(0.008, 0.055, 4, 8), hair, s * 0.084, 0.085, -0.212); brow.rotation.z = Math.PI / 2 + s * 0.12; h.add(brow);
    h.add(ball(0.03, mat('#e0705f', 0.8), s * 0.125, -0.06, -0.18, 1, 0.6, 0.4));
    if (L.earring) h.add(ball(0.026, mats().gold, s * 0.225, -0.085, 0.0));
  }
  const mouth = mesh(new THREE.TorusGeometry(0.035, 0.007, 6, 14, Math.PI), mat(L.lips || '#8a3a30', 0.5), 0, -0.098, -0.205); mouth.rotation.z = Math.PI; h.add(mouth);
  if (L.glasses) for (const s of [-1, 1]) { h.add(mesh(new THREE.TorusGeometry(0.055, 0.007, 8, 24), mats().black, s * 0.084, 0.02, -0.232)); const arm = limb(V(s * 0.135, 0.03, -0.22), V(s * 0.215, 0.03, 0), 0.005, mats().black); h.add(arm); }
  const cap = (r, y, z, t0 = 0.5, sx = 1, sy = 1, sz = 1, m = hair) => { const q = mesh(new THREE.SphereGeometry(r, 28, 18, 0, TAU, 0, Math.PI * t0), m, 0, y, z); q.scale.set(sx, sy, sz); return q; };
  if (L.style === 'bun') { const c = cap(0.262, 0.005, 0.03, 0.62, 0.95, 1.04, 1); c.rotation.x = 0.55; h.add(c, ball(0.115, hair, 0, 0.23, 0.13), mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 20).rotateX(0.7), mat('#c9414a'), 0, 0.17, 0.1)); }
  if (L.style === 'comb' || L.style === 'neat') { const c = cap(0.258, 0.01, 0.025, L.style === 'neat' ? 0.6 : 0.56, 0.95, 1.05, 1); c.rotation.x = L.style === 'neat' ? 0.42 : 0.72; h.add(c); if (L.style === 'neat') h.add(ball(0.1, hair, 0.08, 0.19, -0.12, 1.4, 0.55, 0.9)); }
  if (L.style === 'pomp') { const c = cap(0.262, 0.01, 0.03, 0.62, 0.96, 1.05, 1.02); c.rotation.x = 0.5; h.add(c); const roll = mesh(new THREE.CapsuleGeometry(0.12, 0.09, 8, 20), hair, 0, 0.23, -0.22); roll.rotation.z = Math.PI / 2; roll.scale.set(1, 1, 1.35); h.add(roll, ball(0.12, hair, 0, 0.22, -0.04, 1.45, 0.85, 1.7)); for (const s of [-1, 1]) h.add(ball(0.05, hair, s * 0.21, -0.06, -0.05, 0.5, 1.6, 0.8)); }
  if (L.style === 'bob') { const c = cap(0.272, 0.01, 0.035, 0.6, 0.98, 1.05, 1.02); c.rotation.x = 0.35; h.add(c); const back = mesh(new THREE.CylinderGeometry(0.262, 0.285, 0.34, 28, 1, false, -Math.PI * 0.62, Math.PI * 1.24), hair, 0, -0.12, 0.035); h.add(back); const fr = mesh(box(0.33, 0.09, 0.06, 0.03), hair, 0, 0.115, -0.2); h.add(fr); }
  if (L.style === 'cap') { const c = cap(0.25, -0.01, 0.03, 0.62, 0.96, 1, 1); c.rotation.x = 0.75; h.add(c); const k = cap(0.262, 0.05, 0.01, 0.46, 0.98, 0.95, 1.03, mat(L.cap, 0.8)); h.add(k); const brim = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.016, 28), mat(L.cap, 0.8), 0, 0.09, -0.16); brim.scale.set(0.95, 1, 1); brim.rotation.x = -0.14; h.add(brim); }
  if (L.style === 'perm') for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU * 3; const y = 0.27 - (i / 26) * 0.42; const r = 0.13 + 0.15 * Math.sqrt(i / 26); const z = Math.sin(a) * r; if (z < -0.13 && y < 0.1) continue; h.add(ball(0.1, hair, Math.cos(a) * r, y, z + 0.05)); }
  return h;
}

// A person on a stool, facing -z (the machine), right hand on the handle.
export function seated(id) {
  const L = LOOKS[id]; const g = new THREE.Group(); const M = mats(); const top = mat(L.top); const bottom = mat(L.bottom); const skin = mat(L.skin, 0.6); const w = L.wide || 1;
  g.add(...stool());
  const body = new THREE.Group(); body.position.y = 1.1; g.add(body);
  body.add(ball(0.33, bottom, 0, 0.1, 0.02, 1.05 * w, 0.72, 0.95));
  const torso = mesh(new THREE.CapsuleGeometry(0.27, 0.48, 10, 26), top, 0, 0.62, 0); torso.scale.set(1.18 * w, 1, 0.82); torso.rotation.x = -0.1; body.add(torso);
  const sh = 0.36 * w; const sy = 0.93;
  for (const s of [-1, 1]) {
    body.add(ball(L.pads ? 0.155 : 0.13, top, s * sh, sy, -0.03, 1, 0.92, 1));
    const elbow = V(s * (sh + 0.12), 0.58, -0.28); const hand = s > 0 ? V(0.46, 0.7, -0.86) : V(-0.26, 0.72, -0.82);
    body.add(limb(V(s * sh, sy - 0.02, -0.03), elbow, 0.092, top), limb(elbow, hand.clone().lerp(elbow, 0.12), 0.076, top), ball(0.078, skin, hand.x, hand.y, hand.z, 1, 0.85, 1.15));
    const knee = V(s * 0.24, 0.1, -0.68); body.add(limb(V(s * 0.17, 0.08, -0.05), knee, 0.145, bottom), limb(knee, V(s * 0.24, -0.92, -0.56), 0.1, bottom));
    const shoe = mesh(box(0.17, 0.12, 0.36, 0.05), M.black, s * 0.24, -1.02, -0.64); body.add(shoe);
  }
  if (L.shirt) { body.add(mesh(box(0.2, 0.34, 0.03, 0.014), mat(L.shirt), 0, 0.82, -0.235)); const t = mesh(box(0.065, 0.36, 0.03, 0.012), mat(L.tie), 0, 0.78, -0.255); body.add(t); }
  if (L.collar) { const c = mesh(new THREE.TorusGeometry(0.15, 0.045, 10, 24).rotateX(Math.PI / 2), mat(L.collar), 0, 1.03, 0); body.add(c); }
  body.add(limb(V(0, 0.95, 0), V(0, 1.14, -0.02), 0.088, skin));
  const h = head(L); h.position.set(0, 1.36, -0.05); body.add(h);
  g.scale.setScalar(L.small || 1);
  g.userData = { head: h, body, phase: Math.random() * 9 };
  return g;
}

export function stool() {
  const M = mats();
  return [mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.14, 36), M.vinyl, 0, 1.0, 0), mesh(new THREE.TorusGeometry(0.335, 0.018, 8, 40).rotateX(Math.PI / 2), M.chrome, 0, 0.95, 0), mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 20), M.chrome, 0, 0.47, 0), mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 36), M.chrome, 0, 0.025, 0)];
}

// The attendant, standing and facing -z, with a tray of balls in both hands.
export function attendant() {
  const L = LOOKS.staff; const g = new THREE.Group(); const M = mats(); const shirt = mat(L.top); const pants = mat(L.bottom); const vest = mat(L.vest, 0.5); const skin = mat(L.skin, 0.6);
  for (const s of [-1, 1]) { g.add(limb(V(s * 0.14, 1.85, 0), V(s * 0.16, 0.16, 0), 0.13, pants), mesh(box(0.18, 0.12, 0.38, 0.05), M.black, s * 0.16, 0.06, -0.07)); }
  const up = new THREE.Group(); up.position.y = 1.9; g.add(up);
  const torso = mesh(new THREE.CapsuleGeometry(0.265, 0.52, 10, 26), vest, 0, 0.42, 0); torso.scale.set(1.12, 1, 0.78); up.add(torso);
  up.add(mesh(box(0.17, 0.46, 0.03, 0.014), shirt, 0, 0.62, -0.205));
  for (const s of [-1, 1]) { up.add(ball(0.13, shirt, s * 0.35, 0.78, 0)); const e = V(s * 0.42, 0.38, -0.12); up.add(limb(V(s * 0.35, 0.76, 0), e, 0.088, shirt), limb(e, V(s * 0.27, 0.34, -0.45), 0.072, shirt), ball(0.075, skin, s * 0.27, 0.34, -0.5)); up.add(ball(0.05, M.black, s * 0.055, 0.875, -0.22, 1.2, 0.8, 0.5)); }
  up.add(limb(V(0, 0.86, 0), V(0, 1.0, 0), 0.085, skin));
  const h = head(L); h.position.set(0, 1.2, -0.03); up.add(h);
  const tray = ballBox('#c9262e', true); tray.position.set(0, 0.36, -0.56); up.add(tray);
  g.userData = { head: h, up };
  return g;
}

// A "dollar box": the plastic crate full of balls that piles up beside a winner.
let heapGeo = null; const plastics = {};
export function ballBox(color, full = true) {
  const g = new THREE.Group(); const M = mats(); const m = plastics[color] || (plastics[color] = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.05 }));
  const W = 0.62; const H = 0.15; const D = 0.4;
  g.add(mesh(box(W, 0.02, D, 0.008), m, 0, 0.01, 0), mesh(box(W, H, 0.02, 0.008), m, 0, H / 2, D / 2), mesh(box(W, H, 0.02, 0.008), m, 0, H / 2, -D / 2), mesh(box(0.02, H, D, 0.008), m, W / 2, H / 2, 0), mesh(box(0.02, H, D, 0.008), m, -W / 2, H / 2, 0));
  if (full) {
    if (!heapGeo) heapGeo = new THREE.SphereGeometry(0.021, 8, 6);
    const im = new THREE.InstancedMesh(heapGeo, M.chrome, 150); const t = new THREE.Object3D(); let k = 0;
    for (let l = 0; l < 2; l++) for (let x = 0; x < 13; x++) for (let z = 0; z < 8 && k < 150; z++) { if (l && (x === 0 || x === 12 || z === 0 || z === 7)) continue; t.position.set(-0.27 + x * 0.045 + (z % 2) * 0.02, H - 0.012 + l * 0.026, -0.165 + z * 0.045); t.updateMatrix(); im.setMatrixAt(k++, t.matrix); }
    im.count = k; g.add(im);
  }
  return g;
}
