import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, register, sceneRef, interactables } from '../scene/builders.js';
import { placeSlot } from './contract.js';

const IRON = 0xeef2ea;
const IRON_SAGE = 0xa9c2a4;
const IRON_DK = 0x6f8a6c;
const BRASS = 0xd9a441;
const BRASS_DK = 0x9a6f22;
const TERRA = 0xc4663a;
const TERRA_LT = 0xdd8458;
const TERRA_DK = 0x9a4a28;
const BRICK = 0xb5583c;
const STONE = 0xbfb9a4;
const STONE_DK = 0x8e8872;
const WOOD = 0xb98a58;
const WOOD_LT = 0xdbb27e;
const WOOD_DK = 0x7a5232;
const SOIL = 0x4a3324;
const G1 = 0x2f7a3a;
const G2 = 0x4f9a3c;
const G3 = 0x7cbc4c;
const G4 = 0x9bd06a;
const G5 = 0x1f5f34;
const PINK = 0xf06fa0;
const YELLOW = 0xffd23f;
const VIOLET = 0x8e63c9;
const WHITE = 0xfff7e6;
const CAN_GREEN = 0x3f8f6a;
const WATER = 0x4fb3b0;

const A = 4.6;
const RV = A / Math.cos(Math.PI / 8);
const EAVE = 4.4;
const RING_R = 2.7 / Math.cos(Math.PI / 8);
const RING_Y = 7.0;
const DRUM_Y = 8.1;
const DOME_Y = 10.3;
const PLINTH = 0.7;
const FACE_W = 2 * A * Math.tan(Math.PI / 8);

const layout = {
  clue1: { position: [-3.2, 0, 1.7], rotation: 0.3 },
  clue2: { position: [3.2, 0, 2.3], rotation: -0.3 },
  clue3: { position: [-1.7, 0, 3.15], rotation: 0.25 },
  hideA: { position: [1.75, 0, -2.95], rotation: -0.2 },
  hideB: { position: [-2.9, 0, -0.8], rotation: 0.3 },
  hideC: { position: [3.15, 0, -0.75], rotation: 0 },
  note: { position: [1.7, 1.0, 3.2] },
  board: { position: [0, 5.5, -3.55], rotation: -Math.PI / 2 },
  door: { position: [0, 0, -4.5] },
  ratStart: { position: [0.0, 0.02, 2.2], rotation: 0.1 },
  walk: {
    minX: -3.9, maxX: 3.9, minZ: -3.7, maxZ: 4.0,
    blocked: [
      [-3.95, -1.95, -3.9, -2.1], [1.95, 3.95, -3.9, -2.1],
      [-4.1, -1.7, -1.5, 0.0], [1.85, 4.4, -2.1, 0.55],
      [-4.0, -2.4, 1.2, 2.2], [2.5, 4.1, 1.7, 3.0],
      [-2.6, -1.1, 2.4, 3.9], [1.0, 2.5, 2.8, 3.6],
      [-1.5, -1.1, -1.55, -1.25], [1.1, 1.5, -1.55, -1.25],
      [-1.8, -1.3, 3.55, 4.0], [1.3, 1.8, 3.55, 4.0],
    ],
    stand: {},
  },
};

const camera = {
  landscape: { position: [0, 13.5, 18], target: [0, 4.6, -1.0], fov: 42 },
  portrait: { position: [0, 19, 15.5], target: [0, 4.6, -1.0], fov: 52 },
  fit: { ref: 1.5, min: 1, max: 1.3 },
  orbit: { azLimit: 0.16, dragSpeed: 0.004, sway: 0.012 },
};

const lighting = {
  background: 0x9fb4b4,
  hemi: [0xe4eef2, 0x8a6a48, 1.15],
  key: { color: 0xfff1d0, intensity: 2.0, position: [4, 12, 9] },
};

const music = {
  bpm: 84, spb: 16, root: 69, reg: 12, third: 4, swing: 0.1,
  scale: [0, 2, 4, 7, 9],
  prog: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [4, 7, 11]],
  bass: { 0: 'r', 8: 'f' },
  lead: { type: 'sine', cut: 2600, attack: 0.01, len: 1.8, vol: 0.07, partial: 2 },
  density: 0.45, kick: [], hat: [12], arp: [2, 6, 10, 14], pad: 0.03,
};

const ambient = { vines: [], baskets: [], fern: [] };

const scene = () => sceneRef.scene;
const B = (p, w, h, d, c, x, y, z, r = 0.05, o = {}) => mesh(rbox(w, h, d, r), mat(c, { roughness: 0.75, ...o }), x, y, z, p);
const C = (p, rt, rb, h, c, x, y, z, seg = 14, o = {}) => mesh(cyl(rt, rb, h, seg), mat(c, { roughness: 0.75, ...o }), x, y, z, p);
const S = (p, r, c, x, y, z, o = {}) => mesh(sphere(r, 14, 10), mat(c, { roughness: 0.6, ...o }), x, y, z, p);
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

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const newBag = () => ({ p: [], n: [], c: [], u: [], i: [], base: 0 });

function putM(bag, geo, color, m, shade = 0) {
  const g = geo.clone();
  g.applyMatrix4(m);
  const pa = g.attributes.position;
  const na = g.attributes.normal;
  const ua = g.attributes.uv;
  const col = new THREE.Color(color);
  for (let k = 0; k < pa.count; k++) {
    const f = shade ? 1 - shade + shade * (na.getY(k) * 0.5 + 0.5) : 1;
    bag.p.push(pa.getX(k), pa.getY(k), pa.getZ(k));
    bag.n.push(na.getX(k), na.getY(k), na.getZ(k));
    bag.c.push(col.r * f, col.g * f, col.b * f);
    bag.u.push(ua ? ua.getX(k) : 0, ua ? ua.getY(k) : 0);
  }
  if (g.index) for (let k = 0; k < g.index.count; k++) bag.i.push(g.index.getX(k) + bag.base);
  else for (let k = 0; k < pa.count; k++) bag.i.push(k + bag.base);
  bag.base += pa.count;
  g.dispose();
}

function put(bag, geo, color, x = 0, y = 0, z = 0, o = {}) {
  tmpP.set(x, y, z);
  tmpQ.setFromEuler(tmpE.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ'));
  tmpS.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  tmpM.compose(tmpP, tmpQ, tmpS);
  putM(bag, geo, color, tmpM, o.shade ?? 0);
}

const dirV = new THREE.Vector3();
function seg(bag, a, b, r, color, geo = STICK, rb = r) {
  dirV.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dirV.length();
  if (len < 1e-6) return;
  dirV.normalize();
  tmpQ.setFromUnitVectors(UP, dirV);
  tmpP.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  tmpS.set(r, len, r);
  tmpM.compose(tmpP, tmpQ, tmpS);
  putM(bag, geo, color, tmpM);
}

function limb(bag, pts, r0, r1, color, shade = 0, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const n = Math.max(6, pts.length * 5);
  const g = new THREE.BufferGeometry();
  const pos = [];
  const nor = [];
  const idx = [];
  const frameV = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const c = curve.getPoint(t);
    const tan = curve.getTangent(t);
    frameV.set(0, 0, 1);
    if (Math.abs(tan.z) > 0.9) frameV.set(1, 0, 0);
    const nx = new THREE.Vector3().crossVectors(tan, frameV).normalize();
    const ny = new THREE.Vector3().crossVectors(tan, nx).normalize();
    const r = r0 + (r1 - r0) * t;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const nxv = nx.x * dx + ny.x * dy;
      const nyv = nx.y * dx + ny.y * dy;
      const nzv = nx.z * dx + ny.z * dy;
      pos.push(c.x + nxv * r, c.y + nyv * r, c.z + nzv * r);
      nor.push(nxv, nyv, nzv);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s;
      const b = i * sides + ((s + 1) % sides);
      idx.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  putM(bag, g, color, tmpM.identity(), shade);
  g.dispose();
}

function stripInto(bag, pts, widths, color, nrm = [0, 1, 0]) {
  const n = pts.length;
  const col = new THREE.Color(color);
  const side = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const nv = new THREE.Vector3(...nrm);
  const base = bag.base;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    tan.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    side.crossVectors(tan, nv).normalize();
    const w = widths[i];
    const t = i / (n - 1);
    const f = 0.82 + 0.18 * t;
    [-1, 1].forEach((sd, k) => {
      bag.p.push(pts[i][0] + side.x * w * sd, pts[i][1] + side.y * w * sd, pts[i][2] + side.z * w * sd);
      bag.n.push(0, 1, 0);
      bag.c.push(col.r * f, col.g * f, col.b * f);
      bag.u.push(k, t);
    });
  }
  for (let i = 0; i < n - 1; i++) {
    const a = base + i * 2;
    bag.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  bag.base += n * 2;
}

function bagGeo(bag) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(bag.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(bag.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(bag.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(bag.u, 2));
  g.setIndex(bag.i);
  return g;
}
const vcMat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...o });
const bagMesh = (bag, parent, o = {}, shadow = true) => {
  const m = new THREE.Mesh(bagGeo(bag), vcMat(o));
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  parent.add(m);
  return m;
};
const leafMesh = (bag, parent, tex, o = {}) => {
  const m = new THREE.Mesh(bagGeo(bag), vcMat({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.65, ...o }));
  m.receiveShadow = true;
  parent.add(m);
  return m;
};
const glowMesh = (bag, parent) => {
  const m = new THREE.Mesh(bagGeo(bag), new THREE.MeshBasicMaterial({ vertexColors: true }));
  parent.add(m);
  return m;
};

