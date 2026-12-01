import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl } from '../scene/builders.js';
import { FURS, TAIL_CURVE, PAW_SPOTS } from './model.js';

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

function capGeo(r, theta) {
  return new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, theta);
}
function heartGeo(s, depth) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.5);
  sh.bezierCurveTo(-0.15, -0.35, -0.5, -0.1, -0.5, 0.15);
  sh.bezierCurveTo(-0.5, 0.4, -0.2, 0.5, 0, 0.28);
  sh.bezierCurveTo(0.2, 0.5, 0.5, 0.4, 0.5, 0.15);
  sh.bezierCurveTo(0.5, -0.1, 0.15, -0.35, 0, -0.5);
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 12 });
  geo.scale(s, s, 1);
  geo.translate(0, 0, -depth / 2);
  return geo;
}
function starGeo(outer, inner, depth) {
  const sh = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    const r = k % 2 === 0 ? outer : inner;
    if (k === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function buildBeanie() {
  const g = holder(0, 0.18, -0.02);
  const wool = mat(0x2fb7a8);
  mesh(capGeo(0.45, 1.35), wool, 0, 0, 0, g).scale.set(1, 1, 1.08);
  const band = mesh(new THREE.TorusGeometry(0.43, 0.055, 10, 28), mat(0x1f8f84), 0, 0.45 * Math.cos(1.35), 0.02, g);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 1.08, 1);
  mesh(sphere(0.1, 12, 10), mat(0xffd75e), 0, 0.47, 0, g);
  return g;
}
function buildCowboyHat() {
  const g = holder(0, 0.27, 0.04);
  g.rotation.x = -0.06;
  const felt = mat(0xa8683a, { roughness: 0.8 });
  const dark = mat(0x6b3f22);
  const brim = mesh(cyl(0.5, 0.5, 0.045, 32), felt, 0, 0, 0.03, g);
  brim.scale.set(1, 1, 0.85);
  mesh(cyl(0.24, 0.28, 0.22, 24), felt, 0, 0.12, 0, g);
  mesh(sphere(0.23, 16, 10), felt, 0, 0.22, 0, g).scale.set(1.05, 0.45, 1.05);
  mesh(rbox(0.07, 0.05, 0.42, 0.02), dark, 0, 0.31, 0, g);
  mesh(cyl(0.272, 0.278, 0.07, 24), dark, 0, 0.06, 0, g);
  mesh(sphere(0.04, 8, 6), goldMat(), 0, 0.06, 0.272, g);
  return g;
}
function buildPropellerCap() {
  const g = holder(0, 0.2, -0.02);
  const cols = [0xff5b6e, 0x4db8ff, 0xffd75e];
  for (let k = 0; k < 6; k++) {
    const seg = new THREE.SphereGeometry(0.43, 8, 14, (k / 6) * Math.PI * 2, Math.PI / 3, 0, 1.15);
    mesh(seg, mat(cols[k % 3], { side: THREE.DoubleSide }), 0, 0, 0, g).scale.set(1, 1, 1.08);
  }
  const visor = mesh(rbox(0.36, 0.04, 0.22, 0.02), mat(0xffd75e), 0, 0.15, 0.44, g);
  visor.rotation.x = 0.15;
  mesh(sphere(0.05, 8, 6), mat(0xffffff), 0, 0.45, 0, g);
  mesh(cyl(0.015, 0.015, 0.1, 6), mat(0x3a3550), 0, 0.5, 0, g);
  const blades = holder(0, 0.57, 0);
  blades.rotation.y = 0.5;
  [0, Math.PI / 2].forEach((r, i) => {
    const b = mesh(rbox(0.64, 0.03, 0.13, 0.015), mat(i ? 0xff5b6e : 0x4db8ff), 0, 0, 0, blades);
    b.rotation.y = r;
    b.rotation.z = 0.08;
  });
  mesh(sphere(0.03, 8, 6), goldMat(), 0, 0.02, 0, blades);
  g.add(blades);
  return g;
}
function buildFlowerCrown() {
  const g = holder(0, 0.3, -0.02);
  g.rotation.x = -0.12;
  const ring = mesh(new THREE.TorusGeometry(0.29, 0.04, 8, 28), mat(0x4caf6a), 0, 0, 0, g);
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1, 1.15, 1);
  const cols = [0xff7eb6, 0xffffff, 0xffd75e, 0xff9a5c];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const x = Math.sin(a) * 0.3;
    const z = Math.cos(a) * 0.33;
    mesh(sphere(0.11, 12, 10), mat(cols[k % 4]), x, 0.03, z, g);
    mesh(sphere(0.04, 8, 6), mat(k % 4 === 2 ? 0xff7eb6 : 0xffd75e), x * 1.12, 0.07, z * 1.12, g);
    mesh(sphere(0.045, 6, 4), mat(0x4caf6a), x * 0.9 + 0.09 * Math.cos(a), -0.02, z * 0.9 - 0.09 * Math.sin(a), g);
  }
  return g;
}
function buildHeadphones() {
  const g = holder(0, 0.0, 0.06);
  mesh(new THREE.TorusGeometry(0.46, 0.05, 10, 28, Math.PI), mat(0x3a3550), 0, 0, 0, g);
  [-1, 1].forEach((s) => {
    const cup = mesh(cyl(0.16, 0.16, 0.12, 20), mat(0xff5b6e), s * 0.45, 0, 0, g);
    cup.rotation.z = Math.PI / 2;
    const cush = mesh(cyl(0.135, 0.135, 0.06, 20), mat(0xffb8cc), s * 0.4, 0, 0, g);
    cush.rotation.z = Math.PI / 2;
    mesh(cyl(0.08, 0.08, 0.02, 14), mat(0xffd75e), s * 0.515, 0, 0, g).rotation.z = Math.PI / 2;
  });
  return g;
}
function buildVikingHelmet() {
  const g = holder(0, 0.2, -0.02);
  const steel = mat(0xd3d9e6, { metalness: 0.25, roughness: 0.45 });
  mesh(capGeo(0.44, 1.2), steel, 0, 0, 0, g).scale.set(1, 1, 1.08);
  const band = mesh(new THREE.TorusGeometry(0.4, 0.05, 10, 28), mat(0x8a5a3a), 0, 0.44 * Math.cos(1.2) - 0.005, 0.02, g);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 1.08, 1);
  mesh(sphere(0.045, 8, 6), goldMat(), 0, 0.44 * Math.cos(1.2) - 0.005, 0.46, g);
  mesh(rbox(0.07, 0.3, 0.04, 0.015), steel, 0, 0.18, 0.4, g);
  const horn = mat(0xfff0cf, { roughness: 0.6 });
  [-1, 1].forEach((s) => {
    const base = mesh(sphere(0.07, 10, 8), horn, s * 0.4, 0.22, 0.02, g);
    base.scale.set(1, 1, 1);
    const lower = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 12), horn, s * 0.47, 0.3, 0.02, g);
    lower.rotation.z = -s * 0.7;
    const upper = mesh(new THREE.ConeGeometry(0.06, 0.28, 12), horn, s * 0.6, 0.47, 0.02, g);
    upper.rotation.z = -s * 0.25;
  });
  return g;
}
function buildBubbleHelmet() {
  const g = holder(0, 0.0, 0.1);
  const glass = mat(0xbfe8ff, { transparent: true, opacity: 0.2, roughness: 0.1, metalness: 0.1, depthWrite: false });
  const globe = mesh(sphere(0.78, 28, 20), glass, 0, 0.05, 0, g);
  globe.castShadow = false;
  const shine = mesh(sphere(0.12, 10, 8), mat(0xffffff, { transparent: true, opacity: 0.55 }), -0.35, 0.5, 0.45, g);
  shine.scale.set(1, 0.5, 0.4);
  shine.rotation.z = 0.7;
  shine.castShadow = false;
  const ring = mesh(new THREE.TorusGeometry(0.46, 0.07, 10, 28), mat(0xd9dde8, { metalness: 0.2, roughness: 0.45 }), 0, -0.4, -0.02, g);
  ring.rotation.x = Math.PI / 2;
  mesh(sphere(0.04, 8, 6), mat(0xff5b6e), -0.46, -0.4, 0.1, g);
  mesh(sphere(0.04, 8, 6), mat(0x4db8ff), 0.46, -0.4, 0.1, g);
  return g;
}

