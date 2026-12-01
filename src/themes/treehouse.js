import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, register, sceneRef, interactables } from '../scene/builders.js';
import { placeSlot } from './contract.js';

const BARK = 0x6d4527;
const BARK_LT = 0x8a5a34;
const BARK_DK = 0x4a2e18;
const WOOD = 0xc28a52;
const WOOD_LT = 0xe0b078;
const WOOD_DK = 0x8a5a34;
const ROPE = 0xe8d3a2;
const ROPE_DK = 0xb89a62;
const LEAF = 0x4f9a3c;
const LEAF_LT = 0x7cbc4c;
const LEAF_DK = 0x2f7a3a;
const ORANGE = 0xe0892f;
const RUST = 0xc9622b;
const GOLD = 0xf2b544;
const RED = 0xd9483b;
const TEAL = 0x3fa7a0;
const CREAM = 0xfff1d0;
const BRASS = 0xe0a840;
const GLOW = 0xffd27a;
const SKY_BLUE = 0x6fb4d8;

const DECK_R = 4.6;
const DECK_Z = 0.3;
const TRUNK_Z = -2.8;
const LEDGE_Y = 3.5;
const LEDGE_Z = -2.45;
const LEDGE_R = 2.4;

const layout = {
  clue1: { position: [-3.0, 0, -1.6], rotation: 0.3 },
  clue2: { position: [3.5, 0, 0.9], rotation: -0.35 },
  clue3: { position: [1.5, 0, 3.2], rotation: -0.15 },
  hideA: { position: [-1.5, 0, 3.2], rotation: 0.25 },
  hideB: { position: [-3.2, 0, 2.3], rotation: 0.5 },
  hideC: { position: [3.2, 0, -1.9], rotation: 0 },
  note: { position: [-1.9, 1.0, 1.55] },
  board: { position: [0, 4.4, -0.55], rotation: -Math.PI / 2 },
  door: { position: [0, 0, -0.84] },
  ratStart: { position: [0.0, 0.05, 2.2], rotation: 0.2 },
  walk: {
    minX: -3.5, maxX: 3.5, minZ: -1.2, maxZ: 3.5,
    blocked: [[-2.1, 2.1, -6, -0.75], [2.2, 3.1, -0.4, 0.4]],
    stand: { clue1: [-2.6, -0.9], hideC: [3.1, -0.8], board: [0.3, 1.0] },
  },
};

const camera = {
  landscape: { position: [0, 13, 17], target: [0, 3.5, -1.5], fov: 40 },
  portrait: { position: [0, 20, 14.3], target: [0, 3.4, -1.5], fov: 52 },
  fit: { ref: 1.5, min: 1, max: 1.3 },
  orbit: { azLimit: 0.18, dragSpeed: 0.004, sway: 0.015 },
};

const lighting = {
  background: 0xf29a5a,
  hemi: [0xffe2b8, 0x7a5a8a, 1.1],
  key: { color: 0xffc27a, intensity: 2.0, position: [6, 9, 10] },
};

const music = {
  bpm: 96, spb: 16, root: 67, reg: 12, third: 4, swing: 0.08,
  scale: [0, 2, 4, 7, 9],
  prog: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14]],
  bass: { 0: 'r', 8: 'f' },
  lead: { type: 'triangle', cut: 3000, attack: 0.008, len: 1.6, vol: 0.075, partial: 2 },
  density: 0.5, kick: [], hat: [12], arp: [2, 6, 10, 14], pad: 0.024,
};

const ambient = { swing: null, bridge: null, leaves: [], clouds: [], lanternGlow: null, bulbGlow: null, fireflies: null };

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

function repeat(tex, rx, ry) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const newBag = () => ({ p: [], n: [], c: [], i: [], base: 0 });

function putM(bag, geo, color, m, shade = 0) {
  const g = geo.clone();
  g.applyMatrix4(m);
  const pa = g.attributes.position;
  const na = g.attributes.normal;
  const col = new THREE.Color(color);
  for (let k = 0; k < pa.count; k++) {
    const f = shade ? 1 - shade + shade * (na.getY(k) * 0.5 + 0.5) : 1;
    bag.p.push(pa.getX(k), pa.getY(k), pa.getZ(k));
    bag.n.push(na.getX(k), na.getY(k), na.getZ(k));
    bag.c.push(col.r * f, col.g * f, col.b * f);
  }
  if (g.index) for (let k = 0; k < g.index.count; k++) bag.i.push(g.index.getX(k) + bag.base);
  else for (let k = 0; k < pa.count; k++) bag.i.push(k + bag.base);
  bag.base += pa.count;
  g.dispose();
}

