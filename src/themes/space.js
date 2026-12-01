import * as THREE from 'three';
import { mat, mesh, rbox, sphere, cyl, grp, canvasTexture, planeWithTexture, register, sceneRef, interactables } from '../scene/builders.js';
import { placeSlot } from './contract.js';

const DEEP = 0x15183f;
const INDIGO = 0x2c3079;
const INDIGO_LT = 0x4b52b3;
const VIOLET = 0x7a5cd6;
const TEAL = 0x3fd1c4;
const TEAL_DK = 0x1f8f95;
const GLOW = 0x5af0df;
const ORANGE = 0xff9d4a;
const AMBER = 0xffcf6b;
const CREAM = 0xfff1d6;
const CHEESE = 0xffd24d;
const PINK = 0xff7eb6;

const R = 4.0;
const FZ0 = -4.3;
const FZ1 = 2.4;
const XW = 8.4;
const TOP = R * 2;

const DX = 3.9;
const DY = -0.55;
const DZ = -3.9;

const CONSOLE_X = -0.9;
const CONSOLE_Z = -4.9;
const WINDOW_X = -0.8;
const WINDOW_Y = 6.5;
const WINDOW_Z = -6.0;

const layout = {
  clue1: { position: [-3.5, 4.2, -2.2], rotation: 0.35 },
  clue2: { position: [3.3, 4.2, -2.0], rotation: -0.3 },
  clue3: { position: [-3.7, 2.2, -5.6] },
  hideA: { position: [-3.3, 0, -1.2], rotation: 0.25 },
  hideB: { position: [1.1, 3.9, -0.5] },
  hideC: { position: [1.4, 0, -2.4] },
  note: { position: [-1.0, 3.6, -3.2] },
  board: { position: [CONSOLE_X, 2.72, CONSOLE_Z - 0.05], rotation: -Math.PI / 2 },
  door: { position: [DX, DY, DZ] },
  ratStart: { position: [-0.1, 0.05, 1.7], rotation: 0 },
  walk: { minX: -4.6, maxX: 4.6, minZ: -3.0, maxZ: 2.5, blocked: [[0.8,1.95,-2.95,-2.55], [0.8,2.2,-2.7,-2.3], [0.8,1.95,-2.45,-1.8], [-3.7,-2.55,-1.95,-1.55], [-4.2,-2.55,-1.7,-1.3], [-4.2,-2.3,-1.45,-0.8], [-4.2,-2.55,-0.95,-0.55]] },
};

const camera = {
  landscape: { position: [0, 1.8, 11.0], target: [0, 4.3, -4.5], fov: 45 },
  portrait: { position: [0, 1.8, 15.6], target: [0, 4.0, -4.5], fov: 58 },
  fit: { ref: 0.5, min: 1, max: 1.4 },
  orbit: { azLimit: 0.22, dragSpeed: 0.004, sway: 0.02 },
};

const lighting = {
  background: 0x0b0d2b,
  hemi: [0xcfd4ff, 0x2a2060, 1.05],
  key: { color: 0xdfe2ff, intensity: 1.7, position: [-3, 9, 10] },
};

const music = {
  bpm: 72, spb: 16, root: 60, reg: 12, third: 4, swing: 0.05,
  scale: [0, 2, 4, 7, 9],
  prog: [[0, 7, 11], [5, 9, 12], [2, 7, 11], [4, 7, 14]],
  bass: { 0: 'r', 8: 'f' },
  lead: { type: 'sine', cut: 5200, attack: 0.004, len: 6, vol: 0.05, partial: 2.76 },
  density: 0.4, kick: [], hat: [], arp: [3, 11], pad: 0.05,
};

const ambient = { stars: null, planet: null, ring: null, floaters: [], blinkers: [], motes: null, glints: [] };

const box = (w, h, d, color, x, y, z, parent, r = 0.05, opts = {}) => mesh(rbox(w, h, d, r), mat(color, opts), x, y, z, parent);
const glowMat = (color) => new THREE.MeshBasicMaterial({ color });
const twoSided = (color, opts = {}) => mat(color, { side: THREE.DoubleSide, ...opts });

function textAt(x, str, px, py, size, color, align = 'center', weight = 'bold') {
  x.fillStyle = color;
  x.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  x.textAlign = align;
  x.textBaseline = 'middle';
  x.fillText(str, px, py);
}