const SPH = new THREE.SphereGeometry(1, 12, 8);
const SPH_S = new THREE.SphereGeometry(1, 8, 6);
const STICK = new THREE.CylinderGeometry(1, 1, 1, 6);
const STICK8 = new THREE.CylinderGeometry(1, 1, 1, 12);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const LEAFG = new THREE.IcosahedronGeometry(1, 1);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const PAD = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, 0.35, 5.6);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 24);
const TORUS = new THREE.TorusGeometry(1, 0.12, 6, 20);

const potGeo = (() => {
  const pts = [[0.001, 0], [0.62, 0], [0.7, 0.04], [0.98, 0.9], [1.08, 0.92], [1.12, 1.0], [1.12, 1.12], [1.06, 1.16], [0.9, 1.12], [0.001, 1.04]];
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 16);
})();

function repeat(tex, rx, ry) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

function skyTexture() {
  return canvasTexture(256, 512, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#6c8396');
    gr.addColorStop(0.3, '#8ea4b3');
    gr.addColorStop(0.6, '#b3c4cb');
    gr.addColorStop(1, '#dde6e4');
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
    const glow = x.createRadialGradient(w * 0.74, h * 0.2, 4, w * 0.74, h * 0.2, w * 0.85);
    glow.addColorStop(0, 'rgba(255,252,236,0.95)');
    glow.addColorStop(0.3, 'rgba(240,244,236,0.55)');
    glow.addColorStop(1, 'rgba(220,232,236,0)');
    x.fillStyle = glow;
    x.fillRect(0, 0, w, h);
    const r = rnd(14);
    for (let i = 0; i < 16; i++) {
      x.fillStyle = `rgba(${96 + r() * 40},${116 + r() * 40},${132 + r() * 30},${0.1 + r() * 0.12})`;
      x.beginPath();
      x.ellipse(r() * w, r() * h * 0.8, 50 + r() * 70, 8 + r() * 12, 0, 0, Math.PI * 2);
      x.fill();
    }
    x.strokeStyle = 'rgba(255,255,255,0.1)';
    x.lineWidth = 1.2;
    for (let i = 0; i < 90; i++) {
      const sx = r() * w;
      const sy = r() * h;
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(sx - 5, sy + 22 + r() * 16);
      x.stroke();
    }
  });
}

function floorTexture() {
  const r = rnd(9);
  const S = 1024;
  const pxu = S / (2 * RV);
  const toX = (wx) => (wx / RV) * (S / 2) + S / 2;
  const toY = (wz) => (wz / RV) * (S / 2) + S / 2;
  return canvasTexture(S, S, (x) => {
    x.fillStyle = '#9aa88a';
    x.fillRect(0, 0, S, S);
    const cell = pxu * 0.62;
    for (let i = 0; i * cell < S + cell; i++) {
      for (let j = 0; j * cell < S + cell; j++) {
        const jx = (r() - 0.5) * 6;
        const jy = (r() - 0.5) * 6;
        x.fillStyle = `hsl(${88 + r() * 24}, ${14 + r() * 10}%, ${58 + r() * 10}%)`;
        x.beginPath();
        x.roundRect(i * cell + 3 + jx, j * cell + 3 + jy, cell - 6, cell - 6, 10);
        x.fill();
      }
    }
    for (let i = 0; i < 160; i++) {
      x.fillStyle = `rgba(70,120,50,${0.1 + r() * 0.16})`;
      x.beginPath();
      x.ellipse(r() * S, r() * S, 6 + r() * 16, 4 + r() * 10, r() * 3, 0, Math.PI * 2);
      x.fill();
    }
    const pw = 0.95;
    const px0 = toX(-pw);
    const px1 = toX(pw);
    x.fillStyle = '#5a4a3a';
    x.fillRect(px0 - 8, 0, px1 - px0 + 16, S);
    x.fillStyle = '#d9a441';
    x.fillRect(px0 - 4, 0, px1 - px0 + 8, S);
    const t = pxu * 0.3;
    for (let i = 0; i * t < px1 - px0; i++) {
      for (let j = 0; j * t < S; j++) {
        x.fillStyle = (i + j) % 2 ? '#c4663a' : '#f0e2c0';
        x.fillRect(px0 + i * t, j * t, t, t);
      }
    }
    x.fillStyle = '#d9a441';
    x.fillRect(px0 - 4, 0, 6, S);
    x.fillRect(px1 - 2, 0, 6, S);
    x.strokeStyle = 'rgba(80,50,30,0.35)';
    x.lineWidth = 1.5;
    for (let i = 0; i * t <= px1 - px0; i++) {
      x.beginPath();
      x.moveTo(px0 + i * t, 0);
      x.lineTo(px0 + i * t, S);
      x.stroke();
    }
    for (let j = 0; j * t <= S; j++) {
      x.beginPath();
      x.moveTo(px0, j * t);
      x.lineTo(px1, j * t);
      x.stroke();
    }
    x.fillStyle = 'rgba(20,30,20,0.0)';
    x.fillRect(0, 0, 1, 1);
    const cy = toY(0.4);
    x.strokeStyle = '#d9a441';
    x.lineWidth = 8;
    x.beginPath();
    x.arc(toX(0), cy, pxu * 1.45, 0, Math.PI * 2);
    x.stroke();
  });
}

function brickTexture() {
  const r = rnd(21);
  return canvasTexture(512, 128, (x, w, h) => {
    x.fillStyle = '#7a4a3a';
    x.fillRect(0, 0, w, h);
    const rows = 6;
    const bh = h / rows;
    const bw = 46;
    for (let j = 0; j < rows; j++) {
      for (let i = -1; i < 12; i++) {
        x.fillStyle = `hsl(${12 + r() * 8}, ${46 + r() * 12}%, ${40 + r() * 10}%)`;
        x.fillRect(i * bw + (j % 2) * (bw / 2) + 2, j * bh + 2, bw - 4, bh - 4);
      }
    }
  });
}

function wallGlassTexture(seed) {
  const r = rnd(seed);
  return canvasTexture(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(200,232,236,0.5)');
    g.addColorStop(0.5, 'rgba(160,206,214,0.3)');
    g.addColorStop(1, 'rgba(200,232,236,0.45)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,0.22)';
    x.beginPath();
    x.moveTo(w * 0.1, 0);
    x.lineTo(w * 0.3, 0);
    x.lineTo(w * 0.05, h);
    x.lineTo(-w * 0.15, h);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.14)';
    x.beginPath();
    x.moveTo(w * 0.42, 0);
    x.lineTo(w * 0.48, 0);
    x.lineTo(w * 0.22, h);
    x.lineTo(w * 0.16, h);
    x.fill();
    for (let i = 0; i < 24; i++) {
      const sx = r() * w;
      const sy = r() * h * 0.7;
      const len = 30 + r() * 120;
      x.strokeStyle = `rgba(255,255,255,${0.18 + r() * 0.3})`;
      x.lineWidth = 1 + r() * 1.6;
      x.beginPath();
      x.moveTo(sx, sy);
      x.bezierCurveTo(sx + 2, sy + len * 0.3, sx - 3, sy + len * 0.6, sx + 1, sy + len);
      x.stroke();
      x.fillStyle = 'rgba(255,255,255,0.5)';
      x.beginPath();
      x.arc(sx + 1, sy + len, 2.2, 0, Math.PI * 2);
      x.fill();
    }
  });
}

function frondTexture(kind) {
  return canvasTexture(128, 512, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = '#fff';
    x.fillStyle = '#fff';
    x.lineCap = 'round';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(w / 2, h);
    x.lineTo(w / 2, 0);
    x.stroke();
    const n = kind === 'fern' ? 30 : 22;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const y = h * (1 - 0.04 - t * 0.94);
      const len = (w / 2 - 3) * (kind === 'fern' ? Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08)) * 0.95 + 0.05 : 1 - t * 0.55);
      x.lineWidth = kind === 'fern' ? 7.5 : 7.5;
      [-1, 1].forEach((sd) => {
        x.beginPath();
        x.moveTo(w / 2, y);
        x.quadraticCurveTo(w / 2 + sd * len * 0.6, y - 4, w / 2 + sd * len, y - (kind === 'fern' ? 14 : 30));
        x.stroke();
      });
    }
  });
}

