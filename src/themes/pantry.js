import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, planeWithTexture, register } from '../scene/builders.js';
import { placeSlot } from './contract.js';

const layout = {
  clue1: { position: [-2.9, 0, -3.1] },
  clue2: { position: [-2.5, 1.17, 0.4] },
  clue3: { position: [-0.5, 2.8, -3.9] },
  hideA: { position: [-3.35, 1.17, 2.7] },
  hideB: { position: [0.4, 0, 1.3] },
  hideC: { position: [3.35, 0, -1.7] },
  note: { position: [2.4, 0.03, 2.3] },
  board: { position: [-3.93, 2.75, 1.7] },
  door: { position: [2.4, 0, -3.86] },
  ratStart: { position: [0.4, 0.05, 1.3], rotation: 0.6 },
  walk: { minX: -3.6, maxX: 3.6, minZ: -3.4, maxZ: 3.3, blocked: [[2.8,3.95,-2.2,-1.3], [3.05,3.7,-1.45,-1.05], [-3.45,-1.55,-0.7,1.45], [-3.95,-3.55,0.55,1.7], [-0.2,0.7,0.55,0.95], [-0.2,0.95,0.8,1.45], [-0.2,1.2,1.3,1.7], [0.05,1.2,1.55,1.95], [-3.95,-2.55,1.8,3.7], [0.3,1.2,1.8,2.2], [0.55,1.2,2.05,2.45]] },
};

const camera = {
  landscape: { position: [7, 5.8, 9], target: [0, 1.7, 0], fov: 45 },
  portrait: { position: [7, 5.8, 9], target: [0, 1.7, 0], fov: 55 },
  fit: { ref: 1.2, min: 1, max: 2.1 },
  orbit: { azLimit: 0.35, dragSpeed: 0.004, sway: 0.03 },
};

const lighting = {
  background: 0x1c1630,
  hemi: [0xd9c8ff, 0x2a1f4a, 0.95],
  key: { color: 0xffb36b, intensity: 1.6, position: [4, 9, 6] },
};

const music = {
  bpm: 84, spb: 16, root: 62, reg: 24, third: 3, swing: 0,
  scale: [0, 2, 3, 5, 7, 8, 11],
  prog: [[0, 3, 7], [-4, 0, 3], [5, 8, 12], [7, 11, 14]],
  bass: { 0: 'r', 8: 'f' },
  lead: { type: 'sine', cut: 5200, attack: 0.004, len: 3.2, vol: 0.12, partial: 2 },
  density: 0.5, kick: [], hat: [], arp: [0, 4, 8, 12], pad: 0.04,
};