function rnd(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function stripGeo(pts, x0, x1, k) {
  const pos = [];
  const uv = [];
  const idx = [];
  let len = 0;
  pts.forEach((p, i) => {
    if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    pos.push(x0, p[1], p[0], x1, p[1], p[0]);
    uv.push(len * k, x0 * k, len * k, x1 * k);
    if (i) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function arcPts(a, n = 36) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = (Math.PI * i) / n;
    pts.push([FZ0 - (R - a) * Math.sin(t), R - (R - a) * Math.cos(t)]);
  }
  return pts;
}

function ringPts(a) {
  return [...arcPts(a), [FZ1, TOP - a]];
}

function repeat(tex) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function hullTexture() {
  return repeat(
    canvasTexture(256, 256, (x, w, h) => {
      x.fillStyle = '#262a6e';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#343a8f';
      x.beginPath();
      x.roundRect(10, 10, w - 20, h - 20, 22);
      x.fill();
      x.strokeStyle = '#4b52b3';
      x.lineWidth = 5;
      x.beginPath();
      x.roundRect(10, 10, w - 20, h - 20, 22);
      x.stroke();
      x.strokeStyle = 'rgba(63,209,196,0.55)';
      x.lineWidth = 4;
      x.setLineDash([22, 12]);
      x.beginPath();
      x.moveTo(34, h - 34);
      x.lineTo(w - 34, h - 34);
      x.stroke();
      x.setLineDash([]);
      [[34, 34], [w - 34, 34], [34, h - 62], [w - 34, h - 62]].forEach(([cx, cy]) => {
        x.fillStyle = '#1b1e52';
        x.beginPath();
        x.arc(cx, cy, 7, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#6b73d6';
        x.beginPath();
        x.arc(cx - 2, cy - 2, 3, 0, Math.PI * 2);
        x.fill();
      });
    })
  );
}

function floorTexture() {
  return repeat(
    canvasTexture(256, 256, (x, w, h) => {
      x.fillStyle = '#20245c';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#2a2f72';
      x.fillRect(6, 6, w / 2 - 9, h / 2 - 9);
      x.fillRect(w / 2 + 3, h / 2 + 3, w / 2 - 9, h / 2 - 9);
      x.strokeStyle = 'rgba(90,240,223,0.35)';
      x.lineWidth = 3;
      x.strokeRect(6, 6, w - 12, h - 12);
      x.beginPath();
      x.moveTo(w / 2, 0);
      x.lineTo(w / 2, h);
      x.moveTo(0, h / 2);
      x.lineTo(w, h / 2);
      x.stroke();
      x.fillStyle = 'rgba(255,157,74,0.8)';
      [[w / 4, h / 4], [(3 * w) / 4, (3 * h) / 4]].forEach(([cx, cy]) => {
        x.beginPath();
        x.moveTo(cx, cy - 10);
        x.lineTo(cx + 10, cy);
        x.lineTo(cx, cy + 10);
        x.lineTo(cx - 10, cy);
        x.fill();
      });
    })
  );
}

function ceilTexture() {
  return repeat(
    canvasTexture(256, 256, (x, w, h) => {
      x.fillStyle = '#1a1d52';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#242969';
      x.beginPath();
      x.roundRect(10, 10, w - 20, h - 20, 18);
      x.fill();
      x.strokeStyle = '#3a40a0';
      x.lineWidth = 4;
      x.stroke();
    })
  );
}

function starTexture() {
  return canvasTexture(512, 512, (x, w, h) => {
    const g = x.createRadialGradient(w * 0.3, h * 0.35, 10, w * 0.5, h * 0.5, w * 0.75);
    g.addColorStop(0, '#3a2a8a');
    g.addColorStop(0.5, '#171a5a');
    g.addColorStop(1, '#090b28');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const neb = x.createRadialGradient(w * 0.75, h * 0.25, 5, w * 0.75, h * 0.25, 190);
    neb.addColorStop(0, 'rgba(63,209,196,0.38)');
    neb.addColorStop(1, 'rgba(63,209,196,0)');
    x.fillStyle = neb;
    x.fillRect(0, 0, w, h);
    const r = rnd(7);
    for (let i = 0; i < 150; i++) {
      const s = r() < 0.12 ? 3.2 : r() < 0.4 ? 2 : 1.2;
      x.fillStyle = r() < 0.2 ? '#ffd9a0' : r() < 0.4 ? '#a8fff2' : '#ffffff';
      x.beginPath();
      x.arc(r() * w, r() * h, s, 0, Math.PI * 2);
      x.fill();
    }
  });
}

function domeTexture() {
  return canvasTexture(512, 256, (x, w, h) => {
    x.fillStyle = '#080a24';
    x.fillRect(0, 0, w, h);
    [[0.25, 0.4, 'rgba(122,92,214,0.4)'], [0.7, 0.55, 'rgba(63,209,196,0.18)'], [0.95, 0.3, 'rgba(255,126,182,0.14)']].forEach(([px, py, c]) => {
      const g = x.createRadialGradient(w * px, h * py, 4, w * px, h * py, 150);
      g.addColorStop(0, c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    });
  });
}

function planetTexture() {
  return repeat(
    canvasTexture(512, 256, (x, w, h) => {
      const bands = ['#ffb98a', '#ff8fb0', '#b58cf0', '#7a8cf0', '#3fd1c4', '#8fe8d8', '#ffd09a', '#ff9d6a', '#b58cf0'];
      const bh = h / bands.length;
      bands.forEach((c, i) => {
        x.fillStyle = c;
        x.fillRect(0, i * bh, w, bh + 1);
      });
      x.strokeStyle = 'rgba(255,255,255,0.35)';
      x.lineWidth = 6;
      for (let i = 0; i < 7; i++) {
        x.beginPath();
        const y = (i + 0.5) * (h / 7);
        x.moveTo(0, y);
        for (let u = 0; u <= w; u += 16) x.lineTo(u, y + Math.sin(u / 40 + i) * 7);
        x.stroke();
      }
      x.fillStyle = 'rgba(255,90,90,0.55)';
      x.beginPath();
      x.ellipse(w * 0.3, h * 0.62, 34, 20, 0, 0, Math.PI * 2);
      x.fill();
    })
  );
}

function ringTexture() {
  return canvasTexture(256, 8, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,225,170,0)');
    g.addColorStop(0.1, 'rgba(255,225,170,0.9)');
    g.addColorStop(0.3, 'rgba(255,170,120,0.8)');
    g.addColorStop(0.5, 'rgba(255,240,200,0.95)');
    g.addColorStop(0.75, 'rgba(180,140,240,0.8)');
    g.addColorStop(1, 'rgba(180,140,240,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  });
}

function emblemTexture() {
  return canvasTexture(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.lineWidth = 12;
    x.strokeStyle = '#3fd1c4';
    x.beginPath();
    x.arc(w / 2, h / 2, w / 2 - 10, 0, Math.PI * 2);
    x.stroke();
    x.strokeStyle = '#7a5cd6';
    x.lineWidth = 8;
    x.beginPath();
    x.arc(w / 2, h / 2, w / 2 - 34, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = 'rgba(21,24,63,0.75)';
    x.beginPath();
    x.arc(w / 2, h / 2, w / 2 - 42, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#ffd24d';
    x.beginPath();
    x.moveTo(w / 2 - 52, h / 2 + 30);
    x.lineTo(w / 2 + 56, h / 2 + 30);
    x.lineTo(w / 2 + 56, h / 2 - 28);
    x.closePath();
    x.fill();
    x.fillStyle = '#e0a82a';
    [[w / 2 + 20, h / 2 + 14, 8], [w / 2 + 40, h / 2 - 2, 6], [w / 2 - 8, h / 2 + 20, 5]].forEach(([cx, cy, r]) => {
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    });
    x.fillStyle = '#ffffff';
    [[w / 2 - 60, h / 2 - 50], [w / 2 + 64, h / 2 - 58], [w / 2 - 20, h / 2 - 70]].forEach(([cx, cy]) => {
      x.beginPath();
      x.arc(cx, cy, 4, 0, Math.PI * 2);
      x.fill();
    });
  });
}

function screenTexture(kind) {
  return canvasTexture(256, 160, (x, w, h) => {
    x.fillStyle = '#0c1b3a';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(90,240,223,0.25)';
    x.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      x.beginPath();
      x.moveTo(0, (h / 6) * i);
      x.lineTo(w, (h / 6) * i);
      x.stroke();
    }
    x.lineWidth = 6;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    if (kind === 0) {
      x.strokeStyle = '#5af0df';
      x.beginPath();
      for (let u = 10; u < w - 10; u += 8) x.lineTo(u, h / 2 + Math.sin(u / 14) * 30 * Math.sin(u / 60));
      x.stroke();
    } else if (kind === 1) {
      [0.7, 0.45, 0.85, 0.3, 0.6].forEach((v, i) => {
        x.fillStyle = i % 2 ? '#ff9d4a' : '#5af0df';
        x.fillRect(22 + i * 44, h - 14 - v * (h - 40), 28, v * (h - 40));
      });
    } else {
      x.fillStyle = '#ffd24d';
      x.beginPath();
      x.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#0c1b3a';
      [[-14, -10, 9], [16, 8, 7], [-4, 18, 6]].forEach(([dx, dy, r]) => {
        x.beginPath();
        x.arc(w / 2 + dx, h / 2 + dy, r, 0, Math.PI * 2);
        x.fill();
      });
    }
  });
}

function padTexture() {
  return canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#0c1b3a';
    x.fillRect(0, 0, w, h);
    textAt(x, 'CHEESE', w / 2, 62, 60, '#ffd24d');
    textAt(x, '3% LEFT', w / 2, 134, 56, '#5af0df');
  });
}

function patchTexture() {
  return canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#15183f';
    x.beginPath();
    x.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = '#ff9d4a';
    x.lineWidth = 14;
    x.setLineDash([22, 10]);
    x.beginPath();
    x.arc(w / 2, h / 2, w / 2 - 20, 0, Math.PI * 2);
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = '#7a5cd6';
    x.beginPath();
    x.arc(w / 2, h / 2 + 18, 64, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = '#ffd9a0';
    x.lineWidth = 7;
    x.beginPath();
    x.ellipse(w / 2, h / 2 + 18, 94, 20, -0.35, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = '#ffd24d';
    x.beginPath();
    x.moveTo(w / 2 - 26, h / 2 + 4);
    x.lineTo(w / 2 + 28, h / 2 + 4);
    x.lineTo(w / 2 + 28, h / 2 - 24);
    x.closePath();
    x.fill();
    textAt(x, 'NIBBLE-7', w / 2, 44, 28, '#fff1d6');
  });
}

function signTexture(w, h, bg, fg, str, size) {
  return canvasTexture(w, h, (x) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    textAt(x, str, w / 2, h / 2 + 2, size, fg);
  });
}

function buildShell({ scene }) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 18), new THREE.MeshBasicMaterial({ map: domeTexture(), side: THREE.BackSide, fog: false }));
  dome.position.set(0, 3, -6);
  scene.add(dome);
  const sn = 420;
  const sp = new Float32Array(sn * 3);
  const sc = new Float32Array(sn * 3);
  const sr = rnd(5);
  const tint = [new THREE.Color(0xffffff), new THREE.Color(0xa8fff2), new THREE.Color(0xffd9a0)];
  for (let i = 0; i < sn; i++) {
    const th = sr() * Math.PI * 2;
    const ph = Math.acos(2 * sr() - 1);
    sp[i * 3] = 62 * Math.sin(ph) * Math.cos(th);
    sp[i * 3 + 1] = 3 + 62 * Math.cos(ph);
    sp[i * 3 + 2] = -6 + 62 * Math.sin(ph) * Math.sin(th);
    const c = tint[Math.floor(sr() * 3)];
    const k = 0.5 + sr() * 0.5;
    sc[i * 3] = c.r * k;
    sc[i * 3 + 1] = c.g * k;
    sc[i * 3 + 2] = c.b * k;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, fog: false })));

  const hull = twoSided(0xffffff, { map: hullTexture(), roughness: 0.75 });
  const floorMat = mat(0xffffff, { map: floorTexture(), roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
  const ceilMat = twoSided(0xffffff, { map: ceilTexture(), roughness: 0.8 });

  const floor = new THREE.Mesh(stripGeo([[FZ1, 0], [FZ0, 0]], -XW, XW, 0.4), floorMat);
  floor.receiveShadow = true;
  scene.add(floor);
  const arc = new THREE.Mesh(stripGeo(arcPts(0), -XW, XW, 0.4), hull);
  arc.receiveShadow = true;
  scene.add(arc);
  const ceil = new THREE.Mesh(stripGeo([[FZ0, TOP], [FZ1, TOP]], -XW, XW, 0.4), ceilMat);
  ceil.receiveShadow = true;
  scene.add(ceil);

  box(XW * 2 + 0.6, 0.6, FZ1 - FZ0 + 0.4, DEEP, 0, -0.32, (FZ1 + FZ0) / 2, scene, 0.12);
  box(XW * 2 + 0.6, 0.55, 0.45, INDIGO_LT, 0, -0.1, FZ1 + 0.05, scene, 0.14);
  box(XW * 2 + 0.6, 0.55, 0.45, INDIGO_LT, 0, TOP + 0.12, FZ1 + 0.05, scene, 0.14);
  box(XW * 2 + 0.6, 0.5, FZ1 - FZ0 + 0.4, DEEP, 0, TOP + 0.3, (FZ1 + FZ0) / 2, scene, 0.12);

  const ribMat = mat(INDIGO_LT, { roughness: 0.6 });
  [-6.6, -3.3, 0, 3.3, 6.6].forEach((rx) => {
    const rib = new THREE.Mesh(stripGeo(ringPts(0.14), rx - 0.26, rx + 0.26, 0.4), ribMat);
    rib.material = twoSided(INDIGO_LT, { roughness: 0.6 });
    rib.castShadow = true;
    scene.add(rib);
    const glow = new THREE.Mesh(stripGeo(ringPts(0.2), rx - 0.05, rx + 0.05, 0.4), new THREE.MeshBasicMaterial({ color: GLOW, side: THREE.DoubleSide }));
    scene.add(glow);
  });
  [-1, 1].forEach((s) => {
    const rx = s * (XW - 0.3);
    const ring = new THREE.Mesh(stripGeo(ringPts(0.45), rx - 0.35, rx + 0.35, 0.4), twoSided(VIOLET, { roughness: 0.55 }));
    scene.add(ring);
    const glow = new THREE.Mesh(stripGeo(ringPts(0.5), rx - 0.12, rx + 0.12, 0.4), new THREE.MeshBasicMaterial({ color: ORANGE, side: THREE.DoubleSide }));
    scene.add(glow);
  });

  const emblem = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 48),
    new THREE.MeshBasicMaterial({ map: emblemTexture(), transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false })
  );
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.set(0.2, 0.01, 0.5);
  scene.add(emblem);

  const lampMat = glowMat(0xffe9c0);
  [-6.6, -3.3, 0, 3.3, 6.6].forEach((lx) => {
    mesh(rbox(0.7, 0.08, 5.2, 0.04), lampMat, lx, TOP - 0.06, -1.0, scene).castShadow = false;
  });
  const warm = new THREE.PointLight(0xffb35a, 9, 10, 1.6);
  warm.position.set(-1.2, 3.2, -2.2);
  scene.add(warm);
  const cool = new THREE.PointLight(0x5ad0ff, 8, 11, 1.6);
  cool.position.set(2.6, 2.0, -3.0);
  scene.add(cool);

  buildWindow(scene);
  buildSidePorts(scene);
  buildStars(scene);
}