function put(bag, geo, color, x = 0, y = 0, z = 0, o = {}) {
  tmpP.set(x, y, z);
  tmpQ.setFromEuler(tmpE.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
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

function limb(bag, pts, r0, r1, color, shade = 0) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const n = Math.max(6, pts.length * 5);
  const rings = n + 1;
  const g = new THREE.BufferGeometry();
  const pos = [];
  const nor = [];
  const idx = [];
  const sides = 8;
  const frameV = new THREE.Vector3();
  for (let i = 0; i < rings; i++) {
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

function bagGeo(bag) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(bag.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(bag.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(bag.c, 3));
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
const glowMesh = (bag, parent) => {
  const m = new THREE.Mesh(bagGeo(bag), new THREE.MeshBasicMaterial({ vertexColors: true }));
  parent.add(m);
  return m;
};

const SPH = new THREE.SphereGeometry(1, 12, 8);
const SPH_S = new THREE.SphereGeometry(1, 8, 6);
const STICK = new THREE.CylinderGeometry(1, 1, 1, 6);
const STICK8 = new THREE.CylinderGeometry(1, 1, 1, 10);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const LEAFG = new THREE.IcosahedronGeometry(1, 1);
const CONE = new THREE.ConeGeometry(1, 1, 10);

function plankTexture() {
  const r = rnd(5);
  return canvasTexture(512, 512, (x, w, h) => {
    const rows = 9;
    const ph = h / rows;
    for (let i = 0; i < rows; i++) {
      const l = 52 + r() * 8;
      x.fillStyle = `hsl(${28 + r() * 6}, ${46 + r() * 8}%, ${l}%)`;
      x.fillRect(0, i * ph, w, ph);
      x.strokeStyle = 'rgba(110,66,30,0.22)';
      x.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const gy = i * ph + 6 + r() * (ph - 12);
        x.beginPath();
        x.moveTo(0, gy);
        x.lineTo(w, gy + (r() - 0.5) * 6);
        x.stroke();
      }
      const jx = 80 + r() * (w - 160);
      x.fillStyle = 'rgba(70,40,18,0.55)';
      x.fillRect(jx, i * ph, 3, ph);
      x.fillStyle = 'rgba(60,34,14,0.7)';
      [18, jx - 14, jx + 14, w - 18].forEach((nx) => {
        x.beginPath();
        x.arc(nx, i * ph + ph / 2, 2.6, 0, Math.PI * 2);
        x.fill();
      });
    }
    x.fillStyle = 'rgba(70,40,18,0.75)';
    for (let i = 0; i <= rows; i++) x.fillRect(0, i * ph - 1.5, w, 3);
  });
}

function barkTexture() {
  const r = rnd(11);
  return canvasTexture(256, 512, (x, w, h) => {
    x.fillStyle = '#6d4527';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const bx = r() * w;
      const lw = 3 + r() * 9;
      x.strokeStyle = r() > 0.5 ? 'rgba(40,22,10,0.5)' : 'rgba(150,100,60,0.35)';
      x.lineWidth = lw;
      x.lineCap = 'round';
      x.beginPath();
      let cx = bx;
      x.moveTo(cx, 0);
      for (let y = 0; y <= h; y += 40) {
        cx += (r() - 0.5) * 10;
        x.lineTo(cx, y);
      }
      x.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const kx = r() * w;
      const ky = r() * h;
      x.fillStyle = '#3a2210';
      x.beginPath();
      x.ellipse(kx, ky, 9, 14, 0, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = '#8a5a34';
      x.lineWidth = 3;
      x.beginPath();
      x.ellipse(kx, ky, 13, 19, 0, 0, Math.PI * 2);
      x.stroke();
    }
  });
}

function shingleTexture() {
  return canvasTexture(256, 128, (x, w, h) => {
    x.fillStyle = '#5a3a22';
    x.fillRect(0, 0, w, h);
    const rows = 4;
    const rh = h / rows;
    const cols = ['#9a6a3c', '#a97848', '#8a5c34', '#b08454', '#946438'];
    for (let i = 0; i < rows; i++) {
      for (let k = -1; k < 8; k++) {
        const sw = 36;
        const ox = (i % 2) * 18 + k * sw + ((i * 7 + k * 3) % 5) - 2;
        x.fillStyle = cols[(i * 3 + k + 10) % cols.length];
        x.beginPath();
        x.moveTo(ox + 1, i * rh - 2);
        x.lineTo(ox + sw - 1, i * rh - 2);
        x.lineTo(ox + sw - 1, i * rh + rh - 6);
        x.lineTo(ox + sw / 2, i * rh + rh);
        x.lineTo(ox + 1, i * rh + rh - 6);
        x.closePath();
        x.fill();
        x.strokeStyle = 'rgba(60,34,16,0.5)';
        x.lineWidth = 1.5;
        for (let g = 1; g < 4; g++) {
          x.beginPath();
          x.moveTo(ox + g * (sw / 4), i * rh + 2);
          x.lineTo(ox + g * (sw / 4) + 1, i * rh + rh - 8);
          x.stroke();
        }
        x.strokeStyle = 'rgba(40,22,10,0.7)';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(ox + 1, i * rh + rh - 6);
        x.lineTo(ox + sw / 2, i * rh + rh);
        x.lineTo(ox + sw - 1, i * rh + rh - 6);
        x.stroke();
      }
    }
  });
}

function hutWallTexture() {
  return canvasTexture(256, 128, (x, w, h) => {
    x.fillStyle = '#e8c48a';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      x.fillStyle = i % 2 ? 'rgba(160,100,50,0.25)' : 'rgba(255,230,180,0.2)';
      x.fillRect(i * 16, 0, 16, h);
      x.fillStyle = 'rgba(80,45,20,0.55)';
      x.fillRect(i * 16, 0, 2, h);
    }
  });
}

function blueprintTexture() {
  return canvasTexture(256, 320, (x, w, h) => {
    x.fillStyle = '#2f6aa8';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,0.18)';
    x.lineWidth = 1;
    for (let i = 0; i <= w; i += 20) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i, h);
      x.stroke();
    }
    for (let j = 0; j <= h; j += 20) {
      x.beginPath();
      x.moveTo(0, j);
      x.lineTo(w, j);
      x.stroke();
    }
    x.strokeStyle = '#e8f4ff';
    x.lineWidth = 4;
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(60, 230);
    x.lineTo(60, 160);
    x.lineTo(128, 110);
    x.lineTo(196, 160);
    x.lineTo(196, 230);
    x.closePath();
    x.stroke();
    x.beginPath();
    x.arc(128, 170, 20, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.moveTo(128, 230);
    x.lineTo(128, 290);
    x.moveTo(30, 290);
    x.lineTo(226, 290);
    x.stroke();
    x.fillStyle = '#e8f4ff';
    x.font = 'bold 30px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('BLUEPRINT', w / 2, 40);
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

function hammockTexture() {
  return canvasTexture(256, 128, (x, w, h) => {
    const cols = ['#e8604a', '#fff1d0', '#3fa7a0', '#fff1d0'];
    for (let i = 0; i < 16; i++) {
      x.fillStyle = cols[i % 4];
      x.fillRect(i * 16, 0, 16, h);
    }
  });
}

function skyTexture() {
  return canvasTexture(256, 512, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5a3f8f');
    gr.addColorStop(0.22, '#a5509a');
    gr.addColorStop(0.45, '#ee6f6a');
    gr.addColorStop(0.62, '#ff9a55');
    gr.addColorStop(0.78, '#ffc673');
    gr.addColorStop(1, '#ffe1a0');
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
    const glow = x.createRadialGradient(w * 0.5, h * 0.66, 4, w * 0.5, h * 0.66, w * 0.75);
    glow.addColorStop(0, 'rgba(255,248,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,214,130,0.6)');
    glow.addColorStop(1, 'rgba(255,170,90,0)');
    x.fillStyle = glow;
    x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,200,170,0.5)';
    [[0.18, 0.2, 90, 7], [0.7, 0.28, 110, 8], [0.4, 0.4, 130, 6], [0.82, 0.5, 80, 6], [0.15, 0.55, 100, 7]].forEach(([cx, cy, cw, ch]) => {
      x.beginPath();
      x.ellipse(cx * w, cy * h, cw, ch, 0, 0, Math.PI * 2);
      x.fill();
    });
    const hills = [
      { y: 0.8, a: 0.05, f: 2.2, ph: 0.4, c: '#b66a8a' },
      { y: 0.86, a: 0.045, f: 3.1, ph: 2.0, c: '#8e4f84' },
      { y: 0.93, a: 0.04, f: 1.7, ph: 4.1, c: '#5f3a78' },
    ];
    hills.forEach((hl) => {
      x.fillStyle = hl.c;
      x.beginPath();
      x.moveTo(0, h);
      for (let i = 0; i <= w; i += 4) x.lineTo(i, (hl.y + Math.sin((i / w) * Math.PI * hl.f + hl.ph) * hl.a) * h);
      x.lineTo(w, h);
      x.closePath();
      x.fill();
    });
  });
}

function sideTexture() {
  const r = rnd(8);
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#7a4a28';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      x.fillStyle = r() > 0.5 ? 'rgba(40,22,10,0.35)' : 'rgba(190,140,90,0.3)';
      const bw = 6 + r() * 18;
      x.fillRect(r() * w, 0, bw, h);
    }
    x.strokeStyle = 'rgba(30,16,6,0.6)';
    x.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      x.beginPath();
      x.moveTo(0, (i * h) / 6);
      x.lineTo(w, (i * h) / 6);
      x.stroke();
    }
  });
}