function buildHeartGlasses() {
  const g = holder();
  const pink = mat(0xff4d8d, { roughness: 0.4 });
  [-1, 1].forEach((s) => {
    mesh(heartGeo(0.31, 0.03), pink, s * 0.18, 0.1, 0.4, g);
    const gloss = mesh(new THREE.CircleGeometry(0.03, 8), mat(0xffffff, { transparent: true, opacity: 0.7 }), s * 0.175 - 0.07, 0.15, 0.462, g);
    gloss.castShadow = false;
  });
  mesh(cyl(0.012, 0.012, 0.09, 6), pink, 0, 0.14, 0.4, g).rotation.z = Math.PI / 2;
  return g;
}
function buildGlasses3d() {
  const g = holder();
  const card = mat(0xf3ecd8);
  const lens = [mat(0xff4d4d, { transparent: true, opacity: 0.8 }), mat(0x3fd0ff, { transparent: true, opacity: 0.8 })];
  [-1, 1].forEach((s, i) => {
    mesh(rbox(0.26, 0.2, 0.03, 0.03), card, s * 0.175, 0.1, 0.405, g);
    mesh(rbox(0.2, 0.14, 0.036, 0.02), lens[i], s * 0.175, 0.1, 0.415, g).castShadow = false;
  });
  mesh(rbox(0.14, 0.04, 0.03, 0.01), card, 0, 0.13, 0.405, g);
  [-1, 1].forEach((s) => {
    const arm = mesh(rbox(0.03, 0.03, 0.3, 0.01), card, s * 0.34, 0.12, 0.27, g);
    arm.rotation.y = s * 0.45;
  });
  return g;
}
function buildStarShades() {
  const g = holder();
  [-1, 1].forEach((s) => {
    mesh(starGeo(0.18, 0.1, 0.03), mat(0xffd75e, { roughness: 0.4 }), s * 0.19, 0.1, 0.405, g);
    mesh(starGeo(0.13, 0.073, 0.04), mat(0x241a3a, { roughness: 0.2 }), s * 0.19, 0.1, 0.412, g);
  });
  mesh(cyl(0.012, 0.012, 0.1, 6), mat(0xffd75e), 0, 0.12, 0.4, g).rotation.z = Math.PI / 2;
  return g;
}
function buildMoustache() {
  const g = holder();
  const hair = mat(0x4a2f27, { roughness: 0.9 });
  [-1, 1].forEach((s) => {
    const lobe = mesh(sphere(0.1, 14, 10), hair, s * 0.1, -0.115, 0.545, g);
    lobe.scale.set(1.5, 0.6, 0.75);
    lobe.rotation.z = -s * 0.25;
    const tip = mesh(sphere(0.05, 10, 8), hair, s * 0.235, -0.075, 0.525, g);
    tip.scale.set(1.1, 1, 0.7);
  });
  mesh(sphere(0.045, 8, 6), hair, 0, -0.095, 0.555, g).scale.set(1.4, 0.7, 0.8);
  return g;
}

