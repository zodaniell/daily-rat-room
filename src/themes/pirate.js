import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, barrelGeo, canvasTexture, planeWithTexture, register } from '../scene/builders.js';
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
  walk: { minX: -3.6, maxX: 3.6, minZ: -3.4, maxZ: 3.3, blocked: [[-3.7,-2.05,-3.7,-3.3], [-3.2,-2.3,-3.45,-3.05], [-3.45,-2.8,-2.95,-2.55], [-3.7,-3.05,-2.7,-2.3], [-2.95,-2.05,-2.7,-2.3], [2.8,3.95,-2.2,-1.05], [-3.45,-1.55,-0.7,1.45], [-3.95,-3.55,0.55,1.7], [-0.2,0.7,0.55,0.95], [-0.2,0.95,0.8,1.45], [-0.2,1.2,1.3,1.7], [0.05,1.2,1.55,1.95], [-3.95,-2.55,1.8,3.7], [0.3,1.2,1.8,2.2], [0.55,1.2,2.05,2.45]] },
};

const camera = {
  landscape: { position: [7, 5.8, 9], target: [0, 1.7, 0], fov: 45 },
  portrait: { position: [7, 5.8, 9], target: [0, 1.7, 0], fov: 55 },
  fit: { ref: 1.2, min: 1, max: 2.1 },
  orbit: { azLimit: 0.35, dragSpeed: 0.004, sway: 0.03 },
};

const lighting = {
  background: 0x14223a,
  hemi: [0xfff0d6, 0x3a3050, 0.95],
  key: { color: 0xffd9a0, intensity: 1.9, position: [4, 9, 6] },
};

const music = {
  bpm: 128, spb: 12, root: 57, reg: 12, third: 3, swing: 0,
  scale: [0, 2, 3, 5, 7, 8, 10],
  prog: [[0, 3, 7], [-2, 2, 5], [0, 3, 7], [-5, -1, 2]],
  bass: { 0: 'r', 4: 'f', 8: 'f' },
  lead: { type: 'sawtooth', cut: 1500, attack: 0.03, len: 2.2, vol: 0.055 },
  density: 0.55, kick: [0], hat: [4, 8], arp: [0, 4, 8], pad: 0.03,
};

export function buildPirate({ THEME, layout: L }) {
  const barrels = placeSlot(grp(), L.clue1);
  const woodMat = mat(0x9a6b3f);
  const ringMat = mat(0x3d2a1a);
  [[-0.55, 0.1], [0.5, 0.15]].forEach(([bx, bz]) => {
    mesh(barrelGeo(0.55, 1.2), woodMat, bx, 0, bz, barrels);
    [0.2, 0.6, 1.0].forEach((ry) => {
      const ring = mesh(new THREE.TorusGeometry(ry === 0.6 ? 0.55 : 0.5, 0.03, 8, 24), ringMat, bx, ry, bz, barrels);
      ring.rotation.x = Math.PI / 2;
    });
  });
  mesh(barrelGeo(0.5, 1.1), woodMat, 0, 1.2, 0.0, barrels);
  [1.4, 1.8, 2.2].forEach((ry) => {
    const ring = mesh(new THREE.TorusGeometry(ry === 1.8 ? 0.5 : 0.46, 0.03, 8, 24), ringMat, 0, ry, 0, barrels);
    ring.rotation.x = Math.PI / 2;
  });
  register('clue1', barrels, { type: 'clue', sparkleY: 3.0 });

  const chest = placeSlot(grp(), L.clue2);
  mesh(rbox(1.1, 0.5, 0.7, 0.06), mat(0x8b5e3c), 0, 0.25, 0, chest);
  mesh(rbox(1.14, 0.3, 0.74, 0.14), mat(0x9a6b3f), 0, 0.62, 0, chest);
  mesh(rbox(0.14, 0.82, 0.76, 0.03), mat(0xffd75e, { metalness: 0.5, roughness: 0.4 }), -0.35, 0.4, 0, chest);
  mesh(rbox(0.14, 0.82, 0.76, 0.03), mat(0xffd75e, { metalness: 0.5, roughness: 0.4 }), 0.35, 0.4, 0, chest);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e, { metalness: 0.5 }), 0, 0.55, 0.38, chest);
  register('clue2', chest, { type: 'clue', sparkleY: 1.2 });

  const mapTex = canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#f0dcb0';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#d9c28a';
    x.beginPath();
    x.moveTo(30, 120);
    x.quadraticCurveTo(70, 40, 130, 70);
    x.quadraticCurveTo(190, 50, 220, 110);
    x.quadraticCurveTo(160, 160, 80, 150);
    x.closePath();
    x.fill();
    x.strokeStyle = '#7a5a45';
    x.lineWidth = 4;
    x.setLineDash([8, 8]);
    x.beginPath();
    x.moveTo(60, 120);
    x.quadraticCurveTo(110, 80, 150, 110);
    x.quadraticCurveTo(180, 120, 190, 95);
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = '#d63b3b';
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(180, 85);
    x.lineTo(204, 109);
    x.moveTo(204, 85);
    x.lineTo(180, 109);
    x.stroke();
  });
  const map = placeSlot(grp(), L.clue3);
  mesh(rbox(1.6, 1.2, 0.06, 0.03), mat(THEME.frame), 0, 0, 0, map);
  planeWithTexture(1.45, 1.05, mapTex, map, 0, 0, 0.04);
  register('clue3', map, { type: 'clue', sparkleY: 1.0 });

  const bottle = placeSlot(grp(), L.hideA);
  mesh(cyl(0.25, 0.25, 0.7, 16), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 0.35, 0, bottle);
  mesh(cyl(0.09, 0.2, 0.2, 14), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 0.8, 0, bottle);
  mesh(cyl(0.08, 0.08, 0.3, 12), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 1.0, 0, bottle);
  mesh(cyl(0.07, 0.07, 0.12, 10), mat(0xd9a066), 0, 1.2, 0, bottle);
  register('hideA', bottle, { type: 'hide', sparkleY: 1.7 });

  const crates = placeSlot(grp(), L.hideC);
  const crateMat = mat(0xc08a52);
  const plank = mat(0x8a5a2e);
  mesh(rbox(1.0, 1.0, 1.0, 0.05), crateMat, 0, 0.5, 0, crates);
  mesh(rbox(0.7, 0.7, 0.7, 0.05), crateMat, 0.05, 1.35, 0, crates).rotation.y = 0.5;
  [-0.3, 0, 0.3].forEach((px) => mesh(rbox(0.08, 1.02, 1.02, 0.02), plank, px, 0.5, 0, crates));
  register('hideC', crates, { type: 'hide', sparkleY: 2.0 });
}

export const pirateTheme = { ready: true, layout, camera, lighting, music, build: buildPirate };