function monsteraTexture() {
  return canvasTexture(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(w * 0.5, h * 0.98);
    x.bezierCurveTo(w * 0.02, h * 0.85, -w * 0.02, h * 0.28, w * 0.5, h * 0.03);
    x.bezierCurveTo(w * 1.02, h * 0.28, w * 0.98, h * 0.85, w * 0.5, h * 0.98);
    x.fill();
    x.globalCompositeOperation = 'destination-out';
    x.lineCap = 'round';
    x.lineWidth = 11;
    [[0.5, 0.52, 0.03, 0.38], [0.5, 0.64, 0.02, 0.58], [0.5, 0.74, 0.04, 0.78], [0.5, 0.52, 0.97, 0.38], [0.5, 0.64, 0.98, 0.58], [0.5, 0.74, 0.96, 0.78]].forEach(([ax, ay, bx, by]) => {
      x.beginPath();
      x.moveTo(w * ax, h * ay);
      x.lineTo(w * bx, h * by);
      x.stroke();
    });
    [[0.3, 0.45], [0.7, 0.45], [0.26, 0.62], [0.74, 0.62]].forEach(([cx, cy]) => {
      x.beginPath();
      x.ellipse(w * cx, h * cy, 10, 14, 0.4, 0, Math.PI * 2);
      x.fill();
    });
    x.globalCompositeOperation = 'source-over';
    x.strokeStyle = 'rgba(0,0,0,0.28)';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(w * 0.5, h * 0.96);
    x.lineTo(w * 0.5, h * 0.1);
    x.stroke();
  });
}

function waterTexture() {
  const r = rnd(30);
  return canvasTexture(256, 256, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, '#6fd0c4');
    g.addColorStop(1, '#2f8f94');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,0.38)';
    x.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      x.beginPath();
      x.ellipse(w / 2, h / 2, 20 + i * 18, 14 + i * 13, 0, 0, Math.PI * 2);
      x.stroke();
    }
    for (let i = 0; i < 14; i++) {
      x.fillStyle = 'rgba(255,255,255,0.3)';
      x.fillRect(r() * w, r() * h, 10 + r() * 16, 2);
    }
  });
}

