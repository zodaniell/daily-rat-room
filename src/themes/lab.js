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
  background: 0x1d2b38,
  hemi: [0xeaffff, 0x3d5a6a, 1.05],
  key: { color: 0xdff6ff, intensity: 1.9, position: [4, 9, 6] },
};

const music = {
  bpm: 122, spb: 16, root: 57, reg: 12, third: 3, swing: 0,
  scale: [0, 3, 5, 7, 10],
  prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]],
  bass: { 0: 'r', 2: 'r', 4: 'r', 6: 'r', 8: 'r', 10: 'r', 12: 'r', 14: 'r' },
  lead: { type: 'square', cut: 1700, attack: 0.005, len: 1.2, vol: 0.06 },
  density: 0.7, kick: [0, 4, 8, 12], hat: [2, 6, 10, 14], arp: [0, 2, 4, 6, 8, 10, 12, 14], pad: 0.025,
};

export function buildLab({ THEME, layout: L }) {
  const screenTex = canvasTexture(256, 160, (x, w, h) => {
    x.fillStyle = '#0d2b24';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#6bffb0';
    x.font = 'bold 20px monospace';
    ['> SYSTEM OK', '> CHEESE: 98%', '> RATS: 5', '> DOOR: LOCKED', '> _'].forEach((t, i) => x.fillText(t, 14, 34 + i * 26));
  });
  const comp = placeSlot(grp(), L.clue1);
  mesh(rbox(1.7, 3.2, 1.2, 0.12), mat(0x9fb4c7, { metalness: 0.2 }), 0, 1.6, 0, comp);
  mesh(rbox(1.3, 0.9, 0.06, 0.04), mat(0x1c2b36), 0, 2.4, 0.6, comp);
  planeWithTexture(1.2, 0.8, screenTex, comp, 0, 2.4, 0.64);
  [-0.4, 0, 0.4].forEach((kx, i) => mesh(sphere(0.1, 12, 10), mat([0xff6b6b, 0xffd75e, 0x6be08a][i]), kx, 1.7, 0.62, comp));
  mesh(rbox(1.2, 0.35, 0.06, 0.03), mat(0x5d7385), 0, 1.15, 0.62, comp);
  mesh(cyl(0.03, 0.03, 0.7, 8), mat(0x5d7385), 0.6, 3.55, 0, comp);
  mesh(sphere(0.09, 10, 8), mat(0xff6b6b, { emissive: 0xff3b3b, emissiveIntensity: 0.6 }), 0.6, 3.95, 0, comp);
  register('clue1', comp, { type: 'clue', sparkleY: 4.3 });

  const beakers = placeSlot(grp(), L.clue2);
  [[-0.4, 0, 0xff8fb4], [0.1, 0.25, 0x7ee0a0], [0.45, -0.1, 0x7fb8ff]].forEach(([bx, bz, col]) => {
    mesh(cyl(0.2, 0.2, 0.55, 16), mat(0xdff6ff, { transparent: true, opacity: 0.45, roughness: 0.2 }), bx, 0.28, bz, beakers);
    mesh(cyl(0.17, 0.17, 0.32, 16), mat(col, { emissive: col, emissiveIntensity: 0.25 }), bx, 0.19, bz, beakers);
  });
  const lab = mesh(rbox(0.35, 0.22, 0.02, 0.01), mat(0xfff7e0), 0.1, 0.3, 0.46, beakers);
  lab.castShadow = false;
  register('clue2', beakers, { type: 'clue', sparkleY: 1.0 });

  const boardTex = canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#2f4a3f';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#f2f2e6';
    x.fillStyle = '#f2f2e6';
    x.lineWidth = 4;
    x.beginPath();
    x.arc(70, 100, 32, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(48, 66, 14, 0, Math.PI * 2);
    x.arc(92, 66, 14, 0, Math.PI * 2);
    x.stroke();
    x.font = 'bold 30px system-ui, sans-serif';
    x.fillText('E = mc²', 130, 60);
    x.fillText('cheese → ?', 120, 120);
    x.beginPath();
    x.moveTo(120, 140);
    x.lineTo(230, 140);
    x.lineTo(216, 128);
    x.moveTo(230, 140);
    x.lineTo(216, 152);
    x.stroke();
  });
  const chalk = placeSlot(grp(), L.clue3);
  mesh(rbox(1.7, 1.25, 0.08, 0.04), mat(THEME.frame), 0, 0, 0, chalk);
  planeWithTexture(1.5, 1.1, boardTex, chalk, 0, 0, 0.05);
  register('clue3', chalk, { type: 'clue', sparkleY: 1.0 });

  const flask = placeSlot(grp(), L.hideA);
  mesh(sphere(0.36, 20, 14), mat(0xd9f7ff, { transparent: true, opacity: 0.4, roughness: 0.15 }), 0, 0.38, 0, flask);
  mesh(sphere(0.3, 20, 14), mat(0x6be08a, { emissive: 0x2fbf63, emissiveIntensity: 0.5 }), 0, 0.3, 0, flask).scale.set(1, 0.7, 1);
  mesh(cyl(0.12, 0.12, 0.4, 14), mat(0xd9f7ff, { transparent: true, opacity: 0.4, roughness: 0.15 }), 0, 0.82, 0, flask);
  [[0.1, 0.62, 0.08], [-0.12, 0.74, -0.05], [0.04, 0.95, 0.02]].forEach(([bx, by, bz]) => mesh(sphere(0.06, 8, 6), mat(0xbaffd0, { emissive: 0x8ff0b0, emissiveIntensity: 0.5 }), bx, by, bz, flask));
  register('hideA', flask, { type: 'hide', sparkleY: 1.5 });

  const cage = placeSlot(grp(), L.hideC);
  const steel = mat(0xb7c3cf, { metalness: 0.5, roughness: 0.4 });
  mesh(rbox(1.1, 0.1, 0.9, 0.03), steel, 0, 0.05, 0, cage);
  mesh(rbox(1.1, 0.1, 0.9, 0.03), steel, 0, 0.95, 0, cage);
  for (let i = 0; i < 6; i++) {
    const cx = -0.5 + i * 0.2;
    mesh(cyl(0.02, 0.02, 0.9, 6), steel, cx, 0.5, 0.4, cage);
    mesh(cyl(0.02, 0.02, 0.9, 6), steel, cx, 0.5, -0.4, cage);
  }
  mesh(cyl(0.3, 0.3, 0.06, 18), mat(0xff9fbc), -0.2, 0.13, 0, cage);
  register('hideC', cage, { type: 'hide', sparkleY: 1.5 });
}

export const labTheme = { ready: true, layout, camera, lighting, music, build: buildLab };
