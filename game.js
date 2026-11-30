import * as THREE from 'three';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { clamp, dateKey, parseKey, difficultyFor } from './src/core/seed.js';
import { sceneRef, mat, mesh, rbox, sphere, cyl, grp, barrelGeo, canvasTexture, planeWithTexture } from './src/scene/builders.js';
import { createRatModel } from './src/rat/model.js';
import { applyOutfit } from './src/rat/outfits.js';
import { ensureAudio, sfx, isMuted, setMuted } from './src/audio/sfx.js';
import { initMusic, startMusic, applyMute } from './src/audio/music.js';
import { net, initServer, connectServer } from './src/net/server.js';
import { authState, initAuth, readAuthError, setMode, showLoginMessage, friendlyAuthError, enterAfterAuth, onAuthSubmit, signOut, onPasswordRecovery, toggleMode } from './src/net/auth.js';
import { closet, preview, initCloset, loadClosetData, layoutPreviewCamera, updatePreview, refreshUserLine, openCloset, closeCloset, buyTryOn } from './src/ui/closet.js';
import { THEMES } from './src/themes/data.js';
import { state, initState } from './src/game/state.js';
import { initGameplay, onTap, completeStep, finish, askHint, applyHint, pauseGame, resumeGame } from './src/game/gameplay.js';
import { initResult, showResult, share } from './src/ui/result.js';
import { initCode, buildPad, closePad, padKey } from './src/puzzles/code.js';
import { PATTERN_COLORS, PATTERN_GLYPHS, LANTERN_IDLE, initPattern, buildPatternUi, closePattern, patPress } from './src/puzzles/pattern.js';
import { STEP_META, generateRoom, isSolvable } from './src/core/generation.js';

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORD_SHORT = ['1st', '2nd', '3rd'];

/* ---------- date, seed, PRNG ---------- */

const override = parseKey(new URLSearchParams(location.search).get('date'));
const today = override || new Date();
const todayKey = dateKey(today);
const yesterdayKey = dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1));
const LAUNCH = new Date(2026, 0, 1);
const roomNumber =
  Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - LAUNCH) / 86400000) + 1;
const weekday = today.getDay();

/* ---------- themes ---------- */

const room = generateRoom(todayKey, difficultyFor(weekday));
const THEME = THEMES[room.theme];
initState(room);

/* ---------- storage ---------- */

const memStore = {};
const storage = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return memStore[k] ?? null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      memStore[k] = v;
    }
  },
};
const STATS_KEY = override ? 'drr-stats-test' : 'drr-stats';
const blankStats = () => ({ days: {}, best: null, streak: 0, longest: 0, total: 0, lastDate: null });
function loadStats() {
  try {
    const s = JSON.parse(storage.get(STATS_KEY));
    if (s && typeof s === 'object') return { ...blankStats(), ...s };
  } catch {}
  return blankStats();
}
const serverMode = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const syncRuns = serverMode && !override;
if (serverMode) $('loginScreen').hidden = false;
const stats = syncRuns ? blankStats() : loadStats();
initAuth({ $, enterGame, override, todayKey });
initServer({ storage, todayKey, yesterdayKey, syncRuns, stats, loadClosetData });
const saveStats = () => {
  if (!syncRuns) storage.set(STATS_KEY, JSON.stringify(stats));
};

/* ---------- audio ---------- */

setMuted(storage.get('drr-muted') === '1');
initMusic({ theme: room.theme, dateKey: todayKey, step: () => state.step });
function updateMuteIcon() {
  $('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
}

/* ---------- renderer, scene, camera ---------- */

const canvas = $('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (err) {
  $('startScreen').hidden = true;
  $('noWebgl').hidden = false;
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
sceneRef.scene = scene;
scene.background = new THREE.Color(THEME.bg);
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `#${THEME.bg.toString(16).padStart(6, '0')}`);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
const orbit = { az: 0, cur: 0 };
const CAM_TARGET = new THREE.Vector3(0, 1.7, 0);
const CAM_BASE_ANGLE = Math.atan2(7, 9);
const CAM_BASE_RADIUS = Math.hypot(7, 9);
const CAM_HEIGHT = 5.8;
const camFocus = { pos: new THREE.Vector3(), t: 99 };
const lookTarget = new THREE.Vector3();
let camScale = 1;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? 55 : 45;
  camera.updateProjectionMatrix();
  camScale = clamp(1.2 / aspect, 1, 2.1);
  layoutPreviewCamera();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

scene.add(new THREE.HemisphereLight(THEME.hemi[0], THEME.hemi[1], THEME.hemi[2]));
const keyLight = new THREE.DirectionalLight(THEME.key[0], THEME.key[1]);
keyLight.position.set(4, 9, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 7;
keyLight.shadow.camera.bottom = -7;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 25;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const interactables = new Map();
const pickMeshes = [];
const sparkleGeo = new THREE.OctahedronGeometry(0.13);
const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });

