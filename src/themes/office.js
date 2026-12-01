import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, planeWithTexture, register } from '../scene/builders.js';
import { placeSlot } from './contract.js';

const NAVY = 0x1f2a4d;
const NAVY2 = 0x3b4a7a;
const CORAL = 0xff7a59;
const CORAL_LT = 0xffb29c;
const CREAM = 0xf6e9dc;
const PEACH = 0xffc9ae;
const YELLOW = 0xffd75e;
const MINT = 0x8fe0c0;
const SLATE = 0x8fa3c7;

const HALF_W = 4.9;
const FLOOR_Y = 3.7;
const ROOF_Y = 7.0;
const BACK_Z = -4.0;
const UP_FRONT = -0.9;
const UP_D = UP_FRONT - BACK_Z;
const UP_Z = (UP_FRONT + BACK_Z) / 2;

const layout = {
  clue1: { position: [-0.95, 2.2, -3.84] },
  clue2: { position: [0.4, 1.35, -3.84] },
  clue3: { position: [1.42, 2.25, -3.84] },
  hideA: { position: [-0.95, 0, -0.9] },
  hideB: { position: [2.3, 0, 0.4] },
  hideC: { position: [-4.1, FLOOR_Y, -3.3] },
  note: { position: [-2.0, 0.03, 0.2] },
  board: { position: [-0.1, 5.65, -3.93], rotation: -Math.PI / 2 },
  door: { position: [-3.5, 0, -3.86] },
  ratStart: { position: [0.3, 0.05, 0.9], rotation: 0 },
  walk: { minX: -4.6, maxX: 4.6, minZ: -2.8, maxZ: 2.15, blocked: [[2.55,4.7,-3.2,-2.3], [-1.45,-0.3,-1.45,-0.55], [1.8,2.7,0.05,0.95], [-4.2,-2.3,0.3,1.2], [3.8,4.45,0.8,1.2], [3.55,4.45,1.05,1.45], [-3.45,-2.8,1.3,1.7], [-3.45,-2.55,1.55,1.95]] },
};

const camera = {
  landscape: { position: [0, 5.6, 14.0], target: [0, 4.7, -1], fov: 45 },
  portrait: { position: [0, 5.7, 11.8], target: [0, 5.4, -1], fov: 55 },
  fit: { ref: 0.95, min: 1, max: 1.95 },
  orbit: { azLimit: 0.22, dragSpeed: 0.004, sway: 0.02 },
};

const lighting = {
  background: 0x14203b,
  hemi: [0xfff1e6, 0x3a4a7a, 1.0],
  key: { color: 0xffe3c8, intensity: 1.7, position: [-3, 10, 9] },
};

const music = {
  bpm: 118, spb: 16, root: 62, reg: 12, third: 4, swing: 0.32,
  scale: [0, 2, 4, 5, 7, 9],
  prog: [[0, 4, 7], [5, 9, 12], [2, 5, 9], [7, 11, 14]],
  bass: { 0: 'r', 3: 'f', 6: 'r', 10: 'f', 12: 'r' },
  lead: { type: 'square', cut: 2100, attack: 0.012, len: 1.3, vol: 0.036, partial: 2 },
  density: 0.7, kick: [0, 8], hat: [4, 12], arp: [2, 5, 8, 11, 14], pad: 0.03,
};

const ambient = { secondPivot: null, leds: [], beacon: null, antenna: null, chair: null, cards: [], steam: [] };

const box = (w, h, d, color, x, y, z, parent, r = 0.05, opts = {}) => mesh(rbox(w, h, d, r), mat(color, opts), x, y, z, parent);

function pill(x, px, py, w, h, r, fill) {
  x.fillStyle = fill;
  x.beginPath();
  x.roundRect(px, py, w, h, r);
  x.fill();
}

function textAt(x, str, px, py, size, color, align = 'center', weight = 'bold') {
  x.fillStyle = color;
  x.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  x.textAlign = align;
  x.textBaseline = 'middle';
  x.fillText(str, px, py);
}

function carpetTexture() {
  return canvasTexture(512, 320, (x, w, h) => {
    x.fillStyle = '#f2dfcf';
    x.fillRect(0, 0, w, h);
    const n = 16;
    const sx = w / n;
    const sy = h / (n * 0.625);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 10; j++) {
        x.fillStyle = (i + j) % 2 ? '#f6e6d6' : '#efd8c6';
        x.fillRect(i * sx, j * sy, sx, sy);
      }
    pill(x, w * 0.08, h * 0.74, w * 0.84, 22, 11, '#ff7a59');
    pill(x, w * 0.08, h * 0.74 + 30, w * 0.84, 8, 4, '#1f2a4d');
  });
}

