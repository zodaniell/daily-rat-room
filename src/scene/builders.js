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
export const hoverRef = { hoverId: null, focusId: null };

function markerTexture(draw) {
  return canvasTexture(128, 128, (g) => {
    g.translate(64, 64);
    draw(g);
  });
}
function ring(g, r, w, color) {
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.lineWidth = w;
  g.strokeStyle = color;
  g.stroke();
}
function disc(g, r, fill) {
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}
const markerTextures = {};
const markerMats = {};
function markerMat(kind) {
  if (markerMats[kind]) return markerMats[kind];
  if (!markerTextures[kind]) {
    markerTextures[kind] = markerTexture((g) => {
      if (kind === 'unseen') {
        const glow = g.createRadialGradient(0, 0, 20, 0, 0, 62);
        glow.addColorStop(0, 'rgba(255, 226, 122, 0.55)');
        glow.addColorStop(1, 'rgba(255, 226, 122, 0)');
        disc(g, 62, glow);
        ring(g, 38, 13, 'rgba(32, 22, 56, 0.95)');
        ring(g, 38, 7, '#ffd23f');
        disc(g, 19, 'rgba(32, 22, 56, 0.95)');
        disc(g, 15, '#ffffff');
      } else if (kind === 'seen') {
        disc(g, 40, 'rgba(32, 22, 56, 0.9)');
        disc(g, 34, 'rgba(92, 80, 132, 0.95)');
        g.beginPath();
        g.moveTo(-17, 1);
        g.lineTo(-5, 14);
        g.lineTo(19, -14);
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.lineWidth = 15;
        g.strokeStyle = 'rgba(32, 22, 56, 0.95)';
        g.stroke();
        g.lineWidth = 8;
        g.strokeStyle = '#ffffff';
        g.stroke();
      } else {
        ring(g, 52, 14, 'rgba(32, 22, 56, 0.95)');
        ring(g, 52, 8, '#ffffff');
        ring(g, 40, 6, '#ffd23f');
        ring(g, 62, 3, 'rgba(32, 22, 56, 0.9)');
      }
    });
  }
  markerMats[kind] = new THREE.SpriteMaterial({ map: markerTextures[kind], depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false });
  return markerMats[kind];
}
export function markerSprite(kind) {
  const s = new THREE.Sprite(markerMat(kind));
  s.renderOrder = kind === 'focus' ? 11 : 10;
  s.raycast = () => {};
  return s;
}
export function setMarkerKind(sprite, kind) {
  const m = markerMat(kind);
  if (sprite.material !== m) sprite.material = m;
}
export const highlight = { sprite: null };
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
    sparkle = markerSprite('unseen');
    sparkle.position.set(0, sparkleY, 0);
    sparkle.userData.baseY = sparkleY;
    root.add(sparkle);
  }
  const extra = { note: 'crumpled note', board: THEME.words?.boardLabel ?? 'lantern board', door: 'door', window: 'window' };
  const label = THEME.clues[id]?.label ?? THEME.hides[id]?.label ?? extra[id] ?? id;
  interactables.set(id, { id, root, type, label, sparkle, sparkleY: sparkleY ?? 1, pop: -1, seen: false });
}

export const MIN_TAP_PX = 40;
const boundsBox = new THREE.Box3();
const boundsCorner = new THREE.Vector3();

const meshShown = (o) => {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};

export function projectBounds(meshes, camera, width, height) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let behind = false;
  for (const m of meshes) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    boundsBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
    for (let i = 0; i < 8; i++) {
      boundsCorner.set(i & 1 ? boundsBox.max.x : boundsBox.min.x, i & 2 ? boundsBox.max.y : boundsBox.min.y, i & 4 ? boundsBox.max.z : boundsBox.min.z);
      boundsCorner.applyMatrix4(camera.matrixWorldInverse);
      if (boundsCorner.z > -camera.near) {
        behind = true;
        continue;
      }
      boundsCorner.applyMatrix4(camera.projectionMatrix);
      const sx = (boundsCorner.x * 0.5 + 0.5) * width;
      const sy = (-boundsCorner.y * 0.5 + 0.5) * height;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }
  }
  if (!Number.isFinite(minX)) return { box: null, behind };
  return { box: { minX, minY, maxX, maxY }, behind };
}

export function padBounds(b, minPx = MIN_TAP_PX) {
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const hw = Math.max(b.maxX - b.minX, minPx) / 2;
  const hh = Math.max(b.maxY - b.minY, minPx) / 2;
  return { minX: cx - hw, maxX: cx + hw, minY: cy - hh, maxY: cy + hh, cx, cy, w: hw * 2, h: hh * 2 };
}

export function padTap(x, y, camera, width, height, minPx = MIN_TAP_PX) {
  const groups = new Map();
  for (const m of pickMeshes) {
    if (!meshShown(m)) continue;
    const id = m.userData.pickId;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(m);
  }
  let best = null;
  let bestD = Infinity;
  for (const [id, meshes] of groups) {
    const { box, behind } = projectBounds(meshes, camera, width, height);
    if (!box || behind) continue;
    if (box.maxX - box.minX >= minPx && box.maxY - box.minY >= minPx) continue;
    const p = padBounds(box, minPx);
    if (x < p.minX || x > p.maxX || y < p.minY || y > p.maxY) continue;
    const d = Math.hypot(x - p.cx, y - p.cy);
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}