function buildWindow(scene) {
  const win = grp(WINDOW_X, WINDOW_Y, WINDOW_Z, scene);
  win.scale.setScalar(0.8);
  const collarGeo = new THREE.CylinderGeometry(1.42, 1.42, 1.9, 40, 1, true);
  const collar = mesh(collarGeo, twoSided(0x3a4aa0, { roughness: 0.6 }), 0, 0, -0.95, win);
  collar.rotation.x = Math.PI / 2;
  const frame = mesh(new THREE.TorusGeometry(1.42, 0.17, 12, 48), mat(CREAM, { roughness: 0.5 }), 0, 0, 0, win);
  frame.scale.z = 1.2;
  const frame2 = mesh(new THREE.TorusGeometry(1.7, 0.11, 10, 48), mat(ORANGE, { roughness: 0.5 }), 0, 0, -0.08, win);
  frame2.scale.z = 1.2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    mesh(sphere(0.08, 8, 6), mat(CREAM), Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0.09, win);
  }
  const stars = grp(0, 0, -0.7, win);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 40), new THREE.MeshBasicMaterial({ map: starTexture() }));
  stars.add(disc);
  ambient.stars = stars;

  const clip = grp(0, 0, 0, win);
  const planetGrp = grp(0.35, -0.3, -0.7, clip);
  planetGrp.rotation.z = -0.35;
  const pmap = planetTexture();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 20), new THREE.MeshStandardMaterial({ map: pmap, emissive: 0xffffff, emissiveMap: pmap, emissiveIntensity: 0.6, roughness: 0.8 }));
  planetGrp.add(planet);
  ambient.planet = planet;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.18, 48), new THREE.MeshBasicMaterial({ map: ringTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  const rUv = ring.geometry.attributes.uv;
  const rPos = ring.geometry.attributes.position;
  for (let i = 0; i < rUv.count; i++) rUv.setXY(i, (Math.hypot(rPos.getX(i), rPos.getY(i)) - 0.82) / 0.36, 0.5);
  ring.rotation.x = 1.25;
  planetGrp.add(ring);
  ambient.ring = ring;
  const moon = mesh(sphere(0.16, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe9c8 }), -0.85, 0.7, -0.9, clip);
  moon.castShadow = false;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.1, depthWrite: false }));
  glass.position.z = 0.02;
  win.add(glass);
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
  shine.position.set(-0.7, 0.55, 0.04);
  shine.rotation.z = 0.7;
  win.add(shine);
  register('window', win, { type: 'flavour' });
}

