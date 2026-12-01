import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, planeWithTexture, register, sceneRef, interactables } from '../scene/builders.js';
import { placeSlot } from './contract.js';

const PINK = 0xff8fb8;
const PINK_LT = 0xffc6dc;
const PINK_DK = 0xf0558f;
const MINT = 0x7fe0c0;
const MINT_LT = 0xbdf3df;
const LEMON = 0xffe066;
const SKY = 0x7cc8ff;
const SKY_DK = 0x45a0e6;
const CHOC = 0x6b3a22;
const CHOC_LT = 0x8f5232;
const CHOC_DK = 0x45230f;
const CREAM = 0xfff3dc;
const RED = 0xff5469;
const ORANGE = 0xffa45c;
const LAV = 0xc8a8ff;
const WHITE = 0xffffff;

const BACK = -4.05;
const WALL_H = 4.4;
const FLOOR_X = 4.6;
const FLOOR_Z0 = -3.9;
const FLOOR_Z1 = 4.0;

const BELT_ANGLE = 0.26;
const BELT_LEN = 6.0;
const BELT_START = [-2.6, -0.7];
const BELT_DIR = [Math.cos(BELT_ANGLE), Math.sin(BELT_ANGLE)];
const BELT_CENTER = [BELT_START[0] + BELT_DIR[0] * BELT_LEN * 0.5, BELT_START[1] + BELT_DIR[1] * BELT_LEN * 0.5];
const BELT_Y = 0.72;

const layout = {
  clue1: { position: [2.0, 0, 2.5], rotation: -0.3 },
  clue2: { position: [0.75, 0, -1.75], rotation: -0.25 },
  clue3: { position: [-0.75, 0, -3.05], rotation: 0 },
  hideA: { position: [3.6, 0, -1.9], rotation: -0.2 },
  hideB: { position: [-3.15, 0, -2.75], rotation: 0.2 },
  hideC: { position: [-2.95, 0, 2.45], rotation: 0.2 },
  note: { position: [-0.5, 1.0, 2.8] },
  board: { position: [-1.9, 2.5, -3.72], rotation: -Math.PI / 2 },
  door: { position: [1.7, 0, -3.86] },
  ratStart: { position: [0.55, 0.05, 1.7], rotation: 0.3 },
  walk: { minX: -3.6, maxX: 3.6, minZ: -3.0, maxZ: 3.2, blocked: [[-3.85,-1.9,-3.35,-2.9],[-1.35,-0.15,-3.35,-2.65],[-3.85,-1.65,-2.85,-2.65],[3.15,3.85,-2.85,-2.65],[-3.85,-1.9,-2.6,-2.15],[-1.1,-0.4,-2.6,-2.4],[2.9,3.85,-2.6,-2.4],[-1.1,1.35,-2.35,-2.15],[2.65,3.85,-2.35,-1.4],[-3.85,-1.65,-2.1,-1.65],[-0.85,1.6,-2.1,-1.9],[-0.85,-0.4,-1.85,-1.65],[-0.1,1.6,-1.85,-1.65],[1.9,2.1,-1.85,-1.65],[-3.85,-2.65,-1.6,-1.4],[-0.1,2.35,-1.6,-1.4],[-2.85,-1.4,-1.35,-1.15],[0.15,3.85,-1.35,-1.15],[-2.85,-0.4,-1.1,-0.9],[0.4,1.1,-1.1,-0.9],[3.15,3.85,-1.1,-0.9],[-3.1,0.35,-0.85,-0.65],[-3.1,1.35,-0.6,-0.4],[-3.1,2.35,-0.35,-0.15],[-2.85,3.35,-0.1,0.1],[-2.35,3.85,0.15,0.35],[-1.35,3.85,0.4,0.6],[-0.35,3.85,0.65,0.85],[0.65,3.85,0.9,1.1],[1.4,3.85,1.15,1.35],[-3.1,-2.65,1.4,1.6],[2.4,3.85,1.4,1.6],[-3.6,-2.4,1.65,1.85],[3.4,3.85,1.65,1.85],[-3.85,-2.15,1.9,2.1],[1.4,2.35,1.9,2.1],[-3.85,-1.9,2.15,2.6],[1.15,2.85,2.15,2.85],[-0.6,0.1,2.4,2.6],[-3.85,-2.15,2.65,3.1],[-1.35,0.35,2.65,3.1],[1.65,2.6,2.9,3.1],[-3.6,-2.4,3.15,3.35],[-1.1,-0.4,3.15,3.35]] },
};

const camera = {
  landscape: { position: [0, 10.9, 10.4], target: [0, 1.0, -0.2], fov: 42 },
  portrait: { position: [0, 20.3, 9.3], target: [0, 1.0, -0.05], fov: 56 },
  fit: { ref: 1.9, min: 1, max: 1.45 },
  orbit: { azLimit: 0.18, dragSpeed: 0.004, sway: 0.015 },
};

const lighting = {
  background: 0xffc9dc,
  hemi: [0xffffff, 0xf0b4d0, 1.35],
  key: { color: 0xfff0d8, intensity: 1.9, position: [-4, 14, 8] },
};

const music = {
  bpm: 104, spb: 16, root: 72, reg: 12, third: 4, swing: 0.06,
  scale: [0, 2, 4, 7, 9],
  prog: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]],
  bass: { 0: 'r', 6: 'f', 8: 'r', 14: 'f' },
  lead: { type: 'sine', cut: 6200, attack: 0.002, len: 1.7, vol: 0.06, partial: 4 },
  density: 0.66, kick: [], hat: [2, 6, 10, 14], arp: [3, 5, 9, 11, 13], pad: 0.016,
};

const ambient = { candies: [], beltTex: null, beltSpeed: 0.4, paddle: null, gumballs: null, lollies: [], sparkles: [], gumBubbles: [], vatBubbles: [], drift: null };

function resetAmbient() {
  Object.assign(ambient, { candies: [], beltTex: null, paddle: null, gumballs: null, lollies: [], sparkles: [], gumBubbles: [], vatBubbles: [], drift: null });
}

const scene = () => sceneRef.scene;
const B = (p, w, h, d, c, x, y, z, r = 0.06, o = {}) => mesh(rbox(w, h, d, r), mat(c, { roughness: 0.55, ...o }), x, y, z, p);
const C = (p, rt, rb, h, c, x, y, z, seg = 18, o = {}) => mesh(cyl(rt, rb, h, seg), mat(c, { roughness: 0.55, ...o }), x, y, z, p);
const S = (p, r, c, x, y, z, o = {}) => mesh(sphere(r, 16, 12), mat(c, { roughness: 0.5, ...o }), x, y, z, p);
const ghost = (o) => {
  o.raycast = () => {};
  return o;
};