function register(id, root, { type, sparkleY = null }) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.userData.pickId = id;
      pickMeshes.push(o);
    }
  });
  let sparkle = null;
  if (sparkleY !== null) {
    sparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    sparkle.position.set(0, sparkleY, 0);
    sparkle.userData.baseY = sparkleY;
    root.add(sparkle);
  }
  const extra = { note: 'crumpled note', board: 'lantern board', door: 'door', window: 'window' };
  const label = THEME.clues[id]?.label ?? THEME.hides[id]?.label ?? extra[id] ?? id;
  interactables.set(id, { id, root, type, label, sparkle, sparkleY: sparkleY ?? 1, pop: -1, seen: false });
}

/* ---------- room ---------- */

const lightMats = [];
const lanterns = [];
let doorPivot = null;
const DOOR_POS = new THREE.Vector3(2.4, 0, -3.86);

function buildBase() {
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

  const door = grp(DOOR_POS.x, 0, DOOR_POS.z);
  doorPivot = grp(-0.9, 0, 0, door);
  mesh(rbox(1.8, 3.2, 0.1, 0.06), mat(THEME.door[0]), 0.9, 1.6, 0, doorPivot);
  mesh(rbox(1.4, 0.9, 0.04, 0.05), mat(THEME.door[1]), 0.9, 2.3, 0.06, doorPivot);
  mesh(rbox(1.4, 1.3, 0.04, 0.05), mat(THEME.door[1]), 0.9, 0.95, 0.06, doorPivot);
  mesh(sphere(0.1), mat(0xffd75e, { metalness: 0.4, roughness: 0.4 }), 1.55, 1.5, 0.1, doorPivot);
  const lockPanel = grp(-1.55, 1.7, 0.02, door);
  mesh(rbox(0.62, 0.8, 0.12, 0.05), mat(0x6d6a85), 0, 0, 0, lockPanel);
  mesh(rbox(0.5, 0.2, 0.04, 0.03), mat(0x1c1830), 0, 0.15, 0.07, lockPanel);
  [-0.17, 0, 0.17].forEach((lx) => {
    const m = new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xff3b3b, emissiveIntensity: 0.9 });
    lightMats.push(m);
    mesh(sphere(0.07, 12, 10), m, lx, -0.12, 0.08, lockPanel);
  });
  register('door', door, { type: 'door', sparkleY: 3.8 });
  interactables.get('door').sparkle.position.x = -0.2;

  const table = grp(-2.5, 0, 0.4);
  mesh(rbox(1.9, 0.14, 1.9, 0.06), mat(THEME.table), 0, 1.1, 0, table);
  [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]].forEach(([lx, lz]) => {
    mesh(cyl(0.08, 0.08, 1.1, 10), mat(THEME.tableLeg), lx, 0.55, lz, table);
  });
  const counter = grp(-3.35, 0, 2.7);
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

  const rug = grp(0.4, 0, 1.3);
  mesh(cyl(1.7, 1.7, 0.05, 36), mat(THEME.rug[0]), 0, 0.025, 0, rug);
  mesh(cyl(1.2, 1.2, 0.06, 36), mat(THEME.rug[1]), 0, 0.03, 0, rug);
  register('hideB', rug, { type: 'hide', sparkleY: 0.9 });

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
  const note = grp(2.4, 0.03, 2.3);
  const paper = planeWithTexture(0.9, 0.68, noteTex, note, 0, 0, 0);
  paper.rotation.x = -Math.PI / 2;
  paper.rotation.z = 0.4;
  paper.receiveShadow = true;
  register('note', note, { type: 'note', sparkleY: 0.7 });

  const board = grp(-3.93, 2.75, 1.7);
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
}

/* ---------- theme props ---------- */