function woodTexture() {
  return canvasTexture(512, 320, (x, w, h) => {
    const rows = 10;
    for (let j = 0; j < rows; j++) {
      x.fillStyle = j % 2 ? '#e8c79a' : '#dfb985';
      x.fillRect(0, (j * h) / rows, w, h / rows);
      x.fillStyle = 'rgba(120,70,30,0.35)';
      x.fillRect(0, (j * h) / rows, w, 2);
      const off = (j * 97) % 180;
      for (let i = 0; i < 4; i++) x.fillRect(off + i * 170, (j * h) / rows, 2, h / rows);
    }
    pill(x, w * 0.12, h * 0.55, w * 0.5, h * 0.3, 40, 'rgba(255,122,89,0.9)');
    pill(x, w * 0.16, h * 0.6, w * 0.42, h * 0.2, 30, 'rgba(255,178,156,0.9)');
  });
}

function skylineTexture(w, h, sunset) {
  return canvasTexture(w, h, (x) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    if (sunset) {
      g.addColorStop(0, '#ffb29c');
      g.addColorStop(0.6, '#ffe1c8');
      g.addColorStop(1, '#fff2dc');
    } else {
      g.addColorStop(0, '#16204a');
      g.addColorStop(0.7, '#3a4a8a');
      g.addColorStop(1, '#ff9d7a');
    }
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    if (!sunset) {
      x.fillStyle = '#fff6d6';
      for (let i = 0; i < 14; i++) x.fillRect(((i * 53) % w) | 0, ((i * 37) % (h * 0.5)) | 0, 3, 3);
      x.beginPath();
      x.arc(w * 0.78, h * 0.25, h * 0.1, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = sunset ? '#3b4a7a' : '#1a2350';
    const cols = 7;
    for (let i = 0; i < cols; i++) {
      const bw = w / cols;
      const bh = h * (0.28 + ((i * 37) % 5) * 0.07);
      x.fillRect(i * bw + 3, h - bh, bw - 6, bh);
      x.fillStyle = sunset ? '#ffd9b8' : '#ffe27a';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) if ((r + c + i) % 3) x.fillRect(i * bw + 10 + c * (bw * 0.4), h - bh + 10 + r * 16, 8, 8);
      x.fillStyle = sunset ? '#3b4a7a' : '#1a2350';
    }
  });
}

function signTexture(w, h, bg, fg, lines) {
  return canvasTexture(w, h, (x) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    lines.forEach(([str, size, color, y]) => textAt(x, str, w / 2, y, size, color || fg));
  });
}

function pendant(parent, px, py, py2, color) {
  mesh(cyl(0.015, 0.015, py2 - py, 6), mat(NAVY), px, (py + py2) / 2, 0, parent);
  mesh(new THREE.ConeGeometry(0.34, 0.26, 20, 1, true), mat(color, { side: THREE.DoubleSide }), px, py - 0.02, 0, parent);
  mesh(sphere(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff1c4 }), px, py - 0.16, 0, parent);
}

function buildStairs(parent) {
  const n = 11;
  const rise = FLOOR_Y / n;
  const run = 0.27;
  const x0 = HALF_W;
  const sz = -3.25;
  const sw = 1.5;
  const stairs = grp(0, 0, sz, parent);
  for (let i = 0; i < n; i++) {
    const xr = x0 - i * run;
    const top = (i + 1) * rise;
    box(run + 0.02, 0.12, sw, i === n - 1 ? CORAL : CREAM, xr - run / 2, top - 0.06, 0, stairs, 0.04);
    box(0.07, rise + 0.02, sw, CORAL, xr - run, top - rise / 2, 0, stairs, 0.02);
  }
  const rail = grp(0, 0, sw / 2 + 0.05, stairs);
  const len = Math.hypot(run * n, FLOOR_Y);
  const ang = Math.atan2(FLOOR_Y, run * n);
  const bar = box(len, 0.09, 0.09, NAVY, x0 - (run * n) / 2, FLOOR_Y / 2 + 0.95, 0, rail, 0.04);
  bar.rotation.z = -ang;
  [0.12, 0.32, 0.55, 0.78].forEach((u) => {
    const px = x0 - run * n * u;
    const top = FLOOR_Y * u;
    box(0.07, 0.95, 0.07, NAVY, px, top + 0.47, 0, rail, 0.02);
  });
  [0.2, 0.55].forEach((u) => {
    const px = x0 - run * n * u;
    const top = FLOOR_Y * u;
    box(0.1, top - 0.1, 0.1, CORAL, px, (top - 0.1) / 2, sw / 2 - 0.05, stairs, 0.03);
  });
  return stairs;
}

