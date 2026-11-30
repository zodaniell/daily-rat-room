import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl } from '../scene/builders.js';
import { FURS } from './model.js';

const holder = (x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
};
const goldMat = () => mat(0xffd75e, { metalness: 0.5, roughness: 0.35 });

function buildPartyHat() {
  const g = holder(0, 0.33, 0.06);
  g.rotation.set(-0.1, 0, 0.1);
  mesh(new THREE.ConeGeometry(0.2, 0.5, 24), mat(0xff7eb6), 0, 0.25, 0, g);
  [[0.12, 0.155], [0.27, 0.095]].forEach(([y, r]) => {
    const t = mesh(new THREE.TorusGeometry(r, 0.016, 8, 24), mat(0xffd75e), 0, y, 0, g);
    t.rotation.x = Math.PI / 2;
  });
  mesh(sphere(0.06, 12, 10), mat(0xffd75e), 0, 0.52, 0, g);
  return g;
}
function buildChefHat() {
  const g = holder(0, 0.31, 0.05);
  const white = mat(0xffffff, { roughness: 0.9 });
  mesh(cyl(0.21, 0.21, 0.14, 24), white, 0, 0.07, 0, g);
  mesh(sphere(0.2, 16, 12), white, 0, 0.3, 0, g);
  [[0.16, 0.22, 0], [-0.16, 0.22, 0], [0, 0.22, 0.15], [0, 0.22, -0.15]].forEach(([x, y, z]) => mesh(sphere(0.13, 12, 10), white, x, y, z, g));
  return g;
}
function buildTopHat() {
  const g = holder(0, 0.29, 0.05);
  g.rotation.x = -0.08;
  const black = mat(0x2b2540, { roughness: 0.5 });
  mesh(cyl(0.34, 0.34, 0.04, 28), black, 0, 0.02, 0, g);
  mesh(cyl(0.21, 0.21, 0.3, 24), black, 0, 0.19, 0, g);
  mesh(cyl(0.215, 0.215, 0.07, 24), mat(0xd9376e), 0, 0.08, 0, g);
  return g;
}
function buildPirateHat() {
  const g = holder(0, 0.31, 0.04);
  const black = mat(0x1f1b2e, { roughness: 0.6 });
  mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.07, 3), black, 0, 0.05, 0, g);
  mesh(cyl(0.17, 0.2, 0.12, 20), black, 0, 0.12, 0, g);
  mesh(sphere(0.05, 10, 8), mat(0xffffff), 0, 0.07, 0.31, g);
  [-0.02, 0.02].forEach((x) => mesh(sphere(0.012, 6, 4), black, x, 0.08, 0.35, g));
  return g;
}
function buildWizardHat() {
  const g = holder(0, 0.3, 0.04);
  g.rotation.x = -0.1;
  const purple = mat(0x5b4bcf);
  mesh(cyl(0.38, 0.38, 0.03, 28), purple, 0, 0.015, 0, g);
  const cone = mesh(new THREE.ConeGeometry(0.25, 0.7, 24), purple, 0.03, 0.38, 0, g);
  cone.rotation.z = -0.12;
  [[0, 0.16, 0.2], [0.13, 0.32, 0.11], [-0.1, 0.3, 0.13]].forEach(([x, y, z]) => mesh(sphere(0.028, 8, 6), mat(0xffd75e), x, y, z, g));
  return g;
}
function buildCrown() {
  const g = holder(0, 0.31, 0.04);
  const gold = mat(0xffd75e, { metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.12, 20, 1, true), gold, 0, 0.06, 0, g);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    mesh(new THREE.ConeGeometry(0.05, 0.15, 8), gold, Math.sin(a) * 0.2, 0.19, Math.cos(a) * 0.2, g);
    mesh(sphere(0.022, 6, 4), mat(0xff4d6d), Math.sin(a) * 0.2, 0.28, Math.cos(a) * 0.2, g);
  }
  mesh(sphere(0.03, 8, 6), mat(0x4db8ff), 0, 0.06, 0.21, g);
  return g;
}