function rnd(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function repeat(tex, rx, ry) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

const tmpO = new THREE.Object3D();
const newBag = () => ({ p: [], n: [], c: [], i: [], base: 0 });
function put(bag, geo, color, x = 0, y = 0, z = 0, o = {}) {
  tmpO.position.set(x, y, z);
  tmpO.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  tmpO.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  tmpO.updateMatrix();
  const g = geo.clone();
  g.applyMatrix4(tmpO.matrix);
  const pa = g.attributes.position;
  const na = g.attributes.normal;
  const col = new THREE.Color(color);
  for (let k = 0; k < pa.count; k++) {
    bag.p.push(pa.getX(k), pa.getY(k), pa.getZ(k));
    bag.n.push(na.getX(k), na.getY(k), na.getZ(k));
    bag.c.push(col.r, col.g, col.b);
  }
  if (g.index) for (let k = 0; k < g.index.count; k++) bag.i.push(g.index.getX(k) + bag.base);
  else for (let k = 0; k < pa.count; k++) bag.i.push(k + bag.base);
  bag.base += pa.count;
  g.dispose();
}
function bagGeo(bag) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(bag.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(bag.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(bag.c, 3));
  g.setIndex(bag.i);
  return g;
}
const vcMat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, ...o });
const bagMesh = (bag, parent, x = 0, y = 0, z = 0, o = {}) => {
  const m = new THREE.Mesh(bagGeo(bag), vcMat(o));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

const SPH = new THREE.SphereGeometry(1, 16, 12);
const SPH_S = new THREE.SphereGeometry(1, 8, 6);
const STICK = new THREE.CylinderGeometry(1, 1, 1, 6);
const CONE = new THREE.ConeGeometry(1, 1, 8);

function swirlTexture(a, b, turns = 3) {
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = b;
    x.fillRect(0, 0, w, h);
    x.translate(w / 2, h / 2);
    x.strokeStyle = a;
    x.lineWidth = 15;
    x.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      x.beginPath();
      for (let i = 0; i <= 260; i++) {
        const t = i / 260;
        const ang = t * turns * Math.PI * 2 + k * Math.PI;
        const r = t * (w / 2 - 10);
        if (i) x.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else x.moveTo(0, 0);
      }
      x.stroke();
    }
    x.lineWidth = 10;
    x.strokeStyle = '#ffffff';
    x.beginPath();
    x.arc(0, 0, w / 2 - 5, 0, Math.PI * 2);
    x.stroke();
  });
}

function stripeTexture(a, b, w = 64, h = 256) {
  return canvasTexture(w, h, (x) => {
    x.fillStyle = b;
    x.fillRect(0, 0, w, h);
    x.fillStyle = a;
    const p = 64;
    for (let y = -p; y <= h + p; y += p) {
      x.beginPath();
      x.moveTo(0, y + p);
      x.lineTo(w, y);
      x.lineTo(w, y + p / 2);
      x.lineTo(0, y + p * 1.5);
      x.closePath();
      x.fill();
    }
  });
}

function floorTexture() {
  return canvasTexture(512, 512, (x, w, h) => {
    const n = 8;
    const s = w / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        x.fillStyle = (i + j) % 2 ? '#fff3dc' : '#ffe6ee';
        x.fillRect(i * s, j * s, s, s);
      }
    x.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if ((i + j) % 2) continue;
        x.beginPath();
        x.moveTo(i * s + s / 2, j * s + 10);
        x.lineTo(i * s + s - 10, j * s + s / 2);
        x.lineTo(i * s + s / 2, j * s + s - 10);
        x.lineTo(i * s + 10, j * s + s / 2);
        x.closePath();
        x.fill();
      }
    x.strokeStyle = 'rgba(240,160,190,0.35)';
    x.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      x.beginPath();
      x.moveTo(i * s, 0);
      x.lineTo(i * s, h);
      x.stroke();
      x.beginPath();
      x.moveTo(0, i * s);
      x.lineTo(w, i * s);
      x.stroke();
    }
  });
}

function wallTexture() {
  return canvasTexture(256, 256, (x, w, h) => {
    const n = 4;
    for (let i = 0; i < n; i++) {
      x.fillStyle = i % 2 ? '#ffc6dc' : '#ffa6c8';
      x.fillRect((i * w) / n, 0, w / n, h);
    }
    x.fillStyle = 'rgba(255,255,255,0.75)';
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        x.beginPath();
        x.arc(c * 64 + 32 + (r % 2) * 0, r * 64 + 32, 7, 0, Math.PI * 2);
        x.fill();
      }
  });
}

function beltTexture() {
  return canvasTexture(256, 128, (x, w, h) => {
    x.fillStyle = '#5a2f1a';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#7d4528';
    x.lineWidth = 14;
    x.lineJoin = 'round';
    for (let i = -1; i < 5; i++) {
      x.beginPath();
      x.moveTo(i * 64, 0);
      x.lineTo(i * 64 + 40, h / 2);
      x.lineTo(i * 64, h);
      x.stroke();
    }
    x.fillStyle = 'rgba(255,224,102,0.7)';
    x.fillRect(0, 0, w, 8);
    x.fillRect(0, h - 8, w, 8);
  });
}

function labelTexture(w, h, draw) {
  return canvasTexture(w, h, draw);
}

function wrapperSignTexture() {
  return labelTexture(512, 128, (x, w, h) => {
    x.fillStyle = '#ff8fb8';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffe066';
    x.fillRect(0, 12, w, 10);
    x.fillRect(0, h - 22, w, 10);
    x.fillStyle = '#ffd1e3';
    for (let i = 0; i < 14; i++) {
      x.beginPath();
      x.moveTo(i * 38 - 6, 0);
      x.lineTo(i * 38 + 13, 8);
      x.lineTo(i * 38 + 32, 0);
      x.fill();
    }
    x.fillStyle = '#4a2410';
    x.font = 'bold 66px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('SWEET EXIT', w / 2, h / 2);
  });
}

function cardTexture() {
  return labelTexture(256, 320, (x, w, h) => {
    x.fillStyle = '#fffaf0';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#ff5469';
    x.fillRect(0, 0, w, 58);
    x.fillStyle = '#ffffff';
    x.font = 'bold 34px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('RECIPE', w / 2, 31);
    x.strokeStyle = '#d9b9a0';
    x.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      x.moveTo(26, 96 + i * 30);
      x.lineTo(w - 26 - (i % 2) * 50, 96 + i * 30);
      x.stroke();
    }
    x.fillStyle = '#ff8fb8';
    x.beginPath();
    x.arc(w - 52, h - 52, 24, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#7fe0c0';
    x.beginPath();
    x.arc(w - 52, h - 52, 11, 0, Math.PI * 2);
    x.fill();
  });
}