function buildBandana() {
  const g = holder(0, 0.6, 0.52);
  const red = mat(0xe8453c, { side: THREE.DoubleSide });
  const ring = mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 28), red, 0, 0, 0, g);
  ring.scale.set(1, 0.85, 1);
  const sh = new THREE.Shape();
  sh.moveTo(-0.2, 0);
  sh.lineTo(0.2, 0);
  sh.lineTo(0, -0.34);
  sh.closePath();
  const tri = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.015, bevelSegments: 1 }), red, 0, -0.2, 0.11, g);
  tri.rotation.x = 0.5;
  [[-0.08, -0.26, 0.17], [0.08, -0.26, 0.17], [0, -0.36, 0.2], [0, -0.22, 0.17]].forEach(([x, y, z]) => mesh(sphere(0.027, 6, 4), mat(0xffffff), x, y, z + 0.03, g));
  return g;
}
function buildBellCollar() {
  const g = holder(0, 0.6, 0.52);
  const ring = mesh(new THREE.TorusGeometry(0.4, 0.05, 10, 28), mat(0x3d8bff), 0, 0, 0, g);
  ring.scale.set(1, 0.85, 1);
  const bell = mesh(sphere(0.11, 16, 12), goldMat(), 0, -0.4, 0.14, g);
  bell.scale.set(1, 1, 1);
  mesh(rbox(0.12, 0.018, 0.03, 0.006), mat(0x7a5a10), 0, -0.43, 0.24, g);
  mesh(sphere(0.022, 6, 4), mat(0x7a5a10), 0, -0.47, 0.22, g);
  mesh(cyl(0.012, 0.012, 0.16, 6), mat(0x7a5a10), 0, -0.3, 0.1, g);
  return g;
}
function buildLei() {
  const g = holder(0, 0.6, 0.52);
  const thread = mesh(new THREE.TorusGeometry(0.41, 0.015, 6, 28), mat(0x4caf6a), 0, 0, 0, g);
  thread.scale.set(1, 0.85, 1);
  const cols = [0xff7eb6, 0xffa94d, 0xffe066, 0xff5b8a];
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * 0.92 + (k / 8) * Math.PI * 1.16;
    const x = Math.sin(a) * 0.41;
    const y = Math.cos(a) * 0.41 * 0.85;
    mesh(sphere(0.115, 12, 10), mat(cols[k % 4]), x, y, 0.07, g);
    mesh(sphere(0.045, 8, 6), mat(k % 2 ? 0xffffff : 0xffd75e), x, y, 0.17, g);
  }
  return g;
}
function buildPearls() {
  const g = holder(0, 0.6, 0.52);
  const pearl = mat(0xfdf6ff, { roughness: 0.25, metalness: 0.15 });
  const n = 15;
  for (let k = 0; k < n; k++) {
    const a = Math.PI * 0.88 + (k / (n - 1)) * Math.PI * 1.24;
    const big = k === 7;
    mesh(sphere(big ? 0.08 : 0.052, 12, 10), big ? mat(0xff8fb1, { roughness: 0.25, metalness: 0.15 }) : pearl, Math.sin(a) * 0.41, Math.cos(a) * 0.41 * 0.85, 0.05 + (big ? 0.03 : 0), g);
  }
  return g;
}