function buildShell({ scene }) {
  const cz = -1;
  const depth = 6.6;
  const slab = grp(0, 0, 0, scene);
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, 6), new THREE.MeshStandardMaterial({ map: carpetTexture(), roughness: 0.95 }));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0, cz);
  carpet.receiveShadow = true;
  slab.add(carpet);
  box(HALF_W * 2 + 0.7, 0.5, depth, NAVY, 0, -0.27, cz, slab, 0.12);
  box(HALF_W * 2 + 0.2, 0.2, 0.16, CORAL, 0, -0.1, cz + depth / 2 - 0.02, slab, 0.05);

  [-1, 1].forEach((s) => {
    box(0.3, ROOF_Y + 0.5, depth - 0.2, NAVY, s * (HALF_W + 0.15), (ROOF_Y - 0.05) / 2, cz, slab, 0.08);
    box(0.34, ROOF_Y + 0.5, 0.18, CORAL, s * (HALF_W + 0.15), (ROOF_Y - 0.05) / 2, cz + depth / 2 - 0.1, slab, 0.05);
  });

  box(HALF_W * 2 + 0.6, FLOOR_Y - 0.35, 0.3, NAVY2, 0, (FLOOR_Y - 0.35) / 2, BACK_Z - 0.15, slab, 0.06);
  box(HALF_W * 2 + 0.6, ROOF_Y - FLOOR_Y + 0.4, 0.3, PEACH, 0, (ROOF_Y + FLOOR_Y) / 2 - 0.1, BACK_Z - 0.15, slab, 0.06);
  box(HALF_W * 2, 0.55, 0.06, CORAL, 0, 0.275, BACK_Z + 0.03, slab, 0.02);
  box(HALF_W * 2, 0.08, 0.1, CREAM, 0, 0.58, BACK_Z + 0.05, slab, 0.03);
  box(HALF_W * 2, 0.7, 0.06, CORAL_LT, 0, FLOOR_Y + 0.35, BACK_Z + 0.03, slab, 0.02);
  box(HALF_W * 2, 0.08, 0.1, CREAM, 0, FLOOR_Y + 0.72, BACK_Z + 0.05, slab, 0.03);

  const upper = grp(0, 0, 0, scene);
  const upW = HALF_W + 1.9;
  const plank = new THREE.Mesh(new THREE.PlaneGeometry(upW, UP_D), new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.9 }));
  plank.rotation.x = -Math.PI / 2;
  plank.position.set(-HALF_W + upW / 2, FLOOR_Y + 0.006, UP_Z);
  plank.receiveShadow = true;
  upper.add(plank);
  const slabW = upW + 0.1;
  box(slabW, 0.36, UP_D + 0.1, NAVY, -HALF_W + slabW / 2 - 0.05, FLOOR_Y - 0.18, UP_Z, upper, 0.08);
  box(slabW, 0.22, 0.14, CORAL, -HALF_W + slabW / 2 - 0.05, FLOOR_Y - 0.2, UP_FRONT + 0.04, upper, 0.05);

  const roof = box(HALF_W * 2 + 0.9, 0.36, depth + 0.2, CORAL, 0, ROOF_Y + 0.18, cz, scene, 0.1);
  roof.castShadow = false;
  box(HALF_W * 2 + 1.0, 0.1, 0.2, CORAL_LT, 0, ROOF_Y + 0.08, cz + depth / 2 + 0.1, scene, 0.04);

  const signTex = signTexture(512, 160, '#1f2a4d', '#ffffff', [['CHEDDAR & CO', 66, '#ff7a59', 62], ['SALES FLOOR', 34, '#ffd9c8', 118]]);
  const sign = grp(-1.4, ROOF_Y + 0.36, cz - 0.4, scene);
  box(4.2, 1.3, 0.2, NAVY, 0, 0.95, 0, sign, 0.1);
  box(4.4, 0.16, 0.34, CORAL, 0, 0.3, 0, sign, 0.05);
  [-1.6, 1.6].forEach((lx) => box(0.12, 0.35, 0.12, NAVY2, lx, 0.15, 0, sign, 0.03));
  planeWithTexture(3.9, 1.22, signTex, sign, 0, 0.95, 0.11);
  const ac = grp(3.4, ROOF_Y + 0.36, cz - 1.2, scene);
  box(1.2, 0.6, 0.9, SLATE, 0, 0.3, 0, ac, 0.1);
  mesh(cyl(0.3, 0.3, 0.05, 20), mat(NAVY2), 0, 0.62, 0.05, ac);
  const ant = grp(4.2, ROOF_Y + 0.36, cz + 0.6, scene);
  mesh(cyl(0.03, 0.04, 1.3, 6), mat(NAVY), 0, 0.65, 0, ant);
  mesh(sphere(0.07, 10, 8), mat(CORAL, { emissive: CORAL, emissiveIntensity: 0.8 }), 0, 1.33, 0, ant);

  const out = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 3.45), new THREE.MeshBasicMaterial({ map: skylineTexture(256, 420, true) }));
  out.position.set(layout.door.position[0], 1.72, BACK_Z - 0.004 + 0.012);
  scene.add(out);
  const frame = grp(layout.door.position[0], 0, BACK_Z + 0.02, scene);
  box(0.16, 3.5, 0.1, CORAL, -1.1, 1.75, 0, frame, 0.04);
  box(0.16, 3.5, 0.1, CORAL, 1.1, 1.75, 0, frame, 0.04);
  box(2.36, 0.18, 0.1, CORAL, 0, 3.48, 0, frame, 0.04);

  const win = grp(3.55, 5.3, BACK_Z + 0.02, scene);
  box(1.9, 1.9, 0.1, CORAL, 0, 0, 0, win, 0.08);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.66), new THREE.MeshBasicMaterial({ map: skylineTexture(256, 256, false) }));
  view.position.z = 0.056;
  win.add(view);
  box(0.07, 1.66, 0.04, CORAL, 0, 0, 0.07, win, 0.02);
  box(1.66, 0.07, 0.04, CORAL, 0, 0, 0.07, win, 0.02);

  const clock = grp(2.2, 6.15, BACK_Z + 0.02, scene);
  mesh(cyl(0.62, 0.62, 0.12, 32), mat(CORAL), 0, 0, 0.06, clock).rotation.x = Math.PI / 2;
  const faceTex = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#fff7ea';
    x.beginPath();
    x.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#1f2a4d';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      x.beginPath();
      x.arc(w / 2 + Math.sin(a) * 94, h / 2 - Math.cos(a) * 94, i % 3 ? 5 : 9, 0, Math.PI * 2);
      x.fill();
    }
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.52, 32), new THREE.MeshBasicMaterial({ map: faceTex }));
  face.position.z = 0.13;
  clock.add(face);
  const hourHand = box(0.07, 0.3, 0.03, NAVY, 0, 0.12, 0.15, clock, 0.02);
  hourHand.rotation.z = 0.6;
  hourHand.position.set(-0.04, 0.1, 0.15);
  const minHand = box(0.05, 0.42, 0.03, CORAL, 0, 0.18, 0.17, clock, 0.02);
  minHand.rotation.z = -0.5;
  minHand.position.set(0.07, 0.16, 0.17);
  const secondPivot = grp(0, 0, 0.2, clock);
  box(0.025, 0.48, 0.02, 0xe8402a, 0, 0.16, 0, secondPivot, 0.01);
  ambient.secondPivot = secondPivot;
  mesh(sphere(0.05, 10, 8), mat(NAVY), 0, 0, 0.21, clock);

  const bu = grp(-2.1, FLOOR_Y + 2.7, BACK_Z + 0.02, scene);
  const breakTex = signTexture(256, 96, '#1f2a4d', '#ffffff', [['BREAK ROOM', 36, '#ffb29c', 50]]);
  box(1.9, 0.62, 0.08, NAVY, 0, 0, 0, bu, 0.06);
  planeWithTexture(1.8, 0.52, breakTex, bu, 0, 0, 0.05);

  [-3.0].forEach((px) => {
    const g = grp(0, 0, -1.8, scene);
    pendant(g, px, FLOOR_Y - 0.55, FLOOR_Y - 0.36, CORAL);
  });
  [-2.8, -0.2].forEach((px) => {
    const g = grp(0, 0, -0.4, scene);
    pendant(g, px, ROOF_Y - 0.55, ROOF_Y, NAVY2);
  });

  const warm = new THREE.PointLight(0xffd2a8, 14, 12, 1.6);
  warm.position.set(-0.4, FLOOR_Y - 0.9, 0.2);
  scene.add(warm);
  const warmL = new THREE.PointLight(0xffc49a, 7, 8, 1.6);
  warmL.position.set(-3.3, 2.7, -1.2);
  scene.add(warmL);
  const warmUp = new THREE.PointLight(0xffc8a0, 11, 11, 1.6);
  warmUp.position.set(-1.5, ROOF_Y - 1.0, 0.3);
  scene.add(warmUp);
}