function buildKitchen() {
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

function buildLab() {
  const screenTex = canvasTexture(256, 160, (x, w, h) => {
    x.fillStyle = '#0d2b24';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#6bffb0';
    x.font = 'bold 20px monospace';
    ['> SYSTEM OK', '> CHEESE: 98%', '> RATS: 5', '> DOOR: LOCKED', '> _'].forEach((t, i) => x.fillText(t, 14, 34 + i * 26));
  });
  const comp = grp(-2.9, 0, -3.1);
  mesh(rbox(1.7, 3.2, 1.2, 0.12), mat(0x9fb4c7, { metalness: 0.2 }), 0, 1.6, 0, comp);
  mesh(rbox(1.3, 0.9, 0.06, 0.04), mat(0x1c2b36), 0, 2.4, 0.6, comp);
  planeWithTexture(1.2, 0.8, screenTex, comp, 0, 2.4, 0.64);
  [-0.4, 0, 0.4].forEach((kx, i) => mesh(sphere(0.1, 12, 10), mat([0xff6b6b, 0xffd75e, 0x6be08a][i]), kx, 1.7, 0.62, comp));
  mesh(rbox(1.2, 0.35, 0.06, 0.03), mat(0x5d7385), 0, 1.15, 0.62, comp);
  mesh(cyl(0.03, 0.03, 0.7, 8), mat(0x5d7385), 0.6, 3.55, 0, comp);
  mesh(sphere(0.09, 10, 8), mat(0xff6b6b, { emissive: 0xff3b3b, emissiveIntensity: 0.6 }), 0.6, 3.95, 0, comp);
  register('clue1', comp, { type: 'clue', sparkleY: 4.3 });

  const beakers = grp(-2.5, 1.17, 0.4);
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
  const chalk = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.7, 1.25, 0.08, 0.04), mat(THEME.frame), 0, 0, 0, chalk);
  planeWithTexture(1.5, 1.1, boardTex, chalk, 0, 0, 0.05);
  register('clue3', chalk, { type: 'clue', sparkleY: 1.0 });

  const flask = grp(-3.35, 1.17, 2.7);
  mesh(sphere(0.36, 20, 14), mat(0xd9f7ff, { transparent: true, opacity: 0.4, roughness: 0.15 }), 0, 0.38, 0, flask);
  mesh(sphere(0.3, 20, 14), mat(0x6be08a, { emissive: 0x2fbf63, emissiveIntensity: 0.5 }), 0, 0.3, 0, flask).scale.set(1, 0.7, 1);
  mesh(cyl(0.12, 0.12, 0.4, 14), mat(0xd9f7ff, { transparent: true, opacity: 0.4, roughness: 0.15 }), 0, 0.82, 0, flask);
  [[0.1, 0.62, 0.08], [-0.12, 0.74, -0.05], [0.04, 0.95, 0.02]].forEach(([bx, by, bz]) => mesh(sphere(0.06, 8, 6), mat(0xbaffd0, { emissive: 0x8ff0b0, emissiveIntensity: 0.5 }), bx, by, bz, flask));
  register('hideA', flask, { type: 'hide', sparkleY: 1.5 });

  const cage = grp(3.35, 0, -1.7);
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

