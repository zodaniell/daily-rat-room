import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, planeWithTexture, register, sceneRef, interactables } from '../scene/builders.js';
import { placeSlot } from './contract.js';

const DEEP = 0x0b3f50;
const TEAL = 0x2a8f94;
const TEAL_LT = 0x6fd6d0;
const AQUA = 0x8ff4ee;
const WOOD = 0x9a6a43;
const WOOD_DK = 0x6c4529;
const SAND = 0xe8d3a2;
const SAND_DK = 0xc9a977;
const BRASS = 0xe2a84a;
const CORAL = 0xf0705c;
const PINK = 0xff9fb0;
const AMBER = 0xffc15e;
const CREAM = 0xfff1d2;
const MUSTARD = 0xf2b134;
const PLUM = 0x8a4f7d;
const GREEN = 0x4fbf8a;

const BACK = -4.0;
const Y1 = 3.2;
const Y2 = 6.7;
const Y3 = 10.2;
const IW1 = 3.0;
const IW2 = 2.7;
const IW3 = 1.9;
const FRONT_Z = 2.6;
const DECK_Z = -1.6;

const BOOK_COLORS = [0xf0705c, 0xf2b134, 0x2a9d9a, 0x8a4f7d, 0xf3e3c0, 0x7fd1ae, 0xf08ba0, 0x2b5aa0, 0xf08a3e, 0xb94a3a, 0x58b66f, 0xd9c36a];

const layout = {
  clue1: { position: [-1.7, 1.5, -2.85], rotation: 0 },
  clue2: { position: [-0.45, Y1, -2.5], rotation: 0 },
  clue3: { position: [1.95, 5.3, -3.62], rotation: 0 },
  hideA: { position: [1.25, Y1, -2.7], rotation: 0.3 },
  hideB: { position: [-1.5, 0, -0.1], rotation: 0.25 },
  hideC: { position: [-1.8, Y1, -2.9], rotation: 0.3 },
  note: { position: [0.0, 0.95, -0.9] },
  board: { position: [-1.2, 5.0, -3.4], rotation: -Math.PI / 2 },
  door: { position: [1.7, 0, -3.86] },
  ratStart: { position: [0.55, 0.05, 1.6], rotation: 0 },
  walk: { minX: -2.7, maxX: 2.7, minZ: -2.3, maxZ: 2.4, blocked: [[-3.2,-0.55,-2.7,-2.3], [2.55,3.2,-2.7,1.45], [-3.2,-2.55,-2.45,-0.8], [-1.95,-1.05,-1.95,-1.55], [-0.95,0.7,-1.2,-0.8], [-3.2,-2.3,-0.95,-0.55], [-2.2,-0.8,-0.95,-0.55], [-0.7,0.7,-0.95,-0.55], [-3.2,-2.55,-0.7,1.45], [-2.45,-0.55,-0.7,-0.3], [-2.45,-0.8,-0.45,0.2], [-2.2,-1.05,0.05,0.45], [0.3,2.2,0.8,1.7]] },
};

const camera = {
  landscape: { position: [0, 6.6, 14.0], target: [0, 6.0, -3.5], fov: 44 },
  portrait: { position: [0, 5.4, 16.4], target: [0, 4.9, -3.5], fov: 42 },
  fit: { ref: 0.46, min: 1, max: 1.5 },
  orbit: { azLimit: 0.2, dragSpeed: 0.004, sway: 0.018 },
};

const lighting = {
  background: 0x0b4a5c,
  hemi: [0x8ad8e0, 0x1c4d5c, 0.9],
  key: { color: 0xdafcff, intensity: 1.45, position: [3, 12, 8] },
};

const music = {
  bpm: 62, spb: 16, root: 57, reg: 12, third: 4, swing: 0.1,
  scale: [0, 3, 5, 7, 10],
  prog: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 10, 14]],
  bass: { 0: 'r', 8: 'f' },
  lead: { type: 'triangle', cut: 1500, attack: 0.03, len: 3.5, vol: 0.05, partial: 2 },
  density: 0.4, kick: [], hat: [], arp: [3, 7, 11, 14], pad: 0.05,
};

const ambient = { jelly: null, jellyBase: 0, tentacles: [], rays: [], caustics: [], kelp: [], bubbles: null, bubbleData: null, glints: [], fish: [] };

const B = (p, w, h, d, c, x, y, z, r = 0.05, o = {}) => mesh(rbox(w, h, d, r), mat(c, o), x, y, z, p);
const glowMat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const ghost = (o) => {
  o.raycast = () => {};
  return o;
};
const scene = () => sceneRef.scene;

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

function backdropTexture() {
  return canvasTexture(256, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#4fc7c0');
    g.addColorStop(0.25, '#1f8a9a');
    g.addColorStop(0.6, '#0e5470');
    g.addColorStop(1, '#06283f');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,0.07)';
    [[30, 60], [90, 40], [150, 80], [210, 50]].forEach(([bx, bw]) => {
      x.beginPath();
      x.moveTo(bx, 0);
      x.lineTo(bx + bw, 0);
      x.lineTo(bx + bw * 2.2 - 30, h * 0.7);
      x.lineTo(bx + bw * 1.2 - 40, h * 0.7);
      x.fill();
    });
    x.fillStyle = 'rgba(8,52,72,0.55)';
    for (let i = 0; i < 5; i++) {
      const bx = 10 + i * 52;
      x.fillRect(bx, h - 150 - (i % 3) * 30, 18, 150 + (i % 3) * 30);
      x.beginPath();
      x.arc(bx + 9, h - 150 - (i % 3) * 30, 14, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 0; i < 26; i++) {
      x.beginPath();
      x.arc(((i * 97) % w) | 0, ((i * 53) % (h * 0.8)) | 0, 1 + (i % 3), 0, Math.PI * 2);
      x.fill();
    }
  });
}

function woodTexture(a, b, planks = 6, vertical = true) {
  return canvasTexture(256, 256, (x, w, h) => {
    for (let i = 0; i < planks; i++) {
      x.fillStyle = i % 2 ? a : b;
      if (vertical) x.fillRect((i * w) / planks, 0, w / planks, h);
      else x.fillRect(0, (i * h) / planks, w, h / planks);
      x.fillStyle = 'rgba(0,0,0,0.28)';
      if (vertical) x.fillRect((i * w) / planks, 0, 3, h);
      else x.fillRect(0, (i * h) / planks, w, 3);
      x.fillStyle = 'rgba(0,0,0,0.12)';
      for (let k = 0; k < 3; k++) {
        const o = ((i * 71 + k * 97) % 200) + 20;
        if (vertical) x.fillRect((i * w) / planks + 8 + k * 7, o, 2, 36);
        else x.fillRect(o, (i * h) / planks + 8 + k * 7, 36, 2);
      }
    }
  });
}

function floorTexture() {
  return canvasTexture(512, 512, (x, w, h) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      x.fillStyle = i % 2 ? '#8a6e52' : '#7b6048';
      x.fillRect((i * w) / n, 0, w / n, h);
      x.fillStyle = 'rgba(20,10,0,0.32)';
      x.fillRect((i * w) / n, 0, 3, h);
      for (let k = 0; k < 4; k++) {
        x.fillStyle = 'rgba(0,0,0,0.1)';
        x.fillRect((i * w) / n + 10 + k * 8, (i * 83 + k * 131) % 460, 2, 40);
      }
    }
    x.fillStyle = 'rgba(232,211,162,0.32)';
    [[60, 440, 110, 40], [400, 470, 90, 36], [250, 300, 70, 24], [450, 120, 60, 22], [40, 120, 50, 20]].forEach(([cx, cy, rw, rh]) => {
      x.beginPath();
      x.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      x.fill();
    });
    x.fillStyle = 'rgba(40,160,170,0.16)';
    x.fillRect(0, 0, w, h);
  });
}