function buildBalloon() {
  const g = holder();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.98, -0.4),
    new THREE.Vector3(0.14, 1.2, -0.5),
    new THREE.Vector3(0.08, 1.4, -0.48),
    new THREE.Vector3(0.16, 1.6, -0.5),
  ]);
  mesh(new THREE.TubeGeometry(curve, 16, 0.012, 5), mat(0xf4efe6), 0, 0, 0, g);
  const red = mat(0xff4d6d, { roughness: 0.3 });
  const b = mesh(sphere(0.3, 20, 16), red, 0.16, 1.9, -0.5, g);
  b.scale.set(1, 1.18, 1);
  mesh(new THREE.ConeGeometry(0.06, 0.1, 8), red, 0.16, 1.58, -0.5, g).rotation.x = Math.PI;
  const shine = mesh(sphere(0.07, 8, 6), mat(0xffffff, { transparent: true, opacity: 0.6 }), 0.04, 2.08, -0.28, g);
  shine.scale.set(0.8, 1.4, 0.5);
  shine.castShadow = false;
  return g;
}
function buildUmbrella() {
  const g = holder(0, 1.0, -0.3);
  g.rotation.x = -0.3;
  const cols = [0xff6b8a, 0xffd75e];
  for (let k = 0; k < 6; k++) {
    const seg = new THREE.SphereGeometry(0.62, 6, 10, (k / 6) * Math.PI * 2, Math.PI / 3, 0, Math.PI / 2);
    const m = mesh(seg, mat(cols[k % 2], { side: THREE.DoubleSide, roughness: 0.6 }), 0, 0.55, 0, g);
    m.scale.set(1, 0.6, 1);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    mesh(sphere(0.035, 6, 4), mat(0xffffff), Math.sin(a) * 0.62, 0.55, Math.cos(a) * 0.62, g);
  }
  mesh(cyl(0.02, 0.02, 0.62, 8), mat(0x6d4630), 0, 0.28, 0, g);
  mesh(sphere(0.03, 6, 4), goldMat(), 0, 0.93, 0, g);
  const hook = mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12, Math.PI), mat(0x6d4630), 0.06, -0.03, 0, g);
  hook.rotation.z = Math.PI;
  return g;
}
function wingLobe(g, mat1, x, y, sx, sy, rot) {
  const w = mesh(sphere(1, 16, 12), mat1, x, y, 0, g);
  w.scale.set(sx, sy, 0.04);
  w.rotation.z = rot;
  return w;
}
function buildAngelWings() {
  const g = holder(0, 1.0, -0.22);
  g.rotation.x = -0.35;
  const white = mat(0xffffff, { roughness: 0.7, emissive: 0xb8b0d8, emissiveIntensity: 0.35 });
  const tip = mat(0xfff0b8, { roughness: 0.7, emissive: 0xc9a84a, emissiveIntensity: 0.3 });
  [-1, 1].forEach((s) => {
    const w = holder(s * 0.12, 0, 0);
    [[0.45, 0.46, 0.12, white], [0.8, 0.44, 0.12, white], [1.1, 0.4, 0.11, white], [1.4, 0.34, 0.1, tip], [1.65, 0.27, 0.09, tip]].forEach(([ang, len, wid, m]) => {
      const pivot = holder(0, 0, 0);
      pivot.rotation.z = -s * ang;
      const f = mesh(sphere(1, 12, 10), m, 0, len, 0, pivot);
      f.scale.set(wid, len, 0.04);
      w.add(pivot);
    });
    g.add(w);
  });
  return g;
}
function buildButterflyWings() {
  const g = holder(0, 1.0, -0.22);
  g.rotation.x = -0.35;
  const pink = mat(0xff7eb6, { roughness: 0.6, emissive: 0xb0407a, emissiveIntensity: 0.35 });
  const edge = mat(0xa56bdc, { roughness: 0.6, emissive: 0x6a3aa8, emissiveIntensity: 0.4 });
  const teal = mat(0x4dd6c9, { roughness: 0.6, emissive: 0x1f8a80, emissiveIntensity: 0.35 });
  const dotM = mat(0xffe066, { emissive: 0xc9a020, emissiveIntensity: 0.4 });
  [-1, 1].forEach((s) => {
    const w = holder(s * 0.1, 0, 0);
    wingLobe(w, edge, s * 0.52, 0.3, 0.42, 0.3, -s * 0.4);
    wingLobe(w, pink, s * 0.52, 0.3, 0.36, 0.24, -s * 0.4).position.z = -0.025;
    wingLobe(w, edge, s * 0.38, -0.06, 0.29, 0.22, s * 0.5);
    wingLobe(w, teal, s * 0.38, -0.06, 0.24, 0.17, s * 0.5).position.z = -0.025;
    [[0.62, 0.38, 0.06], [0.42, 0.26, 0.045], [0.4, -0.08, 0.05]].forEach(([x, y, r]) => {
      const dot = mesh(sphere(r, 8, 6), dotM, s * x, y, -0.05, w);
      dot.scale.z = 0.4;
    });
    g.add(w);
  });
  return g;
}
function buildJetpack() {
  const g = holder(0, 1.0, -0.02);
  const steel = mat(0xc3cad8, { metalness: 0.3, roughness: 0.4 });
  const red = mat(0xe5484d);
  const fire = mat(0xffa21f, { emissive: 0xff6a00, emissiveIntensity: 0.8, transparent: true, opacity: 0.92 });
  const core = mat(0xffe066, { emissive: 0xffd000, emissiveIntensity: 0.9 });
  mesh(rbox(0.52, 0.08, 0.7, 0.03), mat(0x6d4630), 0, -0.1, -0.02, g);
  const pods = holder(0, 0.05, 0);
  pods.rotation.x = Math.PI / 2 - 0.12;
  g.add(pods);
  [-1, 1].forEach((s) => {
    mesh(cyl(0.13, 0.13, 0.62, 18), steel, s * 0.15, 0, 0, pods);
    mesh(sphere(0.13, 14, 10), red, s * 0.15, 0.31, 0, pods);
    mesh(cyl(0.136, 0.136, 0.08, 18), red, s * 0.15, 0.12, 0, pods);
    mesh(cyl(0.09, 0.115, 0.1, 14), mat(0x3a3550), s * 0.15, -0.35, 0, pods);
    const flame = mesh(new THREE.ConeGeometry(0.09, 0.4, 12), fire, s * 0.15, -0.6, 0, pods);
    flame.rotation.x = Math.PI;
    flame.castShadow = false;
    const inner = mesh(new THREE.ConeGeometry(0.05, 0.25, 10), core, s * 0.15, -0.52, 0, pods);
    inner.rotation.x = Math.PI;
    inner.castShadow = false;
  });
  mesh(rbox(0.12, 0.1, 0.1, 0.02), red, 0, 0.1, 0, pods);
  return g;
}

const bootSole = () => mat(0x3a3550, { roughness: 0.7 });