function buildSidePorts(scene) {
  const tex = starTexture();
  [[-7.7, 4.3], [7.7, 4.5]].forEach(([px, py]) => {
    const w = grp(px, py, -6.6, scene);
    const collar = mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.3, 28, 1, true), twoSided(0x3a4aa0, { roughness: 0.6 }), 0, 0, -0.65, w);
    collar.rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(0.85, 0.12, 10, 32), mat(CREAM, { roughness: 0.5 }), 0, 0, 0, w);
    mesh(new THREE.TorusGeometry(1.05, 0.07, 8, 32), mat(TEAL, { roughness: 0.5 }), 0, 0, -0.05, w);
    const d = new THREE.Mesh(new THREE.CircleGeometry(1.0, 28), new THREE.MeshBasicMaterial({ map: tex }));
    d.position.z = -0.75;
    w.add(d);
    ambient.glints.push(d);
  });
  [0, 1].forEach((i) => {
    const pipe = mesh(cyl(0.16, 0.16, XW * 2, 14), mat(i ? TEAL_DK : ORANGE, { roughness: 0.5 }), 0, TOP - 0.18, i ? -4.25 : -3.85, scene);
    pipe.rotation.z = Math.PI / 2;
  });
}

function buildStars(scene) {
  const n = 40;
  const pos = new Float32Array(n * 3);
  const r = rnd(99);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (r() - 0.5) * 9;
    pos[i * 3 + 1] = 0.5 + r() * 5.8;
    pos[i * 3 + 2] = -3.5 + r() * 5;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfeaff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false }));
  scene.add(pts);
  ambient.motes = pts;
}