function buildPantry() {
  const shelf = grp(-2.9, 0, -3.1);
  const wood = mat(0x6d4c41);
  mesh(rbox(0.12, 3.6, 0.9, 0.04), wood, -0.8, 1.8, 0, shelf);
  mesh(rbox(0.12, 3.6, 0.9, 0.04), wood, 0.8, 1.8, 0, shelf);
  mesh(rbox(1.7, 3.6, 0.06, 0.02), mat(0x4a3a35), 0, 1.8, -0.42, shelf);
  const jarCols = [0xff8fb4, 0x9fe3c3, 0xffd75e, 0xb59cff, 0xff9f43];
  [0.15, 0.95, 1.75, 2.55, 3.4].forEach((sy, si) => {
    mesh(rbox(1.7, 0.08, 0.9, 0.02), wood, 0, sy, 0, shelf);
    if (si === 4) return;
    [-0.5, 0, 0.5].forEach((jx, ji) => {
      const c = jarCols[(si + ji) % jarCols.length];
      mesh(cyl(0.16, 0.16, 0.42, 12), mat(c, { transparent: true, opacity: 0.8, roughness: 0.3 }), jx, sy + 0.25, 0.05, shelf);
      mesh(cyl(0.17, 0.17, 0.07, 12), mat(0x4a3a35), jx, sy + 0.5, 0.05, shelf);
    });
  });
  register('clue1', shelf, { type: 'clue', sparkleY: 4.1 });

  const ghostJar = grp(-2.5, 1.17, 0.4);
  mesh(cyl(0.38, 0.38, 0.8, 18), mat(0xdff6ff, { transparent: true, opacity: 0.3, roughness: 0.15 }), -0.2, 0.4, 0, ghostJar);
  mesh(cyl(0.2, 0.3, 0.38, 14), mat(0xffffff, { emissive: 0x9a9acb, emissiveIntensity: 0.5 }), -0.2, 0.3, 0, ghostJar);
  mesh(sphere(0.2, 14, 10), mat(0xffffff, { emissive: 0x9a9acb, emissiveIntensity: 0.5 }), -0.2, 0.55, 0, ghostJar);
  [-0.07, 0.07].forEach((ex) => mesh(sphere(0.035, 8, 6), mat(0x2b2540), -0.2 + ex, 0.58, 0.18, ghostJar));
  mesh(cyl(0.34, 0.34, 0.08, 18), mat(0x4a3a35), -0.2, 0.84, 0, ghostJar);
  mesh(cyl(0.1, 0.1, 0.45, 12), mat(0xfff0d6), 0.55, 0.23, 0.1, ghostJar);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e, { emissive: 0xffa31a, emissiveIntensity: 1.2 }), 0.55, 0.52, 0.1, ghostJar).scale.set(0.7, 1.2, 0.7);
  register('clue2', ghostJar, { type: 'clue', sparkleY: 1.3 });

  const portraitTex = canvasTexture(192, 256, (x, w, h) => {
    x.fillStyle = '#2a1f3d';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#f2f0ff';
    x.beginPath();
    x.ellipse(w / 2, h / 2 + 10, 56, 74, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#2a1f3d';
    x.beginPath();
    x.ellipse(w / 2 - 20, h / 2 - 8, 9, 14, 0, 0, Math.PI * 2);
    x.ellipse(w / 2 + 20, h / 2 - 8, 9, 14, 0, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.ellipse(w / 2, h / 2 + 40, 12, 18, 0, 0, Math.PI * 2);
    x.fill();
  });
  const portrait = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.2, 1.55, 0.08, 0.04), mat(THEME.frame, { metalness: 0.3, roughness: 0.5 }), 0, 0, 0, portrait);
  planeWithTexture(1.0, 1.33, portraitTex, portrait, 0, 0, 0.05);
  register('clue3', portrait, { type: 'clue', sparkleY: 1.2 });

  const cauldron = grp(-3.35, 1.17, 2.7);
  mesh(sphere(0.5, 20, 14), mat(0x2b2540, { roughness: 0.5 }), 0, 0.42, 0, cauldron).scale.set(1, 0.85, 1);
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.06, 10, 24), mat(0x3d3560), 0, 0.72, 0, cauldron);
  rim.rotation.x = Math.PI / 2;
  mesh(cyl(0.4, 0.4, 0.02, 20), mat(0x6be08a, { emissive: 0x2fbf63, emissiveIntensity: 0.9 }), 0, 0.7, 0, cauldron);
  [-0.35, 0.35].forEach((lx) => mesh(cyl(0.05, 0.05, 0.22, 8), mat(0x2b2540), lx, 0.08, 0.2, cauldron));
  register('hideA', cauldron, { type: 'hide', sparkleY: 1.3 });

  const pumpkin = grp(3.35, 0, -1.7);
  mesh(sphere(0.55, 20, 14), mat(0xff8f2f), 0, 0.5, 0, pumpkin).scale.set(1.1, 0.88, 1.1);
  mesh(cyl(0.07, 0.09, 0.22, 8), mat(0x4f8f3f), 0, 1.04, 0, pumpkin);
  [-0.2, 0.2].forEach((ex) => mesh(new THREE.ConeGeometry(0.1, 0.16, 3), mat(0x3a1f12), ex, 0.62, 0.52, pumpkin));
  mesh(rbox(0.36, 0.1, 0.06, 0.03), mat(0x3a1f12), 0, 0.36, 0.55, pumpkin);
  register('hideC', pumpkin, { type: 'hide', sparkleY: 1.6 });
}

