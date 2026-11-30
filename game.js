import * as THREE from 'three';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { clamp, dateKey, parseKey, difficultyFor } from './src/core/seed.js';
import { sceneRef, mat, cyl, interactables, pickMeshes, initRegistry } from './src/scene/builders.js';
import { buildBase, DOOR_POS } from './src/scene/base.js';
import { THEME_BUILDERS } from './src/themes/index.js';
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
import { initPattern, buildPatternUi, closePattern, patPress } from './src/puzzles/pattern.js';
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
initRegistry(THEME);
let lightMats;
let lanterns;
let doorPivot;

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
  ({ lightMats, lanterns, doorPivot } = buildBase({ THEME, scene }));
  THEME_BUILDERS[room.theme]({ THEME });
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