function buildDoorPanel({ doorPivot }) {
  const orange = mat(ORANGE, { roughness: 0.5 });
  const disc = mesh(cyl(0.94, 0.94, 0.16, 40), orange, 0.9, 1.6, 0, doorPivot);
  disc.rotation.x = Math.PI / 2;
  const inner = mesh(cyl(0.74, 0.74, 0.06, 40), mat(0xe8843a), 0.9, 1.6, 0.1, doorPivot);
  inner.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    mesh(sphere(0.065, 8, 6), mat(CREAM, { metalness: 0.3 }), 0.9 + Math.cos(a) * 0.84, 1.6 + Math.sin(a) * 0.84, 0.1, doorPivot);
  }
  const wheel = grp(0.9, 1.6, 0.2, doorPivot);
  mesh(new THREE.TorusGeometry(0.42, 0.07, 10, 28), mat(AMBER, { metalness: 0.4, roughness: 0.35 }), 0, 0, 0, wheel);
  for (let i = 0; i < 4; i++) {
    const s = box(0.84, 0.09, 0.09, AMBER, 0, 0, 0, wheel, 0.04, { metalness: 0.4, roughness: 0.35 });
    s.rotation.z = (i * Math.PI) / 4;
  }
  mesh(sphere(0.14, 12, 10), mat(CREAM, { metalness: 0.4, roughness: 0.35 }), 0, 0, 0.04, wheel);
  [0, 1, 2, 3].forEach((i) => {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    mesh(sphere(0.07, 8, 6), mat(0xff6b6b, { roughness: 0.4 }), Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.06, wheel);
  });
}