function buildDoorPanel({ doorPivot }) {
  const glass = mat(0xcfeaf5, { transparent: true, opacity: 0.38, roughness: 0.1, metalness: 0.1 });
  mesh(rbox(1.5, 2.9, 0.04, 0.02), glass, 0.9, 1.6, 0, doorPivot);
  box(1.8, 0.16, 0.12, CORAL, 0.9, 3.12, 0, doorPivot, 0.04);
  box(1.8, 0.2, 0.12, CORAL, 0.9, 0.1, 0, doorPivot, 0.04);
  box(0.16, 3.2, 0.12, CORAL, 0.08, 1.6, 0, doorPivot, 0.04);
  box(0.16, 3.2, 0.12, CORAL, 1.72, 1.6, 0, doorPivot, 0.04);
  box(0.07, 0.9, 0.09, NAVY, 1.4, 1.5, 0.1, doorPivot, 0.03);
  mesh(sphere(0.07, 10, 8), mat(YELLOW, { metalness: 0.4, roughness: 0.4 }), 1.4, 1.1, 0.1, doorPivot);
  const tex = canvasTexture(256, 128, (x, w, h) => {
    x.fillStyle = '#1f2a4d';
    x.beginPath();
    x.roundRect(4, 4, w - 8, h - 8, 22);
    x.fill();
    x.strokeStyle = '#ff7a59';
    x.lineWidth = 6;
    x.stroke();
    textAt(x, 'CLOSED', w / 2, 40, 46, '#ffffff');
    textAt(x, 'WON', w / 2 - 14, 92, 46, '#ff7a59');
    x.strokeStyle = '#8fe0c0';
    x.lineWidth = 10;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(w / 2 + 40, 92);
    x.lineTo(w / 2 + 56, 108);
    x.lineTo(w / 2 + 84, 76);
    x.stroke();
  });
  const sign = planeWithTexture(1.15, 0.58, tex, doorPivot, 0.9, 2.35, 0.08);
  sign.castShadow = false;
  const cord = mesh(cyl(0.008, 0.008, 0.16, 4), mat(NAVY), 0.9, 2.72, 0.07, doorPivot);
  cord.castShadow = false;
}