function labelTexture(text, bg, fg, w = 256, h = 128, size = 44) {
  return canvasTexture(w, h, (x) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    x.strokeStyle = fg;
    x.lineWidth = 6;
    x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = fg;
    x.font = `bold ${size}px system-ui, sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + 2);
  });
}

function openSignTexture() {
  return canvasTexture(256, 160, (x, w, h) => {
    x.fillStyle = '#fff3d6';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#9a6f22';
    x.lineWidth = 8;
    x.strokeRect(5, 5, w - 10, h - 10);
    x.fillStyle = '#3f6a45';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 60px system-ui, sans-serif';
    x.fillText('OPEN', w / 2, 52);
    x.fillStyle = '#9a4a28';
    x.font = 'bold 40px system-ui, sans-serif';
    x.fillText('9 to 5', w / 2, 110);
  });
}

function packetsTexture() {
  const r = rnd(44);
  const cols = ['#f06fa0', '#ffd23f', '#8e63c9', '#7cbc4c', '#ff8a4a', '#4fb3b0'];
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#7a5232';
    x.fillRect(0, 0, w, h);
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 5; i++) {
        const px = 6 + i * 50;
        const py = 8 + j * 82;
        x.fillStyle = '#fff3d6';
        x.fillRect(px, py, 42, 66);
        x.fillStyle = cols[Math.floor(r() * cols.length)];
        x.fillRect(px + 4, py + 4, 34, 36);
        x.fillStyle = cols[Math.floor(r() * cols.length)];
        x.beginPath();
        x.arc(px + 21, py + 22, 9, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#5a7a4a';
        x.fillRect(px + 8, py + 46, 26, 4);
        x.fillRect(px + 8, py + 54, 18, 4);
      }
    }
  });
}

function seedFlagTexture() {
  return canvasTexture(256, 128, (x, w, h) => {
    x.fillStyle = '#3f6a45';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ffe9a8';
    x.lineWidth = 5;
    x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#ffe9a8';
    x.font = 'bold 54px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('SEEDS', w / 2, h / 2 + 2);
  });
}

const vtx = (k, r = RV) => {
  const a = Math.PI / 8 + (k * Math.PI) / 4;
  return [r * Math.sin(a), r * Math.cos(a)];
};
const faceAngle = (k) => (k * Math.PI) / 4;
const BACK_FACES = [2, 3, 4, 5, 6];

function faceAt(phi) {
  const nx = Math.sin(phi);
  const nz = Math.cos(phi);
  const tx = Math.cos(phi);
  const tz = -Math.sin(phi);
  return (u, y, d = 0) => [nx * (A + d) + tx * u, y, nz * (A + d) + tz * u];
}

function roofProfile() {
  const pts = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push([RV + (RING_R - RV) * t, EAVE + (RING_Y - EAVE) * (1 - Math.pow(1 - t, 1.55))]);
  }
  pts.push([RING_R, DRUM_Y]);
  const M = 8;
  for (let i = 1; i <= M; i++) {
    const a = (i / M) * Math.PI * 0.46;
    pts.push([RING_R * Math.cos(a) * 0.98 + 0.02, DRUM_Y + (DOME_Y - DRUM_Y) * Math.sin(a)]);
  }
  return pts;
}

function glassMat(seed, rx, ry) {
  const tex = wallGlassTexture(seed);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.12, metalness: 0.1, color: 0xf2fbff, emissive: 0x6f8a94, emissiveIntensity: 0.22 });
}

function buildShell({ scene: s, layout: L }) {
  const iron = newBag();
  const sage = newBag();
  const brass = newBag();
  const brick = newBag();
  const stone = newBag();

  const floor = new THREE.Mesh(new THREE.CircleGeometry(RV, 8, Math.PI / 8), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.82 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.004;
  floor.receiveShadow = true;
  s.add(floor);

  const apron = new THREE.Mesh(new THREE.RingGeometry(RV, RV + 0.9, 8, 1, Math.PI / 8), new THREE.MeshStandardMaterial({ color: 0x86a56a, roughness: 0.95 }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  s.add(apron);
  const foundPts = [[RV + 0.9, -0.03], [RV + 0.95, -0.35], [RV + 0.4, -0.8], [RV - 0.5, -1.2], [RV - 2.2, -1.5], [0.01, -1.6]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  const found = new THREE.Mesh(new THREE.LatheGeometry(foundPts, 8, Math.PI / 8, Math.PI * 2), new THREE.MeshStandardMaterial({ color: 0x9c9680, roughness: 0.9 }));
  found.castShadow = true;
  found.receiveShadow = true;
  s.add(found);

  for (let k = 0; k < 8; k++) {
    const [x0, z0] = vtx(k);
    const [x1, z1] = vtx(k + 1);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const isBack = BACK_FACES.includes(k + 1);
    const ang = Math.atan2(cx, cz);
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (isBack) put(brick, BOX, WHITE, cx * 1.03, PLINTH / 2, cz * 1.03, { ry: ang, sx: len + 0.16, sy: PLINTH, sz: 0.32 });
    else put(stone, BOX, 0xd8d0b8, cx * 1.03, 0.16, cz * 1.03, { ry: ang, sx: len + 0.16, sy: 0.32, sz: 0.34 });
    if (isBack) put(brass, BOX, BRASS, cx * 1.03, PLINTH + 0.03, cz * 1.03, { ry: ang, sx: len + 0.2, sy: 0.07, sz: 0.4 });
  }
  const brickMesh = new THREE.Mesh(bagGeo(brick), new THREE.MeshStandardMaterial({ map: brickTexture(), vertexColors: true, roughness: 0.9 }));
  brickMesh.castShadow = true;
  brickMesh.receiveShadow = true;
  s.add(brickMesh);
  bagMesh(stone, s, { roughness: 0.9 });

  const wallH = EAVE - PLINTH;
  const wallGlass = glassMat(3, 1, 1);
  BACK_FACES.forEach((k) => {
    const phi = faceAngle(k);
    const at = faceAt(phi);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(FACE_W, wallH), wallGlass);
    const c = at(0, PLINTH + wallH / 2, -0.02);
    gp.position.set(c[0], c[1], c[2]);
    gp.rotation.y = phi;
    gp.renderOrder = 2;
    s.add(ghost(gp));
    const isBackCentre = k === 4;
    const cols = isBackCentre ? [-1.0, 1.0] : [-FACE_W / 6, FACE_W / 6];
    cols.forEach((u) => {
      const a = at(u, PLINTH, 0);
      const b = at(u, EAVE, 0);
      seg(iron, a, b, 0.04, IRON);
    });
    const railY = isBackCentre ? 3.4 : 3.0;
    const r0 = at(-FACE_W / 2, railY, 0);
    const r1 = at(FACE_W / 2, railY, 0);
    seg(iron, r0, r1, 0.035, IRON);
    if (!isBackCentre) {
      const m0 = at(-FACE_W / 2, 1.85, 0);
      const m1 = at(FACE_W / 2, 1.85, 0);
      seg(iron, m0, m1, 0.03, IRON);
    }
    [-0.5, 0.5].forEach((f) => {
      const a = at(f * FACE_W * 0.5, railY, 0);
      const b = at(f * FACE_W * 0.5, EAVE, 0);
      if (!isBackCentre) seg(sage, a, b, 0.025, IRON_SAGE);
    });
    const e0 = at(-FACE_W / 2, EAVE, 0);
    const e1 = at(FACE_W / 2, EAVE, 0);
    seg(brass, e0, e1, 0.06, BRASS);
  });

  for (let k = 0; k < 8; k++) {
    const [x, z] = vtx(k);
    seg(iron, [x, 0.0, z], [x, EAVE, z], 0.085, IRON);
    put(brass, SPH, BRASS, x, 0.02, z, { sx: 0.13, sy: 0.1, sz: 0.13 });
  }

  const prof = roofProfile();
  const roofGlass = glassMat(7, 5, 1);
  const lowerPts = prof.slice(0, 9).map(([r, y]) => new THREE.Vector2(r, y));
  const upperPts = prof.slice(9).map(([r, y]) => new THREE.Vector2(r, y));
  [lowerPts, upperPts].forEach((pts) => {
    const lg = new THREE.Mesh(new THREE.LatheGeometry(pts, 5, (3 * Math.PI) / 8, (5 * Math.PI) / 4), roofGlass);
    lg.renderOrder = 2;
    s.add(ghost(lg));
  });
  const drum = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(RING_R, RING_Y), new THREE.Vector2(RING_R, DRUM_Y)], 5, (3 * Math.PI) / 8, (5 * Math.PI) / 4), roofGlass);
  drum.renderOrder = 2;
  s.add(ghost(drum));

  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    const pts = prof.map(([r, y]) => [r * Math.sin(a), y, r * Math.cos(a)]);
    limb(iron, pts, 0.075, 0.045, IRON, 0, 6);
  }
  const ringAt = (i, rad, col, bag = iron) => {
    const [r, y] = prof[i];
    for (let k = 0; k < 8; k++) {
      const [x0, z0] = vtx(k, r * rad);
      const [x1, z1] = vtx(k + 1, r * rad);
      seg(bag, [x0, y, z0], [x1, y, z1], 0.05, col);
    }
  };
  [3, 6, 8].forEach((i) => ringAt(i, 1, IRON));
  ringAt(0, 1.0, IRON);
  ringAt(8, 1.0, BRASS, brass);
  const [rd, yd] = prof[9];
  for (let k = 0; k < 8; k++) {
    const [x0, z0] = vtx(k, rd);
    const [x1, z1] = vtx(k + 1, rd);
    seg(iron, [x0, yd, z0], [x1, yd, z1], 0.05, IRON);
    seg(iron, [x0, RING_Y, z0], [x0, DRUM_Y, z0], 0.05, IRON);
  }
  [12, 14].forEach((i) => {
    const [r, y] = prof[i];
    for (let k = 0; k < 8; k++) {
      const [x0, z0] = vtx(k, r);
      const [x1, z1] = vtx(k + 1, r);
      seg(iron, [x0, y, z0], [x1, y, z1], 0.04, IRON);
    }
  });
  const topY = prof[prof.length - 1][1];
  put(brass, SPH, BRASS, 0, topY + 0.1, 0, { sx: 0.34, sy: 0.3, sz: 0.34 });
  seg(brass, [0, topY + 0.2, 0], [0, topY + 1.1, 0], 0.045, BRASS);
  put(brass, CONE, BRASS, 0, topY + 1.25, 0, { sx: 0.09, sy: 0.3, sz: 0.09 });
  seg(brass, [-0.4, topY + 0.85, 0], [0.4, topY + 0.85, 0], 0.025, BRASS);
  put(brass, CONE, BRASS_DK, 0.48, topY + 0.85, 0, { sx: 0.07, sy: 0.18, sz: 0.07, rz: -Math.PI / 2 });

  bagMesh(iron, s, { roughness: 0.55, metalness: 0.15 }, false);
  bagMesh(sage, s, { roughness: 0.55, metalness: 0.15 }, false);
  bagMesh(brass, s, { roughness: 0.3, metalness: 0.55 }, false);

  const sunGlow = new THREE.PointLight(0xffe2b0, 7, 15, 1.5);
  sunGlow.position.set(0, 5.5, 0.5);
  s.add(sunGlow);
  const warm = new THREE.PointLight(0xffc98a, 5, 12, 1.6);
  warm.position.set(0, 2.2, 1.8);
  s.add(warm);
  void L;
}

function buildDoorPanel({ doorPivot }) {
  const cx = 0.9;
  const w = 1.8;
  const h = 3.2;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.25), new THREE.MeshStandardMaterial({ color: 0xcfe9ee, transparent: true, opacity: 0.38, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(cx, h / 2 + 0.05, 0);
  doorPivot.add(glass);
  const fr = newBag();
  const metal = { roughness: 0.3, metalness: 0.5 };
  put(fr, BOX, BRASS, cx - w / 2 + 0.07, h / 2, 0, { sx: 0.14, sy: h, sz: 0.12 });
  put(fr, BOX, BRASS, cx + w / 2 - 0.07, h / 2, 0, { sx: 0.14, sy: h, sz: 0.12 });
  put(fr, BOX, BRASS, cx, h - 0.07, 0, { sx: w, sy: 0.14, sz: 0.12 });
  put(fr, BOX, BRASS, cx, 0.07, 0, { sx: w, sy: 0.14, sz: 0.12 });
  put(fr, BOX, BRASS, cx, 1.0, 0, { sx: w, sy: 0.09, sz: 0.1 });
  put(fr, BOX, IRON, cx, 2.2, 0, { sx: w, sy: 0.06, sz: 0.08 });
  put(fr, BOX, IRON, cx, 1.6, 0, { sx: 0.06, sy: h - 0.2, sz: 0.08 });
  put(fr, BOX, BRASS_DK, cx, 0.5, 0.0, { sx: w - 0.28, sy: 0.7, sz: 0.1 });
  put(fr, SPH, BRASS, cx + 0.62, 1.55, 0.12, { sx: 0.1, sy: 0.1, sz: 0.1 });
  put(fr, STICK, BRASS, cx + 0.62, 1.4, 0.1, { sx: 0.03, sy: 0.4, sz: 0.03 });
  bagMesh(fr, doorPivot, metal, false);
  const sign = grp(cx - 0.12, 1.75, 0.09, doorPivot);
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.49), new THREE.MeshBasicMaterial({ map: openSignTexture() }));
  sign.add(sp);
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.49), new THREE.MeshBasicMaterial({ map: openSignTexture(), side: THREE.BackSide }));
  sign.add(sb);
  sign.rotation.z = 0.05;
  const ch = newBag();
  seg(ch, [-0.25, 0.22, 0.0], [-0.12, 0.62, 0.0], 0.012, BRASS);
  seg(ch, [0.25, 0.22, 0.0], [0.12, 0.62, 0.0], 0.012, BRASS);
  bagMesh(ch, sign, metal, false);
  register('sign', sign, { type: 'flavour' });
}

function buildDoorFrame(L) {
  const [dx, , dz] = L.door.position;
  const g = grp(dx, 0, dz + 0.02, scene());
  const w = newBag();
  const metal = { roughness: 0.3, metalness: 0.5 };
  put(w, BOX, BRASS, -1.0, 1.75, 0, { sx: 0.16, sy: 3.5, sz: 0.2 });
  put(w, BOX, BRASS, 1.0, 1.75, 0, { sx: 0.16, sy: 3.5, sz: 0.2 });
  put(w, BOX, BRASS, 0, 3.45, 0, { sx: 2.16, sy: 0.14, sz: 0.2 });
  bagMesh(w, g, metal, false);
  const arch = mesh(new THREE.TorusGeometry(1.0, 0.07, 6, 18, Math.PI), mat(BRASS, metal), 0, 3.5, 0, g);
  arch.castShadow = false;
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.98, 18, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd8eef0, transparent: true, opacity: 0.4, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  fan.position.set(0, 3.5, -0.02);
  g.add(ghost(fan));
  const fw = newBag();
  for (let i = -2; i <= 2; i++) seg(fw, [0, 3.5, 0.01], [Math.sin((i * Math.PI) / 5.5) * 0.98, 3.5 + Math.cos((i * Math.PI) / 5.5) * 0.98, 0.01], 0.02, BRASS);
  bagMesh(fw, g, metal, false);
  const lamp = grp(0, 0, 0, g);
  [-1.45, 1.45].forEach((sx) => {
    const wl = newBag();
    put(wl, SPH, 0xffe6a8, sx, 2.7, 0.25, { sx: 0.15, sy: 0.2, sz: 0.15 });
    glowMesh(wl, lamp);
    const arm = newBag();
    seg(arm, [sx, 2.7, 0.25], [sx, 3.1, 0.25], 0.025, BRASS);
    seg(arm, [sx, 3.05, 0.25], [sx, 3.05, -0.1], 0.025, BRASS);
    put(arm, CONE, BRASS_DK, sx, 2.98, 0.25, { sx: 0.2, sy: 0.14, sz: 0.2 });
    bagMesh(arm, lamp, metal, false);
  });
}

const PROF = roofProfile();
function roofYAt(x, z) {
  let rho = 0;
  for (let k = 0; k < 8; k++) rho = Math.max(rho, x * Math.sin(faceAngle(k)) + z * Math.cos(faceAngle(k)));
  const r = rho / Math.cos(Math.PI / 8);
  for (let i = 0; i < PROF.length - 1; i++) {
    const [r0, y0] = PROF[i];
    const [r1, y1] = PROF[i + 1];
    if (r <= r0 && r >= r1) return y0 + ((y1 - y0) * (r0 - r)) / (r0 - r1 || 1);
  }
  return r > PROF[0][0] ? EAVE : DOME_Y;
}

function potAt(bag, x, y, z, s, color = TERRA, o = {}) {
  put(bag, potGeo, color, x, y, z, { sx: s, sy: s * (o.tall ?? 1), sz: s, shade: 0.25 });
  put(bag, DISC, SOIL, x, y + s * (o.tall ?? 1) * 1.02, z, { sx: s * 0.95, sy: 0.04, sz: s * 0.95 });
}

function frond(bag, base, yaw, elev, len, droop, w, color, nsamp = 8) {
  const pts = [];
  const ws = [];
  const dx = Math.sin(yaw) * Math.cos(elev);
  const dz = Math.cos(yaw) * Math.cos(elev);
  const dy = Math.sin(elev);
  for (let i = 0; i < nsamp; i++) {
    const t = i / (nsamp - 1);
    pts.push([base[0] + dx * len * t, base[1] + dy * len * t - droop * t * t, base[2] + dz * len * t]);
    ws.push(w * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9))) * (t > 0.92 ? 0.5 : 1));
  }
  stripInto(bag, pts, ws, color, [-Math.sin(yaw) * 0.0, 1, 0]);
}

function rosette(bag, x, y, z, n, len, w, seed, cols = [G2, G3, G4], elev0 = 0.9) {
  const r = rnd(seed);
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + r() * 0.4;
    frond(bag, [x, y, z], yaw, elev0 - r() * 0.7, len * (0.75 + r() * 0.35), len * (0.35 + r() * 0.25), w, cols[Math.floor(r() * cols.length)], 7);
  }
}

function buildPalm(parent, cx, cz) {
  const g = grp(cx, 1.05, cz, parent);
  const tr = newBag();
  const pts = [[0, -0.05, 0], [-0.14, 1.1, 0.04], [-0.3, 2.3, 0.1], [-0.38, 3.5, 0.06], [-0.3, 4.55, 0.0]];
  limb(tr, pts, 0.34, 0.22, 0x8a6a46, 0, 8);
  for (let i = 0; i < 17; i++) {
    const t = i / 17;
    const y = 0.3 + t * 4.0;
    const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))).getPoint(Math.min(1, (y + 0.05) / 4.6));
    put(tr, DISC, 0x6d4f32, c.x, y, c.z, { sx: 0.3 - t * 0.09, sy: 0.05, sz: 0.3 - t * 0.09 });
  }
  bagMesh(tr, g, { roughness: 0.85 });
  const lv = newBag();
  const top = [-0.3, 4.55, 0.0];
  const r = rnd(17);
  const n = 15;
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + r() * 0.3;
    const sx = Math.sin(yaw);
    const sz = Math.cos(yaw);
    const wallward = (sx * -0.707 + sz * -0.707);
    const centreward = (sx * 0.8);
    const len = (wallward > 0.5 ? 1.5 : 2.4) * (centreward > 0.5 ? 0.7 : 1) * (0.85 + r() * 0.3);
    frond(lv, top, yaw, 0.75 - (i % 3) * 0.26, len, len * 0.5, 0.78, [G2, G3, G1][i % 3], 9);
  }
  ghost(leafMesh(lv, g, frondTexture('palm')));
  register('palm', g, { type: 'flavour' });
  return g;
}

function buildMonstera(parent, cx, cz) {
  const g = grp(cx, 1.05, cz, parent);
  const st = newBag();
  const lv = newBag();
  const r = rnd(33);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + r() * 0.5;
    const reach = 0.8 + r() * 0.9;
    const h = 1.3 + r() * 2.2;
    const top = [Math.sin(yaw) * reach, h, Math.cos(yaw) * reach];
    limb(st, [[0, 0, 0], [Math.sin(yaw) * reach * 0.3, h * 0.55, Math.cos(yaw) * reach * 0.3], top], 0.045, 0.03, G5, 0, 5);
    const size = 0.85 + r() * 0.5;
    const down = new THREE.Vector3(Math.sin(yaw) * 0.55, -0.45, Math.cos(yaw) * 0.55).normalize();
    const side = new THREE.Vector3().crossVectors(down, new THREE.Vector3(0, 1, 0)).normalize();
    const col = new THREE.Color([G2, G1, G3][i % 3]);
    const gridN = 4;
    const b0 = lv.base;
    for (let a = 0; a <= gridN; a++) {
      for (let c = 0; c <= gridN; c++) {
        const u = a / gridN;
        const v = c / gridN - 0.5;
        const p = [
          top[0] + down.x * u * size * 1.2 + side.x * v * size * 1.1,
          top[1] + down.y * u * size * 1.2 + side.y * v * size * 1.1 + (v * v) * size * 0.5 * -1 + 0.0,
          top[2] + down.z * u * size * 1.2 + side.z * v * size * 1.1,
        ];
        lv.p.push(p[0], p[1], p[2]);
        lv.n.push(0, 1, 0);
        const f = 0.8 + 0.2 * u;
        lv.c.push(col.r * f, col.g * f, col.b * f);
        lv.u.push(c / gridN, 1 - u);
      }
    }
    for (let a = 0; a < gridN; a++) {
      for (let c = 0; c < gridN; c++) {
        const q = b0 + a * (gridN + 1) + c;
        lv.i.push(q, q + 1, q + gridN + 1, q + 1, q + gridN + 2, q + gridN + 1);
      }
    }
    lv.base += (gridN + 1) * (gridN + 1);
  }
  bagMesh(st, g, { roughness: 0.8 });
  ghost(leafMesh(lv, g, monsteraTexture()));
  register('monstera', g, { type: 'flavour' });
  return g;
}

function buildBeds(parent) {
  const g = grp(0, 0, 0, parent);
  const wall = newBag();
  const soil = newBag();
  const fol = newBag();
  const flw = newBag();
  const r = rnd(61);
  const beds = [[-2.95, -2.95, Math.PI / 4], [2.95, -2.95, -Math.PI / 4]];
  beds.forEach(([bx, bz, ry], bi) => {
    const L = 2.7;
    const W = 1.3;
    for (let c = 0; c < 3; c++) put(wall, BOX, new THREE.Color(BRICK).offsetHSL((r() - 0.5) * 0.02, 0, (c % 2) * 0.03 - 0.02), bx, 0.17 + c * 0.34, bz, { ry, sx: L, sy: 0.32, sz: W });
    put(wall, BOX, BRASS, bx, 1.04, bz, { ry, sx: L + 0.12, sy: 0.05, sz: W + 0.12 });
    put(soil, BOX, SOIL, bx, 1.0, bz, { ry, sx: L - 0.12, sy: 0.06, sz: W - 0.12 });
    const cs = Math.cos(ry);
    const sn = Math.sin(ry);
    for (let i = 0; i < 9; i++) {
      const u = (i / 8 - 0.5) * (L - 0.5);
      const v = 0.05 + r() * 0.42;
      const px = bx + cs * u + sn * v;
      const pz = bz - sn * u + cs * v;
      const h = 0.25 + r() * 0.3;
      put(fol, LEAFG, [G1, G2, G3, G4][Math.floor(r() * 4)], px, 1.08 + h * 0.5, pz, { sx: 0.22 + r() * 0.1, sy: h, sz: 0.22 + r() * 0.1, shade: 0.4 });
      const fc = [PINK, YELLOW, VIOLET, PINK, WHITE][(i + bi * 2) % 5];
      for (let k = 0; k < 2; k++) put(flw, SPH_S, fc, px + (r() - 0.5) * 0.28, 1.1 + h + r() * 0.2, pz + (r() - 0.5) * 0.28, { sx: 0.1, sy: 0.1, sz: 0.1 });
    }
  });
  bagMesh(wall, g, { roughness: 0.9 });
  bagMesh(soil, g, { roughness: 1 }, false);
  bagMesh(fol, g, { roughness: 0.75 });
  bagMesh(flw, g, { roughness: 0.5 }, false);
  register('beds', g, { type: 'flavour' });
}

function buildHangers(parent) {
  const g = grp(0, 0, 0, parent);
  const pots = newBag();
  const chain = newBag();
  const ivy = newBag();
  const flw = newBag();
  const fern = newBag();
  const r = rnd(81);
  const spots = [[-3.5, -0.3, 5.0], [3.5, 0.6, 5.1], [-2.7, -1.9, 6.0], [2.7, -1.7, 6.1], [0.0, 1.5, 6.7], [3.0, -3.0, 5.2]];
  spots.forEach(([x, z, y], i) => {
    const ry = roofYAt(x, z);
    const top = Math.min(ry - 0.05, y + 1.6);
    const bowl = Math.min(y, top - 0.7);
    [0, 2.1, 4.2].forEach((a) => seg(chain, [x, top, z], [x + Math.cos(a) * 0.38, bowl + 0.22, z + Math.sin(a) * 0.38], 0.012, BRASS));
    put(chain, SPH, BRASS, x, top, z, { sx: 0.06, sy: 0.06, sz: 0.06 });
    put(pots, SPH, i % 2 ? TERRA_LT : TERRA, x, bowl, z, { sx: 0.46, sy: 0.3, sz: 0.46, shade: 0.3 });
    put(pots, DISC, BRASS, x, bowl + 0.2, z, { sx: 0.5, sy: 0.04, sz: 0.5 });
    rosette(fern, x, bowl + 0.22, z, 8, 0.85, 0.2, 90 + i, [G2, G3, G4], 0.9);
    for (let k = 0; k < 4; k++) {
      const a = r() * 6.28;
      const len = 0.7 + r() * 0.8;
      const pts = [[x + Math.cos(a) * 0.4, bowl + 0.05, z + Math.sin(a) * 0.4], [x + Math.cos(a) * 0.52, bowl - len * 0.5, z + Math.sin(a) * 0.52], [x + Math.cos(a) * 0.5, bowl - len, z + Math.sin(a) * 0.5]];
      limb(ivy, pts, 0.02, 0.012, G5, 0, 4);
      for (let j = 0; j < 5; j++) put(ivy, LEAFG, [G1, G2, G3][j % 3], pts[1][0] + (r() - 0.5) * 0.14, bowl - (j / 5) * len, pts[1][2] + (r() - 0.5) * 0.14, { sx: 0.1, sy: 0.07, sz: 0.1 });
    }
    const fc = [PINK, YELLOW, VIOLET][i % 3];
    for (let k = 0; k < 4; k++) put(flw, SPH_S, fc, x + (r() - 0.5) * 0.6, bowl + 0.3 + r() * 0.15, z + (r() - 0.5) * 0.6, { sx: 0.1, sy: 0.1, sz: 0.1 });
  });
  bagMesh(pots, g, { roughness: 0.8 });
  bagMesh(chain, g, { roughness: 0.3, metalness: 0.5 }, false);
  bagMesh(ivy, g, { roughness: 0.8 }, false);
  bagMesh(flw, g, { roughness: 0.5 }, false);
  ghost(leafMesh(fern, g, frondTexture('fern')));
  register('hangers', g, { type: 'flavour' });
}

function buildVines(parent) {
  const all = grp(0, 0, 0, parent);
  const routes = [];
  [2, 3, 4, 5, 6].forEach((k) => {
    const [x, z] = vtx(k);
    routes.push({ pts: [[x * 0.985, 0.3, z * 0.985], [x * 0.975, 1.6, z * 0.975], [x * 0.96, 2.8, z * 0.96], [x * 0.93, EAVE + 0.3, z * 0.93], [x * 0.86, EAVE + 1.0, z * 0.86]], seed: k });
  });
  [1, 7].forEach((k) => {
    const [x, z] = vtx(k);
    routes.push({ pts: [[x * 0.985, 0.2, z * 0.985], [x * 0.98, 1.4, z * 0.98], [x * 0.97, 2.6, z * 0.97], [x * 0.96, 3.6, z * 0.96]], seed: k + 20 });
  });
  routes.forEach(({ pts, seed }, vi) => {
    const rr = rnd(seed * 7 + 3);
    const stem = newBag();
    const lv = newBag();
    const wob = pts.map(([x, y, z], i) => [x + (i % 2 ? 0.06 : -0.06), y, z + (i % 2 ? -0.05 : 0.05)]);
    limb(stem, wob, 0.035, 0.02, G5, 0, 5);
    const curve = new THREE.CatmullRomCurve3(wob.map((p) => new THREE.Vector3(...p)));
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const p = curve.getPoint(i / n);
      const sz = 0.1 + rr() * 0.07;
      put(lv, LEAFG, [G2, G3, G1, G4][Math.floor(rr() * 4)], p.x + (rr() - 0.5) * 0.18, p.y, p.z + (rr() - 0.5) * 0.18, { sx: sz, sy: sz * 0.7, sz: sz, ry: rr() * 6, shade: 0.35 });
      if (i % 4 === 2) put(lv, SPH_S, [PINK, VIOLET, YELLOW][(vi + i) % 3], p.x + (rr() - 0.5) * 0.2, p.y + 0.06, p.z + (rr() - 0.5) * 0.2, { sx: 0.07, sy: 0.07, sz: 0.07 });
    }
    const vg = grp(0, 0, 0, all);
    bagMesh(stem, vg, { roughness: 0.8 }, false);
    bagMesh(lv, vg, { roughness: 0.75 }, false);
    ambient.vines.push({ g: vg, n: pts.length });
  });
  register('vines', all, { type: 'flavour' });
}

function buildDecor(parent) {
  const g = grp(0, 0, 0, parent);
  const pots = newBag();
  const iron = newBag();
  const fol = newBag();
  const glow = newBag();
  [-1.55, 1.55].forEach((x, i) => {
    potAt(pots, x, 0, 3.85, 0.3, i ? TERRA_LT : TERRA, { tall: 1.0 });
    seg(iron, [x, 0.32, 3.85], [x, 0.85, 3.85], 0.03, WOOD_DK);
    put(fol, LEAFG, i ? G3 : G2, x, 1.05, 3.85, { sx: 0.26, sy: 0.24, sz: 0.26, shade: 0.4 });
    put(fol, LEAFG, i ? G2 : G3, x, 1.35, 3.85, { sx: 0.18, sy: 0.17, sz: 0.18, shade: 0.4 });
    put(fol, SPH_S, [PINK, YELLOW][i], x + 0.1, 1.52, 3.9, { sx: 0.07, sy: 0.07, sz: 0.07 });
  });
  [-1.3, 1.3].forEach((x) => {
    put(iron, STICK8, BRASS_DK, x, 0.05, -1.4, { sx: 0.14, sy: 0.1, sz: 0.14 });
    seg(iron, [x, 0.05, -1.4], [x, 1.5, -1.4], 0.035, BRASS_DK);
    put(iron, CONE, BRASS, x, 1.9, -1.4, { sx: 0.2, sy: 0.16, sz: 0.2 });
    put(iron, STICK8, BRASS, x, 1.45, -1.4, { sx: 0.2, sy: 0.04, sz: 0.2 });
    put(glow, SPH, 0xffe6a8, x, 1.68, -1.4, { sx: 0.13, sy: 0.19, sz: 0.13 });
  });
  [[-4.0, 0.55, 0.38, 0], [-4.05, 0.5, 0.3, 0.9]].forEach(([x, z, s2, k], i) => {
    potAt(pots, x, k * 0.0 + i * 0.58, z, s2 * 1.1, i ? TERRA_LT : TERRA, { tall: 0.8 });
  });
  put(pots, STICK, WOOD_DK, -3.6, 0.9, 0.5, { sx: 0.02, sy: 0.9, sz: 0.02, rz: 0.4 });
  bagMesh(pots, g, { roughness: 0.85 });
  bagMesh(iron, g, { roughness: 0.35, metalness: 0.45 }, false);
  bagMesh(fol, g, { roughness: 0.75 });
  glowMesh(glow, g);
  register('topiary', g, { type: 'flavour' });
}

function buildSeedRack(L) {
  const g = placeSlot(grp(), L.clue1);
  g.scale.setScalar(1.05);
  const w = newBag();
  [-0.72, 0.72].forEach((px) => {
    seg(w, [px, 0, 0.1], [px * 0.96, 2.15, 0.0], 0.06, WOOD_DK);
    put(w, BOX, WOOD_DK, px, 0.05, 0.1, { sx: 0.22, sy: 0.1, sz: 0.6 });
  });
  [0.55, 1.2, 1.85].forEach((y) => put(w, BOX, WOOD_LT, 0, y, 0.08, { sx: 1.6, sy: 0.07, sz: 0.34 }));
  put(w, BOX, WOOD, 0, 2.2, 0.0, { sx: 1.7, sy: 0.12, sz: 0.2 });
  put(w, SPH, BRASS, 0, 2.34, 0.0, { sx: 0.1, sy: 0.1, sz: 0.1 });
  [[-0.5, 0.58, TERRA], [0.45, 0.58, TERRA_LT], [0.0, 1.23, TERRA], [-0.55, 1.23, TERRA_LT]].forEach(([px, py, c]) => {
    put(w, potGeo, c, px, py, 0.16, { sx: 0.1, sy: 0.12, sz: 0.1 });
    put(w, LEAFG, G3, px, py + 0.2, 0.16, { sx: 0.1, sy: 0.08, sz: 0.1 });
  });
  bagMesh(w, g, { roughness: 0.8 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.75), new THREE.MeshStandardMaterial({ map: packetsTexture(), roughness: 0.9 }));
  back.position.set(0, 1.18, -0.02);
  g.add(back);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshStandardMaterial({ map: seedFlagTexture(), roughness: 0.9 }));
  flag.position.set(0, 2.5, 0.0);
  g.add(flag);
  B(g, 1.18, 0.58, 0.05, WOOD_DK, 0, 2.5, -0.04, 0.02);
  const tag = grp(0.68, 0.98, 0.3, g);
  tag.rotation.z = 0.15;
  B(tag, 0.3, 0.42, 0.03, WHITE, 0, 0, 0, 0.01);
  S(tag, 0.025, BRASS_DK, 0, 0.17, 0.03);
  register('clue1', g, { type: 'clue', sparkleY: 3.1 });
}

function buildWateringCan(L) {
  const g = placeSlot(grp(), L.clue2);
  g.scale.setScalar(1.2);
  const w = newBag();
  put(w, BOX, WOOD, 0, 0.3, 0, { sx: 1.1, sy: 0.6, sz: 0.85 });
  [-0.3, 0, 0.3].forEach((px) => put(w, BOX, WOOD_DK, px, 0.3, 0.43, { sx: 0.04, sy: 0.58, sz: 0.02 }));
  put(w, BOX, WOOD_DK, 0, 0.58, 0.43, { sx: 1.12, sy: 0.05, sz: 0.04 });
  put(w, BOX, WOOD_DK, 0, 0.04, 0.43, { sx: 1.12, sy: 0.05, sz: 0.04 });
  bagMesh(w, g, { roughness: 0.85 });
  const m = { roughness: 0.28, metalness: 0.4 };
  C(g, 0.44, 0.48, 0.78, CAN_GREEN, 0, 1.0, 0, 18, m);
  C(g, 0.47, 0.47, 0.06, BRASS, 0, 1.4, 0, 18, { roughness: 0.3, metalness: 0.55 });
  C(g, 0.48, 0.48, 0.06, BRASS, 0, 0.62, 0, 18, { roughness: 0.3, metalness: 0.55 });
  const lid = mesh(cyl(0.36, 0.36, 0.03, 18), mat(0x2a5a46, m), 0, 1.41, 0, g);
  lid.castShadow = false;
  const sp = newBag();
  seg(sp, [0.35, 0.75, 0.05], [1.0, 1.55, 0.02], 0.07, CAN_GREEN, STICK8, 0.05);
  put(sp, CONE, BRASS, 1.07, 1.62, 0.02, { sx: 0.2, sy: 0.18, sz: 0.2, rz: -0.85 });
  bagMesh(sp, g, m);
  const h1 = mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 18, Math.PI), mat(CAN_GREEN, m), -0.02, 1.4, 0, g);
  h1.rotation.z = 0;
  const h2 = mesh(new THREE.TorusGeometry(0.36, 0.045, 6, 14, Math.PI * 1.1), mat(CAN_GREEN, m), -0.5, 1.0, 0, g);
  h2.rotation.z = Math.PI / 2 + 0.1;
  const tag = grp(0.0, 0.95, 0.5, g);
  tag.rotation.x = -0.1;
  B(tag, 0.5, 0.36, 0.03, WHITE, 0, 0, 0, 0.01);
  const tf = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.3), new THREE.MeshBasicMaterial({ map: labelTexture('WATER', '#fff7e6', '#3f6a45', 128, 86, 30) }));
  tf.position.z = 0.02;
  tag.add(tf);
  register('clue2', g, { type: 'clue', sparkleY: 2.4 });
}

function buildWheelbarrow(L) {
  const g = placeSlot(grp(), L.clue3);
  g.scale.setScalar(1.25);
  const BLUE = 0x4a8fb8;
  const m = { roughness: 0.5, metalness: 0.2 };
  const w = newBag();
  put(w, BOX, BLUE, 0, 0.78, 0.0, { sx: 0.95, sy: 0.07, sz: 1.0, rx: 0.0 });
  put(w, BOX, BLUE, 0, 1.08, -0.62, { sx: 0.95, sy: 0.55, sz: 0.06, rx: -0.3 });
  put(w, BOX, BLUE, 0, 1.0, 0.58, { sx: 0.7, sy: 0.4, sz: 0.06, rx: 0.2 });
  [-1, 1].forEach((sd) => put(w, BOX, BLUE, sd * 0.47, 1.0, -0.03, { sx: 0.06, sy: 0.46, sz: 1.2, rz: -sd * 0.18 }));
  put(w, BOX, 0x2f6d90, 0, 1.3, -0.74, { sx: 0.98, sy: 0.05, sz: 0.08 });
  bagMesh(w, g, m);
  const f = newBag();
  [-1, 1].forEach((sd) => {
    seg(f, [sd * 0.34, 0.8, 0.55], [sd * 0.4, 1.0, 1.55], 0.045, WOOD);
    seg(f, [sd * 0.34, 0.76, 0.5], [sd * 0.42, 0.0, 0.55], 0.04, WOOD_DK);
    seg(f, [sd * 0.3, 0.75, -0.5], [sd * 0.14, 0.38, -0.95], 0.035, 0x555a62);
  });
  put(f, STICK8, 0x2c2c34, 0, 0.38, -0.95, { sx: 0.4, sy: 0.12, sz: 0.4, rz: Math.PI / 2 });
  put(f, STICK8, BRASS, 0, 0.38, -0.95, { sx: 0.1, sy: 0.3, sz: 0.1, rz: Math.PI / 2 });
  bagMesh(f, g, { roughness: 0.7 });
  const wheel = mesh(new THREE.TorusGeometry(0.36, 0.1, 8, 18), mat(0x2c2c34, { roughness: 0.9 }), 0, 0.38, -0.95, g);
  wheel.rotation.y = Math.PI / 2;
  const soil = newBag();
  put(soil, SPH, SOIL, 0, 0.98, 0.0, { sx: 0.5, sy: 0.22, sz: 0.5 });
  const r = rnd(5);
  for (let i = 0; i < 6; i++) {
    const a = r() * 6.28;
    const rr = r() * 0.3;
    put(soil, LEAFG, [G2, G3, G4][i % 3], Math.cos(a) * rr, 1.22 + r() * 0.1, Math.sin(a) * rr, { sx: 0.16, sy: 0.12, sz: 0.16, shade: 0.4 });
  }
  [PINK, YELLOW, VIOLET].forEach((c, i) => put(soil, SPH_S, c, (i - 1) * 0.2, 1.4, (i % 2) * 0.12, { sx: 0.1, sy: 0.1, sz: 0.1 }));
  bagMesh(soil, g, { roughness: 0.8 });
  const card = grp(0.0, 1.03, 0.66, g);
  card.rotation.x = -0.25;
  B(card, 0.56, 0.4, 0.03, WHITE, 0, 0, 0, 0.01);
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.34), new THREE.MeshBasicMaterial({ map: labelTexture('MIND THE SOIL', '#fff7e6', '#9a4a28', 160, 108, 22) }));
  cf.position.z = 0.02;
  card.add(cf);
  register('clue3', g, { type: 'clue', sparkleY: 2.3 });
}

function buildUrn(L) {
  const g = placeSlot(grp(), L.hideA);
  g.scale.setScalar(1.15);
  const w = newBag();
  potAt(w, 0, 0, 0, 0.82, TERRA, { tall: 1.25 });
  put(w, TORUS, BRASS, 0, 1.25, 0, { sx: 0.95, sy: 0.95, sz: 0.95, rx: Math.PI / 2 });
  put(w, DISC, TERRA_DK, 0, 0.12, 0, { sx: 0.8, sy: 0.24, sz: 0.8 });
  [-1, 1].forEach((sd) => potAt(w, sd * 0.95, 0, 0.4, 0.34, sd > 0 ? TERRA_LT : TERRA_DK));
  bagMesh(w, g, { roughness: 0.85 });
  const fr = newBag();
  rosette(fr, 0, 1.45, 0, 13, 1.5, 0.3, 7, [G2, G3, G1], 1.1);
  rosette(fr, 0.95, 0.44, 0.4, 5, 0.5, 0.12, 8, [G3, G4], 1.0);
  rosette(fr, -0.95, 0.44, 0.4, 5, 0.5, 0.12, 9, [G2, G4], 1.0);
  ghost(leafMesh(fr, g, frondTexture('fern')));
  const fl = newBag();
  [PINK, YELLOW, VIOLET].forEach((c, i) => put(fl, SPH_S, c, Math.sin(i * 2.1) * 0.5, 1.7 + (i % 2) * 0.1, Math.cos(i * 2.1) * 0.4, { sx: 0.1, sy: 0.1, sz: 0.1 }));
  bagMesh(fl, g, { roughness: 0.5 }, false);
  register('hideA', g, { type: 'hide', sparkleY: 2.8 });
}

function buildBench(L) {
  const g = placeSlot(grp(), L.hideB);
  g.scale.setScalar(1.12);
  const w = newBag();
  [-0.95, 0.95].forEach((px) => [-0.38, 0.38].forEach((pz) => put(w, BOX, WOOD_DK, px, 0.55, pz, { sx: 0.12, sy: 1.1, sz: 0.12 })));
  put(w, BOX, WOOD_LT, 0, 1.13, 0, { sx: 2.2, sy: 0.1, sz: 0.95 });
  [-0.3, 0, 0.3].forEach((pz) => put(w, BOX, WOOD_DK, 0, 1.19, pz * 1.45, { sx: 2.2, sy: 0.015, sz: 0.012 }));
  put(w, BOX, WOOD, 0, 0.45, 0, { sx: 2.0, sy: 0.08, sz: 0.85 });
  put(w, BOX, WOOD_DK, 0, 0.88, 0.0, { sx: 2.0, sy: 0.04, sz: 0.9 });
  put(w, BOX, WOOD, 0.45, 0.86, 0.46, { sx: 0.8, sy: 0.22, sz: 0.04 });
  put(w, SPH, BRASS, 0.45, 0.86, 0.5, { sx: 0.05, sy: 0.05, sz: 0.05 });
  put(w, BOX, WOOD_DK, 0, 1.2, -0.46, { sx: 2.3, sy: 0.07, sz: 0.06 });
  put(w, BOX, WOOD, 0, 1.75, -0.5, { sx: 2.3, sy: 1.1, sz: 0.05 });
  [-0.4, 0.5].forEach((px) => put(w, BOX, WOOD_DK, px, 1.75, -0.47, { sx: 0.03, sy: 1.1, sz: 0.03 }));
  const tools = [[-0.85, 0x9a9aa8], [-0.45, 0x9a9aa8], [0.0, 0x9a9aa8], [0.55, 0x9a9aa8], [0.9, 0x9a9aa8]];
  tools.forEach(([px, c], i) => {
    seg(w, [px, 2.1, -0.43], [px, 1.55 + (i % 2) * 0.2, -0.43], 0.025, WOOD_LT);
    put(w, BOX, c, px, 1.45 + (i % 2) * 0.2, -0.43, { sx: i % 2 ? 0.2 : 0.12, sy: 0.22, sz: 0.02, metalness: 0.5 });
  });
  put(w, TORUS, BRASS, 0.2, 2.2, -0.44, { sx: 0.18, sy: 0.18, sz: 0.18 });
  [[-0.7, TERRA], [-0.35, TERRA_LT], [0.0, TERRA]].forEach(([px, c], i) => {
    put(w, potGeo, c, px, 1.18, 0.1 + (i % 2) * 0.1, { sx: 0.17, sy: 0.17, sz: 0.17 });
    put(w, LEAFG, [G2, G3, G4][i], px, 1.5, 0.1 + (i % 2) * 0.1, { sx: 0.16, sy: 0.12, sz: 0.16, shade: 0.4 });
  });
  put(w, BOX, 0xe9efe6, 0.5, 1.22, 0.1, { sx: 0.5, sy: 0.14, sz: 0.34 });
  put(w, SPH, 0xd8c08a, 0.85, 1.28, 0.15, { sx: 0.16, sy: 0.16, sz: 0.16 });
  put(w, BOX, 0x7a5a42, 0.55, 1.34, 0.1, { sx: 0.4, sy: 0.04, sz: 0.28 });
  bagMesh(w, g, { roughness: 0.8 });
  register('hideB', g, { type: 'hide', sparkleY: 3.2 });
}

function buildPond(L) {
  const g = placeSlot(grp(), L.hideC);
  g.scale.setScalar(1.0);
  const R = 1.3;
  const rimBag = newBag();
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    put(rimBag, BOX, i % 2 ? STONE : 0xd0c9b0, Math.cos(a) * R, 0.2, Math.sin(a) * R, { ry: -a + Math.PI / 2, sx: 0.5, sy: 0.4, sz: 0.34 });
  }
  bagMesh(rimBag, g, { roughness: 0.9 });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.12, R - 0.12, 0.04, 28), new THREE.MeshStandardMaterial({ map: waterTexture(), roughness: 0.12, metalness: 0.2 }));
  water.position.y = 0.32;
  water.receiveShadow = true;
  g.add(water);
  const pb = newBag();
  const r = rnd(12);
  [[-0.6, 0.3, 0.3], [0.5, 0.55, 0.28], [0.2, -0.7, 0.3], [-0.45, -0.5, 0.25], [0.75, -0.2, 0.22], [-0.95, 0.0, 0.2]].forEach(([px, pz, s], i) => put(pb, PAD, i % 2 ? G2 : G3, px, 0.36, pz, { sx: s, sy: 0.02, sz: s, ry: r() * 6 }));
  [[-0.6, 0.3, PINK], [0.5, 0.55, WHITE], [0.2, -0.7, PINK]].forEach(([px, pz, c]) => {
    put(pb, SPH, c, px, 0.45, pz, { sx: 0.1, sy: 0.08, sz: 0.1 });
    for (let k = 0; k < 6; k++) put(pb, CONE, c, px + Math.cos(k) * 0.1, 0.43, pz + Math.sin(k) * 0.1, { sx: 0.04, sy: 0.1, sz: 0.04, rz: Math.cos(k) * 0.9, rx: Math.sin(k) * 0.9 });
  });
  put(pb, SPH, 0x4fa83c, -0.45, 0.42, -0.5, { sx: 0.12, sy: 0.08, sz: 0.1 });
  [-0.06, 0.06].forEach((ex) => put(pb, SPH_S, 0x4fa83c, -0.45 + ex, 0.5, -0.5, { sx: 0.035, sy: 0.035, sz: 0.035 }));
  bagMesh(pb, g, { roughness: 0.7 }, false);
  const fn = newBag();
  put(fn, DISC, STONE, 0, 0.45, 0, { sx: 0.34, sy: 0.3, sz: 0.34 });
  put(fn, STICK8, STONE_DK, 0, 0.9, 0, { sx: 0.12, sy: 0.8, sz: 0.12 });
  put(fn, DISC, STONE, 0, 1.3, 0, { sx: 0.5, sy: 0.1, sz: 0.5 });
  put(fn, DISC, STONE_DK, 0, 1.36, 0, { sx: 0.4, sy: 0.04, sz: 0.4 });
  put(fn, SPH, BRASS, 0, 1.5, 0, { sx: 0.13, sy: 0.13, sz: 0.13 });
  bagMesh(fn, g, { roughness: 0.85 });
  const jet = newBag();
  seg(jet, [0, 1.5, 0], [0, 2.0, 0], 0.03, 0xcfeef4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    put(jet, SPH_S, 0xcfeef4, Math.cos(a) * 0.22, 1.85 - (i % 2) * 0.15, Math.sin(a) * 0.22, { sx: 0.045, sy: 0.06, sz: 0.045 });
  }
  const jm = new THREE.Mesh(bagGeo(jet), new THREE.MeshBasicMaterial({ vertexColors: true }));
  g.add(ghost(jm));
  register('hideC', g, { type: 'hide', sparkleY: 2.8 });
}

function buildNoteStand(L) {
  const [nx, , nz] = L.note.position;
  const g = grp(nx, 0, nz - 0.3, scene());
  const w = newBag();
  seg(w, [0, 0, 0], [0, 1.2, 0], 0.07, WOOD_DK);
  put(w, DISC, STONE, 0, 0.06, 0, { sx: 0.34, sy: 0.12, sz: 0.34 });
  put(w, BOX, BRASS, 0, 1.2, 0.02, { sx: 0.9, sy: 0.07, sz: 0.1 });
  bagMesh(w, g, { roughness: 0.6, metalness: 0.2 });
  B(g, 1.9, 1.5, 0.07, WOOD_DK, 0, 1.4, -0.03, 0.04);
}

function buildBoardFrame(L) {
  const [bx, by, bz] = L.board.position;
  const g = grp(0, 0, 0, scene());
  B(g, 3.6, 2.3, 0.12, BRASS_DK, bx, by, bz - 0.2, 0.06, { metalness: 0.4, roughness: 0.4 });
  B(g, 3.7, 0.16, 0.3, BRASS, bx, by - 1.18, bz - 0.12, 0.04, { metalness: 0.5, roughness: 0.3 });
  B(g, 3.7, 0.16, 0.3, BRASS, bx, by + 1.18, bz - 0.12, 0.04, { metalness: 0.5, roughness: 0.3 });
  const ch = newBag();
  [-1.5, 1.5].forEach((sd) => {
    const ty = roofYAt(bx + sd, bz) - 0.05;
    for (let i = 0; i < 9; i++) {
      const y = by + 1.24 + (i / 9) * (ty - by - 1.24);
      put(ch, TORUS, BRASS, bx + sd, y, bz - 0.1, { sx: 0.05, sy: 0.07, sz: 0.05, ry: i % 2 ? Math.PI / 2 : 0 });
    }
    put(ch, SPH, BRASS, bx + sd, by + 1.22, bz - 0.1, { sx: 0.08, sy: 0.08, sz: 0.08 });
  });
  bagMesh(ch, g, { roughness: 0.3, metalness: 0.5 }, false);
}

function standNote() {
  const note = interactables.get('note').root;
  note.rotation.x = 1.0;
  note.scale.setScalar(1.8);
  note.position.y = 1.55;
  note.position.z += 0.1;
  interactables.get('board').root.scale.set(1.25, 2.2, 1.2);
}

function animateGreenhouse() {}

export function buildGreenhouse({ layout: L }) {
  Object.assign(ambient, { vines: [], baskets: [], fern: [] });
  const root = grp(0, 0, 0, scene());
  scene().background = skyTexture();
  buildDoorFrame(L);
  buildBeds(root);
  buildDecor(root);
  buildHangers(root);
  buildVines(root);
  buildPalm(root, -3.0, -3.0);
  buildMonstera(root, 3.0, -3.0);
  buildSeedRack(L);
  buildWateringCan(L);
  buildWheelbarrow(L);
  buildUrn(L);
  buildBench(L);
  buildPond(L);
  buildNoteStand(L);
  buildBoardFrame(L);
  standNote();
  animateGreenhouse();
  return animateGreenhouse;
}

export const greenhouseTheme = {
  ready: false,
  layout,
  camera,
  lighting,
  music,
  base: { shell: buildShell, doorPanel: buildDoorPanel, lockX: -1.45 },
  build: buildGreenhouse,
};