function jarLabelTexture() {
  return labelTexture(256, 128, (x, w, h) => {
    x.fillStyle = '#fff3dc';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ff5469';
    x.lineWidth = 8;
    x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#6b3a22';
    x.font = 'bold 44px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('JELLY', w / 2, 44);
    x.fillText('BEANS', w / 2, 90);
  });
}

function boxFrontTexture(label) {
  return labelTexture(256, 128, (x, w, h) => {
    x.fillStyle = '#45a0e6';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffe066';
    x.font = 'bold 40px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(label, w / 2, h / 2);
  });
}

function candyGeo(kind, c1, c2) {
  const b = newBag();
  if (kind === 0) {
    put(b, SPH, c1, 0, 0.21, 0, { sx: 0.3, sy: 0.2, sz: 0.2 });
    put(b, SPH, c2, 0, 0.21, 0, { sx: 0.07, sy: 0.205, sz: 0.205 });
    put(b, CONE, c2, 0.4, 0.21, 0, { rz: -Math.PI / 2, sx: 0.16, sy: 0.26, sz: 0.16 });
    put(b, CONE, c2, -0.4, 0.21, 0, { rz: Math.PI / 2, sx: 0.16, sy: 0.26, sz: 0.16 });
  } else if (kind === 1) {
    put(b, SPH, c1, 0, 0.17, 0, { sx: 0.26, sy: 0.22, sz: 0.26 });
    put(b, STICK, c1, 0, 0.06, 0, { sx: 0.26, sy: 0.12, sz: 0.26 });
    [[0.1, 0.3, 0.08], [-0.1, 0.28, -0.1], [0.0, 0.36, -0.02], [0.16, 0.2, -0.12]].forEach(([sx, sy, sz]) => put(b, SPH_S, c2, sx, sy, sz, { sx: 0.035, sy: 0.035, sz: 0.035 }));
  } else if (kind === 2) {
    put(b, STICK, c1, 0, 0.1, 0, { sx: 0.27, sy: 0.12, sz: 0.27 });
    put(b, STICK, c2, 0, 0.105, 0, { sx: 0.16, sy: 0.125, sz: 0.16 });
    put(b, STICK, CREAM, -0.52, 0.07, 0, { rz: Math.PI / 2, sx: 0.025, sy: 0.5, sz: 0.025 });
  } else if (kind === 3) {
    put(b, rbox(0.34, 0.3, 0.34, 0.07), c1, 0, 0.17, 0, {});
    put(b, rbox(0.36, 0.06, 0.36, 0.03), c2, 0, 0.24, 0, {});
  } else {
    put(b, new THREE.TorusGeometry(0.19, 0.09, 8, 14), c1, 0, 0.1, 0, { rx: Math.PI / 2 });
    put(b, new THREE.TorusGeometry(0.19, 0.085, 8, 14), c2, 0, 0.14, 0, { rx: Math.PI / 2, sz: 0.85 });
  }
  return bagGeo(b);
}

function buildShell({ scene: s, layout: L }) {
  const tray = grp(0, 0, 0, s);
  mesh(rbox(10.9, 0.64, 9.3, 0.26), mat(CHOC, { roughness: 0.6 }), 0, -0.32, -0.02, tray);
  mesh(rbox(10.7, 0.12, 9.1, 0.05), mat(CHOC_LT, { roughness: 0.6 }), 0, -0.12, -0.02, tray).castShadow = false;
  const floorW = FLOOR_X * 2;
  const floorD = FLOOR_Z1 - FLOOR_Z0;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorD), new THREE.MeshStandardMaterial({ map: repeat(floorTexture(), 1.15, 0.9), roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.006, (FLOOR_Z0 + FLOOR_Z1) / 2);
  floor.receiveShadow = true;
  s.add(floor);

  const wallTex = repeat(wallTexture(), 4.6, 2.2);
  mesh(rbox(10.6, WALL_H, 0.34, 0.1), mat(PINK), 0, WALL_H / 2, BACK - 0.02, tray);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10.3, WALL_H - 0.5), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.7 }));
  wall.position.set(0, WALL_H / 2 + 0.05, BACK + 0.16);
  wall.receiveShadow = true;
  s.add(wall);
  B(tray, 10.4, 0.34, 0.24, MINT, 0, 0.17, BACK + 0.2, 0.08);
  B(tray, 10.4, 0.16, 0.26, CREAM, 0, 0.5, BACK + 0.2, 0.06);

  const fr = newBag();
  const scallop = new THREE.SphereGeometry(0.3, 12, 8);
  for (let x = -5.0; x <= 5.01; x += 0.55) put(fr, scallop, CREAM, x, WALL_H + 0.04, BACK, { sy: 0.75, sz: 1.0 });
  for (let x = -5.0; x <= 5.01; x += 0.55) put(fr, scallop, CREAM, x, 0.82, FLOOR_Z1 + 0.15, { sy: 0.7, sz: 0.8 });
  for (let z = FLOOR_Z0; z <= FLOOR_Z1 + 0.1; z += 0.55) {
    put(fr, scallop, CREAM, -FLOOR_X - 0.2, 0.82, z, { sy: 0.7, sx: 0.8 });
    put(fr, scallop, CREAM, FLOOR_X + 0.2, 0.82, z, { sy: 0.7, sx: 0.8 });
  }
  bagMesh(fr, tray, 0, 0, 0, { roughness: 0.45 });

  [[-1, 0], [1, 0]].forEach(([sd]) => B(tray, 0.34, 0.66, floorD + 0.15, PINK, sd * (FLOOR_X + 0.2), 0.33, (FLOOR_Z0 + FLOOR_Z1) / 2 - 0.03, 0.12));
  B(tray, floorW + 0.75, 0.66, 0.34, PINK, 0, 0.33, FLOOR_Z1 + 0.15, 0.12);
  B(tray, floorW + 0.75, 0.12, 0.38, PINK_DK, 0, 0.62, FLOOR_Z1 + 0.15, 0.05);

  const sp = newBag();
  const r = rnd(7);
  const sprCols = [PINK_DK, MINT, LEMON, SKY, LAV, ORANGE, WHITE];
  for (let i = 0; i < 160; i++) {
    const x = (r() - 0.5) * (floorW - 0.5);
    const z = FLOOR_Z0 + 0.3 + r() * (floorD - 0.6);
    put(sp, STICK, sprCols[i % sprCols.length], x, 0.03, z, { ry: r() * 6.28, sx: 0.028, sy: 0.17, sz: 0.028, rz: Math.PI / 2 });
  }
  const spm = bagMesh(sp, s, 0, 0, 0, { roughness: 0.4 });
  spm.castShadow = false;
  ghost(spm);

  const [dx] = L.door.position;
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 3.4), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
  doorway.position.set(dx, 1.7, BACK + 0.18);
  s.add(doorway);
  B(s, 0.26, 3.5, 0.3, CHOC_DK, dx - 1.07, 1.75, BACK + 0.38, 0.08);
  B(s, 0.26, 3.5, 0.3, CHOC_DK, dx + 1.07, 1.75, BACK + 0.38, 0.08);
  B(s, 2.4, 0.3, 0.3, CHOC_DK, dx, 3.5, BACK + 0.38, 0.08);
  const signTex = wrapperSignTexture();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.675), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(dx, 3.96, BACK + 0.55);
  s.add(sign);
  B(s, 2.8, 0.78, 0.08, LEMON, dx, 3.96, BACK + 0.47, 0.06);

  const glow = new THREE.PointLight(0xfff0b8, 5, 7, 1.5);
  glow.position.set(dx, 2.0, BACK + 1.6);
  s.add(glow);
  const warm = new THREE.PointLight(0xffd0e6, 6, 12, 1.4);
  warm.position.set(0, 6, 1);
  s.add(warm);
}