function buildShell({ scene: s, layout: L }) {
  const [dx] = L.door.position;
  const wood = newBag();
  const rope = newBag();
  const glow = newBag();

  const deckTop = new THREE.Mesh(new THREE.CircleGeometry(DECK_R, 40), new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.85 }));
  deckTop.rotation.x = -Math.PI / 2;
  deckTop.position.set(0, 0.004, DECK_Z);
  deckTop.receiveShadow = true;
  s.add(deckTop);
  const sidePts = [[DECK_R, 0], [DECK_R + 0.06, -0.1], [DECK_R + 0.06, -0.5], [DECK_R - 0.2, -0.85], [DECK_R - 1.0, -1.2], [DECK_R - 2.2, -1.5], [DECK_R - 3.4, -1.7], [0.01, -1.8]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  const deckSide = new THREE.Mesh(new THREE.LatheGeometry(sidePts, 40), new THREE.MeshStandardMaterial({ map: repeat(sideTexture(), 6, 1), roughness: 0.85 }));
  deckSide.position.set(0, 0, DECK_Z);
  deckSide.castShadow = true;
  deckSide.receiveShadow = true;
  s.add(deckSide);
  [-0.2, -0.42].forEach((by) => {
    const band = mesh(new THREE.TorusGeometry(DECK_R + 0.07, 0.05, 6, 40), mat(ROPE, { roughness: 0.9 }), 0, by, DECK_Z, s);
    band.rotation.x = Math.PI / 2;
    band.castShadow = false;
  });
  const rim = mesh(new THREE.TorusGeometry(DECK_R, 0.11, 8, 40), mat(WOOD, { roughness: 0.8 }), 0, 0.0, DECK_Z, s);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = false;

  const postAng = [];
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    postAng.push(a);
  }
  const railPts = [];
  postAng.forEach((a) => {
    const x = Math.cos(a) * (DECK_R - 0.12);
    const z = DECK_Z + Math.sin(a) * (DECK_R - 0.12);
    const front = Math.sin(a) > 0.55 && Math.abs(Math.cos(a)) < 0.62;
    const back = z < -2.0 && Math.abs(x) < 2.2;
    railPts.push({ x, z, skip: back });
    if (back) return;
    seg(wood, [x, 0, z], [x, front ? 0.55 : 0.95, z], 0.075, WOOD_LT);
    put(wood, SPH, WOOD_LT, x, front ? 0.58 : 0.98, z, { sx: 0.1, sy: 0.1, sz: 0.1 });
  });
  for (let k = 0; k < railPts.length; k++) {
    const a = railPts[k];
    const b = railPts[(k + 1) % railPts.length];
    if (a.skip || b.skip) continue;
    const fa = Math.sin((k / 20) * Math.PI * 2) > 0.55 && Math.abs(Math.cos((k / 20) * Math.PI * 2)) < 0.62;
    const fb = Math.sin(((k + 1) / 20) * Math.PI * 2) > 0.55 && Math.abs(Math.cos(((k + 1) / 20) * Math.PI * 2)) < 0.62;
    if (fa && fb) continue;
    const ya = fa ? 0.5 : 0.82;
    const yb = fb ? 0.5 : 0.82;
    const mid = [(a.x + b.x) / 2, Math.min(ya, yb) - 0.12, (a.z + b.z) / 2];
    seg(rope, [a.x, ya, a.z], mid, 0.032, ROPE);
    seg(rope, mid, [b.x, yb, b.z], 0.032, ROPE);
  }

  const trunkPts = [[2.35, -1.6], [2.1, -0.4], [1.95, 0.5], [1.85, 1.6], [1.76, 3.0], [1.66, 5.0], [1.5, 6.6], [1.3, 7.8]].map(([r, y]) => new THREE.Vector2(r, y));
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 40, 0, Math.PI * 2);
  const tp = trunkGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i);
    const z = tp.getZ(i);
    const y = tp.getY(i);
    const th = Math.atan2(x, z);
    const f = 1 + 0.045 * Math.sin(3 * th + y * 0.55) + 0.03 * Math.sin(5 * th - y * 0.9);
    tp.setXYZ(i, x * f, y, z * f);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ map: repeat(barkTexture(), 4, 3), roughness: 0.95 }));
  trunk.position.set(0, 0, TRUNK_Z);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  s.add(trunk);

  for (let i = 0; i < 6; i++) {
    const ang = -2.6 + (i / 5) * 5.2;
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    if (Math.cos(ang) > 0.35) continue;
    limb(wood, [[sn * 1.5, 1.4, TRUNK_Z + c * 1.5], [sn * 2.0, 0.5, TRUNK_Z + c * 2.0], [sn * 2.7, 0.02, TRUNK_Z + c * 2.7]], 0.32, 0.12, BARK, 0.15);
  }

  const plateZ = -0.84;
  const plate = mesh(cyl(1.32, 1.32, 0.9, 32), mat(0xa8733f, { roughness: 0.85 }), dx, 1.12, plateZ - 0.45, s);
  plate.rotation.x = Math.PI / 2;
  const ring = mesh(new THREE.TorusGeometry(1.32, 0.13, 10, 40), mat(WOOD_DK, { roughness: 0.8 }), dx, 1.12, plateZ - 0.0, s);
  ring.castShadow = false;
  const doorway = new THREE.Mesh(new THREE.CircleGeometry(0.98, 32), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  doorway.position.set(dx, 0.97, plateZ - 0.03);
  s.add(doorway);
  const jamb = mesh(new THREE.TorusGeometry(1.0, 0.07, 8, 36), mat(0x5a3a22, { roughness: 0.8 }), dx, 0.97, plateZ - 0.02, s);
  jamb.castShadow = false;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    put(wood, SPH, i % 2 ? 0x9a9aa8 : 0x7f7f8e, dx + Math.cos(a) * 1.32, 1.12 + Math.sin(a) * 1.32, plateZ + 0.03, { sx: 0.1, sy: 0.1, sz: 0.07 });
  }
  B(s, 0.95, 1.25, 0.9, WOOD_DK, dx - 1.45, 1.7, -1.3, 0.05);
  B(s, 0.95, 0.12, 0.96, WOOD_LT, dx - 1.45, 2.36, -1.3, 0.04);

  const signTex = labelTexture('RATS WELCOME', '#f1d7a0', '#5a3a22', 384, 112, 44);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.38), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(dx + 1.2, 0.8, -0.18);
  sign.rotation.y = -0.3;
  s.add(sign);
  B(s, 1.38, 0.46, 0.06, WOOD_DK, dx + 1.2, 0.8, -0.22, 0.03).rotation.y = -0.3;
  seg(wood, [dx + 1.2, 0, -0.2], [dx + 1.2, 0.6, -0.2], 0.06, WOOD_LT);

  const ledge = new THREE.Mesh(new THREE.CircleGeometry(LEDGE_R, 32), new THREE.MeshStandardMaterial({ map: repeat(plankTexture(), 0.6, 0.6), roughness: 0.85 }));
  ledge.rotation.x = -Math.PI / 2;
  ledge.position.set(0, LEDGE_Y + 0.004, LEDGE_Z);
  ledge.receiveShadow = true;
  s.add(ledge);
  const ledgeSide = new THREE.Mesh(new THREE.CylinderGeometry(LEDGE_R, LEDGE_R - 0.05, 0.34, 32, 1, true), mat(WOOD_DK, { roughness: 0.8, side: THREE.DoubleSide }));
  ledgeSide.position.set(0, LEDGE_Y - 0.17, LEDGE_Z);
  ledgeSide.castShadow = true;
  s.add(ledgeSide);
  const ledgeBottom = new THREE.Mesh(new THREE.CircleGeometry(LEDGE_R, 32), mat(0x6b4526, { side: THREE.DoubleSide }));
  ledgeBottom.rotation.x = Math.PI / 2;
  ledgeBottom.position.set(0, LEDGE_Y - 0.34, LEDGE_Z);
  s.add(ledgeBottom);
  const lrim = mesh(new THREE.TorusGeometry(LEDGE_R, 0.09, 8, 32), mat(WOOD, { roughness: 0.8 }), 0, LEDGE_Y, LEDGE_Z, s);
  lrim.rotation.x = Math.PI / 2;
  lrim.castShadow = false;
  [[-1.0, 1.8], [1.0, 1.8], [-1.8, 2.0], [1.8, 2.0], [-2.0, 1.3], [2.0, 1.3]].forEach(([sx, hy]) => {
    const rx = sx * 1.0;
    const rz = LEDGE_Z + Math.sqrt(Math.max(0.1, LEDGE_R * LEDGE_R - rx * rx)) - 0.15;
    const tx = rx * 0.55;
    const tz = TRUNK_Z + Math.sqrt(Math.max(0.2, 1.8 * 1.8 - tx * tx)) * 0.85;
    seg(wood, [tx, hy, tz], [rx, LEDGE_Y - 0.3, rz], 0.14, BARK);
  });
  [-1.72, 1.72].forEach((px) => {
    seg(wood, [px, LEDGE_Y, -0.6], [px, LEDGE_Y + 1.7, -0.6], 0.09, WOOD_LT);
    put(wood, SPH, WOOD_LT, px, LEDGE_Y + 1.72, -0.6, { sx: 0.13, sy: 0.13, sz: 0.13 });
  });
  for (let k = -5; k <= 5; k++) {
    const a = Math.PI / 2 + k * 0.28;
    const px = Math.cos(a) * (LEDGE_R - 0.1);
    const pz = LEDGE_Z + Math.sin(a) * (LEDGE_R - 0.1);
    if (Math.abs(px) < 1.9) continue;
    seg(wood, [px, LEDGE_Y, pz], [px, LEDGE_Y + 0.8, pz], 0.06, WOOD_LT);
    const na = Math.PI / 2 + (k + (k > 0 ? 1 : -1)) * 0.28;
    const nx = Math.cos(na) * (LEDGE_R - 0.1);
    const nz = LEDGE_Z + Math.sin(na) * (LEDGE_R - 0.1);
    if (Math.abs(nx) >= 1.9 && Math.abs(k) < 5) seg(rope, [px, LEDGE_Y + 0.75, pz], [nx, LEDGE_Y + 0.75, nz], 0.028, ROPE);
  }

  const HUT_Z = -1.9;
  const hutY0 = LEDGE_Y;
  const WALL_H = 1.9;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.0, WALL_H, 2.0), new THREE.MeshStandardMaterial({ map: repeat(hutWallTexture(), 3, 1), roughness: 0.8 }));
  cabin.position.set(0, hutY0 + WALL_H / 2, HUT_Z);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  s.add(cabin);
  const prism = new THREE.CylinderGeometry(1.27, 1.27, 3.9, 3);
  prism.rotateZ(Math.PI / 2);
  prism.rotateX(-Math.PI / 2);
  const shingle = repeat(shingleTexture(), 2, 2);
  const roof = new THREE.Mesh(prism, [new THREE.MeshStandardMaterial({ map: shingle, roughness: 0.7 }), mat(WOOD, { roughness: 0.8 }), mat(WOOD, { roughness: 0.8 })]);
  roof.scale.set(1, 1, 1.05);
  roof.position.set(0, hutY0 + WALL_H + 0.63, HUT_Z);
  roof.castShadow = true;
  s.add(roof);

  put(wood, BOX, BARK_DK, 0, hutY0 + WALL_H + 1.92, HUT_Z, { sx: 0.06, sy: 0.9, sz: 0.06 });
  put(wood, BOX, RED, 0.3, hutY0 + WALL_H + 2.15, HUT_Z, { sx: 0.6, sy: 0.3, sz: 0.04 });
  put(wood, SPH, GOLD, 0, hutY0 + WALL_H + 2.4, HUT_Z, { sx: 0.1, sy: 0.1, sz: 0.1 });
  const tilt = -0.52;
  const wz = HUT_Z + 0.58;
  const wy = hutY0 + WALL_H + 0.95;
  const dormer = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshBasicMaterial({ color: GLOW }));
  dormer.position.set(0, wy, wz + 0.04);
  dormer.rotation.x = tilt;
  s.add(dormer);
  const dring = mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 20), mat(WOOD_DK, { roughness: 0.8 }), 0, wy, wz + 0.05, s);
  dring.rotation.x = tilt;
  dring.castShadow = false;
  [[-1.51, 0], [1.51, 0]].forEach(([wx]) => {
    put(glow, SPH, GLOW, wx, hutY0 + 1.1, HUT_Z, { sx: 0.06, sy: 0.3, sz: 0.3 });
    const fr = mesh(new THREE.TorusGeometry(0.34, 0.06, 8, 20), mat(WOOD_DK, { roughness: 0.8 }), wx, hutY0 + 1.1, HUT_Z, s);
    fr.rotation.y = Math.PI / 2;
    fr.castShadow = false;
  });
  B(s, 3.2, 0.14, 2.2, WOOD_LT, 0, hutY0 + WALL_H + 0.02, HUT_Z, 0.04);

  limb(wood, [[1.3, 4.8, TRUNK_Z], [2.3, 5.3, -2.6], [3.2, 5.3, -2.0], [4.2, 5.7, -1.8]], 0.4, 0.13, BARK, 0.15);
  limb(wood, [[-1.3, 4.7, TRUNK_Z], [-2.4, 4.8, -2.8], [-3.5, 4.6, -2.6], [-4.4, 4.7, -2.4]], 0.4, 0.15, BARK, 0.15);
  limb(wood, [[0.6, 6.5, TRUNK_Z - 0.2], [2.0, 7.1, -3.4], [3.2, 7.3, -3.4]], 0.3, 0.1, BARK, 0.15);
  limb(wood, [[-0.6, 6.5, TRUNK_Z - 0.2], [-2.0, 7.1, -3.4], [-3.2, 7.1, -3.4]], 0.3, 0.1, BARK, 0.15);
  limb(wood, [[0, 7.0, TRUNK_Z], [0.2, 8.4, -3.4], [0, 9.2, -3.6]], 0.28, 0.1, BARK, 0.15);

  const P2 = { x: -4.1, y: 3.9, z: -2.35, r: 1.0 };
  const p2top = new THREE.Mesh(new THREE.CircleGeometry(P2.r, 20), new THREE.MeshStandardMaterial({ map: repeat(plankTexture(), 0.4, 0.4), roughness: 0.85 }));
  p2top.rotation.x = -Math.PI / 2;
  p2top.position.set(P2.x, P2.y + 0.004, P2.z);
  p2top.receiveShadow = true;
  s.add(p2top);
  const p2side = new THREE.Mesh(new THREE.CylinderGeometry(P2.r, P2.r - 0.04, 0.22, 20, 1, true), mat(WOOD_DK, { side: THREE.DoubleSide }));
  p2side.position.set(P2.x, P2.y - 0.11, P2.z);
  p2side.castShadow = true;
  s.add(p2side);
  const p2bot = new THREE.Mesh(new THREE.CircleGeometry(P2.r, 20), mat(0x6b4526, { side: THREE.DoubleSide }));
  p2bot.rotation.x = Math.PI / 2;
  p2bot.position.set(P2.x, P2.y - 0.22, P2.z);
  s.add(p2bot);
  seg(wood, [-3.3, 4.5, -2.6], [P2.x - 0.4, P2.y - 0.2, P2.z], 0.1, BARK);
  seg(wood, [-3.0, 4.7, -2.7], [P2.x + 0.1, P2.y - 0.2, P2.z - 0.3], 0.1, BARK);
  [[-0.8, 0.4], [0.8, 0.4], [0, -0.8]].forEach(([ox, oz]) => {
    seg(rope, [P2.x + ox, P2.y, P2.z + oz], [P2.x + ox * 0.4, 6.0, P2.z - 0.2], 0.026, ROPE);
  });
  seg(wood, [P2.x - 0.7, P2.y, P2.z + 0.6], [P2.x - 0.7, P2.y + 0.9, P2.z + 0.6], 0.05, WOOD_LT);
  seg(wood, [P2.x + 0.7, P2.y, P2.z + 0.6], [P2.x + 0.7, P2.y + 0.9, P2.z + 0.6], 0.05, WOOD_LT);
  seg(rope, [P2.x - 0.7, P2.y + 0.85, P2.z + 0.6], [P2.x + 0.7, P2.y + 0.85, P2.z + 0.6], 0.025, ROPE);

  const bridge = grp(0, 0, 0, s);
  const bw = newBag();
  const br = newBag();
  const bA = [-2.25, LEDGE_Y + 0.12, -1.7];
  const bB = [P2.x + 0.95, P2.y + 0.12, P2.z + 0.2];
  const N = 9;
  const pt = (t, off = 0) => [bA[0] + (bB[0] - bA[0]) * t, bA[1] + (bB[1] - bA[1]) * t - Math.sin(t * Math.PI) * 0.22, bA[2] + (bB[2] - bA[2]) * t + off];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = pt(t);
    put(bw, BOX, i % 2 ? WOOD : WOOD_LT, p[0], p[1], p[2], { sx: 0.2, sy: 0.07, sz: 0.85, ry: 0.4, rz: Math.atan2(bB[1] - bA[1], bA[0] - bB[0]) * 0.0 });
  }
  [-0.42, 0.42].forEach((off) => {
    for (let i = 0; i < N; i++) {
      const a = pt(i / N, off);
      const b = pt((i + 1) / N, off);
      seg(br, a, b, 0.03, ROPE);
      const ha = [a[0], a[1] + 0.7, a[2]];
      const hb = [b[0], b[1] + 0.7, b[2]];
      seg(br, ha, hb, 0.026, ROPE);
      if (i % 2 === 0) seg(br, a, ha, 0.02, ROPE_DK);
    }
    const e = pt(1, off);
    seg(br, e, [e[0], e[1] + 0.7, e[2]], 0.02, ROPE_DK);
  });
  bagMesh(bw, bridge);
  bagMesh(br, bridge);
  register('bridge', bridge, { type: 'flavour' });
  ambient.bridge = bridge;

  bagMesh(wood, s, { roughness: 0.8 });
  bagMesh(rope, s, { roughness: 0.9 }, false);
  glowMesh(glow, s);

  const sunGlow = new THREE.PointLight(0xffd9a0, 6, 12, 1.6);
  sunGlow.position.set(dx, 2.2, 1.6);
  s.add(sunGlow);
  const warm = new THREE.PointLight(0xffb870, 8, 14, 1.5);
  warm.position.set(0, 5.2, 0.5);
  s.add(warm);
}