function footwear(fn) {
  const g = holder();
  PAW_SPOTS.forEach(([fx, fz]) => {
    const h = holder(fx, 0, fz);
    fn(h, fx < 0 ? -1 : 1);
    g.add(h);
  });
  return g;
}
function bootBase(g, { color, sole = bootSole(), r = 0.145, h = 0.24, toe = 1.5, toeH = 0.62, lift = 0 }) {
  const m = typeof color === 'object' ? color : mat(color, { roughness: 0.55 });
  mesh(cyl(r + 0.012, r + 0.012, 0.045, 20), sole, 0, lift + 0.022, 0.03, g).scale.set(1, 1, toe);
  mesh(sphere(r, 18, 12), m, 0, lift + 0.03 + r * toeH * 0.8, 0.05, g).scale.set(1, toeH, toe);
  mesh(cyl(r * 0.94, r, h, 18), m, 0, lift + 0.045 + h / 2, -0.02, g);
  return m;
}
function bootRim(g, y, color, r = 0.15, tube = 0.02) {
  const t = mesh(new THREE.TorusGeometry(r, tube, 8, 22), color, 0, y, -0.02, g);
  t.rotation.x = Math.PI / 2;
  return t;
}

function buildRainBoots() {
  return footwear((g) => {
    bootBase(g, { color: 0xffd23f });
    bootRim(g, 0.285, mat(0xffe98a));
    mesh(sphere(0.03, 8, 6), mat(0xffffff), 0, 0.14, 0.14, g).scale.set(1.2, 0.6, 0.5);
  });
}
function buildCowboyBoots() {
  return footwear((g, s) => {
    const brown = mat(0x9c5a32, { roughness: 0.6 });
    const tan = mat(0xe8c58a);
    bootBase(g, { color: brown, h: 0.3, toeH: 0.55, toe: 1.35 });
    const tip = mesh(new THREE.ConeGeometry(0.1, 0.16, 14), brown, 0, 0.09, 0.28, g);
    tip.rotation.x = Math.PI / 2;
    tip.scale.set(1, 1, 0.7);
    mesh(rbox(0.1, 0.08, 0.06, 0.02), mat(0x5b3320), 0, 0.045, -0.13, g);
    bootRim(g, 0.34, tan, 0.15, 0.022);
    mesh(sphere(0.04, 8, 6), tan, s * 0.13, 0.24, 0.0, g).scale.set(0.5, 1, 1);
    mesh(sphere(0.03, 8, 6), tan, 0, 0.22, 0.12, g).scale.set(1.3, 0.8, 0.5);
  });
}
function buildSneakers() {
  return footwear((g) => {
    const white = mat(0xffffff, { roughness: 0.7 });
    const red = mat(0xe5484d);
    bootBase(g, { color: white, sole: mat(0xf2ecff), h: 0.12, r: 0.14, toeH: 0.7, toe: 1.45 });
    mesh(sphere(0.095, 12, 10), red, 0, 0.1, 0.17, g).scale.set(1.2, 0.8, 0.9);
    bootRim(g, 0.17, red, 0.14, 0.022);
    for (let i = 0; i < 3; i++) mesh(rbox(0.12, 0.02, 0.03, 0.008), mat(0xd9d4ea), 0, 0.17 - i * 0.012, 0.1 + i * 0.045, g).rotation.x = -0.5;
    mesh(rbox(0.012, 0.06, 0.26, 0.005), red, 0.145, 0.1, 0.03, g);
    mesh(rbox(0.012, 0.06, 0.26, 0.005), red, -0.145, 0.1, 0.03, g);
  });
}
function buildSlippers() {
  return footwear((g) => {
    const pink = mat(0xffb3d4, { roughness: 1 });
    const cream = mat(0xfff0f6, { roughness: 1 });
    mesh(cyl(0.16, 0.16, 0.04, 18), cream, 0, 0.02, 0.04, g).scale.set(1, 1, 1.45);
    mesh(sphere(0.16, 16, 12), pink, 0, 0.1, 0.04, g).scale.set(1, 0.85, 1.45);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      mesh(sphere(0.055, 8, 6), cream, Math.sin(a) * 0.13, 0.17, -0.04 + Math.cos(a) * 0.13, g);
    }
    mesh(sphere(0.07, 8, 6), cream, 0, 0.24, -0.04, g);
    mesh(sphere(0.05, 8, 6), mat(0xff6f94), 0, 0.19, 0.19, g);
  });
}
function buildHikingBoots() {
  return footwear((g) => {
    const brown = mat(0x8a6038, { roughness: 0.75 });
    const tan = mat(0xc99a5f, { roughness: 0.8 });
    const red = mat(0xe5484d);
    bootBase(g, { color: brown, sole: mat(0x4a4655), h: 0.22, toeH: 0.65, toe: 1.5 });
    mesh(sphere(0.13, 12, 10), tan, 0, 0.1, 0.16, g).scale.set(1, 0.6, 0.9);
    bootRim(g, 0.27, tan, 0.15, 0.028);
    for (let i = 0; i < 4; i++) {
      mesh(sphere(0.022, 6, 4), red, i % 2 ? 0.045 : -0.045, 0.14 + i * 0.045, 0.13 - i * 0.012, g);
    }
    for (let k = 0; k < 4; k++) {
      mesh(rbox(0.08, 0.03, 0.05, 0.01), mat(0x2b2540), (k % 2 ? 1 : -1) * 0.07, 0.015, -0.1 + k * 0.1, g);
    }
  });
}
function buildMoonBoots() {
  return footwear((g) => {
    const silver = mat(0xdfe6f5, { metalness: 0.35, roughness: 0.35 });
    const pink = mat(0xff7eb6);
    bootBase(g, { color: silver, sole: mat(0x5b4bcf), r: 0.16, h: 0.24, toeH: 0.75, toe: 1.4 });
    [0.12, 0.2].forEach((y) => bootRim(g, y, silver, 0.165, 0.035));
    bootRim(g, 0.3, pink, 0.16, 0.03);
    mesh(rbox(0.1, 0.05, 0.02, 0.01), pink, 0, 0.16, 0.15, g);
    mesh(sphere(0.035, 8, 6), mat(0xffe066, { emissive: 0xc9a020, emissiveIntensity: 0.4 }), 0, 0.14, 0.17, g);
  });
}
function buildSkates() {
  return footwear((g) => {
    const white = mat(0xffffff, { roughness: 0.55 });
    const pink = mat(0xff7eb6);
    const plate = mat(0x3a3550);
    bootBase(g, { color: white, sole: pink, h: 0.2, r: 0.135, toeH: 0.6, toe: 1.35, lift: 0.07 });
    bootRim(g, 0.31, pink, 0.135, 0.02);
    mesh(rbox(0.1, 0.03, 0.34, 0.01), plate, 0, 0.065, 0.03, g);
    [-0.1, 0.0, 0.1, 0.18].forEach((z) => [-1, 1].forEach((sx) => {
      const w = mesh(cyl(0.04, 0.04, 0.035, 12), mat(0xffe066), sx * 0.062, 0.04, z, g);
      w.rotation.z = Math.PI / 2;
    }));
    mesh(sphere(0.035, 8, 6), pink, 0, 0.1, 0.24, g);
  });
}
function buildDuckWellies() {
  return footwear((g, s) => {
    const blue = mat(0x4aa8ff, { roughness: 0.5 });
    const yellow = mat(0xffd23f);
    bootBase(g, { color: blue, h: 0.22 });
    bootRim(g, 0.27, mat(0xbfe3ff));
    const duck = holder(s * 0.148, 0.17, 0.02);
    duck.rotation.y = s * Math.PI / 2;
    mesh(sphere(0.055, 10, 8), yellow, 0, 0, 0, duck).scale.set(1, 0.85, 1.2);
    mesh(sphere(0.04, 10, 8), yellow, 0, 0.055, 0.04, duck);
    const beak = mesh(new THREE.ConeGeometry(0.018, 0.04, 8), mat(0xff8a1f), 0, 0.05, 0.085, duck);
    beak.rotation.x = Math.PI / 2;
    mesh(sphere(0.008, 6, 4), mat(0x2b2540), 0.025, 0.07, 0.065, duck);
    mesh(sphere(0.008, 6, 4), mat(0x2b2540), -0.025, 0.07, 0.065, duck);
    g.add(duck);
  });
}

