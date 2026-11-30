import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, planeWithTexture, register } from '../scene/builders.js';

export function buildKitchen({ THEME }) {
  const fridge = grp(-2.9, 0, -3.1);
  mesh(rbox(1.7, 3.6, 1.6, 0.14), mat(0xbfe6d4), 0, 1.8, 0, fridge);
  mesh(rbox(1.62, 0.05, 0.05, 0.02), mat(0x7fb7a0), 0, 2.45, 0.8, fridge);
  mesh(rbox(0.1, 0.7, 0.12, 0.04), mat(0xf6f1ea), 0.6, 1.5, 0.84, fridge);
  mesh(rbox(0.1, 0.55, 0.12, 0.04), mat(0xf6f1ea), 0.6, 2.9, 0.84, fridge);
  const sticky = mesh(new THREE.PlaneGeometry(0.42, 0.42), mat(0xffe97a), -0.3, 2.75, 0.805, fridge);
  sticky.rotation.z = 0.12;
  mesh(sphere(0.07, 10, 8), mat(0xff6b8a), -0.3, 2.95, 0.83, fridge);
  register('clue1', fridge, { type: 'clue', sparkleY: 4.1 });

  const cheese = grp(-2.5, 1.17, 0.4);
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
  const poster = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.6, 1.2, 0.08, 0.04), mat(THEME.frame), 0, 0, 0, poster);
  planeWithTexture(1.4, 1.05, posterTex, poster, 0, 0, 0.05);
  register('clue3', poster, { type: 'clue', sparkleY: 1.0 });

  const pot = grp(-3.35, 1.17, 2.7);
  mesh(cyl(0.42, 0.38, 0.5, 20), mat(0x8f8aa8, { metalness: 0.3, roughness: 0.5 }), 0, 0.25, 0, pot);
  mesh(cyl(0.44, 0.44, 0.06, 20), mat(0xa9a4c2, { metalness: 0.3, roughness: 0.5 }), 0, 0.53, 0, pot);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e), 0, 0.61, 0, pot);
  register('hideA', pot, { type: 'hide', sparkleY: 1.1 });

  const sack = grp(3.35, 0, -1.7);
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