function buildRoundGlasses() {
  const g = holder();
  const frame = mat(0x3a3550);
  [-1, 1].forEach((s) => {
    mesh(new THREE.TorusGeometry(0.105, 0.02, 10, 24), frame, s * 0.175, 0.1, 0.405, g);
    mesh(new THREE.CircleGeometry(0.1, 20), mat(0xbfe8ff, { transparent: true, opacity: 0.35 }), s * 0.175, 0.1, 0.4, g).castShadow = false;
  });
  mesh(cyl(0.012, 0.012, 0.09, 6), frame, 0, 0.12, 0.405, g).rotation.z = Math.PI / 2;
  return g;
}
function buildSunglasses() {
  const g = holder();
  const dark = mat(0x14111f, { roughness: 0.2, metalness: 0.2 });
  [-1, 1].forEach((s) => {
    mesh(rbox(0.21, 0.13, 0.035, 0.04), dark, s * 0.175, 0.09, 0.41, g);
    mesh(rbox(0.06, 0.02, 0.01, 0.005), mat(0xffffff), s * 0.175 - 0.04, 0.12, 0.43, g);
  });
  mesh(rbox(0.5, 0.03, 0.03, 0.01), dark, 0, 0.14, 0.405, g);
  return g;
}
function buildMonocle() {
  const g = holder();
  const gold = goldMat();
  mesh(new THREE.TorusGeometry(0.11, 0.02, 10, 24), gold, 0.175, 0.1, 0.41, g);
  mesh(new THREE.CircleGeometry(0.1, 20), mat(0xbfe8ff, { transparent: true, opacity: 0.35 }), 0.175, 0.1, 0.405, g).castShadow = false;
  const chain = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, -0.01, 0.41),
    new THREE.Vector3(0.26, -0.12, 0.38),
    new THREE.Vector3(0.22, -0.24, 0.34),
    new THREE.Vector3(0.14, -0.34, 0.3),
  ]);
  mesh(new THREE.TubeGeometry(chain, 16, 0.008, 6), gold, 0, 0, 0, g);
  return g;
}

function buildBowTie() {
  const g = holder(0, 0.56, 0.76);
  const red = mat(0xd9376e);
  [-1, 1].forEach((s) => {
    const wing = mesh(new THREE.ConeGeometry(0.1, 0.2, 16), red, s * 0.1, 0, 0, g);
    wing.rotation.z = s * (Math.PI / 2);
  });
  mesh(sphere(0.05, 10, 8), mat(0xb02556), 0, 0, 0.01, g);
  return g;
}
function buildScarf() {
  const g = holder(0, 0.68, 0.5);
  const red = mat(0xe85d75);
  const ring = mesh(new THREE.TorusGeometry(0.4, 0.085, 12, 28), red, 0, 0, 0, g);
  ring.scale.set(1, 0.88, 1);
  const end = mesh(rbox(0.15, 0.38, 0.05, 0.025), red, 0.17, -0.28, 0.2, g);
  end.rotation.set(0.18, 0, 0.08);
  mesh(rbox(0.152, 0.05, 0.055, 0.02), mat(0xffd75e), 0.17, -0.42, 0.22, g).rotation.set(0.18, 0, 0.08);
  return g;
}