function buildDoorPanel({ doorPivot }) {
  const cx = 0.9;
  B(doorPivot, 1.8, 3.2, 0.2, CHOC, cx, 1.6, 0, 0.08, { roughness: 0.4 });
  [1.2, 1.95, 2.7].forEach((y) => {
    [-0.42, 0.42].forEach((dx) => B(doorPivot, 0.7, 0.62, 0.1, CHOC_LT, cx + dx, y, 0.13, 0.07, { roughness: 0.35 }));
  });
  B(doorPivot, 1.86, 0.78, 0.26, PINK, cx, 0.4, 0.02, 0.07);
  B(doorPivot, 1.86, 0.14, 0.28, LEMON, cx, 0.62, 0.02, 0.05);
  B(doorPivot, 1.86, 0.1, 0.28, LEMON, cx, 0.18, 0.02, 0.04);
  for (let i = 0; i < 7; i++) {
    const t = mesh(new THREE.ConeGeometry(0.13, 0.18, 4), mat(PINK), cx - 0.78 + i * 0.26, 0.86, 0.02, doorPivot);
    t.castShadow = false;
  }
  S(doorPivot, 0.11, LEMON, cx + 0.62, 1.5, 0.3, { metalness: 0.2 });
}

function buildColumns() {
  const sets = [
    [SKY_DK, WHITE, MINT_LT, SKY],
    [MINT, WHITE, LEMON, ORANGE],
    [ORANGE, WHITE, SKY, SKY_DK],
  ];
  const spots = [[-4.4, 0.55, 0], [4.2, 3.1, 1], [4.4, -3.55, 2]];
  const ids = ['lollipop', 'lollipop1', 'lollipop2'];
  spots.forEach(([x, z], i) => {
    const [a, b, h1, h2] = sets[i];
    const g = grp(x, 0, z, scene());
    const stripes = repeat(stripeTexture(hex(a), hex(b)), 1, 2.4);
    const shaft = new THREE.Mesh(cyl(0.26, 0.26, 3.6, 20), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.35 }));
    shaft.position.y = 1.9;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);
    C(g, 0.55, 0.62, 0.22, CREAM, 0, 0.11, 0, 18);
    C(g, 0.4, 0.48, 0.16, PINK_DK, 0, 0.3, 0, 18);
    C(g, 0.4, 0.3, 0.2, CREAM, 0, 3.62, 0, 18);
    const head = grp(0, 4.25, 0.12, g);
    head.rotation.x = -0.8;
    const spinner = grp(0, 0, 0, head);
    const swirl = swirlTexture(hex(h1), hex(h2));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.8, 36), new THREE.MeshStandardMaterial({ map: swirl, roughness: 0.3 }));
    disc.position.z = 0.1;
    disc.castShadow = true;
    spinner.add(disc);
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.8, 36), new THREE.MeshStandardMaterial({ map: swirl, roughness: 0.3 }));
    back.rotation.y = Math.PI;
    back.position.z = -0.1;
    spinner.add(back);
    C(spinner, 0.8, 0.8, 0.2, WHITE, 0, 0, 0, 36).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(0.8, 0.1, 10, 40), mat(WHITE, { roughness: 0.3 }), 0, 0, 0, head);
    const bow = grp(0, -0.86, 0.1, head);
    [-1, 1].forEach((sd) => {
      const w = mesh(new THREE.ConeGeometry(0.2, 0.42, 4), mat(PINK_DK), sd * 0.24, 0, 0, bow);
      w.rotation.z = sd * Math.PI / 2;
    });
    S(bow, 0.1, LEMON, 0, 0, 0);
    if (i === 2) {
      const arm = mesh(cyl(0.09, 0.09, 0.5, 8), mat(CREAM), 0, 4.25, -0.4, g);
      arm.rotation.x = Math.PI / 2;
      B(g, 0.5, 0.4, 0.12, CREAM, 0, 4.25, -0.7, 0.05);
    }
    ambient.lollies.push({ head, spinner, phase: i * 1.7 });
    register(ids[i], g, { type: 'flavour' });
  });
}

function starGeo() {
  const b = newBag();
  const oct = new THREE.OctahedronGeometry(1, 0);
  put(b, oct, WHITE, 0, 0, 0, { sx: 0.2, sy: 0.04, sz: 0.2 });
  put(b, oct, WHITE, 0, 0, 0, { sx: 0.04, sy: 0.2, sz: 0.2 });
  put(b, oct, WHITE, 0, 0, 0, { sx: 0.2, sy: 0.2, sz: 0.04 });
  return bagGeo(b);
}