function buildDoorPanel({ doorPivot }) {
  const cx = 0.9;
  const cy = 0.97;
  const disc = mesh(cyl(0.95, 0.95, 0.16, 36), mat(0x9a6234, { roughness: 0.6 }), cx, cy, 0, doorPivot);
  disc.rotation.x = Math.PI / 2;
  [-0.5, -0.17, 0.17, 0.5].forEach((o) => {
    const h = 2 * Math.sqrt(0.95 * 0.95 - o * o) - 0.12;
    B(doorPivot, 0.04, h, 0.18, 0x5e3a1c, cx + o, cy, 0, 0.015);
  });
  const rimR = mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 36), mat(0x5a3a22, { roughness: 0.7 }), cx, cy, 0, doorPivot);
  rimR.castShadow = false;
  [0.38, -0.34].forEach((o) => {
    const hw = Math.sqrt(0.95 * 0.95 - o * o) - 0.06;
    B(doorPivot, hw * 2, 0.1, 0.2, 0x3b3a46, cx, cy + o, 0, 0.03, { metalness: 0.5, roughness: 0.45 });
  });
  S(doorPivot, 0.1, BRASS, cx + 0.5, cy - 0.04, 0.16, { metalness: 0.5, roughness: 0.3 });
  [0.38, -0.34].forEach((o) => S(doorPivot, 0.05, 0x9a9aa8, cx - 0.82, cy + o, 0.12, { metalness: 0.5 }));
}