function buildCape() {
  const g = holder();
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.96, 0.44),
    new THREE.Vector3(0, 1.1, 0.1),
    new THREE.Vector3(0, 1.08, -0.3),
    new THREE.Vector3(0, 0.92, -0.65),
    new THREE.Vector3(0, 0.58, -0.95),
    new THREE.Vector3(0, 0.2, -1.1),
  ]);
  const cols = 14;
  const rows = 18;
  const pos = [];
  const idx = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const p = path.getPoint(v);
    const half = 0.3 + 0.38 * v;
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const fold = Math.sin(u * 5) * 0.035 * v;
      pos.push(u * half, p.y - 0.07 * u * u * v - 0.02 + fold * 0.5, p.z + fold - 0.05 * u * u * (1 - v));
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * (cols + 1) + c;
      idx.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  mesh(geo, mat(0xd9344f, { roughness: 0.7, side: THREE.DoubleSide }), 0, 0, 0, g);
  [-1, 1].forEach((s) => mesh(sphere(0.05, 8, 6), goldMat(), s * 0.3, 0.95, 0.44, g));
  const collar = mesh(new THREE.TorusGeometry(0.31, 0.04, 8, 20, Math.PI), mat(0xb02556), 0, 0.95, 0.44, g);
  collar.rotation.set(0, Math.PI / 2, 0);
  collar.rotation.y = 0;
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1, 0.6, 1);
  return g;
}
function buildBackpack() {
  const g = holder(0, 1.14, -0.1);
  g.rotation.x = -0.18;
  const brown = mat(0x8b5a3c, { roughness: 0.8 });
  mesh(rbox(0.52, 0.46, 0.28, 0.09), brown, 0, 0, 0, g);
  mesh(rbox(0.54, 0.17, 0.3, 0.07), mat(0xa66d49), 0, 0.17, 0, g);
  mesh(rbox(0.3, 0.17, 0.06, 0.03), mat(0xa66d49), 0, -0.08, -0.16, g);
  mesh(sphere(0.03, 8, 6), goldMat(), 0, 0.1, 0.16, g);
  [-1, 1].forEach((s) => {
    const strap = mesh(rbox(0.07, 0.5, 0.04, 0.02), mat(0x6d4630), s * 0.17, -0.12, 0.17, g);
    strap.rotation.x = 0.6;
  });
  return g;
}

export const ITEM_UI = {
  fur_lilac: { color: FURS.fur_lilac.color },
  fur_snow: { color: FURS.fur_snow.color },
  fur_cocoa: { color: FURS.fur_cocoa.color },
  fur_peach: { color: FURS.fur_peach.color },
  fur_midnight: { color: FURS.fur_midnight.color },
  hat_party: { icon: '🎉', build: buildPartyHat, yaw: 0.5 },
  hat_chef: { icon: '👨‍🍳', build: buildChefHat, yaw: 0.5 },
  hat_top: { icon: '🎩', build: buildTopHat, yaw: 0.5 },
  hat_pirate: { icon: '🏴‍☠️', build: buildPirateHat, yaw: 0.5 },
  hat_wizard: { icon: '🧙', build: buildWizardHat, yaw: 0.5 },
  hat_crown: { icon: '👑', build: buildCrown, yaw: 0.5 },
  face_round: { icon: '👓', build: buildRoundGlasses, yaw: 0.35 },
  face_sun: { icon: '🕶️', build: buildSunglasses, yaw: 0.35 },
  face_monocle: { icon: '🧐', build: buildMonocle, yaw: 0.35 },
  neck_bow: { icon: '🎀', build: buildBowTie, yaw: 0.35 },
  neck_scarf: { icon: '🧣', build: buildScarf, yaw: 0.45 },
  back_cape: { icon: '🦸', build: buildCape, yaw: Math.PI - 0.6 },
  back_pack: { icon: '🎒', build: buildBackpack, yaw: Math.PI - 0.6 },
};

export function disposeGroup(group) {
  group.traverse((o) => o.geometry?.dispose());
}

export function applyOutfit(model, outfit = {}) {
  const furId = FURS[outfit.fur] ? outfit.fur : 'fur_lilac';
  model.fur.color.setHex(FURS[furId].color);
  model.belly.color.setHex(FURS[furId].belly);
  ['hat', 'face', 'neck', 'back'].forEach((slot) => {
    const wanted = ITEM_UI[outfit[slot]]?.build ? outfit[slot] : null;
    if ((model.acc[slot]?.id ?? null) === wanted) return;
    if (model.acc[slot]) {
      model.acc[slot].group.removeFromParent();
      disposeGroup(model.acc[slot].group);
      model.acc[slot] = null;
    }
    if (wanted) {
      const group = ITEM_UI[wanted].build();
      (slot === 'hat' || slot === 'face' ? model.ratParts.head : model.rat).add(group);
      model.acc[slot] = { id: wanted, group };
    }
  });
}
