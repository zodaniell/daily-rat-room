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
  background: 0x2b2640,
  hemi: [0xfff1e0, 0x4a4068, 1.0],
  key: { color: 0xffe2b8, intensity: 2.0, position: [4, 9, 6] },
};

const music = {
  bpm: 112, spb: 16, root: 60, reg: 12, third: 4, swing: 0.2,
  scale: [0, 2, 4, 7, 9],
  prog: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]],
  bass: { 0: 'r', 6: 'f', 8: 'r', 12: 'f' },
  lead: { type: 'triangle', cut: 3400, attack: 0.008, len: 1.6, vol: 0.11 },
  density: 0.62, kick: [0, 8], hat: [2, 6, 10, 14], arp: [0, 3, 6, 9, 12], pad: 0.03,
};

export function buildKitchen({ THEME, layout: L }) {
  const fridge = placeSlot(grp(), L.clue1);
  mesh(rbox(1.7, 3.6, 1.6, 0.14), mat(0xbfe6d4), 0, 1.8, 0, fridge);
  mesh(rbox(1.62, 0.05, 0.05, 0.02), mat(0x7fb7a0), 0, 2.45, 0.8, fridge);
  mesh(rbox(0.1, 0.7, 0.12, 0.04), mat(0xf6f1ea), 0.6, 1.5, 0.84, fridge);
  mesh(rbox(0.1, 0.55, 0.12, 0.04), mat(0xf6f1ea), 0.6, 2.9, 0.84, fridge);
  const sticky = mesh(new THREE.PlaneGeometry(0.42, 0.42), mat(0xffe97a), -0.3, 2.75, 0.805, fridge);
  sticky.rotation.z = 0.12;
  mesh(sphere(0.07, 10, 8), mat(0xff6b8a), -0.3, 2.95, 0.83, fridge);
  register('clue1', fridge, { type: 'clue', sparkleY: 4.1 });

  const cheese = placeSlot(grp(), L.clue2);
  mesh(cyl(0.58, 0.58, 0.46, 28), mat(0xffd75e), 0, 0.23, 0, cheese);
  [[0.2, 0.15], [-0.25, 0.1], [0.05, -0.3], [-0.2, -0.28], [0.34, -0.12]].forEach(([hx, hz]) => {
    mesh(cyl(0.1, 0.1, 0.03, 14), mat(0xe5ae2b), hx, 0.465, hz, cheese);
  });
  mesh(cyl(0.06, 0.06, 0.04, 10), mat(0xe5ae2b), 0.57, 0.3, 0.1, cheese);
  register('clue2', cheese, { type: 'clue', sparkleY: 1.2 });

  const posterTex = canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#fff4e6';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffd75e';
    x.beginPath();
    x.moveTo(30, 150);
    x.lineTo(226, 150);
    x.lineTo(226, 70);
    x.closePath();
    x.fill();
    x.fillStyle = '#e5ae2b';
    [[160, 125, 14], [110, 135, 10], [195, 105, 9]].forEach(([cx, cy, r]) => {
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    });
    x.fillStyle = '#7a5a45';
    x.font = 'bold 30px system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText('MORE CHEESE', w / 2, 44);
  });
  const poster = placeSlot(grp(), L.clue3);
  mesh(rbox(1.6, 1.2, 0.08, 0.04), mat(THEME.frame), 0, 0, 0, poster);
  planeWithTexture(1.4, 1.05, posterTex, poster, 0, 0, 0.05);
  register('clue3', poster, { type: 'clue', sparkleY: 1.0 });

  const pot = placeSlot(grp(), L.hideA);
  mesh(cyl(0.42, 0.38, 0.5, 20), mat(0x8f8aa8, { metalness: 0.3, roughness: 0.5 }), 0, 0.25, 0, pot);
  mesh(cyl(0.44, 0.44, 0.06, 20), mat(0xa9a4c2, { metalness: 0.3, roughness: 0.5 }), 0, 0.53, 0, pot);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e), 0, 0.61, 0, pot);
  register('hideA', pot, { type: 'hide', sparkleY: 1.1 });

  const sack = placeSlot(grp(), L.hideC);
  mesh(sphere(0.55, 20, 14), mat(0xf3e9d6), 0, 0.5, 0, sack).scale.set(1, 0.95, 0.9);
  mesh(cyl(0.16, 0.22, 0.25, 12), mat(0xf3e9d6), 0, 1.08, 0, sack);
  mesh(cyl(0.2, 0.2, 0.07, 12), mat(0xd9a066), 0, 0.98, 0, sack);
  const labelTex = canvasTexture(128, 64, (x, w, h) => {
    x.fillStyle = '#f3e9d6';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#a5784a';
    x.font = 'bold 34px system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText('FLOUR', w / 2, 44);
  });
  planeWithTexture(0.6, 0.3, labelTex, sack, 0, 0.5, 0.5);
  register('hideC', sack, { type: 'hide', sparkleY: 1.7 });
}

export const kitchenTheme = { ready: true, layout, camera, lighting, music, build: buildKitchen };