function buildPirate() {
  const barrels = grp(-2.9, 0, -3.1);
  const woodMat = mat(0x9a6b3f);
  const ringMat = mat(0x3d2a1a);
  [[-0.55, 0.1], [0.5, 0.15]].forEach(([bx, bz]) => {
    mesh(barrelGeo(0.55, 1.2), woodMat, bx, 0, bz, barrels);
    [0.2, 0.6, 1.0].forEach((ry) => {
      const ring = mesh(new THREE.TorusGeometry(ry === 0.6 ? 0.55 : 0.5, 0.03, 8, 24), ringMat, bx, ry, bz, barrels);
      ring.rotation.x = Math.PI / 2;
    });
  });
  mesh(barrelGeo(0.5, 1.1), woodMat, 0, 1.2, 0.0, barrels);
  [1.4, 1.8, 2.2].forEach((ry) => {
    const ring = mesh(new THREE.TorusGeometry(ry === 1.8 ? 0.5 : 0.46, 0.03, 8, 24), ringMat, 0, ry, 0, barrels);
    ring.rotation.x = Math.PI / 2;
  });
  register('clue1', barrels, { type: 'clue', sparkleY: 3.0 });

  const chest = grp(-2.5, 1.17, 0.4);
  mesh(rbox(1.1, 0.5, 0.7, 0.06), mat(0x8b5e3c), 0, 0.25, 0, chest);
  mesh(rbox(1.14, 0.3, 0.74, 0.14), mat(0x9a6b3f), 0, 0.62, 0, chest);
  mesh(rbox(0.14, 0.82, 0.76, 0.03), mat(0xffd75e, { metalness: 0.5, roughness: 0.4 }), -0.35, 0.4, 0, chest);
  mesh(rbox(0.14, 0.82, 0.76, 0.03), mat(0xffd75e, { metalness: 0.5, roughness: 0.4 }), 0.35, 0.4, 0, chest);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e, { metalness: 0.5 }), 0, 0.55, 0.38, chest);
  register('clue2', chest, { type: 'clue', sparkleY: 1.2 });

  const mapTex = canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#f0dcb0';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#d9c28a';
    x.beginPath();
    x.moveTo(30, 120);
    x.quadraticCurveTo(70, 40, 130, 70);
    x.quadraticCurveTo(190, 50, 220, 110);
    x.quadraticCurveTo(160, 160, 80, 150);
    x.closePath();
    x.fill();
    x.strokeStyle = '#7a5a45';
    x.lineWidth = 4;
    x.setLineDash([8, 8]);
    x.beginPath();
    x.moveTo(60, 120);
    x.quadraticCurveTo(110, 80, 150, 110);
    x.quadraticCurveTo(180, 120, 190, 95);
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = '#d63b3b';
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(180, 85);
    x.lineTo(204, 109);
    x.moveTo(204, 85);
    x.lineTo(180, 109);
    x.stroke();
  });
  const map = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.6, 1.2, 0.06, 0.03), mat(THEME.frame), 0, 0, 0, map);
  planeWithTexture(1.45, 1.05, mapTex, map, 0, 0, 0.04);
  register('clue3', map, { type: 'clue', sparkleY: 1.0 });

  const bottle = grp(-3.35, 1.17, 2.7);
  mesh(cyl(0.25, 0.25, 0.7, 16), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 0.35, 0, bottle);
  mesh(cyl(0.09, 0.2, 0.2, 14), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 0.8, 0, bottle);
  mesh(cyl(0.08, 0.08, 0.3, 12), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 1.0, 0, bottle);
  mesh(cyl(0.07, 0.07, 0.12, 10), mat(0xd9a066), 0, 1.2, 0, bottle);
  register('hideA', bottle, { type: 'hide', sparkleY: 1.7 });

  const crates = grp(3.35, 0, -1.7);
  const crateMat = mat(0xc08a52);
  const plank = mat(0x8a5a2e);
  mesh(rbox(1.0, 1.0, 1.0, 0.05), crateMat, 0, 0.5, 0, crates);
  mesh(rbox(0.7, 0.7, 0.7, 0.05), crateMat, 0.05, 1.35, 0, crates).rotation.y = 0.5;
  [-0.3, 0, 0.3].forEach((px) => mesh(rbox(0.08, 1.02, 1.02, 0.02), plank, px, 0.5, 0, crates));
  register('hideC', crates, { type: 'hide', sparkleY: 2.0 });
}

const THEME_BUILDERS = { kitchen: buildKitchen, lab: buildLab, pantry: buildPantry, pirate: buildPirate };

/* ---------- key, hint arrow ---------- */

const keyMesh = new THREE.Group();
(() => {
  const gold = mat(0xffd75e, { metalness: 0.6, roughness: 0.3, emissive: 0xaa7a10, emissiveIntensity: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), gold);
  ring.position.y = 0.3;
  keyMesh.add(ring);
  const shaft = new THREE.Mesh(cyl(0.035, 0.035, 0.45, 8), gold);
  shaft.position.y = 0;
  keyMesh.add(shaft);
  [-0.14, -0.05].forEach((ty) => {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), gold);
    tooth.position.set(0.08, ty - 0.06, 0);
    keyMesh.add(tooth);
  });
  keyMesh.visible = false;
  scene.add(keyMesh);
})();

const hintArrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 12), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
hintArrow.rotation.x = Math.PI;
hintArrow.visible = false;
scene.add(hintArrow);

/* ---------- rat ---------- */

let rat = null;
let ratParts = null;
let ratModel = null;

function buildRat() {
  ratModel = createRatModel();
  rat = ratModel.rat;
  ratParts = ratModel.ratParts;
  rat.position.set(0.4, 0.05, 1.3);
  rat.rotation.y = 0.6;
  scene.add(rat);
}

/* ---------- UI helpers ---------- */