const gold = () => mat(0xffd75e, { metalness: 0.55, roughness: 0.3 });
function buildStuds(s) {
  const g = holder(s * 0.17, -0.12, 0.08);
  mesh(sphere(0.068, 12, 10), gold(), 0, 0, 0, g);
  mesh(sphere(0.02, 6, 4), mat(0xffffff), -s * 0.02, 0.025, 0.05, g);
  return g;
}
function buildHoops(s) {
  const g = holder(s * 0.18, -0.17, 0.06);
  const t = mesh(new THREE.TorusGeometry(0.125, 0.03, 10, 26), gold(), 0, -0.1, 0, g);
  t.rotation.y = s * 0.2;
  mesh(sphere(0.035, 8, 6), gold(), 0, 0.03, 0, g);
  return g;
}
function buildGemClips(s) {
  const g = holder(s * 0.21, -0.07, 0.07);
  const clip = mesh(new THREE.TorusGeometry(0.08, 0.026, 8, 16), gold(), 0, 0, 0, g);
  clip.rotation.x = 0.4;
  const gem = mesh(new THREE.OctahedronGeometry(0.1, 0), mat(s > 0 ? 0xff4d8d : 0x4db8ff, { emissive: s > 0 ? 0x992050 : 0x1f6ea8, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.2 }), 0, 0.0, 0.03, g);
  gem.scale.set(1, 1.25, 0.8);
  mesh(sphere(0.014, 6, 4), mat(0xffffff), -0.02, 0.04, 0.085, g);
  return g;
}
function buildTailRing() {
  const g = holder();
  const t = 0.38;
  const p = TAIL_CURVE.getPoint(t);
  const dir = TAIL_CURVE.getTangent(t).normalize();
  const ringG = holder(p.x, p.y, p.z);
  ringG.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  mesh(new THREE.TorusGeometry(0.095, 0.04, 10, 22), gold(), 0, 0, 0, ringG);
  mesh(sphere(0.055, 10, 8), mat(0xff4d8d, { emissive: 0x992050, emissiveIntensity: 0.5, roughness: 0.2 }), 0, 0.11, 0, ringG);
  const p2 = TAIL_CURVE.getPoint(0.5);
  const d2 = TAIL_CURVE.getTangent(0.5).normalize();
  const r2 = holder(p2.x, p2.y, p2.z);
  r2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d2);
  mesh(new THREE.TorusGeometry(0.085, 0.028, 8, 22), gold(), 0, 0, 0, r2);
  g.add(ringG, r2);
  return g;
}
function pawRing(fx, fz, y, build) {
  const g = holder(fx, y, fz);
  const inner = holder();
  inner.scale.set(1, 1, 1.25);
  g.add(inner);
  build(inner);
  return g;
}
function buildBangle() {
  return pawRing(0.3, 0.55, 0.18, (g) => {
    const t = mesh(new THREE.TorusGeometry(0.165, 0.038, 10, 28), gold(), 0, 0, 0, g);
    t.rotation.x = Math.PI / 2;
    mesh(sphere(0.055, 10, 8), mat(0x4db8ff, { emissive: 0x1f6ea8, emissiveIntensity: 0.5, roughness: 0.2 }), 0.165, 0, 0, g);
  });
}
function buildFriendship() {
  const cols = [0xff4d8d, 0xffe066, 0x4db8ff, 0x7be0a8, 0xa56bdc];
  return pawRing(-0.3, 0.55, 0.18, (g) => {
    for (let k = 0; k < 15; k++) {
      const a = (k / 15) * Math.PI * 2;
      mesh(sphere(0.042, 8, 6), mat(cols[k % cols.length]), Math.cos(a) * 0.165, 0, Math.sin(a) * 0.165, g);
    }
  });
}
function buildAnklet() {
  return pawRing(0.36, -0.42, 0.2, (g) => {
    const t = mesh(new THREE.TorusGeometry(0.165, 0.014, 8, 28), gold(), 0, 0, 0, g);
    t.rotation.x = Math.PI / 2;
    [0.2, 0.9, 1.6, 2.3, 3.0, 3.7, 4.4, 5.1, 5.8].forEach((a, i) => {
      mesh(sphere(i % 3 === 0 ? 0.04 : 0.028, 8, 6), i % 3 === 0 ? mat(0xff4d8d) : gold(), Math.cos(a) * 0.165, i % 3 === 0 ? -0.03 : -0.015, Math.sin(a) * 0.165, g);
    });
  });
}
function buildChain() {
  const g = holder(0, 0.45, 0.0);
  const links = 40;
  for (let k = 0; k < links; k++) {
    const a = (k / links) * Math.PI * 2;
    const l = mesh(new THREE.TorusGeometry(0.036, 0.011, 6, 12), gold(), Math.sin(a) * 0.575, 0, Math.cos(a) * 0.75, g);
    l.rotation.y = -Math.atan2(Math.cos(a) * 0.75, -Math.sin(a) * 0.575) + (k % 2 ? Math.PI / 2 : 0);
    l.scale.set(1.3, 1, 1);
  }
  const charm = holder(0, -0.1, 0.77);
  mesh(cyl(0.075, 0.075, 0.025, 20), gold(), 0, 0, 0, charm).rotation.x = Math.PI / 2;
  mesh(sphere(0.03, 8, 6), mat(0xff4d8d, { emissive: 0x992050, emissiveIntensity: 0.5 }), 0, 0, 0.02, charm);
  mesh(new THREE.TorusGeometry(0.02, 0.008, 6, 10), gold(), 0, 0.085, 0, charm);
  g.add(charm);
  return g;
}