function cardTexture(lines, tag, bg) {
  return canvasTexture(128, 104, (x, w, h) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    textAt(x, lines[0], w / 2, 24, 20, '#1f2a4d');
    textAt(x, lines[1], w / 2, 54, 17, '#1f2a4d', 'center', '600');
    pill(x, 16, 72, w - 32, 22, 11, '#ff7a59');
    textAt(x, tag, w / 2, 84, 16, '#ffffff');
  });
}

function boardTexture() {
  return canvasTexture(512, 380, (x, w, h) => {
    x.fillStyle = '#fff5e8';
    x.fillRect(0, 0, w, h);
    const cols = ['LEAD', 'DEMO', 'OFFER', 'WON'];
    const tints = ['#ffe1d6', '#ffeccf', '#dff3ea', '#d4e2ff'];
    const heads = ['#ff7a59', '#f2a03d', '#3ec1b0', '#3b4a7a'];
    const cw = w / 4;
    cols.forEach((c, i) => {
      x.fillStyle = tints[i];
      x.fillRect(i * cw + 4, 52, cw - 8, h - 60);
      pill(x, i * cw + 6, 8, cw - 12, 38, 12, heads[i]);
      textAt(x, c, i * cw + cw / 2, 28, 24, '#ffffff');
    });
    const cards = [
      [0, 62, 'Brie Bros'], [0, 214, 'Mouse & Sons'],       [1, 138, 'Swiss Ltd'], [1, 290, 'Cheddar Inc'],
      [2, 62, 'Feta Corp'],
      [3, 138, 'Havarti Co'], [3, 290, 'Brie Bros'],
    ];
    cards.forEach(([c, y, name]) => paintCard(x, cw, c, y, name, heads[c]));
  });
}

function paintCard(x, cw, c, y, name, head) {
  const ox = c * cw;
  pill(x, ox + 10, y, cw - 20, 62, 8, '#ffffff');
  x.fillStyle = head;
  x.fillRect(ox + 10, y + 8, 6, 46);
  textAt(x, name, ox + cw / 2 + 4, y + 22, 15, '#1f2a4d');
  pill(x, ox + 28, y + 38, cw - 56, 10, 5, '#d9d3cc');
}

const boardX = (c) => ((c * 128 + 64 - 256) / 512) * 3.42;
const boardY = (py) => ((190 - (py + 31)) / 380) * 2.3;

function movingCardTexture(name, head) {
  return canvasTexture(108, 62, (x, w) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, w, 62);
    x.fillStyle = head;
    x.fillRect(0, 8, 6, 46);
    textAt(x, name, w / 2 + 4, 22, 15, '#1f2a4d');
    pill(x, 18, 38, w - 36, 10, 5, '#d9d3cc');
  });
}

function buildKanban() {
  const bx = 0.2;
  const board = grp(bx, 1.95, BACK_Z + 0.06);
  box(3.62, 2.5, 0.14, NAVY, 0, 0, 0, board, 0.08);
  const face = planeWithTexture(3.42, 2.3, boardTexture(), board, 0, 0, 0.075);
  face.castShadow = false;
  box(3.9, 0.12, 0.16, CORAL, 0, -1.32, 0.03, board, 0.05);
  ambient.cards = [
    { name: 'Gouda Grp', head: '#ff7a59', from: [0, 290], to: [1, 214], phase: 0 },
    { name: 'Edam Labs', head: '#3ec1b0', from: [2, 214], to: [3, 214], phase: 0.5 },
  ].map((c) => {
    const node = grp(boardX(c.from[0]), boardY(c.from[1]), 0.1, board);
    box(0.72, 0.38, 0.04, 0xffffff, 0, 0, 0, node, 0.03);
    planeWithTexture(0.7, 0.36, movingCardTexture(c.name, c.head), node, 0, 0, 0.022).castShadow = false;
    return { ...c, node, ax: boardX(c.from[0]), ay: boardY(c.from[1]), bx: boardX(c.to[0]), by: boardY(c.to[1]) };
  });
}

function buildClueCard(id, lines, tag, bg, slot, dy) {
  const card = placeSlot(grp(), slot);
  card.rotation.z = dy;
  box(0.92, 0.76, 0.08, 0xffffff, 0, 0, 0, card, 0.03);
  planeWithTexture(0.85, 0.69, cardTexture(lines, tag, bg), card, 0, 0, 0.042);
  mesh(sphere(0.065, 10, 8), mat(0xe8402a, { roughness: 0.4 }), 0, 0.37, 0.08, card);
  register(id, card, { type: 'clue', sparkleY: 0.75 });
}