const fmt = (t) => {
  const tenths = Math.floor(t * 10);
  const m = Math.floor(tenths / 600);
  const s = (tenths % 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

let toastTimer = 0;
function toast(msg, ms = 1900) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function showClue(text) {
  $('confirmCard').hidden = true;
  $('clueText').textContent = text;
  $('clueCard').hidden = false;
}
const hideClue = () => ($('clueCard').hidden = true);

function markNote(pos, digit) {
  const chip = document.querySelector(`.chip[data-pos="${pos}"]`);
  chip.textContent = `${ORD_SHORT[pos]} ${digit}`;
  chip.classList.add('found');
}

function renderSteps() {
  const wrap = $('steps');
  wrap.innerHTML = '';
  room.order.forEach((type, i) => {
    const s = document.createElement('span');
    s.className = 'step' + (i < state.step ? ' done' : i === state.step ? ' current' : '');
    s.textContent = STEP_META[type].icon;
    s.title = STEP_META[type].name;
    s.setAttribute('aria-label', `${STEP_META[type].name}: ${i < state.step ? 'open' : i === state.step ? 'current' : 'locked'}`);
    wrap.appendChild(s);
  });
}

function setInventory(on) {
  const inv = $('inv');
  inv.hidden = !on;
  inv.textContent = on ? '🔑' : '';
}

const isOverlayOpen = () => !$('padOverlay').hidden || !$('patOverlay').hidden || !$('confirmCard').hidden;

window.addEventListener('keydown', (e) => {
  if (!$('padOverlay').hidden) {
    if (/^[0-9]$/.test(e.key)) padKey(e.key);
    else if (e.key === 'Backspace') padKey('del');
    else if (e.key === 'Enter') padKey('go');
    else if (e.key === 'Escape') closePad();
  } else if (!$('patOverlay').hidden) {
    if (/^[1-4]$/.test(e.key)) patPress(Number(e.key) - 1);
    else if (e.key === 'Escape') closePattern();
  }
});

/* ---------- particles ---------- */

const particles = [];
const confettiGeo = new THREE.PlaneGeometry(0.14, 0.14);
const confettiMats = [0xff9fbc, 0xffd75e, 0x9fe3c3, 0x9fc8ff, 0xd3b3ff].map(
  (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
);
const dustGeo = new THREE.SphereGeometry(0.08, 8, 6);
const dustMat = new THREE.MeshBasicMaterial({ color: 0xf3ecfa, transparent: true, opacity: 0.7 });
function burst(origin) {
  const n = reduceMotion ? 16 : 90;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
    m.position.copy(origin);
    scene.add(m);
    particles.push({
      kind: 'confetti',
      m,
      v: new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 4, (Math.random() - 0.2) * 5),
      spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
      life: 2.2 + Math.random() * 0.8,
      max: 3,
    });
  }
}
function dust(point) {
  if (reduceMotion) return;
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat);
    m.position.copy(point);
    scene.add(m);
    particles.push({
      kind: 'dust',
      m,
      v: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6),
      spin: new THREE.Vector3(),
      life: 0.5,
      max: 0.5,
    });
  }
}

/* ---------- input ---------- */

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(pickMeshes, false);
  return hits.length ? { id: hits[0].object.userData.pickId, point: hits[0].point } : null;
}

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (closet.open) {
    closet.dragging = true;
    closet.dragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  drag = { x: e.clientX, y: e.clientY, moved: false, az0: orbit.az };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (closet.open) {
    if (closet.dragging) {
      preview.model.rat.rotation.y += (e.clientX - closet.dragX) * 0.012;
      closet.dragX = e.clientX;
    }
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 8 || Math.abs(e.clientY - drag.y) > 8) drag.moved = true;
  if (drag.moved) orbit.az = clamp(drag.az0 + dx * 0.004, -0.35, 0.35);
});
canvas.addEventListener('pointerup', (e) => {
  if (closet.open) {
    closet.dragging = false;
    closet.holdT = 0;
    return;
  }
  if (!drag) return;
  const wasTap = !drag.moved;
  drag = null;
  if (!wasTap) return;
  const hit = pick(e);
  if (hit) onTap(hit.id, hit.point);
  else hideClue();
});
canvas.addEventListener('pointercancel', () => {
  drag = null;
  closet.dragging = false;
});

/* ---------- main loop ---------- */

let time = 0;
const clock = new THREE.Clock();
const shortest = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const ESCAPE_TO = new THREE.Vector3(DOOR_POS.x, 0.05, -4.3);
const tmpV = new THREE.Vector3();