function wallTexture() {
  return canvasTexture(256, 256, (x, w, h) => {
    const n = 4;
    for (let i = 0; i < n; i++) {
      x.fillStyle = i % 2 ? '#2b6a74' : '#337581';
      x.fillRect((i * w) / n, 0, w / n, h);
      x.fillStyle = 'rgba(0,0,0,0.3)';
      x.fillRect((i * w) / n, 0, 3, h);
    }
    x.fillStyle = 'rgba(160,230,220,0.18)';
    for (let i = 0; i < 18; i++) {
      x.beginPath();
      x.arc(((i * 61) % w) | 0, ((i * 37) % h) | 0, 2 + (i % 3), 0, Math.PI * 2);
      x.fill();
    }
  });
}

function causticTexture(seed) {
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    const r = rnd(seed);
    for (let k = 0; k < 14; k++) {
      const f = 1 + Math.floor(r() * 3);
      const g = 1 + Math.floor(r() * 3);
      const ph = r() * 6.28;
      const ph2 = r() * 6.28;
      const base = (k / 14) * h;
      x.strokeStyle = `rgba(190,255,245,${0.35 + r() * 0.3})`;
      x.lineWidth = 2 + r() * 3;
      x.beginPath();
      for (let i = 0; i <= 64; i++) {
        const px = (i / 64) * w;
        const py = base + 14 * Math.sin((i / 64) * Math.PI * 2 * f + ph) + 9 * Math.sin((i / 64) * Math.PI * 2 * g * 2 + ph2);
        if (i) x.lineTo(px, py);
        else x.moveTo(px, py);
      }
      x.stroke();
    }
    x.strokeStyle = 'rgba(190,255,245,0.35)';
    for (let k = 0; k < 8; k++) {
      const bx = (k / 8) * w + 10;
      const ph = r() * 6.28;
      x.lineWidth = 2;
      x.beginPath();
      for (let i = 0; i <= 64; i++) {
        const py = (i / 64) * h;
        const px = bx + 12 * Math.sin((i / 64) * Math.PI * 2 * 2 + ph);
        if (i) x.lineTo(px, py);
        else x.moveTo(px, py);
      }
      x.stroke();
    }
  });
}

function bubbleTexture() {
  return canvasTexture(64, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const g = x.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, 29);
    g.addColorStop(0, 'rgba(200,255,250,0.05)');
    g.addColorStop(0.8, 'rgba(200,255,250,0.28)');
    g.addColorStop(1, 'rgba(235,255,255,0.9)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(w / 2, h / 2, 29, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.95)';
    x.beginPath();
    x.arc(w * 0.36, h * 0.34, 6, 0, Math.PI * 2);
    x.fill();
  });
}

function roseTexture() {
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#3a2418';
    x.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const cols = ['#f0705c', '#ffc15e', '#2ab6b0', '#fff1d2', '#ff9fb0', '#4fbf8a'];
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      x.fillStyle = cols[i % cols.length];
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, w / 2 - 6, a0, a1);
      x.closePath();
      x.fill();
      x.fillStyle = cols[(i + 3) % cols.length];
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, w * 0.27, a0, a1);
      x.closePath();
      x.fill();
    }
    x.strokeStyle = '#3a2418';
    x.lineWidth = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(cx + Math.cos(a) * (w / 2), cy + Math.sin(a) * (w / 2));
      x.stroke();
    }
    x.beginPath();
    x.arc(cx, cy, w * 0.27, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = '#fff6d8';
    x.beginPath();
    x.arc(cx, cy, w * 0.09, 0, Math.PI * 2);
    x.fill();
  });
}

function globeTexture() {
  return canvasTexture(256, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2d9fd0');
    g.addColorStop(1, '#1b6fb0');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#e8d3a2';
    [[50, 50, 30, 20], [120, 70, 26, 30], [190, 45, 36, 18], [225, 90, 18, 12], [20, 95, 16, 10]].forEach(([cx, cy, rw, rh]) => {
      x.beginPath();
      x.ellipse(cx, cy, rw, rh, 0.4, 0, Math.PI * 2);
      x.fill();
    });
    x.fillStyle = '#6fbf7a';
    [[52, 48, 18, 11], [120, 66, 14, 18], [192, 44, 22, 10]].forEach(([cx, cy, rw, rh]) => {
      x.beginPath();
      x.ellipse(cx, cy, rw, rh, 0.4, 0, Math.PI * 2);
      x.fill();
    });
    x.strokeStyle = 'rgba(255,255,255,0.28)';
    x.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      x.beginPath();
      x.moveTo(0, (i * h) / 6);
      x.lineTo(w, (i * h) / 6);
      x.stroke();
    }
    for (let i = 1; i < 12; i++) {
      x.beginPath();
      x.moveTo((i * w) / 12, 0);
      x.lineTo((i * w) / 12, h);
      x.stroke();
    }
  });
}

function chartTexture() {
  return canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#f2dfae';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#a97c48';
    x.lineWidth = 6;
    x.strokeRect(5, 5, w - 10, h - 10);
    x.fillStyle = '#9fd6d6';
    x.beginPath();
    x.roundRect(22, 24, w - 44, h - 48, 18);
    x.fill();
    x.fillStyle = '#e6c98a';
    x.beginPath();
    x.ellipse(80, 90, 34, 24, 0.3, 0, Math.PI * 2);
    x.ellipse(170, 70, 26, 30, -0.3, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = '#c0392b';
    x.lineWidth = 4;
    x.setLineDash([9, 7]);
    x.beginPath();
    x.moveTo(60, 120);
    x.quadraticCurveTo(110, 40, 175, 78);
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = '#c0392b';
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(163, 66);
    x.lineTo(187, 90);
    x.moveTo(187, 66);
    x.lineTo(163, 90);
    x.stroke();
    x.strokeStyle = '#7a5a3a';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(w - 50, h - 46, 16, 0, Math.PI * 2);
    x.moveTo(w - 50, h - 66);
    x.lineTo(w - 50, h - 26);
    x.moveTo(w - 70, h - 46);
    x.lineTo(w - 30, h - 46);
    x.stroke();
  });
}

function pageTexture(left) {
  return canvasTexture(128, 160, (x, w, h) => {
    x.fillStyle = '#fff3d6';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#b79a68';
    x.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      x.beginPath();
      x.moveTo(16, 22 + i * 16);
      x.lineTo(w - 16 - ((i * 23) % 30), 22 + i * 16);
      x.stroke();
    }
    x.fillStyle = left ? '#f0705c' : '#2a9d9a';
    x.beginPath();
    x.arc(w / 2, h - 22, 9, 0, Math.PI * 2);
    x.fill();
    const g = x.createLinearGradient(left ? w : 0, 0, left ? w - 24 : 24, 0);
    g.addColorStop(0, 'rgba(120,80,30,0.3)');
    g.addColorStop(1, 'rgba(120,80,30,0)');
    x.fillStyle = g;
    x.fillRect(left ? w - 24 : 0, 0, 24, h);
  });
}