const EXTRA_FURS = {
  fur_mint: { color: 0xa6e3c4, belly: 0xeafaf2 },
  fur_berry: { color: 0xd4608f, belly: 0xf6cfe0 },
  fur_sunset: { color: 0xf59a4a, belly: 0xffe2c4 },
  fur_golden: { color: 0xe6bb3f, belly: 0xfff0b0 },
};
export const ALL_FURS = { ...FURS, ...EXTRA_FURS };

export const ITEM_UI = {
  fur_lilac: { color: FURS.fur_lilac.color },
  fur_snow: { color: FURS.fur_snow.color },
  fur_cocoa: { color: FURS.fur_cocoa.color },
  fur_peach: { color: FURS.fur_peach.color },
  fur_midnight: { color: FURS.fur_midnight.color },
  fur_mint: { color: EXTRA_FURS.fur_mint.color },
  fur_berry: { color: EXTRA_FURS.fur_berry.color },
  fur_sunset: { color: EXTRA_FURS.fur_sunset.color },
  fur_golden: { color: EXTRA_FURS.fur_golden.color },
  hat_party: { icon: '🎉', build: buildPartyHat, yaw: 0.5 },
  hat_chef: { icon: '👨‍🍳', build: buildChefHat, yaw: 0.5 },
  hat_top: { icon: '🎩', build: buildTopHat, yaw: 0.5 },
  hat_pirate: { icon: '🏴‍☠️', build: buildPirateHat, yaw: 0.5 },
  hat_wizard: { icon: '🧙', build: buildWizardHat, yaw: 0.5 },
  hat_crown: { icon: '👑', build: buildCrown, yaw: 0.5 },
  hat_beanie: { icon: '🧶', build: buildBeanie, yaw: 0.5 },
  hat_cowboy: { icon: '🤠', build: buildCowboyHat, yaw: 0.5 },
  hat_propeller: { icon: '🚁', build: buildPropellerCap, yaw: 0.5 },
  hat_flowers: { icon: '🌸', build: buildFlowerCrown, yaw: 0.5 },
  hat_headphones: { icon: '🎧', build: buildHeadphones, yaw: 0.5 },
  hat_viking: { icon: '⚔️', build: buildVikingHelmet, yaw: 0.5 },
  hat_bubble: { icon: '🧑‍🚀', build: buildBubbleHelmet, yaw: 0.5 },
  face_round: { icon: '👓', build: buildRoundGlasses, yaw: 0.35 },
  face_sun: { icon: '🕶️', build: buildSunglasses, yaw: 0.35 },
  face_monocle: { icon: '🧐', build: buildMonocle, yaw: 0.35 },
  face_heart: { icon: '😍', build: buildHeartGlasses, yaw: 0.35 },
  face_3d: { icon: '🎬', build: buildGlasses3d, yaw: 0.35 },
  face_star: { icon: '🤩', build: buildStarShades, yaw: 0.35 },
  face_moustache: { icon: '🥸', build: buildMoustache, yaw: 0.35 },
  neck_bow: { icon: '🎀', build: buildBowTie, yaw: 0.35 },
  neck_scarf: { icon: '🧣', build: buildScarf, yaw: 0.45 },
  neck_bandana: { icon: '🔺', build: buildBandana, yaw: 0.35 },
  neck_bell: { icon: '🔔', build: buildBellCollar, yaw: 0.35 },
  neck_lei: { icon: '🌺', build: buildLei, yaw: 0.35 },
  neck_pearls: { icon: '📿', build: buildPearls, yaw: 0.35 },
  back_cape: { icon: '🦸', build: buildCape, yaw: Math.PI - 0.6 },
  back_pack: { icon: '🎒', build: buildBackpack, yaw: Math.PI - 0.6 },
  back_balloon: { icon: '🎈', build: buildBalloon, yaw: Math.PI - 0.6 },
  back_umbrella: { icon: '☂️', build: buildUmbrella, yaw: Math.PI - 0.6 },
  back_angel: { icon: '😇', build: buildAngelWings, yaw: Math.PI - 0.6 },
  back_butterfly: { icon: '🦋', build: buildButterflyWings, yaw: Math.PI - 0.6 },
  back_jetpack: { icon: '🚀', build: buildJetpack, yaw: Math.PI - 0.6 },
  feet_slippers: { icon: '🥿', build: buildSlippers, yaw: 0.5 },
  feet_rain: { icon: '🌧️', build: buildRainBoots, yaw: 0.5 },
  feet_sneakers: { icon: '👟', build: buildSneakers, yaw: 0.5 },
  feet_wellies: { icon: '🦆', build: buildDuckWellies, yaw: 0.9 },
  feet_hiking: { icon: '🥾', build: buildHikingBoots, yaw: 0.5 },
  feet_cowboy: { icon: '👢', build: buildCowboyBoots, yaw: 0.5 },
  feet_skates: { icon: '🛼', build: buildSkates, yaw: 0.5 },
  feet_moon: { icon: '🌙', build: buildMoonBoots, yaw: 0.5 },
  jewelry_stud: { icon: '✨', build: buildStuds, mount: 'ears', yaw: 0.45 },
  jewelry_friendship: { icon: '🧵', build: buildFriendship, yaw: 0.3 },
  jewelry_tailring: { icon: '💍', build: buildTailRing, mount: 'tail', yaw: 2.4 },
  jewelry_hoops: { icon: '⭕', build: buildHoops, mount: 'ears', yaw: 0.45 },
  jewelry_anklet: { icon: '🦶', build: buildAnklet, yaw: 2.4 },
  jewelry_bracelet: { icon: '💛', build: buildBangle, yaw: 0.7 },
  jewelry_chain: { icon: '⛓️', build: buildChain, yaw: 0.35 },
  jewelry_gem: { icon: '💎', build: buildGemClips, mount: 'ears', yaw: 0.45 },
};

