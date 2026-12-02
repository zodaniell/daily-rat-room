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

const cueTextures = {};
function cueTexture(kind) {
  if (cueTextures[kind]) return cueTextures[kind];
  cueTextures[kind] = canvasTexture(128, 128, (g) => {
    g.translate(64, 64);
    if (kind === 'glow') {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 62);
      gr.addColorStop(0, 'rgba(255, 214, 110, 0.75)');
      gr.addColorStop(0.4, 'rgba(255, 190, 78, 0.34)');
      gr.addColorStop(0.75, 'rgba(255, 176, 60, 0.1)');
      gr.addColorStop(1, 'rgba(255, 176, 60, 0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, 62, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'star') {
      const halo = g.createRadialGradient(0, 0, 0, 0, 0, 44);
      halo.addColorStop(0, 'rgba(255, 236, 170, 0.55)');
      halo.addColorStop(1, 'rgba(255, 220, 130, 0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(0, 0, 44, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(0, -58);
      g.quadraticCurveTo(5, -5, 58, 0);
      g.quadraticCurveTo(5, 5, 0, 58);
      g.quadraticCurveTo(-5, 5, -58, 0);
      g.quadraticCurveTo(-5, -5, 0, -58);
      g.closePath();
      g.shadowColor = 'rgba(255, 190, 60, 0.9)';
      g.shadowBlur = 10;
      g.fillStyle = '#ffc93c';
      g.fill();
      g.shadowBlur = 0;
      g.lineJoin = 'round';
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(214, 128, 16, 0.9)';
      g.stroke();
      g.save();
      g.scale(0.55, 0.55);
      g.fillStyle = '#fffbe8';
      g.fill();
      g.restore();
    } else {
      const bold = kind === 'ringBold';
      const under = bold ? 17 : 10;
      const over = bold ? 10 : 5;
      g.beginPath();
      g.arc(0, 0, 46, 0, Math.PI * 2);
      g.lineWidth = under;
      g.strokeStyle = 'rgba(48, 30, 82, 0.55)';
      g.stroke();
      g.shadowColor = 'rgba(255, 200, 80, 0.8)';
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(0, 0, 46, 0, Math.PI * 2);
      g.lineWidth = over;
      g.strokeStyle = '#fff4cc';
      g.stroke();
    }
  });
  return cueTextures[kind];
}
const cueMats = {};
function cueSprite(kind, depthTest, order) {
  if (!cueMats[kind]) cueMats[kind] = new THREE.SpriteMaterial({ map: cueTexture(kind), depthTest, depthWrite: false, transparent: true, fog: false, toneMapped: false, opacity: 0 });
  const s = new THREE.Sprite(cueMats[kind].clone());
  s.renderOrder = order;
  s.visible = false;
  s.raycast = () => {};
  return s;
}
export function setRingStyle(cue, bold) {
  cue.ring.material.map = cueTexture(bold ? 'ringBold' : 'ring');
}
export function ensureCue(it, scene) {
  if (it.cue) return it.cue;
  it.root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(it.root);
  if (box.isEmpty()) box.setFromCenterAndSize(it.root.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(0.6, 0.6, 0.6));
  const cue = {
    box,
    center: box.getCenter(new THREE.Vector3()),
    glow: cueSprite('glow', true, 4),
    star: cueSprite('star', false, 12),
    ring: cueSprite('ring', false, 11),
    phase: Math.random() * Math.PI * 2,
    tw: null,
  };
  const bg = scene.background;
  if (bg && bg.isColor && bg.r * 0.2126 + bg.g * 0.7152 + bg.b * 0.0722 < 0.12) cue.glow.material.blending = THREE.AdditiveBlending;
  scene.add(cue.glow, cue.star, cue.ring);
  it.cue = cue;
  return cue;
}

const outlineMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, side: THREE.BackSide, fog: false, toneMapped: false });
const outlineU = { uPx: { value: 3 }, uView: { value: new THREE.Vector2(1, 1) } };
outlineMat.onBeforeCompile = (sh) => {
  sh.uniforms.uPx = outlineU.uPx;
  sh.uniforms.uView = outlineU.uView;
  sh.vertexShader = sh.vertexShader
    .replace('void main() {', 'uniform float uPx;\nuniform vec2 uView;\nvoid main() {')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec2 odir = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy;
      if (length(odir) > 0.0001) gl_Position.xy += normalize(odir) / uView * 2.0 * uPx * gl_Position.w;`
    );
};
const outline = { id: null, clones: [] };
const outlineSize = new THREE.Vector3();
export function setOutline(id, view = null, px = 3) {
  if (view) {
    outlineU.uView.value.set(view.w, view.h);
    outlineU.uPx.value = px;
  }
  if (outline.id === id) return;
  outline.clones.forEach((c) => c.parent?.remove(c));
  outline.clones = [];
  outline.id = id;
  const it = id ? interactables.get(id) : null;
  if (!it) return;
  const srcs = [];
  const span = it.cue ? Math.max(...it.cue.box.getSize(outlineSize).toArray()) : 1;
  it.root.updateWorldMatrix(true, true);
  it.root.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && o.parent && o.geometry?.attributes?.normal) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || (m.transparent && m.opacity <= 0.6)) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius * o.getWorldScale(outlineSize).toArray().reduce((a, b) => Math.max(a, Math.abs(b)), 0) < span * 0.045) return;
      srcs.push(o);
    }
  });
  srcs.forEach((o) => {
    const c = new THREE.Mesh(o.geometry, outlineMat);
    c.position.copy(o.position);
    c.quaternion.copy(o.quaternion);
    c.scale.copy(o.scale);
    c.castShadow = false;
    c.receiveShadow = false;
    c.raycast = () => {};
    o.parent.add(c);
    outline.clones.push(c);
  });
}
export function setOutlineColor(hex) {
  outlineMat.color.set(hex);
}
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
    sparkle = new THREE.Object3D();
    sparkle.position.set(0, sparkleY, 0);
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