function buildBackdrop() {
  const sc = scene();
  sc.background = canvasTexture(8, 256, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#9fdcff');
    gr.addColorStop(0.42, '#ffd0e8');
    gr.addColorStop(1, '#fff1d4');
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
  });
  const drift = grp(0, 0, 0, sc);
  const r = rnd(97);
  const cols = [PINK_DK, MINT, LEMON, SKY, LAV, ORANGE, WHITE, RED];
  const items = newBag();
  const clouds = newBag();
  const taken = [];
  const place = (minY, maxY, band, minGap = 2.4) => {
    for (let t = 0; t < 80; t++) {
      const x = (r() * 2 - 1) * (band === 0 ? 13 : 16);
      const z = band === 0 ? -19 + r() * 11 : band === 1 ? 6.6 + r() * 6.4 : -8 + r() * 14;
      if (Math.abs(x) < 7.8 && z > -6.8 && z < 6.4) continue;
      if (taken.some(([px, pz]) => Math.hypot(px - x, pz - z) < minGap)) continue;
      taken.push([x, z]);
      return [x, minY + r() * (maxY - minY), z];
    }
    return [12, minY, 8];
  };
  for (let i = 0; i < 100; i++) {
    const [x, y, z] = place(-6, -2.4, i % 3);
    const c = cols[i % cols.length];
    const sc2 = 0.9 + r() * 1.2;
    const k = i % 4;
    if (k === 0) put(items, STICK, c, x, y, z, { ry: r() * 6.28, rz: Math.PI / 2, rx: r() * 3, sx: 0.07 * sc2, sy: 0.55 * sc2, sz: 0.07 * sc2 });
    else if (k === 1) put(items, SPH, c, x, y, z, { sx: 0.32 * sc2, sy: 0.32 * sc2, sz: 0.32 * sc2 });
    else if (k === 2) put(items, candyGeo(i % 5, c, WHITE), c, x, y, z, { ry: r() * 6.28, sx: 1.4 * sc2, sy: 1.4 * sc2, sz: 1.4 * sc2 });
    else put(items, new THREE.TorusGeometry(0.34, 0.14, 8, 16), c, x, y, z, { rx: r() * 3, ry: r() * 3, sx: sc2 * 0.75, sy: sc2 * 0.75, sz: sc2 * 0.75 });
  }
  const dm = bagMesh(items, drift, 0, 0, 0, { roughness: 0.4 });
  dm.castShadow = false;
  dm.receiveShadow = false;
  ghost(dm);
  for (let i = 0; i < 12; i++) {
    const [cx, cy, cz] = place(-13, -9, i % 3, 0);
    const puffs = 4 + Math.floor(r() * 3);
    for (let k = 0; k < puffs; k++) {
      const rr = 1.5 + r() * 1.5;
      put(clouds, SPH, 0xffffff, cx + (k - puffs / 2) * 1.5, cy + (r() - 0.5) * 0.6, cz + (r() - 0.5) * 1.2, { sx: rr, sy: rr * 0.6, sz: rr });
    }
  }
  const cm = bagMesh(clouds, drift, 0, 0, 0, { roughness: 1, emissive: 0xffe8f4, emissiveIntensity: 0.35 });
  cm.castShadow = false;
  cm.receiveShadow = false;
  ghost(cm);
  ambient.drift = drift;
}

let starShared = null;
const starGeoShared = () => (starShared ??= starGeo());

function buildBelt() {
  const g = grp(BELT_CENTER[0], 0, BELT_CENTER[1], scene());
  g.rotation.y = -BELT_ANGLE;
  const L = BELT_LEN;
  B(g, L + 0.5, 0.46, 1.6, SKY, 0, 0.44, 0, 0.16);
  B(g, L + 0.2, 0.14, 1.66, SKY_DK, 0, 0.3, 0, 0.06);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => B(g, 0.36, 0.3, 0.36, CHOC, sx * (L / 2 - 0.5), 0.12, sz * 0.62, 0.1));
  [-1, 1].forEach((sd) => {
    B(g, L + 0.1, 0.2, 0.17, LEMON, 0, BELT_Y + 0.08, sd * 0.76, 0.07);
    [-2.7, -0.9, 0.9, 2.7].forEach((px) => B(g, 0.2, 0.34, 0.2, PINK, px, BELT_Y + 0.0, sd * 0.76, 0.07));
  });
  [-1, 1].forEach((sd) => {
    const roller = mesh(cyl(0.4, 0.4, 1.3, 20), mat(PINK_DK, { roughness: 0.45 }), sd * (L / 2 + 0.02), BELT_Y - 0.2, 0, g);
    roller.rotation.x = Math.PI / 2;
    S(g, 0.12, LEMON, sd * (L / 2 + 0.02), BELT_Y - 0.2, 0.7);
  });
  const tex = repeat(beltTexture(), L / 1.6, 1);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = BELT_Y + 0.005;
  top.receiveShadow = true;
  g.add(top);
  ambient.beltTex = tex;
  const kinds = [0, 1, 2, 3, 4, 0, 2, 1, 4, 3, 0, 1];
  const pal = [[PINK_DK, WHITE], [MINT, LEMON], [LEMON, PINK_DK], [SKY, WHITE], [ORANGE, CREAM], [LAV, PINK_LT]];
  const r = rnd(31);
  kinds.forEach((k, i) => {
    const [c1, c2] = pal[(i * 5) % pal.length];
    const m = new THREE.Mesh(candyGeo(k, c1, c2), vcMat({ roughness: 0.35 }));
    m.castShadow = true;
    m.position.set(0, BELT_Y + 0.01, (r() - 0.5) * 0.5);
    m.rotation.y = r() * 6.28;
    g.add(m);
    ambient.candies.push({ mesh: m, u: i / kinds.length, z: m.position.z, spin: (r() - 0.5) * 0.4 });
    if (i % 2 === 0) {
      const star = new THREE.Mesh(starGeoShared(), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      star.raycast = () => {};
      g.add(star);
      ambient.sparkles.push({ star, c: ambient.candies[ambient.candies.length - 1], phase: i * 0.9 });
    }
  });
  const crate = grp(L / 2 + 0.82, 0, 0, g);
  B(crate, 1.5, 0.8, 1.7, SKY_DK, 0, 0.4, 0, 0.12);
  B(crate, 1.18, 0.1, 1.38, CHOC_DK, 0, 0.8, 0, 0.04);
  const heap = newBag();
  for (let i = 0; i < 20; i++) {
    const a = r() * 6.28;
    const rr = Math.sqrt(r()) * 0.5;
    put(heap, SPH, [PINK_DK, MINT, LEMON, SKY, LAV, ORANGE][i % 6], Math.cos(a) * rr, 0.84 + r() * 0.1, Math.sin(a) * rr * 1.1, { sx: 0.18, sy: 0.15, sz: 0.18 });
  }
  bagMesh(heap, crate, 0, 0, 0, { roughness: 0.3 });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), new THREE.MeshBasicMaterial({ map: boxFrontTexture('YUM') }));
  lab.position.set(0.0, 0.42, 0.865);
  crate.add(lab);
  register('belt', g, { type: 'flavour' });
}