export function disposeGroup(group) {
  group.traverse((o) => o.geometry?.dispose());
}

export const OUTFIT_SLOTS = ['fur', 'hat', 'face', 'neck', 'back', 'feet', 'jewelry'];

export const SLOT_TABS = [
  { id: 'fur', label: 'Fur', icon: '🎨' },
  { id: 'hat', label: 'Hats', icon: '🎩' },
  { id: 'face', label: 'Face', icon: '👓' },
  { id: 'neck', label: 'Neck', icon: '🎀' },
  { id: 'back', label: 'Back', icon: '🦸' },
  { id: 'feet', label: 'Boots', icon: '👢' },
  { id: 'jewelry', label: 'Jewelry', icon: '💎' },
];

export function visibleSlotTabs(items) {
  const have = new Set((items || []).map((i) => i?.slot));
  return SLOT_TABS.filter((t) => have.has(t.id));
}

function mountGroups(model, slot, id) {
  const ui = ITEM_UI[id];
  if (ui.mount === 'ears') {
    return model.ratParts.ears.map((e) => {
      const g = ui.build(e.s);
      e.ear.add(g);
      return g;
    });
  }
  const g = ui.build();
  const parent = ui.mount === 'tail' ? model.ratParts.tail : slot === 'hat' || slot === 'face' ? model.ratParts.head : model.rat;
  parent.add(g);
  return [g];
}

export function applyOutfit(model, outfit = {}) {
  const furId = Object.hasOwn(ALL_FURS, outfit.fur) ? outfit.fur : 'fur_lilac';
  model.fur.color.setHex(ALL_FURS[furId].color);
  model.belly.color.setHex(ALL_FURS[furId].belly);
  OUTFIT_SLOTS.filter((slot) => slot !== 'fur').forEach((slot) => {
    const wanted = Object.hasOwn(ITEM_UI, outfit[slot]) && ITEM_UI[outfit[slot]].build && outfit[slot].startsWith(`${slot}_`) ? outfit[slot] : null;
    if ((model.acc[slot]?.id ?? null) === wanted) return;
    if (model.acc[slot]) {
      model.acc[slot].groups.forEach((g) => {
        g.removeFromParent();
        disposeGroup(g);
      });
      model.acc[slot] = null;
    }
    if (wanted) {
      try {
        const groups = mountGroups(model, slot, wanted);
        model.acc[slot] = { id: wanted, group: groups[0], groups };
      } catch {}
    }
  });
}
