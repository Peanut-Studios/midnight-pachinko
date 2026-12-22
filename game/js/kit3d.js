// Shared 3D bits: materials, small geometry helpers, canvas textures, the reflection environment.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export { THREE, RoundedBoxGeometry };
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const smooth = (t) => t * t * (3 - 2 * t);

export function tex(cv, { srgb = true, aniso = 8, mip = true } = {}) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}
export function paint(w, h, draw, opts) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return tex(c, opts); }

export const box = (w, h, d, r = 0.02, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }

let M = null;
export function mats() {
  if (M) return M;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  M = {
    chrome: std({ color: '#e8ecf2', metalness: 1, roughness: 0.09, envMapIntensity: 1.35 }),
    steel: std({ color: '#c9ced6', metalness: 1, roughness: 0.28, envMapIntensity: 1.1 }),
    brass: std({ color: '#ffd27a', metalness: 1, roughness: 0.25, envMapIntensity: 1.5, emissive: '#8a5a10', emissiveIntensity: 0.45 }),
    gold: std({ color: '#ffc23a', metalness: 1, roughness: 0.16, envMapIntensity: 1.5, emissive: '#5a3300', emissiveIntensity: 0.35 }),
    black: std({ color: '#120b0c', metalness: 0.2, roughness: 0.42 }),
    hole: new THREE.MeshBasicMaterial({ color: '#060304' }),
    ivory: std({ color: '#f3e7cd', metalness: 0, roughness: 0.35 }),
    red: std({ color: '#d42a2a', metalness: 0.05, roughness: 0.28, emissive: '#4a0508', emissiveIntensity: 0.6 }),
    yellow: std({ color: '#ffc832', metalness: 0.05, roughness: 0.3, emissive: '#5a3a00', emissiveIntensity: 0.5 }),
    blue: std({ color: '#2f7fd8', metalness: 0.05, roughness: 0.28, emissive: '#06244a', emissiveIntensity: 0.6 }),
    wood: std({ color: '#4a2718', metalness: 0, roughness: 0.5 }),
    darkwood: std({ color: '#27130d', metalness: 0, roughness: 0.55 }),
    vinyl: std({ color: '#8c1d22', metalness: 0, roughness: 0.38 }),
  };
  return M;
}

// A dark hall with lamps, only for reflections: chrome balls need something to mirror.
export function makeEnvironment(renderer) {
  const s = new THREE.Scene();
  const add = (color, k, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  add('#241013', 0.7, 20, 12, 20, 0, 0, 0);
  for (const x of [-4, 0, 4]) add('#fff0d2', 9, 1.1, 0.1, 7, x, 5, 0);
  add('#ff5a3a', 3.2, 0.2, 2.6, 6, -8, 1, 1); add('#3ac8e8', 2.6, 0.2, 2.6, 6, 8, 1, 1);
  add('#ffb84a', 3, 9, 1.4, 0.2, 0, 1.4, 8); add('#5a1420', 1.6, 20, 0.2, 20, 0, -5, 0);
  for (let i = -4; i <= 4; i++) add(i % 2 ? '#ff4f8a' : '#ffe08a', 4, 0.8, 0.8, 0.1, i * 1.8, -0.4, 9);
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}

export function glowTexture() {
  return paint(64, 64, (g) => { const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, '#fff'); f.addColorStop(0.25, 'rgba(255,255,255,.55)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); });
}