function buildVat(L) {
  const g = placeSlot(grp(), L.hideB);
  g.scale.setScalar(1.18);
  [[-0.7, -0.5], [0.7, -0.5], [0, 0.78]].forEach(([lx, lz]) => C(g, 0.15, 0.2, 0.5, CHOC, lx, 0.25, lz, 10));
  C(g, 1.05, 1.0, 1.35, MINT, 0, 1.12, 0, 28, { roughness: 0.35 });
  const band = mesh(new THREE.TorusGeometry(1.03, 0.1, 10, 36), mat(LEMON, { roughness: 0.4 }), 0, 0.72, 0, g);
  band.rotation.x = Math.PI / 2;
  const band2 = mesh(new THREE.TorusGeometry(1.07, 0.12, 10, 36), mat(SKY, { roughness: 0.4 }), 0, 1.78, 0, g);
  band2.rotation.x = Math.PI / 2;
  C(g, 0.86, 0.86, 0.1, PINK_LT, 0, 1.78, 0, 28, { roughness: 0.3 });
  const batter = mesh(sphere(0.9, 20, 8), mat(PINK, { roughness: 0.25 }), 0, 1.78, 0, g);
  batter.scale.y = 0.2;
  const dust = newBag();
  const r = rnd(5);
  const cols = [WHITE, LEMON, SKY, MINT, LAV, ORANGE];
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.28;
    const rr = Math.sqrt(r()) * 0.82;
    put(dust, STICK, cols[i % cols.length], Math.cos(a) * rr, 1.97 + r() * 0.02, Math.sin(a) * rr, { ry: r() * 6.28, rz: Math.PI / 2, sx: 0.03, sy: 0.17, sz: 0.03 });
  }
  for (let i = 0; i < 40; i++) {
    const a = r() * 6.28;
    put(dust, STICK, cols[(i + 2) % cols.length], Math.cos(a) * 1.04, 0.95 + r() * 0.7, Math.sin(a) * 1.04, { ry: -a, rz: Math.PI / 2, sx: 0.03, sy: 0.16, sz: 0.03, rx: 0.2 });
  }
  bagMesh(dust, g, 0, 0, 0, { roughness: 0.35 });
  const bm = new THREE.MeshStandardMaterial({ color: PINK_LT, roughness: 0.2 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    const rr = 0.25 + (i % 3) * 0.2;
    const m = mesh(sphere(0.12, 10, 8), bm, Math.cos(a) * rr, 1.98, Math.sin(a) * rr, g);
    m.castShadow = false;
    m.raycast = () => {};
    ambient.vatBubbles.push({ m, ph: i * 0.19, sp: 0.28 + (i % 3) * 0.06 });
  }
  const paddle = grp(0, 1.98, 0, g);
  C(paddle, 0.06, 0.06, 1.3, CREAM, 0, 0.55, 0, 8);
  B(paddle, 0.9, 0.12, 0.2, LEMON, 0, 0, 0, 0.05);
  S(paddle, 0.14, PINK_DK, 0, 1.2, 0);
  ambient.paddle = paddle;
  const gauge = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 20), mat(CREAM), 0, 1.3, 0.98, g);
  gauge.rotation.x = Math.PI / 2;
  B(g, 0.06, 0.28, 0.04, RED, 0, 1.34, 1.05, 0.02).rotation.z = -0.6;
  const spout = mesh(cyl(0.2, 0.2, 0.7, 12), mat(LEMON), 0.75, 0.62, 0.78, g);
  spout.rotation.z = -0.5;
  spout.rotation.x = 0.6;
  register('hideB', g, { type: 'hide', sparkleY: 3.0 });
}

function buildPipe() {
  const pts = [[-3.95, 2.1, -3.2], [-3.95, 3.5, -3.4], [-3.6, 4.08, -3.75], [-2.6, 4.12, -3.85], [-1.3, 4.12, -3.85], [-0.2, 4.1, -3.9]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts);
  const tex = repeat(stripeTexture(hex(RED), hex(WHITE), 256, 64), 3, 1);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.19, 12, false), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }));
  tube.castShadow = true;
  const g = grp(0, 0, 0, scene());
  g.add(tube);
  [0.04, 0.4, 0.75].forEach((t) => {
    const p = curve.getPoint(t);
    const ring = mesh(new THREE.TorusGeometry(0.26, 0.07, 8, 16), mat(LEMON), p.x, p.y, p.z, g);
    const tn = curve.getTangent(t);
    ring.lookAt(p.clone().add(tn));
  });
  register('pipe', g, { type: 'flavour' });
}

function buildGumball(L) {
  const g = placeSlot(grp(), L.hideA);
  g.scale.setScalar(1.1);
  C(g, 0.95, 1.0, 0.22, CHOC, 0, 0.11, 0, 24);
  C(g, 0.8, 0.88, 1.2, PINK_DK, 0, 0.8, 0, 24, { roughness: 0.3 });
  const neck = mesh(new THREE.TorusGeometry(0.78, 0.1, 10, 28), mat(LEMON, { roughness: 0.3 }), 0, 1.42, 0, g);
  neck.rotation.x = Math.PI / 2;
  B(g, 0.62, 0.62, 0.16, LEMON, 0, 0.9, 0.84, 0.07);
  const slot = B(g, 0.08, 0.3, 0.05, CHOC_DK, 0, 1.0, 0.94, 0.02);
  slot.castShadow = false;
  const knob = mesh(cyl(0.16, 0.16, 0.14, 14), mat(RED), 0, 0.78, 0.96, g);
  knob.rotation.x = Math.PI / 2;
  B(g, 0.2, 0.05, 0.05, WHITE, 0, 0.78, 1.04, 0.02);
  B(g, 0.6, 0.4, 0.14, MINT, 0, 0.36, 0.84, 0.08);
  B(g, 0.46, 0.26, 0.05, CHOC_DK, 0, 0.36, 0.93, 0.04);
  const gb = newBag();
  const r = rnd(11);
  const cols = [PINK_DK, MINT, LEMON, SKY, LAV, ORANGE, WHITE, RED];
  const cy = 2.32;
  const R = 0.98;
  let tries = 0;
  const placed = [];
  while (placed.length < 58 && tries < 900) {
    tries++;
    const x = (r() * 2 - 1) * 0.8;
    const y = cy - 0.8 + r() * 0.95;
    const z = (r() * 2 - 1) * 0.8;
    if (Math.hypot(x, y - cy, z) > R - 0.2) continue;
    if (placed.some(([px, py, pz]) => Math.hypot(px - x, py - y, pz - z) < 0.3)) continue;
    placed.push([x, y, z]);
  }
  placed.forEach(([x, y, z], i) => put(gb, SPH, cols[i % cols.length], x, y, z, { sx: 0.17, sy: 0.17, sz: 0.17 }));
  const balls = bagMesh(gb, g, 0, 0, 0, { roughness: 0.2, metalness: 0.05 });
  ambient.gumballs = balls;
  const glass = mesh(sphere(R, 28, 20), new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false }), 0, cy, 0, g);
  glass.castShadow = false;
  const bubMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
  for (let i = 0; i < 7; i++) {
    const m = mesh(sphere(0.07 + (i % 3) * 0.02, 8, 6), bubMat, 0, cy, 0.5, g);
    m.castShadow = false;
    m.raycast = () => {};
    ambient.gumBubbles.push({ m, cy, ph: i / 7, x: (i % 3 - 1) * 0.28, z: 0.42 + (i % 2) * 0.12, sp: 0.3 + (i % 4) * 0.05 });
  }
  const hl = mesh(sphere(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }), -0.4, cy + 0.55, 0.62, g);
  hl.scale.set(1, 0.6, 0.5);
  hl.castShadow = false;
  hl.raycast = () => {};
  C(g, 0.46, 0.7, 0.28, LEMON, 0, 3.3, 0, 20);
  S(g, 0.2, PINK_DK, 0, 3.55, 0);
  register('hideA', g, { type: 'hide', sparkleY: 4.1 });
}