function buildCanopy() {
  const sc = scene();
  const g = grp(0, 0, 0, sc);
  const r = rnd(77);
  const pal = [LEAF_DK, LEAF_DK, LEAF, LEAF, LEAF, LEAF_LT, LEAF_LT, ORANGE, ORANGE, RUST, GOLD];
  const clusters = [
    [0, 7.5, -3.6, 2.6, 16], [-2.4, 7.0, -3.5, 2.1, 12], [2.5, 7.1, -3.4, 2.1, 12], [0, 6.6, -4.4, 2.8, 14],
    [-4.3, 6.0, -3.6, 1.9, 11], [-4.8, 4.6, -3.8, 1.5, 8], [4.3, 6.1, -3.4, 1.9, 11], [4.9, 4.7, -3.6, 1.5, 8],
    [3.4, 6.9, -3.4, 1.6, 9], [-3.4, 6.8, -3.5, 1.6, 9], [-2.7, 6.3, -2.5, 1.1, 6], [2.8, 6.5, -2.6, 1.1, 6],
    [-5.0, 3.8, -3.4, 1.0, 5], [5.1, 4.0, -3.2, 1.0, 5],
  ];
  clusters.forEach(([cx, cy, cz, cr, n], ci) => {
    const leaves = newBag();
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const b = Math.acos(r() * 2 - 1);
      const d = cr * (0.35 + r() * 0.55);
      const bs = cr * (0.38 + r() * 0.3);
      const c = new THREE.Color(pal[Math.floor(r() * pal.length)]).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.06);
      put(leaves, LEAFG, c, cx + Math.sin(b) * Math.cos(a) * d, cy + Math.cos(b) * d * 0.8, cz + Math.sin(b) * Math.sin(a) * d * 0.8, { sx: bs, sy: bs * 0.82, sz: bs, ry: r() * 6, shade: 0.4 });
    }
    const geo = bagGeo(leaves);
    geo.translate(-cx, -cy, -cz);
    const lm = new THREE.Mesh(geo, vcMat({ roughness: 0.8 }));
    lm.position.set(cx, cy, cz);
    lm.castShadow = true;
    lm.receiveShadow = true;
    g.add(lm);
    ghost(lm);
    ambient.leaves.push({ m: lm, ph: ci * 1.7, amp: 0.012 + (ci % 3) * 0.006 });
  });
  return g;
}

function buildBackdrop() {
  const sc = scene();
  sc.background = skyTexture();
  const g = grp(0, 0, 0, sc);
  const r = rnd(41);
  [[-9.5, -1.5, -5], [10.5, -0.5, -6], [-8, -5, 4], [9, -5.5, 3], [0, -6.5, -4], [-13, 4, -12], [13, 5, -11], [-6, -3.5, 9], [6.5, -3.8, 10]].forEach(([cx, cy, cz], ci) => {
    const clouds = newBag();
    const puffs = 4 + Math.floor(r() * 3);
    for (let k = 0; k < puffs; k++) {
      const rr = 1.2 + r() * 1.3;
      put(clouds, SPH, 0xffd9c4, cx + (k - puffs / 2) * 1.3, cy + (r() - 0.5) * 0.5, cz + (r() - 0.5) * 1.0, { sx: rr, sy: rr * 0.55, sz: rr * 0.8 });
    }
    const geo = bagGeo(clouds);
    geo.translate(-cx, -cy, -cz);
    const cm = new THREE.Mesh(geo, vcMat({ roughness: 1, emissive: 0xff9a70, emissiveIntensity: 0.35 }));
    cm.position.set(cx, cy, cz);
    g.add(cm);
    ghost(cm);
    ambient.clouds.push({ m: cm, x0: cx, ph: ci * 2.3, amp: 0.8 + (ci % 3) * 0.5 });
  });
}

function lantern(cage, glow, x, y, z, sc = 1) {
  put(glow, SPH, GLOW, x, y, z, { sx: 0.17 * sc, sy: 0.22 * sc, sz: 0.17 * sc });
  put(cage, CONE, BARK_DK, x, y + 0.25 * sc, z, { sx: 0.22 * sc, sy: 0.16 * sc, sz: 0.22 * sc });
  put(cage, STICK, BARK_DK, x, y - 0.25 * sc, z, { sx: 0.19 * sc, sy: 0.05 * sc, sz: 0.19 * sc });
  put(cage, STICK, BARK_DK, x, y + 0.36 * sc, z, { sx: 0.03 * sc, sy: 0.1 * sc, sz: 0.03 * sc });
  [[0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]].forEach(([ox, oz]) => put(cage, STICK, BARK_DK, x + ox * sc, y, z + oz * sc, { sx: 0.014 * sc, sy: 0.24 * sc, sz: 0.014 * sc }));
}