function buildCabinet(L) {
  const cab = placeSlot(grp(), L.hideA);
  box(0.95, 1.5, 0.72, SLATE, 0, 0.75, 0, cab, 0.07);
  box(1.0, 0.1, 0.78, NAVY2, 0, 1.52, 0, cab, 0.04);
  [0.28, 0.75, 1.22].forEach((y, i) => {
    box(0.82, 0.4, 0.05, i === 1 ? CORAL_LT : 0xb7c6e0, 0, y, 0.37, cab, 0.04);
    box(0.34, 0.07, 0.07, CORAL, 0, y + 0.02, 0.42, cab, 0.03);
    box(0.28, 0.1, 0.02, 0xffffff, 0, y + 0.13, 0.4, cab, 0.02);
  });
  [-0.38, 0.38].forEach((fx) => box(0.1, 0.06, 0.1, NAVY, fx, 0.03, 0.28, cab, 0.02));
  register('hideA', cab, { type: 'hide', sparkleY: 2.0 });
}

function buildCooler(L) {
  const wc = placeSlot(grp(), L.hideB);
  box(0.78, 1.05, 0.7, CREAM, 0, 0.525, 0, wc, 0.1);
  box(0.82, 0.08, 0.74, CORAL, 0, 1.05, 0, wc, 0.04);
  mesh(cyl(0.3, 0.32, 0.55, 24), mat(0x9fd8f0, { transparent: true, opacity: 0.6, roughness: 0.15 }), 0, 1.4, 0, wc);
  mesh(sphere(0.3, 20, 12, 0), mat(0x9fd8f0, { transparent: true, opacity: 0.6, roughness: 0.15 }), 0, 1.68, 0, wc);
  mesh(cyl(0.3, 0.3, 0.2, 20), mat(0x6cc0e8, { transparent: true, opacity: 0.7 }), 0, 1.22, 0, wc);
  box(0.12, 0.12, 0.16, CORAL, -0.18, 0.78, 0.36, wc, 0.04);
  box(0.12, 0.12, 0.16, 0x5aa9e6, 0.18, 0.78, 0.36, wc, 0.04);
  box(0.5, 0.05, 0.22, NAVY2, 0, 0.55, 0.38, wc, 0.02);
  mesh(cyl(0.09, 0.08, 0.14, 12), mat(0xffffff), 0.3, 0.07, 0.1, wc);
  register('hideB', wc, { type: 'hide', sparkleY: 2.4 });
}

function buildFridge(L) {
  const fr = placeSlot(grp(), L.hideC);
  box(0.95, 1.55, 0.8, CORAL_LT, 0, 0.775, 0, fr, 0.12);
  box(0.9, 0.04, 0.02, NAVY, 0, 1.12, 0.41, fr, 0.01);
  box(0.07, 0.4, 0.08, NAVY, 0.36, 0.55, 0.43, fr, 0.03);
  box(0.07, 0.25, 0.08, NAVY, 0.36, 1.3, 0.43, fr, 0.03);
  [[-0.2, 1.3, YELLOW], [0.05, 1.38, MINT], [-0.1, 0.85, CORAL]].forEach(([mx, my, c]) => box(0.16, 0.16, 0.02, c, mx, my, 0.42, fr, 0.01));
  box(0.9, 0.08, 0.76, CREAM, 0, 1.58, 0, fr, 0.04);
  register('hideC', fr, { type: 'hide', sparkleY: 2.1 });
}

function buildServerRack() {
  const rack = grp(2.75, 0, -3.5);
  ambient.leds = [];
  box(0.9, 2.0, 0.75, 0x232a44, 0, 1.0, 0, rack, 0.06);
  [0.28, 0.66, 1.04, 1.42].forEach((y, i) => {
    box(0.78, 0.3, 0.06, 0x3b4466, 0, y, 0.37, rack, 0.03);
    [0, 1, 2, 3, 4].forEach((k) => {
      const on = (i + k) % 3;
      const ledMat = new THREE.MeshBasicMaterial({ color: on ? 0x6ff2a6 : 0xff7a59 });
      mesh(sphere(0.026, 8, 6), ledMat, -0.28 + k * 0.1, y, 0.41, rack);
      ambient.leds.push({ mat: ledMat, on: Boolean(on), phase: i * 1.7 + k * 0.9 });
    });
    box(0.22, 0.05, 0.02, 0x232a44, 0.22, y, 0.41, rack, 0.01);
  });
  box(0.8, 0.22, 0.06, 0x3b4466, 0, 1.82, 0.37, rack, 0.03);
  ambient.beacon = new THREE.MeshBasicMaterial({ color: 0xff7a59 });
  mesh(sphere(0.07, 12, 10), ambient.beacon, 0, 1.82, 0.43, rack);
  mesh(cyl(0.012, 0.012, 0.3, 6), mat(NAVY), 0.3, 2.14, 0, rack);
  ambient.antenna = new THREE.MeshBasicMaterial({ color: 0x6ff2a6 });
  mesh(sphere(0.06, 10, 8), ambient.antenna, 0.3, 2.3, 0, rack);
  register('server', rack, { type: 'flavour' });
}