function buildAirlock() {
  const cy = DY + 1.6;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 1.9, 40, 1, true), twoSided(0x3a4aa0, { roughness: 0.55 }));
  drum.rotation.x = Math.PI / 2;
  drum.position.set(DX, cy, DZ - 0.95);
  drum.castShadow = true;
  drum.receiveShadow = true;
  scene().add(drum);
  [-0.12, -0.95, -1.8].forEach((dz, i) => {
    const t = mesh(new THREE.TorusGeometry(1.14, 0.09, 10, 40), mat(i === 0 ? TEAL : VIOLET, { roughness: 0.5 }), DX, cy, DZ + dz);
    scene().add(t);
  });
  const frame = mesh(new THREE.TorusGeometry(1.02, 0.14, 12, 40), mat(CREAM, { roughness: 0.45 }), DX, cy, DZ + 0.02);
  scene().add(frame);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(1.1, 36), glowMat(0xffe4a0));
  cap.position.set(DX, cy, DZ - 1.85);
  scene().add(cap);
  const capRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 36), glowMat(0xffc46a));
  capRing.position.set(DX, cy, DZ - 1.84);
  scene().add(capRing);
  const signTex = signTexture(256, 72, '#15183f', '#ffd9a0', 'AIRLOCK', 46);
  const sign = grp(DX, cy + 1.52, DZ - 0.1, scene());
  box(1.7, 0.46, 0.14, DEEP, 0, 0, 0, sign, 0.07);
  planeWithTexture(1.6, 0.4, signTex, sign, 0, 0, 0.08);
  box(0.12, 0.3, 0.12, INDIGO_LT, -0.6, -0.32, -0.05, sign, 0.04);
  box(0.12, 0.3, 0.12, INDIGO_LT, 0.6, -0.32, -0.05, sign, 0.04);
  const light = mat(ORANGE, { emissive: ORANGE, emissiveIntensity: 0.8 });
  mesh(sphere(0.1, 10, 8), light, DX + 1.0, cy + 1.25, DZ + 0.1, scene());
  const pillar = grp(DX - 1.75, 0, DZ - 0.2, scene());
  box(0.74, 1.6, 0.5, INDIGO_LT, 0, 0.8, 0, pillar, 0.08);
  box(0.82, 0.12, 0.58, TEAL_DK, 0, 1.62, 0, pillar, 0.05);
  box(0.82, 0.14, 0.58, ORANGE, 0, 0.07, 0, pillar, 0.05);
}

const scene = () => sceneRef.scene;

function buildConsole() {
  const c = grp(CONSOLE_X, 0, CONSOLE_Z);
  box(3.4, 1.1, 1.1, INDIGO, 0, 0.45, 0, c, 0.1);
  box(3.5, 0.12, 1.18, ORANGE, 0, 1.0, 0, c, 0.05);
  box(3.6, 1.55, 0.5, DEEP, 0, 1.72, -0.4, c, 0.09);
  box(3.8, 0.12, 0.6, TEAL_DK, 0, 2.5, -0.4, c, 0.05);
  [-1, 0, 1].forEach((i) => {
    const frame = box(0.92, 0.7, 0.06, INDIGO_LT, i * 0.98, 1.62, -0.13, c, 0.04);
    frame.castShadow = false;
    planeWithTexture(0.82, 0.52, screenTexture(i + 1), c, i * 0.98, 1.62, -0.098);
  });
  const deck = grp(0, 1.12, 0.05, c);
  deck.rotation.x = 0.3;
  box(3.2, 0.16, 0.95, TEAL_DK, 0, 0, 0, deck, 0.06);
  const colors = [ORANGE, PINK, CHEESE, GLOW, ORANGE, VIOLET];
  for (let i = 0; i < 12; i++) {
    const m = glowMat(colors[i % colors.length]);
    ambient.blinkers.push({ mat: m, on: colors[i % colors.length], off: 0x223055, phase: i * 1.3 });
    mesh(cyl(0.07, 0.07, 0.08, 10), m, -1.3 + (i % 6) * 0.22, 0.1, -0.25 + Math.floor(i / 6) * 0.2, deck);
  }
  mesh(cyl(0.05, 0.05, 0.3, 8), mat(DEEP), 0.75, 0.2, 0.15, deck);
  mesh(sphere(0.13, 12, 10), mat(PINK, { roughness: 0.4 }), 0.75, 0.38, 0.15, deck);
  box(0.8, 0.05, 0.4, DEEP, 0.15, 0.1, 0.22, deck, 0.02);
  [-0.4, -0.2, 0, 0.2, 0.4].forEach((k) => box(0.1, 0.04, 0.1, CREAM, 0.15 + k, 0.15, 0.22, deck, 0.02));
  register('console', c, { type: 'flavour' });
}