function buildDecor() {
  const sc = scene();
  const g = grp(0, 0, 0, sc);
  const cage = newBag();
  const glow = newBag();
  const lglow = newBag();
  const rope = newBag();
  const pots = newBag();
  const lanterns = [
    [-1.95, 4.15, -0.55], [1.95, 4.15, -0.55], [-1.8, 5.1, -0.9], [1.8, 5.1, -0.9],
    [-4.2, 5.1, -1.8], [-3.2, 4.0, -1.0], [2.7, 4.6, -1.6], [4.1, 5.0, -1.8], [-4.0, 1.1, -0.2], [4.0, 1.1, -0.9], [3.7, 1.1, 2.6],
  ];
  lanterns.forEach(([x, y, z], i) => {
    lantern(cage, lglow, x, y, z, i < 4 ? 1.2 : 1);
    if (y > 2) seg(rope, [x, y + 0.46, z], [x, y + 0.9 + (i % 3) * 0.3, z], 0.018, ROPE);
  });
  [-4.0, 4.0].forEach((px, k) => {
    const z = k ? -0.9 : -0.2;
    seg(cage, [px, 0, z], [px, 1.05, z], 0.07, WOOD_LT);
  });
  seg(cage, [3.7, 0, 2.6], [3.7, 1.0, 2.6], 0.07, WOOD_LT);

  const bulbCols = [GOLD, 0xff9a6a, 0xffe6a8, 0xff8fa8, 0xa8e0ff];
  const strand = (a, b, sag, n) => {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
      if (prev) seg(rope, prev, p, 0.014, 0x3a2a1a);
      if (i % 2 === 1) put(glow, SPH, bulbCols[i % bulbCols.length], p[0], p[1] - 0.07, p[2], { sx: 0.075, sy: 0.09, sz: 0.075 });
      prev = p;
    }
  };
  strand([0, 7.0, -1.9], [-1.85, 5.5, -0.5], 0.1, 12);
  strand([0, 7.0, -1.9], [1.85, 5.5, -0.5], 0.1, 12);
  strand([-2.3, 4.2, -1.8], [-4.4, 5.3, -2.3], 0.5, 12);
  strand([1.9, 5.7, -2.5], [4.2, 5.8, -1.8], 0.6, 12);

  const pot = (x, y, z, col) => {
    put(pots, STICK8, col, x, y, z, { sx: 0.3, sy: 0.14, sz: 0.3 });
    put(pots, CONE, col, x, y - 0.14, z, { sx: 0.3, sy: 0.24, sz: 0.3, rx: Math.PI });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      put(pots, LEAFG, i % 2 ? LEAF : LEAF_LT, x + Math.cos(a) * 0.22, y + 0.2, z + Math.sin(a) * 0.22, { sx: 0.2, sy: 0.14, sz: 0.2 });
      seg(rope, [x + Math.cos(a) * 0.2, y + 0.06, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.3, y - 0.55 - (i % 3) * 0.18, z + Math.sin(a) * 0.3], 0.025, LEAF);
      put(pots, LEAFG, ORANGE, x + Math.cos(a) * 0.3, y - 0.6 - (i % 3) * 0.18, z + Math.sin(a) * 0.3, { sx: 0.07, sy: 0.05, sz: 0.07 });
    }
    put(pots, LEAFG, LEAF_DK, x, y + 0.25, z, { sx: 0.28, sy: 0.2, sz: 0.28 });
    [0, 2.1, 4.2].forEach((a) => seg(rope, [x + Math.cos(a) * 0.28, y + 0.1, z + Math.sin(a) * 0.28], [x, y + 0.95, z], 0.018, ROPE));
  };
  pot(2.9, 4.3, -1.5, 0xc9622b);
  pot(-4.75, 3.1, -1.5, 0xd9a05a);

  const tails = newBag();
  const rr = rnd(5);
  for (let i = 0; i < 16; i++) {
    const x = (rr() - 0.5) * 6.4;
    const z = -1.0 + rr() * 4.8;
    if (Math.hypot(x, z - DECK_Z) > DECK_R - 0.5) continue;
    put(tails, LEAFG, i % 3 ? ORANGE : RUST, x, 0.03, z, { sx: 0.1, sy: 0.015, sz: 0.07, ry: rr() * 6 });
  }
  const tm = bagMesh(tails, g, { roughness: 0.9 }, false);
  ghost(tm);

  const FF = 34;
  const ffPos = new Float32Array(FF * 3);
  const ffCol = new Float32Array(FF * 3);
  const ffData = [];
  const fr = rnd(99);
  for (let i = 0; i < FF; i++) {
    let x;
    let y;
    let z;
    do {
      x = (fr() - 0.5) * 11;
      y = 1.4 + fr() * 6;
      z = -3.2 + fr() * 5.8;
    } while (Math.abs(x) < 1.9 && z > -3 && y > 2.5 && y < 6.8);
    ffData.push({ x, y, z, ph: fr() * 6.28, sp: 0.25 + fr() * 0.35, rad: 0.25 + fr() * 0.5, bl: 0.6 + fr() * 1.1 });
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('color', new THREE.BufferAttribute(ffCol, 3));
  const dot = canvasTexture(32, 32, (x) => {
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 32, 32);
  });
  const ffPts = new THREE.Points(ffGeo, new THREE.PointsMaterial({ map: dot, vertexColors: true, size: 11, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ffPts.frustumCulled = false;
  ffPts.raycast = () => {};
  g.add(ffPts);
  ambient.fireflies = { data: ffData, pos: ffPos, col: ffCol, geo: ffGeo };
  const lg = glowMesh(lglow, g);
  ghost(lg);
  ambient.lanternGlow = lg.material;
  const bg = glowMesh(glow, g);
  ghost(bg);
  ambient.bulbGlow = bg.material;
  ghost(bagMesh(cage, g, { roughness: 0.7 }, false));
  ghost(bagMesh(rope, g, { roughness: 0.9 }, false));
  ghost(bagMesh(pots, g, { roughness: 0.8 }, false));
}

function buildLadder() {
  const g = grp(0, 0, 0, scene());
  const w = newBag();
  const rp = newBag();
  const top = [2.3, LEDGE_Y + 0.1, -1.95];
  const bot = [2.75, 0.05, -0.2];
  [-0.38, 0.38].forEach((o) => seg(rp, [top[0] + o, top[1], top[2]], [bot[0] + o, bot[1] + 0.05, bot[2]], 0.035, ROPE));
  for (let i = 1; i <= 8; i++) {
    const t = i / 9;
    put(w, STICK8, WOOD, top[0], top[1] + (bot[1] - top[1]) * t, top[2] + (bot[2] - top[2]) * t, { sx: 0.05, sy: 0.4, sz: 0.05, rz: Math.PI / 2 });
  }
  [-0.38, 0.38].forEach((o) => put(w, SPH, ROPE_DK, top[0] + o, top[1] + 0.02, top[2], { sx: 0.07, sy: 0.07, sz: 0.07 }));
  bagMesh(w, g, { roughness: 0.8 });
  bagMesh(rp, g, { roughness: 0.9 }, false);
  register('ladder', g, { type: 'flavour' });
}

function buildHut() {
  const g = grp(0, 0, 0, scene());
  const geo = new THREE.CylinderGeometry(1.5, 1.5, 2.3, 12);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(0, LEDGE_Y + 2.2, -1.9);
  m.scale.set(1.35, 1.7, 1.0);
  g.add(m);
  register('hut', g, { type: 'flavour' });
}

function buildTapProxies() {
  const hid = new THREE.MeshBasicMaterial({ visible: false });
  const lg = grp(0, 0, 0, scene());
  [[-1.95, 4.15, -0.55, 0.5], [1.95, 4.15, -0.55, 0.5], [-1.8, 5.1, -0.9, 0.45], [1.8, 5.1, -0.9, 0.45]].forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), hid);
    m.position.set(x, y, z);
    lg.add(m);
  });
  register('lanterns', lg, { type: 'flavour' });
  const pg = grp(0, 0, 0, scene());
  const pm = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), hid);
  pm.position.set(2.9, 4.2, -1.5);
  pg.add(pm);
  register('planter', pg, { type: 'flavour' });
}

function buildEasel(L) {
  const g = placeSlot(grp(), L.clue1);
  g.scale.setScalar(1.25);
  const w = newBag();
  seg(w, [-0.5, 1.9, 0], [-0.72, 0, 0.3], 0.055, WOOD_DK);
  seg(w, [0.5, 1.9, 0], [0.72, 0, 0.3], 0.055, WOOD_DK);
  seg(w, [0, 1.8, -0.08], [0, 0, -0.85], 0.05, WOOD_DK);
  put(w, BOX, WOOD_LT, 0, 0.5, 0.2, { sx: 1.3, sy: 0.08, sz: 0.1 });
  put(w, BOX, WOOD_LT, 0, 0.22, -0.3, { sx: 0.06, sy: 0.06, sz: 0.1 });
  put(w, BOX, WOOD, 0, 0.62, 0.34, { sx: 1.1, sy: 0.07, sz: 0.28, rx: 0.2 });
  [[-0.35, 0xe8604a], [0, 0xf2b544], [0.35, 0x3fa7a0]].forEach(([px, c]) => put(w, STICK, c, px, 0.68, 0.38, { sx: 0.03, sy: 0.22, sz: 0.03, rz: Math.PI / 2, ry: 0.3 }));
  bagMesh(w, g, { roughness: 0.8 });
  const board = grp(0, 1.28, 0.12, g);
  board.rotation.x = -0.14;
  B(board, 1.34, 1.56, 0.08, WOOD_DK, 0, 0, -0.02, 0.03);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.42), new THREE.MeshBasicMaterial({ map: blueprintTexture() }));
  face.position.z = 0.04;
  board.add(face);
  [[-0.58, 0.68], [0.58, 0.68], [-0.58, -0.68], [0.58, -0.68]].forEach(([px, py]) => S(board, 0.05, 0xe8d3a2, px, py, 0.07));
  register('clue1', g, { type: 'clue', sparkleY: 2.6 });
}