function update(dt) {
  time += dt;

  if (state.phase === 'playing' && state.started && !state.paused) state.elapsed += dt;
  if (!$('hud').hidden) $('timer').textContent = fmt(state.phase === 'playing' ? state.elapsed : state.finalTime || state.elapsed);

  orbit.cur += (orbit.az - orbit.cur) * Math.min(1, dt * 8);
  const sway = reduceMotion ? 0 : Math.sin(time * 0.35) * 0.03;
  const a = CAM_BASE_ANGLE + orbit.cur + sway;
  const r = CAM_BASE_RADIUS * camScale;
  camera.position.set(CAM_TARGET.x + Math.sin(a) * r, CAM_HEIGHT * (0.85 + 0.15 * camScale), CAM_TARGET.z + Math.cos(a) * r);
  camFocus.t += dt;
  const w = camFocus.t < 1.2 ? Math.sin((camFocus.t / 1.2) * Math.PI) : 0;
  lookTarget.copy(CAM_TARGET).lerp(camFocus.pos, 0.2 * w);
  camera.lookAt(lookTarget);

  interactables.forEach((it) => {
    if (it.pop >= 0) {
      it.pop += dt;
      const p = it.pop / 0.35;
      it.root.scale.setScalar(p >= 1 ? 1 : 1 + 0.14 * Math.sin(p * Math.PI));
      if (p >= 1) it.pop = -1;
    }
    if (it.sparkle && it.sparkle.visible) {
      it.sparkle.rotation.y += dt * 2.4;
      it.sparkle.position.y = it.sparkle.userData.baseY + Math.sin(time * 3) * 0.08;
    }
  });

  if (state.hintT >= 0) {
    state.hintT += dt;
    hintArrow.position.y = hintArrow.userData.baseY + Math.sin(time * 8) * 0.15;
    hintArrow.rotation.y += dt * 3;
    if (state.hintT > 3.5) {
      state.hintT = -1;
      hintArrow.visible = false;
    }
  }

  if (state.keyAnim >= 0) {
    state.keyAnim += dt;
    const k = state.keyAnim;
    keyMesh.rotation.y += dt * 6;
    if (k < 0.6) {
      keyMesh.position.y = state.keyFrom.y + Math.sin((k / 0.6) * Math.PI * 0.5) * 1.0;
    } else if (k < 1.1) {
      keyMesh.scale.setScalar(clamp(1 - (k - 0.6) / 0.5, 0.001, 1));
    } else {
      keyMesh.visible = false;
      state.keyAnim = -1;
    }
  }

  if (state.phase === 'escaping') {
    state.escapeT += dt;
    state.doorT = clamp(state.escapeT / 0.8, 0, 1);
  } else if (state.phase === 'won') {
    state.doorT = 1;
  }
  doorPivot.rotation.y = -1.9 * (1 - Math.pow(1 - state.doorT, 3));

  if (state.phase === 'escaping') {
    const t = state.escapeT;
    const u = clamp((t - 0.5) / 1.1, 0, 1);
    rat.position.lerpVectors(state.escapeFrom, ESCAPE_TO, easeInOut(u));
    rat.position.y = 0.05 + (u > 0 && u < 1 ? Math.abs(Math.sin(u * Math.PI * 5)) * 0.25 : 0);
    state.ratYaw = Math.atan2(ESCAPE_TO.x - state.escapeFrom.x, ESCAPE_TO.z - state.escapeFrom.z);
    rat.rotation.y += shortest(state.ratYaw - rat.rotation.y) * Math.min(1, dt * 12);
    const shrink = 1 - clamp((t - 1.6) / 0.35, 0, 1);
    rat.scale.setScalar(Math.max(shrink, 0.001));
    if (t >= 1.95) finish();
  } else if (rat.visible) {
    rat.rotation.y += shortest(state.ratYaw - rat.rotation.y) * Math.min(1, dt * 8);
    let hop = 0;
    if (state.hopT >= 0) {
      state.hopT += dt;
      const h = state.hopT / 0.4;
      if (h >= 1) state.hopT = -1;
      else hop = Math.sin(h * Math.PI) * 0.35;
    }
    rat.position.y = 0.05 + hop;
    const breathe = reduceMotion ? 0 : Math.sin(time * 3) * 0.02;
    rat.scale.set(1, 1 + breathe, 1);
    if (ratParts.head && !reduceMotion) ratParts.head.rotation.x = Math.sin(time * 1.6) * 0.04;
    if (ratParts.tail && !reduceMotion) ratParts.tail.rotation.y = Math.sin(time * 2.6) * 0.18 + (state.hopT >= 0 ? 0.25 : 0);
    ratParts.ears.forEach((e) => {
      e.ear.rotation.z = e.base + (reduceMotion ? 0 : Math.sin(time * 2.2 + e.s) * 0.06);
    });
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.v.y -= (p.kind === 'dust' ? 1.5 : 9) * dt;
    p.m.position.addScaledVector(p.v, dt);
    if (p.kind === 'dust') {
      p.m.scale.setScalar(Math.max(p.life / p.max, 0.001));
    } else {
      p.m.rotation.x += p.spin.x * dt;
      p.m.rotation.y += p.spin.y * dt;
    }
    if (p.life <= 0) {
      scene.remove(p.m);
      particles.splice(i, 1);
    }
  }
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  update(dt);
  if (closet.open) updatePreview(dt, time);
  renderer.render(closet.open ? preview.scene : scene, closet.open ? preview.cam : camera);
}