function buildDatapad(L) {
  const g = placeSlot(grp(), L.clue1);
  g.rotation.x = -0.15;
  g.scale.setScalar(1.8);
  box(1.15, 0.9, 0.1, TEAL_DK, 0, 0, 0, g, 0.06);
  planeWithTexture(1.0, 0.75, padTexture(), g, 0, 0, 0.056);
  mesh(sphere(0.06, 8, 6), mat(ORANGE, { emissive: ORANGE, emissiveIntensity: 0.8 }), 0.48, -0.38, 0.07, g);
  box(0.22, 0.1, 0.1, CREAM, -0.6, 0.0, 0.0, g, 0.04);
  register('clue1', g, { type: 'clue', sparkleY: 0.8 });
  ambient.floaters.push({ node: g, y: g.position.y, phase: 0.2, amp: 0.14, spin: 0.25, rz: g.rotation.z });
}

function cheeseWedge() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.62, -0.26);
  s.lineTo(0.62, -0.26);
  s.lineTo(0.62, 0.3);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 3 });
  geo.translate(0, 0, -0.35);
  mesh(geo, mat(CHEESE, { roughness: 0.55 }), 0, 0, 0, g);
  const holeMat = mat(0xe0a82a);
  [[0.3, -0.1, 0.1], [0.46, 0.14, 0.07], [0.05, -0.17, 0.06], [0.52, -0.16, 0.05]].forEach(([hx, hy, hr]) => {
    const h = mesh(cyl(hr, hr, 0.04, 14), holeMat, hx, hy, 0.43, g);
    h.rotation.x = Math.PI / 2;
    h.castShadow = false;
  });
  return g;
}

function buildCheese(L) {
  const g = placeSlot(grp(), L.clue2);
  const wedge = cheeseWedge();
  wedge.scale.setScalar(1.9);
  g.add(wedge);
  box(0.42, 0.28, 0.04, CREAM, -0.45, 0.4, 0.3, g, 0.02);
  mesh(sphere(0.045, 8, 6), mat(0xe8402a), -0.45, 0.58, 0.3, g);
  [[0.9, 0.25, 0.1], [-0.9, -0.2, 0.18], [0.85, -0.45, 0.07]].forEach(([cx, cy, cr], i) => {
    const crumb = mesh(sphere(cr, 8, 6), mat(CHEESE), cx, cy, 0.1, g);
    ambient.floaters.push({ node: crumb, y: cy, local: true, phase: i * 1.7, amp: 0.1, spin: 0 });
  });
  register('clue2', g, { type: 'clue', sparkleY: 0.9 });
  ambient.floaters.push({ node: g, y: g.position.y, phase: 1.4, amp: 0.16, spin: 0.35, rz: 0 });
}

function buildPatch(L) {
  const g = placeSlot(grp(), L.clue3);
  const disc = mesh(cyl(0.5, 0.5, 0.06, 36), mat(DEEP), 0, 0, 0, g);
  g.scale.setScalar(1.6);
  disc.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.46, 36), new THREE.MeshBasicMaterial({ map: patchTexture() }));
  face.position.z = 0.035;
  g.add(face);
  register('clue3', g, { type: 'clue', sparkleY: 0.8 });
}

function buildCrate(L) {
  const g = placeSlot(grp(), L.hideA);
  g.scale.setScalar(1.15);
  box(1.3, 1.0, 1.0, VIOLET, 0, 0.5, 0, g, 0.1);
  box(1.38, 0.14, 1.08, INDIGO_LT, 0, 0.98, 0, g, 0.05);
  box(1.38, 0.14, 1.08, INDIGO_LT, 0, 0.07, 0, g, 0.05);
  [-0.55, 0.55].forEach((bx) => box(0.12, 1.02, 1.04, ORANGE, bx, 0.5, 0, g, 0.04));
  const labelTex = signTexture(128, 64, '#fff1d6', '#15183f', 'SNACKS', 30);
  planeWithTexture(0.7, 0.35, labelTex, g, 0, 0.55, 0.512);
  mesh(sphere(0.07, 8, 6), mat(TEAL), 0.3, 0.2, 0.52, g);
  register('hideA', g, { type: 'hide', sparkleY: 1.7 });
}

function buildHelmet(L) {
  const g = placeSlot(grp(), L.hideB);
  g.rotation.y = 0.35;
  g.scale.setScalar(1.42);
  mesh(sphere(0.55, 24, 18), mat(0xf4f6ff, { roughness: 0.35 }), 0, 0, 0, g);
  const visor = mesh(sphere(0.44, 20, 14), mat(0x2b2f8a, { roughness: 0.15, metalness: 0.5, emissive: 0x3a3fc0, emissiveIntensity: 0.4 }), 0, 0.02, 0.2, g);
  visor.scale.set(1, 0.78, 0.7);
  mesh(sphere(0.1, 8, 6), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.8 }), -0.16, 0.12, 0.5, g);
  mesh(new THREE.TorusGeometry(0.46, 0.1, 10, 24), mat(ORANGE), 0, -0.45, 0, g).rotation.x = Math.PI / 2;
  mesh(cyl(0.015, 0.015, 0.3, 6), mat(CREAM), 0.4, 0.5, 0, g);
  mesh(sphere(0.05, 8, 6), mat(0xff6b6b, { emissive: 0xff3b3b, emissiveIntensity: 0.9 }), 0.4, 0.68, 0, g);
  register('hideB', g, { type: 'hide', sparkleY: 0.95 });
  ambient.floaters.push({ node: g, y: g.position.y, phase: 2.6, amp: 0.15, spin: 0.2, ry: 0.35 });
}