function buildTelescope(L) {
  const g = placeSlot(grp(), L.clue2);
  g.scale.setScalar(1.2);
  const w = newBag();
  [[0.62, 0.2], [-0.62, 0.3], [0, -0.62]].forEach(([fx, fz]) => seg(w, [0, 1.2, 0], [fx, 0, fz], 0.045, WOOD_DK));
  put(w, SPH, BRASS, 0, 1.25, 0, { sx: 0.12, sy: 0.12, sz: 0.12 });
  const a = [-0.75, 1.0, 0.1];
  const b = [0.75, 1.75, -0.2];
  seg(w, a, b, 0.14, 0x3d6f8f, STICK8);
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  [0.18, 0.5, 0.82].forEach((t) => {
    const p = at(t);
    seg(w, [p[0] - dir.x * 0.04, p[1] - dir.y * 0.04, p[2] - dir.z * 0.04], [p[0] + dir.x * 0.04, p[1] + dir.y * 0.04, p[2] + dir.z * 0.04], 0.17, BRASS, STICK8);
  });
  const e = at(1.03);
  seg(w, at(0.98), [e[0] + dir.x * 0.12, e[1] + dir.y * 0.12, e[2] + dir.z * 0.12], 0.21, BRASS, STICK8);
  const f = at(-0.04);
  seg(w, [f[0] - dir.x * 0.22, f[1] - dir.y * 0.22, f[2] - dir.z * 0.22], at(0.04), 0.06, 0x2a2a34, STICK8);
  bagMesh(w, g, { roughness: 0.45, metalness: 0.2 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), new THREE.MeshBasicMaterial({ color: 0x9fd8ff }));
  lens.position.set(e[0] + dir.x * 0.125, e[1] + dir.y * 0.125, e[2] + dir.z * 0.125);
  lens.lookAt(lens.position.clone().add(dir));
  g.add(lens);
  const tag = grp(0.25, 0.95, 0.32, g);
  tag.rotation.z = 0.12;
  const tp = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.4), new THREE.MeshBasicMaterial({ map: labelTexture('LOOKOUT', '#f1d7a0', '#5a3a22', 256, 144, 44) }));
  tp.position.z = 0.03;
  tag.add(tp);
  B(tag, 0.78, 0.46, 0.04, WOOD_DK, 0, 0, 0, 0.02);
  register('clue2', g, { type: 'clue', sparkleY: 2.4 });
}

function buildFeeder(L) {
  const g = placeSlot(grp(), L.clue3);
  g.scale.setScalar(1.2);
  const w = newBag();
  seg(w, [0, 0, 0], [0, 1.0, 0], 0.09, WOOD_DK);
  put(w, STICK8, WOOD, 0, 0.05, 0, { sx: 0.35, sy: 0.1, sz: 0.35 });
  bagMesh(w, g, { roughness: 0.8 });
  B(g, 0.95, 0.8, 0.75, SKY_BLUE, 0, 1.43, 0, 0.06);
  [-1, 1].forEach((sd) => {
    const rf = B(g, 0.7, 0.08, 1.0, RED, sd * 0.34, 1.97, 0, 0.03);
    rf.rotation.z = -sd * 0.62;
  });
  B(g, 0.1, 0.12, 1.02, 0x8a2f26, 0, 2.23, 0, 0.03);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.19, 16), new THREE.MeshBasicMaterial({ color: 0x201820 }));
  hole.position.set(0, 1.51, 0.382);
  g.add(hole);
  C(g, 0.025, 0.025, 0.4, WOOD_LT, 0, 1.17, 0.5, 6).rotation.x = Math.PI / 2;
  B(g, 1.1, 0.07, 0.6, WOOD, 0, 1.01, 0.1, 0.03);
  const seeds = newBag();
  const sr = rnd(3);
  for (let i = 0; i < 16; i++) put(seeds, SPH_S, i % 2 ? GOLD : 0x8a5a34, (sr() - 0.5) * 0.9, 1.07, 0.1 + (sr() - 0.2) * 0.4, { sx: 0.05, sy: 0.035, sz: 0.035 });
  bagMesh(seeds, g, { roughness: 0.6 }, false);
  const card = grp(0, 0.55, 0.38, g);
  card.rotation.x = -0.08;
  B(card, 0.8, 0.6, 0.05, CREAM, 0, 0, 0, 0.02);
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), new THREE.MeshBasicMaterial({ map: labelTexture('SEED LOG', '#fff1d0', '#a8472f', 256, 180, 46) }));
  cf.position.z = 0.03;
  card.add(cf);
  const bird = grp(0.15, 2.35, 0.0, g);
  S(bird, 0.17, GOLD, 0, 0.08, 0, { roughness: 0.5 });
  S(bird, 0.11, GOLD, 0.15, 0.2, 0.02);
  const beak = mesh(new THREE.ConeGeometry(0.04, 0.1, 6), mat(ORANGE), 0.27, 0.19, 0.02, bird);
  beak.rotation.z = -Math.PI / 2;
  S(bird, 0.02, 0x201820, 0.2, 0.24, 0.1);
  register('clue3', g, { type: 'clue', sparkleY: 2.9 });
}

function buildMailbox(L) {
  const g = placeSlot(grp(), L.hideA);
  g.scale.setScalar(1.15);
  const w = newBag();
  seg(w, [0, 0, 0], [0, 1.15, 0], 0.085, WOOD_DK);
  put(w, STICK8, WOOD, 0, 0.05, 0, { sx: 0.3, sy: 0.1, sz: 0.3 });
  put(w, BOX, WOOD, 0, 1.18, 0, { sx: 0.5, sy: 0.08, sz: 0.7 });
  for (let i = 0; i < 4; i++) put(w, LEAFG, i % 2 ? LEAF : LEAF_LT, 0.1 * (i % 2 ? 1 : -1), 0.2 + i * 0.22, 0.04, { sx: 0.1, sy: 0.07, sz: 0.1 });
  bagMesh(w, g, { roughness: 0.8 });
  const metal = { roughness: 0.28, metalness: 0.35 };
  B(g, 0.82, 0.4, 0.95, TEAL, 0, 1.4, 0, 0.05, metal);
  const arch = mesh(cyl(0.41, 0.41, 0.95, 20), mat(TEAL, metal), 0, 1.6, 0, g);
  arch.rotation.x = Math.PI / 2;
  arch.scale.set(1, 1, 1);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), new THREE.MeshBasicMaterial({ color: 0x1c1a24 }));
  mouth.position.set(0, 1.58, 0.481);
  g.add(mouth);
  B(g, 0.82, 0.22, 0.02, 0x2e857f, 0, 1.32, 0.485, 0.01, metal);
  B(g, 0.38, 0.28, 0.02, CREAM, 0.08, 1.7, 0.5, 0.01).rotation.z = 0.15;
  B(g, 0.06, 0.5, 0.05, 0x9a9aa8, 0.46, 1.45, 0.1, 0.02, metal);
  B(g, 0.24, 0.16, 0.05, RED, 0.5, 1.72, 0.1, 0.03);
  S(g, 0.07, 0xc9d0d8, 0, 1.12, 0.52, metal);
  register('hideA', g, { type: 'hide', sparkleY: 2.5 });
}