/* ---------- boot ---------- */

function startPlaying() {
  ensureAudio();
  startMusic();
  sfx.click();
  $('startScreen').hidden = true;
  $('hud').hidden = false;
  $('strip').hidden = false;
  renderSteps();
  state.phase = 'playing';
  clock.getDelta();
}

function init() {
  buildBase();
  THEME_BUILDERS[room.theme]();
  buildRat();
  initCloset({ $, toast, state, reduceMotion, shortest, ratModel });
  initCode({ $, room, toast, completeStep });
  initPattern({ $, room, lanterns, hideClue, completeStep });
  initResult({ $, override, todayKey, roomNumber, THEME, stats, fmt, toast, hideClue });
  initGameplay({ $, room, THEME, rat, interactables, camFocus, lightMats, keyMesh, hintArrow, DOOR_POS, reduceMotion, clock, stats, saveStats, todayKey, yesterdayKey, syncRuns, dust, burst, toast, showClue, hideClue, markNote, renderSteps, setInventory, lanterns });
  buildPad();
  buildPatternUi();
  $('roomLabel').innerHTML = `<span class="long">Room </span>#${roomNumber}`;
  $('startRoom').textContent = `Room #${roomNumber} · ${THEME.name}`;
  $('startFlavor').textContent = THEME.flavor;
  updateMuteIcon();
  $('muteBtn').addEventListener('click', () => {
    setMuted(!isMuted());
    storage.set('drr-muted', isMuted() ? '1' : '0');
    updateMuteIcon();
    applyMute();
    if (!isMuted()) {
      ensureAudio();
      startMusic();
      sfx.click();
    }
  });
  $('playBtn').addEventListener('click', startPlaying);
  $('clueClose').addEventListener('click', hideClue);
  $('shareBtn').addEventListener('click', share);
  $('hintBtn').addEventListener('click', askHint);
  $('confirmYes').addEventListener('click', applyHint);
  $('confirmNo').addEventListener('click', () => ($('confirmCard').hidden = true));
  $('pauseBtn').addEventListener('click', pauseGame);
  $('resumeBtn').addEventListener('click', resumeGame);
  $('newRoomBtn').addEventListener('click', () => location.reload());
  $('authForm').addEventListener('submit', onAuthSubmit);
  $('toggleMode').addEventListener('click', toggleMode);
  $('forgotBtn').addEventListener('click', () => setMode('reset'));
  $('signOutBtn').addEventListener('click', signOut);
  $('closetBtn').addEventListener('click', () => openCloset('start'));
  $('closetBtn2').addEventListener('click', () => openCloset('result'));
  $('closetBack').addEventListener('click', closeCloset);
  $('closetBuy').addEventListener('click', buyTryOn);

  window.__drr = { room, state, todayKey, roomNumber, generateRoom, isSolvable, difficultyFor, THEMES };
  frame();
  boot();
}

function enterGame() {
  $('startStreak').textContent = stats.streak > 0 ? `🔥 ${stats.streak}-day streak` : 'Escape today to start a streak!';
  if (net.profile) {
    refreshUserLine();
    $('startUser').hidden = false;
    $('signOutBtn').hidden = false;
    $('closetBtn').hidden = !closet.available;
    applyOutfit(ratModel, closet.outfit);
  }
  const done = stats.days[todayKey];
  if (done) {
    state.phase = 'won';
    state.step = 3;
    state.finalTime = done.time;
    state.doorT = 1;
    rat.visible = false;
    lightMats.forEach((m) => {
      m.color.set(0x59e08a);
      m.emissive.set(0x35d06a);
    });
    interactables.forEach((it) => it.sparkle && (it.sparkle.visible = false));
    $('startScreen').hidden = true;
    showResult(done.time, false);
  }
}

async function boot() {
  if (!serverMode) {
    enterGame();
    return;
  }
  try {
    const authError = readAuthError();
    authState.recovering = /(^|[#&])type=recovery/.test(location.hash);
    await connectServer(onPasswordRecovery);
    const { data } = await net.sb.auth.getSession();
    net.session = data.session;
    if (authState.recovering && net.session) {
      setMode('newpass');
      return;
    }
    if (!net.session) {
      setMode('signin', authError ? friendlyAuthError(authError) : undefined, authError ? 'err' : undefined);
      return;
    }
    await enterAfterAuth();
  } catch (e) {
    showLoginMessage('Could not reach the server. Check your connection and refresh to try again.', 'err');
  }
}

init();