function buildTank(L) {
  const g = placeSlot(grp(), L.hideC);
  g.scale.setScalar(1.55);
  mesh(cyl(0.42, 0.46, 0.12, 20), mat(DEEP), 0, 0.06, 0, g);
  mesh(cyl(0.38, 0.38, 1.35, 20), mat(CREAM, { roughness: 0.4 }), 0, 0.8, 0, g);
  mesh(sphere(0.38, 20, 12), mat(CREAM, { roughness: 0.4 }), 0, 1.47, 0, g).scale.y = 0.7;
  [0.5, 1.1].forEach((sy) => mesh(cyl(0.4, 0.4, 0.1, 20), mat(ORANGE), 0, sy, 0, g));
  mesh(cyl(0.07, 0.09, 0.2, 10), mat(TEAL_DK), 0, 1.78, 0, g);
  mesh(sphere(0.1, 10, 8), mat(PINK, { roughness: 0.4 }), 0, 1.92, 0, g);
  box(0.3, 0.16, 0.04, DEEP, 0, 0.8, 0.385, g, 0.02);
  mesh(sphere(0.045, 8, 6), glowMat(GLOW), 0.08, 0.8, 0.41, g);
  register('hideC', g, { type: 'hide', sparkleY: 2.2 });
}

function buildProps() {
  const wrench = grp(2.6, 6.5, -1.6);
  box(0.14, 0.9, 0.1, TEAL, 0, 0, 0, wrench, 0.05, { metalness: 0.3 });
  box(0.32, 0.2, 0.1, TEAL, 0, 0.5, 0, wrench, 0.05, { metalness: 0.3 });
  box(0.18, 0.2, 0.1, DEEP, 0, 0.55, 0, wrench, 0.03);
  wrench.rotation.z = 0.7;
  register('wrench', wrench, { type: 'flavour' });
  ambient.floaters.push({ node: wrench, y: 6.5, phase: 3.1, amp: 0.2, spin: 0.6, rz: 0.7 });
  const mug = grp(-4.2, 6.3, -1.4);
  mesh(cyl(0.2, 0.17, 0.3, 14), mat(PINK), 0, 0, 0, mug);
  mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 12), mat(PINK), 0.24, 0, 0, mug);
  const blob = mesh(sphere(0.12, 10, 8), mat(0x7a4a2a, { roughness: 0.3 }), 0.02, 0.32, 0, mug);
  blob.castShadow = false;
  register('mug', mug, { type: 'flavour' });
  ambient.floaters.push({ node: mug, y: 6.3, phase: 4.2, amp: 0.18, spin: 0.5, rz: 0.2 });
  const orb = grp(4.4, 5.9, -2.8);
  mesh(sphere(0.2, 12, 10), mat(ORANGE, { roughness: 0.4 }), 0, 0, 0, orb);
  mesh(cyl(0.02, 0.02, 0.1, 6), mat(0x4fae7b), 0, 0.22, 0, orb);
  register('orb', orb, { type: 'flavour' });
  ambient.floaters.push({ node: orb, y: 5.9, phase: 5.5, amp: 0.15, spin: 0.4, rz: 0 });
}

function standNote() {
  const note = interactables.get('note').root;
  note.rotation.x = 1.2;
  note.scale.setScalar(2.2);
  interactables.get('board').root.scale.setScalar(1.5);
}

export function buildSpace({ layout: L }) {
  buildAirlock();
  buildConsole();
  buildDatapad(L);
  buildCheese(L);
  buildPatch(L);
  buildCrate(L);
  buildHelmet(L);
  buildTank(L);
  buildProps();
  standNote();
  animateSpace(0);
  return animateSpace;
}

function animateSpace(time) {
  const a = ambient;
  if (a.stars) a.stars.rotation.z = time * 0.03;
  if (a.planet) a.planet.rotation.y = time * 0.08;
  if (a.ring) a.ring.rotation.z = time * 0.02;
  a.floaters.forEach((f) => {
    const dy = Math.sin(time * 0.9 + f.phase) * f.amp;
    if (f.local) {
      f.node.position.y = f.y + dy;
      return;
    }
    f.node.position.y = f.y + dy;
    if (f.spin) f.node.rotation.z = (f.rz ?? 0) + Math.sin(time * 0.5 + f.phase) * f.spin * 0.25;
  });
  a.blinkers.forEach((b) => b.mat.color.setHex(Math.sin(time * 1.6 + b.phase) > -0.2 ? b.on : b.off));
  if (a.motes) a.motes.rotation.y = Math.sin(time * 0.05) * 0.1;
}

export const spaceTheme = {
  ready: true,
  layout,
  camera,
  lighting,
  music,
  base: { shell: buildShell, doorPanel: buildDoorPanel, lockX: -1.75 },
  build: buildSpace,
};