function buildDesk() {
  const desk = grp(-3.3, 0, 0.8);
  box(1.9, 0.12, 0.9, CREAM, 0, 0.78, 0, desk, 0.05);
  [[-0.85, -0.35], [0.85, -0.35], [-0.85, 0.35], [0.85, 0.35]].forEach(([lx, lz]) => box(0.08, 0.78, 0.08, NAVY, lx, 0.39, lz, desk, 0.03));
  box(0.7, 0.45, 0.06, NAVY, -0.3, 1.2, -0.2, desk, 0.05);
  box(0.64, 0.38, 0.02, 0x9fd8f0, -0.3, 1.2, -0.165, desk, 0.02);
  box(0.12, 0.2, 0.12, NAVY, -0.3, 0.93, -0.2, desk, 0.03);
  box(0.5, 0.03, 0.2, 0xffffff, 0.35, 0.86, 0.1, desk, 0.02);
  mesh(cyl(0.07, 0.06, 0.12, 12), mat(CORAL), 0.7, 0.9, -0.2, desk);
  box(0.16, 0.16, 0.02, YELLOW, 0.1, 1.05, -0.38, desk, 0.01);
  const chair = grp(-3.3, 0, 1.55);
  chair.rotation.y = Math.PI + 0.3;
  ambient.chair = { node: chair, x: -3.3, z: 1.55, yaw: Math.PI + 0.3 };
  box(0.62, 0.1, 0.6, CORAL, 0, 0.55, 0, chair, 0.05);
  box(0.62, 0.7, 0.1, CORAL, 0, 0.95, -0.28, chair, 0.05);
  mesh(cyl(0.05, 0.05, 0.4, 8), mat(NAVY), 0, 0.3, 0, chair);
  [0, 1, 2, 3, 4].forEach((k) => {
    const a = (k / 5) * Math.PI * 2;
    mesh(sphere(0.06, 8, 6), mat(NAVY), Math.sin(a) * 0.26, 0.06, Math.cos(a) * 0.26, chair);
    const leg = box(0.28, 0.04, 0.05, NAVY, Math.sin(a) * 0.13, 0.1, Math.cos(a) * 0.13, chair, 0.01);
    leg.rotation.y = a + Math.PI / 2;
  });
}

function buildBreakRoom() {
  const counter = grp(-2.7, FLOOR_Y, -3.45);
  box(1.5, 0.9, 0.75, NAVY2, 0, 0.45, 0, counter, 0.06);
  box(1.56, 0.08, 0.8, CREAM, 0, 0.94, 0, counter, 0.03);
  const m = grp(-0.25, 0.98, 0.0, counter);
  box(0.5, 0.62, 0.42, 0x2b3354, 0, 0.31, 0, m, 0.07);
  box(0.4, 0.12, 0.2, CORAL, 0, 0.55, 0.15, m, 0.04);
  box(0.3, 0.06, 0.28, 0x2b3354, 0, 0.14, 0.16, m, 0.02);
  mesh(cyl(0.07, 0.06, 0.11, 12), mat(0xffffff), 0, 0.2, 0.18, m);
  mesh(sphere(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x6ff2a6 }), 0.17, 0.5, 0.22, m);
  ambient.steam = [0, 1, 2].map((k) => {
    const puff = mesh(sphere(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.3, 0.18, m);
    puff.castShadow = false;
    return { node: puff, phase: k / 3, x: (k - 1) * 0.03 };
  });
  register('coffee', m, { type: 'flavour' });
  const pot = grp(0.35, 0.98, 0.05, counter);
  mesh(cyl(0.16, 0.14, 0.22, 14), mat(0xffffff, { transparent: true, opacity: 0.85 }), 0, 0.11, 0, pot);
  mesh(cyl(0.13, 0.13, 0.12, 14), mat(0x6b3f26), 0, 0.07, 0, pot);
  mesh(cyl(0.14, 0.14, 0.04, 14), mat(NAVY), 0, 0.24, 0, pot);
  [-0.55, 0.55].forEach((cx) => {
    mesh(cyl(0.06, 0.05, 0.1, 10), mat(YELLOW), cx, 1.03, 0.2, counter);
  });

  const sofa = grp(-1.5, FLOOR_Y, -1.7);
  box(1.5, 0.42, 0.7, CORAL, 0, 0.21, 0, sofa, 0.1);
  box(1.5, 0.55, 0.22, CORAL, 0, 0.62, -0.3, sofa, 0.09);
  [-0.68, 0.68].forEach((ax) => box(0.18, 0.5, 0.7, 0xe8643f, ax, 0.4, 0, sofa, 0.08));
  box(0.5, 0.14, 0.5, CREAM, -0.28, 0.48, 0.02, sofa, 0.06);
  box(0.5, 0.14, 0.5, NAVY2, 0.3, 0.48, 0.02, sofa, 0.06);
  register('sofa', sofa, { type: 'flavour' });

  const plant = grp(0.95, FLOOR_Y, -3.4);
  mesh(cyl(0.26, 0.2, 0.4, 14), mat(CREAM), 0, 0.2, 0, plant);
  const leaf = mat(0x4fae7b);
  [0, 1, 2, 3, 4].forEach((k) => {
    const a = (k / 5) * Math.PI * 2;
    const l = mesh(sphere(0.2, 10, 8), leaf, Math.sin(a) * 0.2, 0.7 + (k % 2) * 0.2, Math.cos(a) * 0.2, plant);
    l.scale.set(0.5, 1.4, 0.5);
    l.rotation.z = Math.sin(a) * 0.4;
    l.rotation.x = Math.cos(a) * 0.4;
  });
}

