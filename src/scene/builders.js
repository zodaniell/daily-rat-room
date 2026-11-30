import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const sceneRef = { scene: null };

const matCache = new Map();
export function mat(color, opts = {}) {
  const k = `${color}|${JSON.stringify(opts)}`;
  if (!matCache.has(k)) {
    matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts }));
  }
  return matCache.get(k);
}
export function mesh(geo, m, x = 0, y = 0, z = 0, parent = null) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  if (parent) parent.add(o);
  return o;
}
export const rbox = (w, h, d, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export const sphere = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
export const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
export function grp(x = 0, y = 0, z = 0, parent = sceneRef.scene) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
export function barrelGeo(r = 0.5, h = 1.1) {
  const pts = [
    [r * 0.78, 0],
    [r * 0.95, h * 0.25],
    [r, h * 0.5],
    [r * 0.95, h * 0.75],
    [r * 0.78, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function planeWithTexture(w, h, tex, parent, x, y, z) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

export const interactables = new Map();
export const pickMeshes = [];
const sparkleGeo = new THREE.OctahedronGeometry(0.13);
const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
const registryTheme = { THEME: null };

export function initRegistry(THEME) {
  registryTheme.THEME = THEME;
}

export function register(id, root, { type, sparkleY = null }) {
  const THEME = registryTheme.THEME;
  root.traverse((o) => {
    if (o.isMesh) {
      o.userData.pickId = id;
      pickMeshes.push(o);
    }
  });
  let sparkle = null;
  if (sparkleY !== null) {
    sparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    sparkle.position.set(0, sparkleY, 0);
    sparkle.userData.baseY = sparkleY;
    root.add(sparkle);
  }
  const extra = { note: 'crumpled note', board: 'lantern board', door: 'door', window: 'window' };
  const label = THEME.clues[id]?.label ?? THEME.hides[id]?.label ?? extra[id] ?? id;
  interactables.set(id, { id, root, type, label, sparkle, sparkleY: sparkleY ?? 1, pop: -1, seen: false });
}