function buildCupcake(L) {
  const g = placeSlot(grp(), L.hideC);
  g.scale.setScalar(1.12);
  C(g, 1.3, 1.38, 0.3, MINT, 0, 0.15, 0, 32);
  C(g, 1.15, 1.2, 0.1, LEMON, 0, 0.34, 0, 32);
  const wrapTex = repeat(stripeTexture(hex(SKY), hex(WHITE)), 3, 1);
  const wrap = new THREE.Mesh(cyl(0.78, 0.55, 0.78, 28), new THREE.MeshStandardMaterial({ map: wrapTex, roughness: 0.5 }));
  wrap.position.y = 0.78;
  wrap.castShadow = true;
  g.add(wrap);
  C(g, 0.82, 0.82, 0.08, SKY_DK, 0, 1.2, 0, 28);
  [[0.78, 1.38, 0.0], [0.62, 1.78, 0.05], [0.44, 2.1, 0.0], [0.26, 2.36, 0.0]].forEach(([r, y], i) => {
    const ring = mesh(new THREE.TorusGeometry(r * 0.78, r * 0.34, 12, 28), mat(i % 2 ? PINK_LT : PINK, { roughness: 0.3 }), 0, y - 0.1, 0, g);
    ring.rotation.x = Math.PI / 2;
  });
  mesh(sphere(0.34, 16, 12), mat(PINK, { roughness: 0.3 }), 0, 2.34, 0, g);
  S(g, 0.17, RED, 0.05, 2.7, 0, { roughness: 0.2 });
  C(g, 0.015, 0.015, 0.3, CHOC, 0.09, 2.95, 0, 6).rotation.z = -0.3;
  const sp = newBag();
  const r = rnd(9);
  const cols = [WHITE, LEMON, SKY, MINT, LAV, ORANGE];
  for (let i = 0; i < 36; i++) {
    const a = r() * 6.28;
    const h = r();
    const rad = 0.72 - h * 0.5;
    put(sp, STICK, cols[i % cols.length], Math.cos(a) * rad, 1.28 + h * 0.95, Math.sin(a) * rad, { ry: r() * 6.28, rz: Math.PI / 2 - 0.5, sx: 0.03, sy: 0.15, sz: 0.03 });
  }
  bagMesh(sp, g, 0, 0, 0, { roughness: 0.35 });
  register('hideC', g, { type: 'hide', sparkleY: 3.4 });
}

function buildRecipe(L) {
  const g = placeSlot(grp(), L.clue1);
  g.scale.setScalar(1.2);
  B(g, 1.3, 0.62, 0.9, CHOC_LT, 0, 0.31, 0, 0.1);
  B(g, 1.34, 0.1, 0.94, CHOC, 0, 0.62, 0, 0.05);
  [-0.4, 0.4].forEach((x) => B(g, 0.12, 0.62, 0.94, CHOC_DK, x, 0.31, 0, 0.04));
  const card = grp(0, 1.3, 0.12, g);
  card.rotation.x = -0.28;
  B(card, 1.0, 1.25, 0.06, WHITE, 0, 0, 0, 0.03);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.17), new THREE.MeshBasicMaterial({ map: cardTexture() }));
  face.position.z = 0.04;
  card.add(face);
  B(g, 0.12, 0.7, 0.1, CHOC, -0.38, 0.9, -0.08, 0.04).rotation.x = -0.28;
  B(g, 0.12, 0.7, 0.1, CHOC, 0.38, 0.9, -0.08, 0.04).rotation.x = -0.28;
  register('clue1', g, { type: 'clue', sparkleY: 2.4 });
}

function buildToffee(L) {
  const g = placeSlot(grp(), L.clue2);
  g.scale.setScalar(1.4);
  const wrapTex = repeat(stripeTexture(hex(PINK_DK), hex(LEMON)), 1, 1.4);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), new THREE.MeshStandardMaterial({ map: wrapTex, roughness: 0.3 }));
  body.scale.set(1.15, 0.98, 0.8);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);
  [-1, 1].forEach((sd) => {
    const t = mesh(new THREE.ConeGeometry(0.34, 0.52, 14), mat(MINT, { roughness: 0.3 }), sd * 0.98, 0.62, 0, g);
    t.rotation.z = -sd * Math.PI / 2;
    mesh(sphere(0.07, 8, 6), mat(MINT_LT), sd * 1.28, 0.62, 0, g);
    const fr = mesh(new THREE.ConeGeometry(0.3, 0.38, 3), mat(MINT_LT, { roughness: 0.3 }), sd * 1.22, 0.62, 0, g);
    fr.rotation.z = -sd * Math.PI / 2;
  });
  const tag = grp(0.1, 1.3, 0.52, g);
  tag.rotation.x = -0.5;
  B(tag, 0.62, 0.36, 0.05, CREAM, 0, 0, 0, 0.03);
  const tt = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.28), new THREE.MeshBasicMaterial({ map: labelTexture(128, 64, (x, w, h) => {
    x.fillStyle = '#fff3dc';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#f0558f';
    x.font = 'bold 36px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('TOFFEE', w / 2, h / 2);
  }) }));
  tt.position.z = 0.04;
  tag.add(tt);
  register('clue2', g, { type: 'clue', sparkleY: 1.9 });
}