function buildHammock(L) {
  const g = placeSlot(grp(), L.hideB);
  g.scale.setScalar(1.15);
  const w = newBag();
  [-1.05, 1.05].forEach((px) => {
    seg(w, [px, 0, 0], [px, 1.6, 0], 0.11, BARK);
    put(w, STICK8, WOOD_DK, px, 0.05, 0, { sx: 0.3, sy: 0.1, sz: 0.3 });
    put(w, SPH, WOOD_LT, px, 1.62, 0, { sx: 0.13, sy: 0.13, sz: 0.13 });
  });
  const rp = newBag();
  [-1, 1].forEach((sd) => {
    seg(rp, [sd * 1.05, 1.55, 0], [sd * 0.78, 1.18, 0], 0.025, ROPE);
    [-0.3, 0.3].forEach((oz) => seg(rp, [sd * 0.97, 1.4, 0], [sd * 0.76, 1.1, oz], 0.018, ROPE));
  });
  bagMesh(w, g, { roughness: 0.85 });
  bagMesh(rp, g, { roughness: 0.9 }, false);
  const plane = new THREE.PlaneGeometry(2, 1, 16, 6);
  const pa = plane.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const u = pa.getX(i);
    const v = pa.getY(i);
    const lens = Math.sqrt(Math.max(0, 1 - u * u));
    pa.setXYZ(i, u * 0.8, 1.05 - 0.4 * (1 - u * u) + 0.14 * v * v * (0.3 + lens), v * 0.46 * (0.4 + 0.6 * lens));
  }
  plane.computeVertexNormals();
  const tex = hammockTexture();
  const cloth = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide }));
  cloth.castShadow = true;
  cloth.receiveShadow = true;
  g.add(cloth);
  const pill = mesh(sphere(0.25, 12, 8), mat(CREAM, { roughness: 0.9 }), -0.45, 0.78, 0.03, g);
  pill.scale.set(1.1, 0.5, 0.8);
  const blank = mesh(cyl(0.12, 0.12, 0.5, 10), mat(0xe8604a, { roughness: 0.9 }), 0.35, 0.74, 0.0, g);
  blank.rotation.x = Math.PI / 2;
  blank.scale.set(1, 1, 1);
  register('hideB', g, { type: 'hide', sparkleY: 2.2 });
}

function buildTire(L) {
  const g = placeSlot(grp(), L.hideC);
  g.scale.setScalar(1.15);
  const pivot = grp(0, 4.5, 0, g);
  const inner = grp(0, -4.5, 0, pivot);
  const w = newBag();
  seg(w, [0, 4.5, 0], [0.02, 1.6, 0], 0.04, ROPE);
  seg(w, [0.06, 4.5, 0.05], [0.0, 1.6, 0.05], 0.03, ROPE_DK);
  put(w, SPH, ROPE_DK, 0, 1.62, 0, { sx: 0.1, sy: 0.1, sz: 0.1 });
  put(w, SPH, ROPE_DK, 0.02, 4.45, 0, { sx: 0.12, sy: 0.12, sz: 0.12 });
  bagMesh(w, inner, { roughness: 0.9 }, false);
  const tire = mesh(new THREE.TorusGeometry(0.56, 0.26, 12, 28), mat(0x2f2c36, { roughness: 0.85 }), 0, 0.98, 0, inner);
  tire.rotation.set(-0.12, 0.35, 0);
  const hole = mesh(new THREE.TorusGeometry(0.56, 0.1, 8, 24), mat(0x4a4654, { roughness: 0.8 }), 0, 0.98, 0.0, inner);
  hole.rotation.set(-0.12, 0.35, 0);
  hole.position.z = 0.17;
  hole.position.x = 0.05;
  hole.castShadow = false;
  ambient.swing = pivot;
  register('hideC', g, { type: 'hide', sparkleY: 5.0 });
}

function buildNoteStand(L) {
  const [nx, , nz] = L.note.position;
  const g = grp(nx, 0, nz - 0.3, scene());
  const w = newBag();
  seg(w, [0, 0, 0], [0, 1.7, 0], 0.08, WOOD_DK);
  put(w, STICK8, WOOD, 0, 0.05, 0, { sx: 0.32, sy: 0.1, sz: 0.32 });
  put(w, BOX, WOOD_LT, 0, 1.7, 0, { sx: 1.0, sy: 0.08, sz: 0.1 });
  put(w, SPH, GOLD, 0, 1.82, 0, { sx: 0.1, sy: 0.1, sz: 0.1 });
  bagMesh(w, g, { roughness: 0.8 });
  B(g, 1.9, 1.5, 0.07, WOOD_DK, 0, 1.4, -0.03, 0.04);
}

function buildBoardFrame(L) {
  const [bx, by, bz] = L.board.position;
  B(scene(), 3.5, 2.0, 0.12, WOOD_DK, bx, by, bz - 0.2, 0.06);
  B(scene(), 3.6, 0.16, 0.34, WOOD_LT, bx, by - 1.04, bz - 0.12, 0.04);
  B(scene(), 3.6, 0.16, 0.3, WOOD_LT, bx, by + 1.04, bz - 0.12, 0.04);
  [-1, 1].forEach((sd) => {
    S(scene(), 0.09, BRASS, bx + sd * 1.6, by + 1.04, bz + 0.02, { metalness: 0.4 });
  });
}

function standNote() {
  const note = interactables.get('note').root;
  note.rotation.x = 1.0;
  note.scale.setScalar(1.8);
  note.position.y = 1.55;
  note.position.z += 0.1;
  interactables.get('board').root.scale.set(1.25, 1.9, 1.2);
}

function animateTreehouse(time) {
  if (ambient.swing) {
    ambient.swing.rotation.z = Math.sin(time * 0.9) * 0.09;
    ambient.swing.rotation.x = Math.sin(time * 0.63 + 1) * 0.035;
  }
  if (ambient.bridge) {
    ambient.bridge.rotation.z = Math.sin(time * 1.3) * 0.006;
    ambient.bridge.position.y = Math.sin(time * 1.9) * 0.025;
  }
  ambient.leaves.forEach((l) => {
    l.m.rotation.z = Math.sin(time * 0.7 + l.ph) * l.amp;
    l.m.rotation.x = Math.sin(time * 0.5 + l.ph * 1.3) * l.amp * 0.6;
  });
  ambient.clouds.forEach((c) => {
    c.m.position.x = c.x0 + Math.sin(time * 0.05 + c.ph) * c.amp * 2.2;
  });
  if (ambient.lanternGlow) {
    const f = 0.9 + 0.07 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 11.9 + 1.2) + 0.03 * Math.sin(time * 3.1);
    ambient.lanternGlow.color.setScalar(Math.min(1, f));
  }
  if (ambient.bulbGlow) ambient.bulbGlow.color.setScalar(0.88 + 0.12 * Math.sin(time * 2.2));
  const ff = ambient.fireflies;
  if (ff) {
    ff.data.forEach((d, i) => {
      const t = time * d.sp + d.ph;
      ff.pos[i * 3] = d.x + Math.sin(t) * d.rad + Math.sin(t * 2.3) * 0.12;
      ff.pos[i * 3 + 1] = d.y + Math.sin(t * 1.4 + 1) * d.rad * 0.7;
      ff.pos[i * 3 + 2] = d.z + Math.cos(t * 0.9) * d.rad * 0.6;
      const b = Math.max(0, Math.sin(time * d.bl + d.ph * 3));
      const v = 0.12 + 0.88 * b * b;
      ff.col[i * 3] = v;
      ff.col[i * 3 + 1] = v * 0.93;
      ff.col[i * 3 + 2] = v * 0.45;
    });
    ff.geo.attributes.position.needsUpdate = true;
    ff.geo.attributes.color.needsUpdate = true;
  }
}

export function buildTreehouse({ layout: L }) {
  Object.assign(ambient, { swing: null, bridge: null, leaves: [], clouds: [], lanternGlow: null, bulbGlow: null, fireflies: null });
  buildBackdrop();
  buildCanopy();
  buildDecor();
  buildLadder();
  buildHut();
  buildTapProxies();
  buildEasel(L);
  buildTelescope(L);
  buildFeeder(L);
  buildMailbox(L);
  buildHammock(L);
  buildTire(L);
  buildNoteStand(L);
  buildBoardFrame(L);
  standNote();
  animateTreehouse(0, 0);
  return animateTreehouse;
}

export const treehouseTheme = {
  ready: true,
  layout,
  camera,
  lighting,
  music,
  base: { shell: buildShell, doorPanel: buildDoorPanel, lockX: -1.45 },
  build: buildTreehouse,
};
