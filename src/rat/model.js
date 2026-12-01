import * as THREE from 'three';
import { mat, mesh, sphere, cyl, grp } from '../scene/builders.js';

export const FURS = {
  fur_lilac: { color: 0xcdbfe3, belly: 0xf3ecfa },
  fur_snow: { color: 0xf4f1f8, belly: 0xffffff },
  fur_cocoa: { color: 0x9b6b4e, belly: 0xd8b79b },
  fur_peach: { color: 0xffc9a8, belly: 0xfff0e4 },
  fur_midnight: { color: 0x45406b, belly: 0x7b76a3 },
};

export const TAIL_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0.05, -0.15, -0.43),
  new THREE.Vector3(0.45, -0.21, -0.78),
  new THREE.Vector3(0.75, -0.05, -0.83),
  new THREE.Vector3(0.9, 0.25, -0.63),
]);

export const PAW_SPOTS = [[-0.3, 0.55], [0.3, 0.55], [-0.36, -0.42], [0.36, -0.42]];

export function createRatModel() {
  const rat = new THREE.Group();
  const ratParts = { head: null, tail: null, ears: [] };
  const fur = new THREE.MeshStandardMaterial({ color: FURS.fur_lilac.color, roughness: 0.85, metalness: 0 });
  const belly = new THREE.MeshStandardMaterial({ color: FURS.fur_lilac.belly, roughness: 0.85, metalness: 0 });
  const pink = mat(0xffb8cc);
  const dark = mat(0x2b2540);
  const body = mesh(sphere(0.55, 24, 16), fur, 0, 0.55, 0, rat);
  body.scale.set(1, 0.85, 1.3);
  mesh(sphere(0.34), belly, 0, 0.5, 0.18, rat).scale.set(0.9, 0.9, 1);

  const head = grp(0, 0.88, 0.72, rat);
  ratParts.head = head;
  mesh(sphere(0.4, 24, 16), fur, 0, 0, 0, head).scale.set(1, 0.92, 1.1);
  mesh(sphere(0.2), fur, 0, -0.08, 0.34, head).scale.set(1, 0.8, 1.2);
  mesh(sphere(0.075, 12, 10), mat(0xff6f94), 0, -0.02, 0.57, head);
  [-1, 1].forEach((s) => {
    mesh(sphere(0.065, 12, 10), dark, s * 0.17, 0.1, 0.31, head);
    mesh(sphere(0.02, 8, 6), mat(0xffffff), s * 0.15, 0.13, 0.36, head);
    const ear = grp(s * 0.3, 0.36, -0.04, head);
    mesh(sphere(0.25), fur, 0, 0, 0, ear).scale.set(1, 1, 0.35);
    mesh(sphere(0.17), pink, 0, -0.01, 0.06, ear).scale.set(1, 1, 0.3);
    ear.rotation.z = -s * 0.35;
    ratParts.ears.push({ ear, base: -s * 0.35, s });
    for (let i = 0; i < 3; i++) {
      const w = mesh(cyl(0.006, 0.006, 0.5, 4), mat(0x9b91b3), s * 0.38, -0.06 + (i - 1) * 0.06, 0.42, head);
      w.castShadow = false;
      w.rotation.z = Math.PI / 2;
      w.rotation.y = s * (0.35 + (i - 1) * 0.22);
    }
  });

  PAW_SPOTS.forEach(([fx, fz]) => {
    mesh(sphere(0.13, 12, 10), pink, fx, 0.1, fz, rat).scale.set(1, 0.7, 1.3);
  });

  const tail = grp(0, 0.35, -0.62, rat);
  ratParts.tail = tail;
  mesh(new THREE.TubeGeometry(TAIL_CURVE, 24, 0.05, 8), pink, 0, 0, 0, tail);

  return { rat, ratParts, fur, belly, acc: {} };
}