function labelTexture(w, h, bg, fg, text, size) {
  return canvasTexture(w, h, (x) => {
    x.fillStyle = bg;
    x.beginPath();
    x.roundRect(2, 2, w - 4, h - 4, h * 0.3);
    x.fill();
    x.fillStyle = fg;
    x.font = `bold ${size}px system-ui, -apple-system, sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + 2);
  });
}

function makeStore() {
  return { pos: [], nor: [], col: [] };
}

const FACES = [
  [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
  [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
  [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
  [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
];

function addBox(st, cx, cy, cz, sx, sy, sz, color, q = null) {
  const c = new THREE.Color(color);
  const t = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (const [n, cs] of FACES) {
    nv.set(n[0], n[1], n[2]);
    if (q) nv.applyQuaternion(q);
    const vs = cs.map(([a, b, d]) => {
      t.set((a * sx) / 2, (b * sy) / 2, (d * sz) / 2);
      if (q) t.applyQuaternion(q);
      return [t.x + cx, t.y + cy, t.z + cz];
    });
    [0, 1, 2, 0, 2, 3].forEach((i) => {
      st.pos.push(vs[i][0], vs[i][1], vs[i][2]);
      st.nor.push(nv.x, nv.y, nv.z);
      st.col.push(c.r, c.g, c.b);
    });
  }
}

function storeMesh(st, parent) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(st.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(st.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(st.col, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function local(kind, w0, u, v, w, su, sv, sw) {
  if (kind === 'back') return [u, v, w0 + w, su, sv, sw];
  if (kind === 'left') return [w0 + w, v, u, sw, sv, su];
  return [w0 - w, v, u, sw, sv, su];
}

function addLocal(st, kind, w0, u, v, w, su, sv, sw, color) {
  const [x, y, z, sx, sy, sz] = local(kind, w0, u, v, w, su, sv, sw);
  addBox(st, x, y, z, sx, sy, sz, color);
}

function addShelfRow(st, r, kind, w0, u0, u1, y, hMax, depth, gaps = []) {
  addLocal(st, kind, w0, (u0 + u1) / 2, y - 0.05, depth / 2, u1 - u0, 0.1, depth, WOOD);
  let u = u0 + 0.06;
  while (u < u1 - 0.12) {
    const gap = gaps.find(([g0, g1]) => u + 0.1 > g0 && u < g1);
    if (gap) {
      u = gap[1] + 0.02;
      continue;
    }
    if (r() < 0.07) {
      u += 0.18;
      continue;
    }
    const t = 0.11 + r() * 0.14;
    const h = hMax * (0.6 + r() * 0.4);
    const d = depth * (0.7 + r() * 0.28);
    const color = BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)];
    addLocal(st, kind, w0, u + t / 2, y + h / 2, d / 2 + (depth - d) * 0.4, t, h, d, color);
    if (r() < 0.6) {
      addLocal(st, kind, w0, u + t / 2, y + h * 0.7, d / 2 + (depth - d) * 0.4 + d / 2 + 0.006, t * 0.92, h * 0.12, 0.014, r() < 0.5 ? CREAM : BRASS);
    }
    u += t + 0.005;
  }
}

function addShelfUnit(st, r, kind, w0, u0, u1, ys, hMax, depth, gaps = []) {
  ys.forEach((y) => addShelfRow(st, r, kind, w0, u0, u1, y, hMax, depth, gaps));
  const top = ys[ys.length - 1] + hMax + 0.12;
  const bot = ys[0] - 0.1;
  [u0, u1].forEach((u) => addLocal(st, kind, w0, u, (top + bot) / 2, depth / 2, 0.12, top - bot, depth, WOOD_DK));
  addLocal(st, kind, w0, (u0 + u1) / 2, top, depth / 2, u1 - u0 + 0.12, 0.1, depth + 0.04, WOOD_DK);
}

function buildStatic(parent) {
  const st = makeStore();
  const r = rnd(7);
  addShelfUnit(st, r, 'back', BACK, -2.95, -0.7, [0.2, 1.05, 1.9], 0.72, 0.5);
  addShelfUnit(st, r, 'left', -IW1, -3.6, 1.3, [0.2, 1.05, 1.9, 2.75], 0.62, 0.42);
  addShelfUnit(st, r, 'right', IW1, -3.6, 1.3, [0.2, 1.05, 1.9, 2.75], 0.62, 0.42);
  addShelfUnit(st, r, 'back', BACK, -2.55, 2.55, [3.3, 4.25, 5.2, 6.15], 0.72, 0.5, [[1.4, 2.5, 5.2]].map(([a, b]) => [a, b]));
  addShelfUnit(st, r, 'left', -IW2, -3.6, -0.8, [3.3, 4.25, 5.2, 6.15], 0.66, 0.4);
  addShelfUnit(st, r, 'right', IW2, -3.6, -0.8, [3.3, 4.25, 5.2, 6.15], 0.66, 0.4);

  const up = new THREE.Vector3(0, 1, 0);
  const lx = -2.6;
  const from = new THREE.Vector3(lx, 0, -0.1);
  const to = new THREE.Vector3(lx, Y1 + 0.55, DECK_Z - 0.18);
  const dir = to.clone().sub(from);
  const len = dir.length();
  dir.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
  const mid = from.clone().add(to).multiplyScalar(0.5);
  [-0.32, 0.32].forEach((o) => addBox(st, mid.x + o, mid.y, mid.z, 0.12, len, 0.12, WOOD_DK, q));
  for (let t = 0.3; t < len - 0.15; t += 0.42) {
    const p = from.clone().addScaledVector(dir, t);
    addBox(st, p.x, p.y, p.z, 0.66, 0.09, 0.09, WOOD, q);
  }

  const ry = Y1 + 0.6;
  const segs = [[-2.12, 2.7]];
  segs.forEach(([a, b]) => {
    addBox(st, (a + b) / 2, ry, DECK_Z, b - a, 0.12, 0.14, WOOD_DK);
    addBox(st, (a + b) / 2, Y1 + 0.16, DECK_Z, b - a, 0.08, 0.1, WOOD_DK);
    for (let x = a + 0.2; x < b - 0.05; x += 0.42) addBox(st, x, Y1 + 0.37, DECK_Z, 0.09, 0.42, 0.09, WOOD);
  });
  addBox(st, -2.95, ry - 0.25, DECK_Z, 0.14, 1.0, 0.14, WOOD_DK);
  addBox(st, -2.95, Y1 + 0.78, DECK_Z, 0.22, 0.1, 0.22, SAND);
  addBox(st, 2.7, ry - 0.2, DECK_Z, 0.2, 1.0, 0.2, WOOD_DK);
  addBox(st, 2.7, Y1 + 0.82, DECK_Z, 0.3, 0.12, 0.3, SAND);
  addBox(st, -2.1, ry - 0.2, DECK_Z, 0.2, 1.0, 0.2, WOOD_DK);
  addBox(st, -2.1, Y1 + 0.82, DECK_Z, 0.3, 0.12, 0.3, SAND);
  storeMesh(st, scene());
}

function buildBackdrop(s) {
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), new THREE.MeshBasicMaterial({ map: backdropTexture(), fog: false }));
  bd.position.set(0, 8, -24);
  s.add(bd);
}

function kelp(parent, x, z, h, color, phase) {
  const pivot = grp(x, 0, z, parent);
  const n = 8;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = 0.2 * (1 - t * 0.55);
    const ox = Math.sin(t * 3.2 + phase) * 0.22 * t;
    pos.push(ox - w, t * h, 0, ox + w, t * h, 0);
    if (i) idx.push((i - 1) * 2, (i - 1) * 2 + 1, i * 2, (i - 1) * 2 + 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color, { side: THREE.DoubleSide, roughness: 0.7 }));
  pivot.add(m);
  ambient.kelp.push({ pivot, phase, amp: 0.08 + (phase % 3) * 0.02 });
}

function coral(parent, x, z, s, colors, seed) {
  const g = grp(x, 0, z, parent);
  const r = rnd(seed);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const h = (0.7 + r() * 0.8) * s;
    const c = colors[i % colors.length];
    const f = grp(Math.cos(a) * 0.28 * s, 0, Math.sin(a) * 0.28 * s, g);
    f.rotation.z = Math.cos(a) * 0.4;
    f.rotation.x = -Math.sin(a) * 0.4;
    mesh(cyl(0.07 * s, 0.13 * s, h, 8), mat(c, { roughness: 0.6 }), 0, h / 2, 0, f).castShadow = false;
    mesh(sphere(0.11 * s, 8, 6), mat(c, { roughness: 0.6 }), 0, h + 0.02, 0, f).castShadow = false;
  }
  return g;
}

function buildSeabed(s) {
  const sandM = mat(SAND_DK, { roughness: 0.95 });
  mesh(rbox(30, 1.2, 16, 0.5), sandM, 0, -0.78, -1.5, s).castShadow = false;
  [[-5.4, -1.2, 2.6, 0.8], [5.6, -0.6, 2.8, 0.9], [-7.5, -4, 3.4, 1.1], [7.8, -3.2, 3.2, 1.0], [0, 4.6, 3.6, 0.6]].forEach(([mx, mz, mr, mh]) => {
    const m = mesh(sphere(mr, 18, 10), mat(SAND, { roughness: 0.95 }), mx, -0.15, mz, s);
    m.scale.y = mh / mr;
    m.castShadow = false;
  });
  coral(s, -4.6, 1.2, 1.3, [CORAL, 0xff9d4a, PINK], 3);
  coral(s, -5.9, -1.4, 1.0, [0xb36bd1, PINK], 5);
  coral(s, 4.9, 0.8, 1.35, [0xff9d4a, CORAL, MUSTARD], 9);
  coral(s, 6.2, -1.6, 1.0, [PINK, 0xb36bd1], 11);
  const brain = mesh(sphere(0.7, 14, 10), mat(0xe9a07a, { roughness: 0.7 }), 4.0, 0.15, 2.4, s);
  brain.scale.y = 0.7;
  const brain2 = mesh(sphere(0.5, 14, 10), mat(0xf29aa8, { roughness: 0.7 }), -4.0, 0.1, 2.9, s);
  brain2.scale.y = 0.7;
  [[-3.9, 3.4], [3.9, 3.2]].forEach(([rx, rz]) => {
    const rock = mesh(sphere(0.45, 8, 6), mat(0x4c6f78, { roughness: 0.9 }), rx, 0.05, rz, s);
    rock.scale.set(1.3, 0.7, 1);
  });
  const col = grp(-6.9, 0, 0.6, s);
  mesh(cyl(0.45, 0.5, 2.6, 14), mat(SAND, { roughness: 0.9 }), 0, 1.3, 0, col);
  mesh(cyl(0.6, 0.6, 0.2, 14), mat(SAND_DK, { roughness: 0.9 }), 0, 2.7, 0, col);
  mesh(cyl(0.38, 0.4, 1.6, 12), mat(SAND, { roughness: 0.9 }), 1.2, 0.35, 1.3, s).rotation.z = Math.PI / 2;
  kelp(s, -3.5, 3.0, 2.6, GREEN, 0.3);
  kelp(s, -3.2, 3.2, 1.9, 0x3aa56f, 1.7);
  kelp(s, 3.6, 3.1, 2.3, GREEN, 2.4);
  kelp(s, 5.0, 2.2, 3.0, 0x3aa56f, 0.9);
  kelp(s, -5.2, 2.4, 3.2, GREEN, 1.3);
}

function buildShell({ scene: s }) {
  s.fog = new THREE.FogExp2(0x0e5666, 0.013);
  buildBackdrop(s);
  buildSeabed(s);

  mesh(rbox(6.9, 0.5, 7.0, 0.1), mat(0x4a3a2c), 0, -0.25, -0.65, s);
  const floorTex = repeat(floorTexture(), 1, 1);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.6), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.004, -0.7);
  floor.receiveShadow = true;
  s.add(floor);
  [[2.6, 0.012, 1], [-1.9, 0.014, -1]].forEach(([sc, y, dir], i) => {
    const tex = repeat(causticTexture(11 + i * 5), sc, sc * 1.08);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x8fe8e0 }));
    p.rotation.x = -Math.PI / 2;
    p.position.set(0, y, -0.7);
    ghost(p);
    s.add(p);
    ambient.caustics.push({ tex, dir, speed: 0.012 + i * 0.008 });
  });
  const rug = grp(0.35, 0, 1.0, s);
  mesh(cyl(1.7, 1.7, 0.04, 40), mat(CORAL, { roughness: 0.95 }), 0, 0.02, 0, rug).castShadow = false;
  mesh(cyl(1.35, 1.35, 0.05, 40), mat(CREAM, { roughness: 0.95 }), 0, 0.03, 0, rug).castShadow = false;
  mesh(cyl(0.95, 0.95, 0.06, 40), mat(TEAL, { roughness: 0.95 }), 0, 0.04, 0, rug).castShadow = false;

  const wallTex = (w, h) => repeat(wallTexture(), w / 1.4, h / 1.4);
  const wallMat = (w, h) => new THREE.MeshStandardMaterial({ map: wallTex(w, h), roughness: 0.9 });
  mesh(rbox(6.9, Y2 + 0.2, 0.4, 0.06), mat(0x2b6a74), 0, (Y2 + 0.2) / 2, BACK - 0.2, s);
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(6.0, Y2), wallMat(6.0, Y2));
  bw.position.set(0, Y2 / 2, BACK + 0.005);
  s.add(bw);
  mesh(rbox(IW3 * 2 + 0.8, Y3 - Y2 + 0.1, 0.4, 0.06), mat(0x2b6a74), 0, (Y3 + Y2) / 2, BACK - 0.2, s);
  const cw = new THREE.Mesh(new THREE.PlaneGeometry(IW3 * 2, Y3 - Y2), wallMat(IW3 * 2, Y3 - Y2));
  cw.position.set(0, (Y3 + Y2) / 2, BACK + 0.005);
  s.add(cw);

  [-1, 1].forEach((sd) => {
    mesh(rbox(0.4, Y1, 7.0, 0.06), mat(0x2b6a74), sd * (IW1 + 0.2), Y1 / 2, -0.65, s);
    const iw = new THREE.Mesh(new THREE.PlaneGeometry(6.4, Y1), wallMat(6.4, Y1));
    iw.rotation.y = -sd * (Math.PI / 2);
    iw.position.set(sd * (IW1 - 0.005), Y1 / 2, -0.7);
    s.add(iw);
    mesh(rbox(0.9, 0.16, 7.1, 0.06), mat(SAND), sd * (IW1 + 0.2), Y1 + 0.02, -0.65, s);
    mesh(rbox(0.4, Y2 - Y1, 3.8, 0.06), mat(0x2b6a74), sd * (IW2 + 0.2), (Y1 + Y2) / 2, -2.3, s);
    const mw = new THREE.Mesh(new THREE.PlaneGeometry(3.6, Y2 - Y1), wallMat(3.6, Y2 - Y1));
    mw.rotation.y = -sd * (Math.PI / 2);
    mw.position.set(sd * (IW2 - 0.005), (Y1 + Y2) / 2, -2.3);
    s.add(mw);
    mesh(rbox(0.8, 0.16, 3.9, 0.06), mat(SAND), sd * (IW2 + 0.2), Y2 + 0.04, -2.3, s);
    mesh(rbox(0.4, Y3 - Y2, 2.6, 0.06), mat(0x2b6a74), sd * (IW3 + 0.2), (Y2 + Y3) / 2, -2.9, s);
    mesh(rbox(0.7, 0.16, 2.7, 0.06), mat(SAND), sd * (IW3 + 0.2), Y3 + 0.04, -2.9, s);
    const pil = mesh(rbox(0.3, Y2 - Y1, 0.3, 0.1), mat(SAND), sd * (IW2 + 0.1), (Y1 + Y2) / 2, -0.35, s);
    pil.castShadow = true;
    mesh(rbox(0.4, 0.18, 0.4, 0.06), mat(CORAL), sd * (IW2 + 0.1), Y2 - 0.05, -0.35, s);
    const colm = mesh(cyl(0.2, 0.24, Y1, 14), mat(CREAM, { roughness: 0.6 }), sd * (IW1 + 0.1), Y1 / 2, FRONT_Z - 0.1, s);
    colm.castShadow = true;
    mesh(sphere(0.3, 12, 8), mat(CORAL), sd * (IW1 + 0.1), Y1 + 0.12, FRONT_Z - 0.1, s).scale.y = 0.6;
  });

  mesh(rbox(IW3 * 2 + 0.9, 0.3, 2.9, 0.06), mat(DEEP), 0, Y3 + 0.15, -2.95, s);
  mesh(rbox(IW1 * 2 + 0.7, 0.18, 0.3, 0.06), mat(SAND), 0, Y2 + 0.04, BACK + 0.0, s);

  const deck = grp(0, Y1, DECK_Z - 1.2, s);
  mesh(rbox(IW2 * 2, 0.34, 2.4, 0.07), mat(WOOD_DK), 0, -0.17, 0, deck);
  mesh(rbox(IW2 * 2 + 0.2, 0.2, 0.2, 0.06), mat(SAND), 0, -0.08, 1.2, deck);
  const dp = new THREE.Mesh(new THREE.PlaneGeometry(IW2 * 2 - 0.05, 2.35), new THREE.MeshStandardMaterial({ map: repeat(woodTexture('#b88557', '#a8764a', 7, false), 1, 1), roughness: 0.8 }));
  dp.rotation.x = -Math.PI / 2;
  dp.position.y = 0.004;
  dp.receiveShadow = true;
  deck.add(dp);
  [-1, 1].forEach((sd) => {
    const c = mesh(cyl(0.16, 0.2, Y1 - 0.34, 14), mat(CREAM, { roughness: 0.6 }), sd * 2.62, (Y1 - 0.34) / 2, DECK_Z + 0.05, s);
    c.castShadow = true;
    mesh(rbox(0.5, 0.2, 0.5, 0.08), mat(CORAL), sd * 2.62, Y1 - 0.42, DECK_Z + 0.05, s);
  });
  mesh(rbox(IW2 * 2 + 0.3, 0.16, 0.3, 0.06), mat(CORAL), 0, Y1 - 0.22, DECK_Z + 0.02, s);

  buildStatic(s);

  const lamp = new THREE.PointLight(0xffb35a, 9, 8, 1.6);
  lamp.position.set(-1.0, 1.9, -2.3);
  s.add(lamp);
  const aqua = new THREE.PointLight(0x5af0e8, 9, 11, 1.6);
  aqua.position.set(0.6, 5.2, -1.2);
  s.add(aqua);
  const vaultGlow = new THREE.PointLight(0xffd88a, 5, 6, 1.6);
  vaultGlow.position.set(1.4, 1.6, -3.0);
  s.add(vaultGlow);

  buildRoof(s);
  buildDome(s);
  buildRoseWindow(s);
}

function buildRoof(s) {
  const oc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), glowMat(0xeafffb, { fog: false }));
  oc.rotation.x = Math.PI / 2;
  oc.position.set(0, Y3 - 0.005, -2.95);
  s.add(oc);
  const ring = mesh(new THREE.TorusGeometry(1.0, 0.1, 10, 36), mat(BRASS, { metalness: 0.4, roughness: 0.4 }), 0, Y3 - 0.02, -2.95, s);
  ring.rotation.x = Math.PI / 2;
  const sh = [[-0.9, 0.12, 1], [1.1, -0.1, 2], [-0.1, 0.2, 3], [1.9, 0.0, 4], [-1.8, -0.15, 5]];
  const up = new THREE.Vector3(0, 1, 0);
  sh.forEach(([bx, tilt, i]) => {
    const top = new THREE.Vector3(bx * 0.45, Y3 - 0.05, -2.95);
    const bot = new THREE.Vector3(bx, 0.05, -1.6 + i * 0.35);
    const dir = bot.clone().sub(top);
    const len = dir.length();
    dir.normalize();
    const g = new THREE.CylinderGeometry(0.28 + i * 0.03, 0.8 + i * 0.1, len, 14, 1, true);
    const cols = [];
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const f = p.getY(k) > 0 ? 0.85 : 0.0;
      cols.push(0.55 * f, 0.95 * f, 0.9 * f);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.copy(top).add(bot).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, dir.clone().negate());
    ghost(m);
    s.add(m);
    ambient.rays.push({ mat: m.material, base: 0.17 + (i % 3) * 0.03, phase: i * 1.9, mesh: m, rz: m.rotation.z, tilt });
  });
}

function buildDome(s) {
  const dome = mesh(new THREE.SphereGeometry(2.3, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(CORAL, { roughness: 0.5 }), 0, Y3 + 0.3, -2.95, s);
  dome.scale.y = 0.75;
  mesh(rbox(0.3, 0.3, 0.3, 0.1), mat(BRASS, { metalness: 0.5 }), 0, Y3 + 2.1, -2.95, s);
  mesh(sphere(0.2, 10, 8), mat(BRASS, { metalness: 0.5 }), 0, Y3 + 2.4, -2.95, s);
  mesh(cyl(2.5, 2.5, 0.2, 28), mat(SAND), 0, Y3 + 0.34, -2.95, s);
}

function buildRoseWindow(s) {
  const g = grp(0, 8.3, BACK + 0.02, s);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.92, 36), glowMat(0xffffff, { map: roseTexture() }));
  glass.position.z = 0.03;
  g.add(glass);
  const ring = mesh(new THREE.TorusGeometry(0.95, 0.1, 10, 36), mat(BRASS, { metalness: 0.4, roughness: 0.4 }), 0, 0, 0.05, g);
  ring.castShadow = false;
  mesh(new THREE.TorusGeometry(1.15, 0.06, 8, 36), mat(SAND), 0, 0, 0.0, g).castShadow = false;
  register('window', g, { type: 'flavour' });
}

function buildDoorPanel({ doorPivot }) {
  const cx = 0.9;
  const cy = 1.35;
  const steel = mat(0x2f8f8a, { roughness: 0.45, metalness: 0.3 });
  const disc = mesh(cyl(1.06, 1.06, 0.2, 44), steel, cx, cy, 0, doorPivot);
  disc.rotation.x = Math.PI / 2;
  const inner = mesh(cyl(0.8, 0.8, 0.1, 40), mat(0x3aa59d, { roughness: 0.45, metalness: 0.3 }), cx, cy, 0.12, doorPivot);
  inner.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(1.04, 0.07, 10, 44), mat(BRASS, { metalness: 0.5, roughness: 0.35 }), cx, cy, 0.1, doorPivot);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.15;
    mesh(sphere(0.07, 8, 6), mat(CREAM, { metalness: 0.3, roughness: 0.4 }), cx + Math.cos(a) * 0.92, cy + Math.sin(a) * 0.92, 0.12, doorPivot);
  }
  const wheel = grp(cx, cy, 0.22, doorPivot);
  mesh(new THREE.TorusGeometry(0.46, 0.075, 10, 30), mat(BRASS, { metalness: 0.5, roughness: 0.35 }), 0, 0, 0, wheel);
  for (let i = 0; i < 3; i++) {
    const sp = B(wheel, 0.96, 0.09, 0.09, BRASS, 0, 0, 0, 0.04, { metalness: 0.5, roughness: 0.35 });
    sp.rotation.z = (i * Math.PI) / 3;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    mesh(sphere(0.085, 8, 6), mat(CORAL, { roughness: 0.4 }), Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.02, wheel);
  }
  mesh(sphere(0.15, 12, 10), mat(CREAM, { metalness: 0.4, roughness: 0.35 }), 0, 0, 0.05, wheel);
  [0.55, 2.15].forEach((hy) => B(doorPivot, 0.26, 0.28, 0.16, BRASS, -0.12, hy, 0.02, 0.05, { metalness: 0.5, roughness: 0.4 }));
  const signTex = labelTexture(256, 64, '#0b3f50', '#ffd88a', 'SURFACE', 40);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.2), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(cx, cy + 0.68, 0.19);
  doorPivot.add(sign);
}

function buildVaultFrame(L) {
  const [dx, , dz] = L.door.position;
  const cy = 1.35;
  const light = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40), glowMat(0xffe8a8));
  light.position.set(dx, cy, BACK + 0.02);
  scene().add(light);
  const lr = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.75, 36), glowMat(0xffd070));
  lr.position.set(dx, cy, BACK + 0.025);
  scene().add(lr);
  const frame = mesh(new THREE.TorusGeometry(1.14, 0.15, 12, 44), mat(BRASS, { metalness: 0.5, roughness: 0.4 }), dx, cy, dz + 0.02, scene());
  frame.castShadow = true;
  mesh(new THREE.TorusGeometry(1.3, 0.1, 10, 44), mat(WOOD_DK), dx, cy, dz - 0.05, scene());
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    mesh(sphere(0.09, 8, 6), mat(BRASS, { metalness: 0.5 }), dx + Math.cos(a) * 1.3, cy + Math.sin(a) * 1.3, dz + 0.0, scene());
  }
}

function buildDesk(L) {
  const g = grp(-1.6, 0, -2.85, scene());
  B(g, 2.1, 0.16, 1.0, WOOD, 0, 1.0, 0, 0.07);
  B(g, 2.0, 0.2, 0.9, WOOD_DK, 0, 0.84, 0, 0.05);
  [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]].forEach(([lx, lz]) => B(g, 0.16, 0.92, 0.16, WOOD_DK, lx, 0.46, lz, 0.05));
  B(g, 0.72, 0.62, 0.86, WOOD_DK, 0.58, 0.5, 0, 0.06);
  [0.7, 0.4].forEach((ky) => {
    B(g, 0.6, 0.2, 0.04, WOOD, 0.58, ky + 0.1, 0.44, 0.03);
    mesh(sphere(0.045, 8, 6), mat(BRASS, { metalness: 0.5 }), 0.58, ky + 0.1, 0.48, g);
  });
  [[CORAL, 0.5, 0.0], [TEAL, 0.44, 0.12], [MUSTARD, 0.4, 0.24]].forEach(([c, w, y]) => B(g, w, 0.11, 0.34, c, 0.55, 1.14 + y, -0.1, 0.03));
  const lamp = grp(-0.82, 1.08, 0.0, g);
  mesh(cyl(0.17, 0.21, 0.08, 16), mat(BRASS, { metalness: 0.5, roughness: 0.35 }), 0, 0.04, 0, lamp);
  mesh(cyl(0.035, 0.035, 0.62, 8), mat(BRASS, { metalness: 0.5, roughness: 0.35 }), 0, 0.38, 0, lamp);
  const shade = mesh(cyl(0.1, 0.3, 0.34, 18, 1, true), new THREE.MeshStandardMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.5 }), 0.02, 0.8, 0, lamp);
  shade.castShadow = false;
  mesh(sphere(0.1, 10, 8), glowMat(0xfff2c0), 0.02, 0.76, 0, lamp);
  register('lamp', lamp, { type: 'flavour' });
  const ink = grp(-0.1, 1.08, 0.3, g);
  mesh(cyl(0.09, 0.1, 0.12, 12), mat(0x1a2b4a), 0, 0.06, 0, ink);
  const quill = B(ink, 0.03, 0.5, 0.03, CREAM, 0.07, 0.34, 0, 0.012);
  quill.rotation.z = -0.35;
  const stool = grp(0.1, 0, 1.15, g);
  mesh(cyl(0.32, 0.32, 0.14, 18), mat(CORAL), 0, 0.5, 0, stool);
  [-1, 1].forEach((a) => B(stool, 0.08, 0.5, 0.08, WOOD_DK, a * 0.18, 0.25, a * 0.0, 0.03));
}

function buildOpenBook(L) {
  const g = placeSlot(grp(), L.clue1);
  g.rotation.x = 0.95;
  g.scale.setScalar(1.3);
  B(g, 1.3, 0.08, 0.86, CORAL, 0, -0.05, 0, 0.04);
  const pl = planeWithTexture(0.6, 0.76, pageTexture(true), g, -0.31, 0.0, 0);
  pl.rotation.x = -Math.PI / 2;
  pl.rotation.y = 0.05;
  pl.position.y = 0.01;
  const pr = planeWithTexture(0.6, 0.76, pageTexture(false), g, 0.31, 0.0, 0);
  pr.rotation.x = -Math.PI / 2;
  pr.rotation.y = -0.05;
  pr.position.y = 0.01;
  B(g, 0.06, 0.07, 0.8, BRASS, 0, 0.02, 0, 0.02);
  const ribbon = B(g, 0.08, 0.02, 0.4, PINK, 0.1, 0.03, 0.6, 0.01);
  ribbon.rotation.x = 0.2;
  [[-0.5, 0.74], [0.5, 0.74]].forEach(([sx]) => B(scene(), 0.1, 0.5, 0.1, WOOD_DK, L.clue1.position[0] + sx, 1.3, L.clue1.position[2] - 0.3, 0.03));
  register('clue1', g, { type: 'clue', sparkleY: 0.55 });
}

function buildChart(L) {
  const g = placeSlot(grp(), L.clue2);
  [-0.5, 0.5].forEach((lx) => {
    const leg = B(g, 0.08, 1.7, 0.08, WOOD_DK, lx, 0.82, 0.12, 0.03);
    leg.rotation.z = lx * -0.08;
  });
  const back = B(g, 0.08, 1.7, 0.08, WOOD_DK, 0, 0.82, -0.42, 0.03);
  back.rotation.x = 0.4;
  const board = grp(0, 1.05, 0.05, g);
  board.rotation.x = -0.16;
  B(board, 1.5, 1.14, 0.07, WOOD, 0, 0, 0, 0.04);
  const chart = planeWithTexture(1.34, 1.0, chartTexture(), board, 0, 0, 0.045);
  chart.userData.keep = true;
  B(board, 1.6, 0.08, 0.16, WOOD_DK, 0, -0.62, 0.05, 0.03);
  mesh(sphere(0.07, 8, 6), mat(CORAL), -0.55, 0.53, 0.08, board);
  mesh(sphere(0.07, 8, 6), mat(CORAL), 0.55, 0.53, 0.08, board);
  register('clue2', g, { type: 'clue', sparkleY: 1.9 });
}

function buildBottle(L) {
  const g = placeSlot(grp(), L.clue3);
  g.scale.set(1.8, 1.35, 1.8);
  const pts = [[0.0, 0], [0.36, 0.02], [0.43, 0.16], [0.43, 0.52], [0.3, 0.7], [0.14, 0.82], [0.14, 1.0], [0.0, 1.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), new THREE.MeshStandardMaterial({ color: 0x7fe0c0, emissive: 0x2a9d80, emissiveIntensity: 0.5, transparent: true, opacity: 0.62, roughness: 0.15, side: THREE.DoubleSide }));
  g.add(glass);
  const scroll = mesh(cyl(0.12, 0.12, 0.55, 12), mat(CREAM, { emissive: 0xffc15e, emissiveIntensity: 0.45 }), 0.03, 0.36, 0, g);
  scroll.rotation.z = 0.12;
  mesh(cyl(0.125, 0.125, 0.06, 12), mat(CORAL), 0.03, 0.36, 0, g).rotation.z = 0.12;
  mesh(cyl(0.12, 0.15, 0.2, 10), mat(0xb98a55), 0, 1.06, 0, g);
  mesh(sphere(0.34, 10, 8), glowMat(0xb6fff0, { transparent: true, opacity: 0.2, depthWrite: false }), 0, 0.4, 0, g).castShadow = false;
  register('clue3', g, { type: 'clue', sparkleY: 1.5 });
}

function ribbedShell(r, up) {
  const geo = new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.07 * Math.cos(a * 8);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildClam(L) {
  const g = placeSlot(grp(), L.hideB);
  g.scale.setScalar(1.1);
  const shellMat = mat(0xeabd9c, { roughness: 0.55, side: THREE.DoubleSide });
  const low = mesh(ribbedShell(0.78, false), shellMat, 0, 0.3, 0, g);
  low.scale.y = 0.62;
  const mantle = mesh(sphere(0.62, 16, 8), mat(PINK, { roughness: 0.35 }), 0, 0.33, 0.02, g);
  mantle.scale.set(1, 0.4, 0.9);
  const hinge = grp(0, 0.35, -0.6, g);
  hinge.rotation.x = -0.75;
  const top = mesh(ribbedShell(0.78, true), shellMat, 0, 0, 0.6, hinge);
  top.scale.y = 0.62;
  const pearl = mesh(sphere(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff6f0, emissive: 0xffe3ee, emissiveIntensity: 0.7, roughness: 0.2 }), 0, 0.55, 0.05, g);
  pearl.castShadow = false;
  register('hideB', g, { type: 'hide', sparkleY: 1.35 });
}

function buildGlobe(L) {
  const g = placeSlot(grp(), L.hideA);
  g.scale.setScalar(0.85);
  mesh(cyl(0.58, 0.7, 0.16, 24), mat(WOOD_DK), 0, 0.08, 0, g);
  mesh(cyl(0.12, 0.2, 0.9, 12), mat(WOOD), 0, 0.6, 0, g);
  mesh(cyl(0.3, 0.14, 0.18, 16), mat(BRASS, { metalness: 0.5, roughness: 0.35 }), 0, 1.1, 0, g);
  const globe = mesh(sphere(0.72, 28, 20), new THREE.MeshStandardMaterial({ map: globeTexture(), roughness: 0.4 }), 0, 1.95, 0, g);
  globe.rotation.y = 0.8;
  globe.rotation.z = 0.3;
  const ring = mesh(new THREE.TorusGeometry(0.8, 0.045, 8, 36), mat(BRASS, { metalness: 0.5, roughness: 0.35 }), 0, 1.95, 0, g);
  ring.rotation.z = 0.3;
  mesh(sphere(0.07, 8, 6), mat(BRASS, { metalness: 0.5 }), -0.2, 2.77, 0, g);
  const flag = B(g, 0.2, 0.12, 0.02, CORAL, 0.15, 2.55, 0.5, 0.02);
  flag.rotation.z = 0.2;
  mesh(cyl(0.012, 0.012, 0.3, 6), mat(WOOD_DK), 0.05, 2.45, 0.52, g).rotation.z = -0.2;
  register('hideA', g, { type: 'hide', sparkleY: 3.1 });
}

function buildHelmet(L) {
  const g = placeSlot(grp(), L.hideC);
  g.scale.setScalar(1.3);
  const brass = mat(BRASS, { metalness: 0.55, roughness: 0.3 });
  mesh(cyl(0.58, 0.64, 0.16, 20), brass, 0, 0.08, 0, g);
  mesh(sphere(0.52, 22, 16), brass, 0, 0.66, 0, g);
  mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 22), mat(0xf2c26c, { metalness: 0.6, roughness: 0.3 }), 0, 0.7, 0.46, g);
  const win = mesh(sphere(0.25, 14, 10), new THREE.MeshStandardMaterial({ color: 0x2a8f94, emissive: 0x2ad0c0, emissiveIntensity: 0.6, roughness: 0.1 }), 0, 0.7, 0.4, g);
  win.scale.z = 0.35;
  [-1, 1].forEach((s) => {
    mesh(new THREE.TorusGeometry(0.1, 0.04, 8, 14), mat(0xf2c26c, { metalness: 0.6 }), s * 0.5, 0.68, 0.1, g).rotation.y = Math.PI / 2;
    mesh(sphere(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2a8f94, emissive: 0x2ad0c0, emissiveIntensity: 0.5 }), s * 0.5, 0.68, 0.1, g);
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mesh(sphere(0.045, 6, 5), mat(CREAM, { metalness: 0.4 }), Math.cos(a) * 0.6, 0.16, Math.sin(a) * 0.6, g);
  }
  mesh(sphere(0.09, 8, 6), brass, 0, 1.2, 0, g);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.0, -0.3), new THREE.Vector3(-0.3, 1.2, -0.6), new THREE.Vector3(-0.7, 0.7, -0.5), new THREE.Vector3(-0.8, 0.12, 0.0)]);
  mesh(new THREE.TubeGeometry(curve, 16, 0.045, 6, false), mat(0x3a7a5a, { roughness: 0.6 }), 0, 0, 0, g);
  register('hideC', g, { type: 'hide', sparkleY: 1.8 });
}

function buildJelly() {
  const J = grp(0.3, 6.55, -1.3, scene());
  ambient.jellyBase = 6.55;
  const body = grp(0, 0, 0, J);
  const dome = mesh(new THREE.SphereGeometry(0.68, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa8fff6, emissive: 0x35e0d0, emissiveIntensity: 0.85, transparent: true, opacity: 0.74, roughness: 0.3, side: THREE.DoubleSide }), 0, 0, 0, body);
  dome.scale.y = 0.85;
  dome.castShadow = false;
  const core = mesh(sphere(0.34, 14, 10), glowMat(0xf2fffd, { transparent: true, opacity: 0.9 }), 0, 0.14, 0, body);
  core.castShadow = false;
  const rim = mesh(new THREE.TorusGeometry(0.66, 0.08, 10, 30), new THREE.MeshStandardMaterial({ color: PINK, emissive: 0xff7fa6, emissiveIntensity: 0.8, roughness: 0.4 }), 0, 0, 0, body);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = false;
  [[-0.3, 0.38, 0.3], [0.32, 0.34, 0.25], [0.05, 0.5, -0.3], [-0.1, 0.3, 0.48]].forEach(([sx, sy, sz]) => {
    mesh(sphere(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: PINK, emissive: 0xff7fa6, emissiveIntensity: 0.9 }), sx, sy, sz, body).castShadow = false;
  });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const pivot = grp(Math.cos(a) * 0.52, -0.02, Math.sin(a) * 0.52, J);
    const l = 0.7 + (i % 3) * 0.2;
    const curve = new THREE.CatmullRomCurve3([0, 0.3, 0.6, 1].map((t) => new THREE.Vector3(Math.sin(t * 5 + i) * 0.08, -t * l, Math.cos(t * 4 + i) * 0.06)));
    const col = i % 2 ? 0xff9fb8 : 0x9ff6ff;
    const tube = mesh(new THREE.TubeGeometry(curve, 12, 0.032, 6, false), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, transparent: true, opacity: 0.85 }), 0, 0, 0, pivot);
    tube.castShadow = false;
    ambient.tentacles.push({ pivot, phase: i * 0.8 });
  }
  const cordLen = Y3 - 6.55 - 0.4;
  mesh(cyl(0.025, 0.025, cordLen, 6), mat(BRASS, { metalness: 0.5 }), 0, 0.45 + cordLen / 2, 0, J).castShadow = false;
  mesh(cyl(0.12, 0.12, 0.12, 10), mat(BRASS, { metalness: 0.5 }), 0, 0.5, 0, J);
  ambient.jelly = { group: J, body, core, dome };
  register('jelly', J, { type: 'flavour' });
  J.userData.keep = true;
}

function buildNoteStand(L) {
  const g = grp(L.note.position[0], 0, L.note.position[2], scene());
  mesh(cyl(0.3, 0.36, 0.1, 16), mat(WOOD_DK), 0, 0.05, 0, g);
  mesh(cyl(0.05, 0.05, 0.62, 8), mat(BRASS, { metalness: 0.5 }), 0, 0.4, 0, g);
  B(g, 1.1, 0.1, 0.2, WOOD, 0, 0.74, 0.03, 0.04);
}

function buildProps(L) {
  buildDesk(L);
  buildOpenBook(L);
  buildChart(L);
  buildBottle(L);
  buildClam(L);
  buildGlobe(L);
  buildHelmet(L);
  buildJelly();
  buildNoteStand(L);
  buildVaultFrame(L);
  const stack = grp(2.2, Y1, -2.2, scene());
  [[CORAL, 0.8], [TEAL, 0.7], [MUSTARD, 0.6]].forEach(([c, w], i) => {
    const b = B(stack, w, 0.16, 0.5, c, 0, 0.08 + i * 0.17, 0, 0.04);
    b.rotation.y = i * 0.25 - 0.2;
  });
  mesh(sphere(0.12, 8, 6), mat(PINK), 0, 0.64, 0, stack);
}

function buildBubbles() {
  const n = 70;
  const r = rnd(21);
  const pos = new Float32Array(n * 3);
  const data = [];
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 5.4;
    const z = -3.4 + r() * 5.0;
    const y = r() * Y3;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    data.push({ x, z, speed: 0.18 + r() * 0.3, phase: r() * 6.28 });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: bubbleTexture(), size: 0.26, transparent: true, depthWrite: false, sizeAttenuation: true, fog: false }));
  pts.frustumCulled = false;
  scene().add(pts);
  ambient.bubbles = pts;
  ambient.bubbleData = data;
}

function standNote() {
  const note = interactables.get('note').root;
  note.rotation.x = 1.2;
  note.scale.setScalar(1.7);
  interactables.get('board').root.scale.setScalar(1.5);
}

function buildBoardFrame(L) {
  const [bx, by, bz] = L.board.position;
  [-1.5, 1.5].forEach((o) => {
    mesh(cyl(0.02, 0.02, 0.9, 6), mat(BRASS, { metalness: 0.5 }), bx + o, by + 0.85, bz - 0.02, scene()).castShadow = false;
  });
  B(scene(), 3.8, 0.1, 0.12, WOOD_DK, bx, by + 0.75, bz - 0.04, 0.04);
  B(scene(), 4.0, 1.6, 0.06, DEEP, bx, by, bz - 0.14, 0.05);
}

export function buildLibrary({ layout: L }) {
  buildProps(L);
  buildBoardFrame(L);
  standNote();
  buildBubbles();
  animateLibrary(0, 0);
  return animateLibrary;
}

function animateLibrary(time, dt) {
  const a = ambient;
  if (a.jelly) {
    const p = 1 + Math.sin(time * 1.6) * 0.07;
    a.jelly.body.scale.set(1 + (1 - p) * 0.4, p, 1 + (1 - p) * 0.4);
    a.jelly.group.position.y = a.jellyBase + Math.sin(time * 0.8) * 0.12;
    a.jelly.core.material.opacity = 0.7 + Math.sin(time * 1.6) * 0.25;
  }
  a.tentacles.forEach((t) => {
    t.pivot.rotation.z = Math.sin(time * 1.1 + t.phase) * 0.14;
    t.pivot.rotation.x = Math.cos(time * 0.9 + t.phase) * 0.12;
  });
  a.rays.forEach((r) => {
    r.mat.opacity = r.base * (0.75 + 0.25 * Math.sin(time * 0.5 + r.phase));
    r.mesh.rotation.z = r.rz + Math.sin(time * 0.2 + r.phase) * 0.04;
  });
  a.caustics.forEach((c) => {
    c.tex.offset.x = time * c.speed * c.dir;
    c.tex.offset.y = time * c.speed * 0.6;
  });
  a.kelp.forEach((k) => {
    k.pivot.rotation.z = Math.sin(time * 0.8 + k.phase) * k.amp;
  });
  if (a.bubbles) {
    const p = a.bubbles.geometry.attributes.position;
    a.bubbleData.forEach((b, i) => {
      let y = p.getY(i) + b.speed * dt;
      if (y > Y3 - 0.2) y = 0.05;
      p.setXYZ(i, b.x + Math.sin(time * 0.9 + b.phase) * 0.12, y, b.z);
    });
    p.needsUpdate = true;
  }
}

export const libraryTheme = {
  ready: true,
  layout,
  camera,
  lighting,
  music,
  base: { shell: buildShell, doorPanel: buildDoorPanel, lockX: -1.6 },
  build: buildLibrary,
};