function buildJar(L) {
  const g = placeSlot(grp(), L.clue3);
  g.scale.setScalar(1.25);
  C(g, 0.62, 0.62, 0.12, CHOC, 0, 0.06, 0, 22);
  const jar = mesh(cyl(0.58, 0.58, 1.3, 22), new THREE.MeshStandardMaterial({ color: 0xe6f9ff, transparent: true, opacity: 0.3, roughness: 0.08, depthWrite: false }), 0, 0.77, 0, g);
  jar.castShadow = false;
  const beans = newBag();
  const r = rnd(17);
  const cols = [PINK_DK, MINT, LEMON, SKY, LAV, ORANGE, RED, WHITE];
  for (let i = 0; i < 90; i++) {
    const a = r() * 6.28;
    const rr = Math.sqrt(r()) * 0.42;
    put(beans, SPH_S, cols[i % cols.length], Math.cos(a) * rr, 0.25 + r() * 0.95, Math.sin(a) * rr, { sx: 0.13, sy: 0.09, sz: 0.09, ry: r() * 6.28, rz: r() * 3 });
  }
  bagMesh(beans, g, 0, 0, 0, { roughness: 0.3 });
  C(g, 0.5, 0.5, 0.2, PINK_DK, 0, 1.52, 0, 22);
  S(g, 0.16, LEMON, 0, 1.72, 0);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.36), new THREE.MeshBasicMaterial({ map: jarLabelTexture() }));
  lab.position.set(0, 0.78, 0.6);
  g.add(lab);
  register('clue3', g, { type: 'clue', sparkleY: 2.2 });
}

function buildNoteStand(L) {
  const [nx, , nz] = L.note.position;
  const g = grp(nx, 0, nz - 0.3, scene());
  const tex = repeat(stripeTexture(hex(PINK_DK), hex(WHITE)), 1, 2.2);
  const post = new THREE.Mesh(cyl(0.17, 0.17, 1.9, 14), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
  post.position.y = 1.0;
  post.castShadow = true;
  g.add(post);
  C(g, 0.5, 0.56, 0.14, LEMON, 0, 0.07, 0, 18);
  S(g, 0.24, MINT, 0, 2.0, 0);
  B(g, 0.46, 0.1, 0.3, MINT, 0, 1.45, 0.16, 0.04);
}

function buildBoardFrame(L) {
  const [bx, by, bz] = L.board.position;
  B(scene(), 4.6, 2.5, 0.12, LEMON, bx, by, bz - 0.17, 0.1);
  B(scene(), 4.3, 2.2, 0.1, PINK_DK, bx, by, bz - 0.1, 0.08);
  [-1.95, 1.95].forEach((o) => S(scene(), 0.12, WHITE, bx + o, by + 1.1, bz - 0.08));
  [-1.95, 1.95].forEach((o) => S(scene(), 0.12, WHITE, bx + o, by - 1.1, bz - 0.08));
}

function standNote() {
  const note = interactables.get('note').root;
  note.rotation.x = 1.0;
  note.scale.setScalar(1.8);
  note.position.y = 1.55;
  note.position.z += 0.1;
  interactables.get('board').root.scale.set(1.5, 2.0, 1.55);
}

function buildProps(L) {
  buildColumns();
  buildBelt();
  buildPipe();
  buildVat(L);
  buildGumball(L);
  buildCupcake(L);
  buildRecipe(L);
  buildToffee(L);
  buildJar(L);
  buildNoteStand(L);
  buildBoardFrame(L);
}

function animateCandy(time, dt) {
  const a = ambient;
  if (a.beltTex) a.beltTex.offset.x = -(time * a.beltSpeed) / 1.6;
  a.candies.forEach((c) => {
    const u = (c.u + (time * a.beltSpeed) / BELT_LEN) % 1;
    c.mesh.position.x = (u - 0.5) * (BELT_LEN - 0.6);
    const edge = Math.min(u, 1 - u) / 0.06;
    c.mesh.scale.setScalar(Math.max(0.01, Math.min(1, edge)));
    c.mesh.position.y = BELT_Y + 0.01 + Math.abs(Math.sin(time * 5 + c.u * 20)) * 0.012;
    c.mesh.rotation.y += c.spin * dt;
  });
  a.sparkles.forEach((s) => {
    const k = Math.max(0, Math.sin(time * 3 + s.phase));
    const sc = k * k;
    s.star.position.set(s.c.mesh.position.x, BELT_Y + 0.55 + k * 0.1, s.c.mesh.position.z);
    s.star.scale.setScalar(Math.max(0.001, sc * s.c.mesh.scale.x));
    s.star.rotation.z = time * 1.5 + s.phase;
  });
  if (a.paddle) a.paddle.rotation.y = time * 1.4;
  if (a.gumballs) {
    a.gumballs.rotation.y = Math.sin(time * 0.6) * 0.15;
    a.gumballs.position.y = Math.abs(Math.sin(time * 2.2)) * 0.015;
  }
  a.gumBubbles.forEach((b) => {
    const u = (time * b.sp + b.ph) % 1;
    b.m.position.set(b.x + Math.sin(time * 2 + b.ph * 9) * 0.06, b.cy - 0.7 + u * 1.45, b.z);
    b.m.scale.setScalar(Math.max(0.05, Math.min(1, u * 8, (1 - u) * 6)));
  });
  a.vatBubbles.forEach((b) => {
    const u = (time * b.sp + b.ph) % 1;
    const s = u < 0.85 ? Math.sin((u / 0.85) * Math.PI * 0.5) : 0.001;
    b.m.scale.setScalar(Math.max(0.001, s));
  });
  a.lollies.forEach((l) => {
    l.head.rotation.z = Math.sin(time * 0.8 + l.phase) * 0.07;
    l.spinner.rotation.z = time * 0.7 + l.phase;
  });
  if (a.drift) {
    a.drift.position.set(Math.sin(time * 0.12) * 0.8, Math.sin(time * 0.3) * 0.25, 0);
  }
}

export function buildCandy({ layout: L }) {
  resetAmbient();
  buildBackdrop();
  buildProps(L);
  standNote();
  animateCandy(0, 0);
  return animateCandy;
}

export const candyTheme = {
  ready: true,
  layout,
  camera,
  lighting,
  music,
  base: { shell: buildShell, doorPanel: buildDoorPanel, lockX: -1.55 },
  build: buildCandy,
};
