import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, planeWithTexture, register, interactables } from './builders.js';
import { placeSlot } from '../themes/contract.js';

const PATTERN_COLORS = [0xff6b6b, 0x6bb6ff, 0x6be08a, 0xffd75e];
const PATTERN_GLYPHS = ['●', '■', '▲', '★'];
const LANTERN_IDLE = 0.32;

export const DOOR_POS = new THREE.Vector3(2.4, 0, -3.86);

export function buildBase({ THEME, scene, layout, custom = null }) {
  DOOR_POS.set(layout.door.position[0], layout.door.position[1], layout.door.position[2]);
  const lightMats = [];
  const lanterns = [];
  if (custom) {
    custom.shell({ THEME, scene, layout });
  } else {
    const floorTex = canvasTexture(256, 256, (x, w) => {
      const n = 8;
      const s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          x.fillStyle = (i + j) % 2 ? THEME.floorA : THEME.floorB;
          x.fillRect(i * s, j * s, s, s);
        }
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    mesh(rbox(8.6, 0.4, 8.6, 0.12), mat(THEME.slab), 0, -0.24, 0, scene);
    mesh(rbox(8.6, 4.6, 0.3, 0.1), mat(THEME.back), 0, 2.3, -4.15, scene);
    mesh(rbox(0.3, 4.6, 8.6, 0.1), mat(THEME.left), -4.15, 2.3, 0, scene);
    mesh(rbox(8.6, 0.25, 0.1, 0.04), mat(THEME.trim), 0, 0.13, -3.98, scene);
    mesh(rbox(0.1, 0.25, 8.6, 0.04), mat(THEME.trim), -3.98, 0.13, 0, scene);

    const exitBack = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 3.45), new THREE.MeshBasicMaterial({ color: 0x7a5a45 }));
    exitBack.position.set(DOOR_POS.x, 1.72, -3.995);
    scene.add(exitBack);
    const exitLight = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.2), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
    exitLight.position.set(DOOR_POS.x, 1.6, -3.985);
    scene.add(exitLight);

  }

  const door = placeSlot(grp(), layout.door);
  const doorPivot = grp(-0.9, 0, 0, door);
  if (custom?.doorPanel) {
    custom.doorPanel({ THEME, doorPivot });
  } else {
    mesh(rbox(1.8, 3.2, 0.1, 0.06), mat(THEME.door[0]), 0.9, 1.6, 0, doorPivot);
    mesh(rbox(1.4, 0.9, 0.04, 0.05), mat(THEME.door[1]), 0.9, 2.3, 0.06, doorPivot);
    mesh(rbox(1.4, 1.3, 0.04, 0.05), mat(THEME.door[1]), 0.9, 0.95, 0.06, doorPivot);
    mesh(sphere(0.1), mat(0xffd75e, { metalness: 0.4, roughness: 0.4 }), 1.55, 1.5, 0.1, doorPivot);
  }
  const lockPanel = grp(custom?.lockX ?? -1.55, 1.7, 0.02, door);
  mesh(rbox(0.62, 0.8, 0.12, 0.05), mat(0x6d6a85), 0, 0, 0, lockPanel);
  mesh(rbox(0.5, 0.2, 0.04, 0.03), mat(0x1c1830), 0, 0.15, 0.07, lockPanel);
  [-0.17, 0, 0.17].forEach((lx) => {
    const m = new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xff3b3b, emissiveIntensity: 0.9 });
    lightMats.push(m);
    mesh(sphere(0.07, 12, 10), m, lx, -0.12, 0.08, lockPanel);
  });
  register('door', door, { type: 'door', sparkleY: 3.8 });
  interactables.get('door').sparkle.position.x = -0.2;

  if (!custom) {
    const table = grp(layout.clue2.position[0], 0, layout.clue2.position[2]);
    mesh(rbox(1.9, 0.14, 1.9, 0.06), mat(THEME.table), 0, 1.1, 0, table);
    [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]].forEach(([lx, lz]) => {
      mesh(cyl(0.08, 0.08, 1.1, 10), mat(THEME.tableLeg), lx, 0.55, lz, table);
    });
    const counter = grp(layout.hideA.position[0], 0, layout.hideA.position[2]);
    mesh(rbox(1.3, 1.1, 1.8, 0.08), mat(THEME.counter), 0, 0.55, 0, counter);
    mesh(rbox(1.36, 0.1, 1.86, 0.04), mat(THEME.counterTop), 0, 1.12, 0, counter);

    const win = grp(-3.95, 2.9, -0.8);
    mesh(rbox(0.12, 1.7, 1.7, 0.05), mat(THEME.trim), 0, 0, 0, win);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ color: 0x2f3a78 }));
    glass.rotation.y = Math.PI / 2;
    glass.position.x = 0.07;
    win.add(glass);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: 0xfff1b8 }));
    moon.rotation.y = Math.PI / 2;
    moon.position.set(0.08, 0.25, 0.2);
    win.add(moon);
    register('window', win, { type: 'flavor' });

    const rug = placeSlot(grp(), layout.hideB);
    mesh(cyl(1.7, 1.7, 0.05, 36), mat(THEME.rug[0]), 0, 0.025, 0, rug);
    mesh(cyl(1.2, 1.2, 0.06, 36), mat(THEME.rug[1]), 0, 0.03, 0, rug);
    register('hideB', rug, { type: 'hide', sparkleY: 0.9 });

  }

  const noteTex = canvasTexture(128, 96, (x, w, h) => {
    x.fillStyle = '#fff7e0';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c9b88a';
    x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(14, 22 + i * 18);
      x.lineTo(w - 14 - (i === 3 ? 40 : 0), 22 + i * 18);
      x.stroke();
    }
  });
  const note = placeSlot(grp(), layout.note);
  const paper = planeWithTexture(0.9, 0.68, noteTex, note, 0, 0, 0);
  paper.rotation.x = -Math.PI / 2;
  paper.rotation.z = 0.4;
  paper.receiveShadow = true;
  register('note', note, { type: 'note', sparkleY: 0.7 });

  const board = placeSlot(grp(), layout.board);
  mesh(rbox(0.14, 0.85, 2.5, 0.05), mat(THEME.frame), 0, 0, 0, board);
  [-0.9, -0.3, 0.3, 0.9].forEach((lz, i) => {
    const m = new THREE.MeshStandardMaterial({ color: PATTERN_COLORS[i], emissive: PATTERN_COLORS[i], emissiveIntensity: LANTERN_IDLE, roughness: 0.5 });
    mesh(sphere(0.22, 20, 14), m, 0.16, 0, lz, board);
    const gtex = canvasTexture(128, 128, (x, w, h) => {
      x.fillStyle = 'rgba(43,37,64,0.85)';
      x.font = 'bold 92px system-ui, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(PATTERN_GLYPHS[i], w / 2, h / 2 + 6);
    });
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: gtex, transparent: true }));
    gp.rotation.y = Math.PI / 2;
    gp.position.set(0.385, 0, lz);
    board.add(gp);
    lanterns.push({ mat: m });
  });
  register('board', board, { type: 'board', sparkleY: 0.9 });
  return { lightMats, lanterns, doorPivot };
}