function buildPlantGround() {
  const plant = grp(4.1, 0, 1.2);
  mesh(cyl(0.3, 0.24, 0.45, 14), mat(CORAL), 0, 0.225, 0, plant);
  const leaf = mat(0x4fae7b);
  [0, 1, 2, 3, 4, 5].forEach((k) => {
    const a = (k / 6) * Math.PI * 2;
    const l = mesh(sphere(0.24, 10, 8), leaf, Math.sin(a) * 0.22, 0.85 + (k % 2) * 0.25, Math.cos(a) * 0.22, plant);
    l.scale.set(0.5, 1.5, 0.5);
    l.rotation.z = Math.sin(a) * 0.45;
    l.rotation.x = Math.cos(a) * 0.45;
  });
}

export function buildOffice({ layout: L }) {
  buildStairs(grp());
  buildKanban();
  buildClueCard('clue1', ['Gouda Group', '$4k renewal'], 'HOT', '#ffd75e', L.clue1, 0.04);
  buildClueCard('clue2', ['Swiss Ltd', 'demo at 3pm'], 'WARM', '#ffd6c8', L.clue2, -0.05);
  buildClueCard('clue3', ['Havarti Co', 'signed!'], 'WON', '#bdeedb', L.clue3, 0.03);
  buildCabinet(L);
  buildCooler(L);
  buildFridge(L);
  buildServerRack();
  buildDesk();
  buildBreakRoom();
  buildPlantGround();
  animateOffice(0);
  return animateOffice;
}

const smooth = (u) => u * u * (3 - 2 * u);

function animateOffice(time) {
  const a = ambient;
  if (a.secondPivot) {
    const tick = Math.floor(time);
    const f = Math.min((time - tick) * 5, 1);
    const snap = 1 - Math.pow(1 - f, 3) + Math.sin(f * Math.PI) * 0.12;
    a.secondPivot.rotation.z = -(tick + snap) * (Math.PI / 30);
  }
  if (a.beacon) a.beacon.color.setHex(Math.sin(time * 4.2) > 0.1 ? 0xff7a59 : 0x5a2a24);
  if (a.antenna) a.antenna.color.setHex(Math.sin(time * 2.1 + 1) > -0.2 ? 0x6ff2a6 : 0x25503c);
  a.leds.forEach((l) => {
    const lit = Math.sin(time * 1.3 + l.phase * 3.1) > -0.3;
    const base = l.on ? [0x6ff2a6, 0x2a5a42] : [0xff7a59, 0x5a2a24];
    l.mat.color.setHex(lit ? base[0] : base[1]);
  });
  a.cards.forEach((c) => {
    const cyc = (time * 0.07 + c.phase) % 1;
    let u = 0;
    if (cyc > 0.1 && cyc < 0.4) u = smooth((cyc - 0.1) / 0.3);
    else if (cyc >= 0.4 && cyc <= 0.6) u = 1;
    else if (cyc > 0.6 && cyc < 0.9) u = 1 - smooth((cyc - 0.6) / 0.3);
    c.node.position.set(c.ax + (c.bx - c.ax) * u, c.ay + (c.by - c.ay) * u + Math.sin(u * Math.PI) * 0.05, 0.1);
    c.node.rotation.z = Math.sin(u * Math.PI) * 0.05;
  });
  if (a.chair) {
    const k = Math.sin(time * 0.55);
    a.chair.node.position.x = a.chair.x + k * 0.28;
    a.chair.node.position.z = a.chair.z + Math.sin(time * 0.55 + 1.2) * 0.06;
    a.chair.node.rotation.y = a.chair.yaw + Math.cos(time * 0.55) * 0.22;
  }
  a.steam.forEach((p) => {
    const u = (time * 0.35 + p.phase) % 1;
    p.node.position.set(p.x + Math.sin(u * 6.28 + p.phase * 6) * 0.03, 0.3 + u * 0.45, 0.18);
    p.node.scale.setScalar(0.6 + u * 0.9);
    p.node.material.opacity = 0.45 * Math.sin(u * Math.PI);
  });
}

export const officeTheme = {
  ready: true,
  layout,
  camera,
  lighting,
  music,
  base: { shell: buildShell, doorPanel: buildDoorPanel, lockX: 1.4 },
  build: buildOffice,
};