export function buildPantry({ THEME, layout: L }) {
  const shelf = placeSlot(grp(), L.clue1);
  const wood = mat(0x6d4c41);
  mesh(rbox(0.12, 3.6, 0.9, 0.04), wood, -0.8, 1.8, 0, shelf);
  mesh(rbox(0.12, 3.6, 0.9, 0.04), wood, 0.8, 1.8, 0, shelf);
  mesh(rbox(1.7, 3.6, 0.06, 0.02), mat(0x4a3a35), 0, 1.8, -0.42, shelf);
  const jarCols = [0xff8fb4, 0x9fe3c3, 0xffd75e, 0xb59cff, 0xff9f43];
  [0.15, 0.95, 1.75, 2.55, 3.4].forEach((sy, si) => {
    mesh(rbox(1.7, 0.08, 0.9, 0.02), wood, 0, sy, 0, shelf);
    if (si === 4) return;
    [-0.5, 0, 0.5].forEach((jx, ji) => {
      const c = jarCols[(si + ji) % jarCols.length];
      mesh(cyl(0.16, 0.16, 0.42, 12), mat(c, { transparent: true, opacity: 0.8, roughness: 0.3 }), jx, sy + 0.25, 0.05, shelf);
      mesh(cyl(0.17, 0.17, 0.07, 12), mat(0x4a3a35), jx, sy + 0.5, 0.05, shelf);
    });
  });
  register('clue1', shelf, { type: 'clue', sparkleY: 4.1 });

  const ghostJar = placeSlot(grp(), L.clue2);
  mesh(cyl(0.38, 0.38, 0.8, 18), mat(0xdff6ff, { transparent: true, opacity: 0.3, roughness: 0.15 }), -0.2, 0.4, 0, ghostJar);
  mesh(cyl(0.2, 0.3, 0.38, 14), mat(0xffffff, { emissive: 0x9a9acb, emissiveIntensity: 0.5 }), -0.2, 0.3, 0, ghostJar);
  mesh(sphere(0.2, 14, 10), mat(0xffffff, { emissive: 0x9a9acb, emissiveIntensity: 0.5 }), -0.2, 0.55, 0, ghostJar);
  [-0.07, 0.07].forEach((ex) => mesh(sphere(0.035, 8, 6), mat(0x2b2540), -0.2 + ex, 0.58, 0.18, ghostJar));
  mesh(cyl(0.34, 0.34, 0.08, 18), mat(0x4a3a35), -0.2, 0.84, 0, ghostJar);
  mesh(cyl(0.1, 0.1, 0.45, 12), mat(0xfff0d6), 0.55, 0.23, 0.1, ghostJar);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e, { emissive: 0xffa31a, emissiveIntensity: 1.2 }), 0.55, 0.52, 0.1, ghostJar).scale.set(0.7, 1.2, 0.7);
  register('clue2', ghostJar, { type: 'clue', sparkleY: 1.3 });

  const portraitTex = canvasTexture(192, 256, (x, w, h) => {
    x.fillStyle = '#2a1f3d';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#f2f0ff';
    x.beginPath();
    x.ellipse(w / 2, h / 2 + 10, 56, 74, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#2a1f3d';
    x.beginPath();
    x.ellipse(w / 2 - 20, h / 2 - 8, 9, 14, 0, 0, Math.PI * 2);
    x.ellipse(w / 2 + 20, h / 2 - 8, 9, 14, 0, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.ellipse(w / 2, h / 2 + 40, 12, 18, 0, 0, Math.PI * 2);
    x.fill();
  });
  const portrait = placeSlot(grp(), L.clue3);
  mesh(rbox(1.2, 1.55, 0.08, 0.04), mat(THEME.frame, { metalness: 0.3, roughness: 0.5 }), 0, 0, 0, portrait);
  planeWithTexture(1.0, 1.33, portraitTex, portrait, 0, 0, 0.05);
  register('clue3', portrait, { type: 'clue', sparkleY: 1.2 });

  const cauldron = placeSlot(grp(), L.hideA);
  mesh(sphere(0.5, 20, 14), mat(0x2b2540, { roughness: 0.5 }), 0, 0.42, 0, cauldron).scale.set(1, 0.85, 1);
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.06, 10, 24), mat(0x3d3560), 0, 0.72, 0, cauldron);
  rim.rotation.x = Math.PI / 2;
  mesh(cyl(0.4, 0.4, 0.02, 20), mat(0x6be08a, { emissive: 0x2fbf63, emissiveIntensity: 0.9 }), 0, 0.7, 0, cauldron);
  [-0.35, 0.35].forEach((lx) => mesh(cyl(0.05, 0.05, 0.22, 8), mat(0x2b2540), lx, 0.08, 0.2, cauldron));
  register('hideA', cauldron, { type: 'hide', sparkleY: 1.3 });

  const pumpkin = placeSlot(grp(), L.hideC);
  mesh(sphere(0.55, 20, 14), mat(0xff8f2f), 0, 0.5, 0, pumpkin).scale.set(1.1, 0.88, 1.1);
  mesh(cyl(0.07, 0.09, 0.22, 8), mat(0x4f8f3f), 0, 1.04, 0, pumpkin);
  [-0.2, 0.2].forEach((ex) => mesh(new THREE.ConeGeometry(0.1, 0.16, 3), mat(0x3a1f12), ex, 0.62, 0.52, pumpkin));
  mesh(rbox(0.36, 0.1, 0.06, 0.03), mat(0x3a1f12), 0, 0.36, 0.55, pumpkin);
  register('hideC', pumpkin, { type: 'hide', sparkleY: 1.6 });
}

export const pantryTheme = { ready: true, layout, camera, lighting, music, build: buildPantry };
