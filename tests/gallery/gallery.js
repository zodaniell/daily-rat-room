import * as THREE from 'three';
import { THEMES } from '../../src/themes/data.js';
import { THEME_MODULES } from '../../src/themes/index.js';
import { layoutCamera } from '../../src/scene/camera.js';
import { initRegistry, interactables, pickMeshes } from '../../src/scene/builders.js';
import { buildBase } from '../../src/scene/base.js';
import { createStage, createKeyMesh, createHintArrow, createRoomRat } from '../../src/scene/stage.js';

const VIEWS = [
  { name: 'portrait', label: 'Portrait phone 390x844', w: 390, h: 844 },
  { name: 'landscape', label: 'Landscape phone 844x390', w: 844, h: 390 },
  { name: 'desktop', label: 'Desktop 1280x800', w: 1280, h: 800 },
];
const FRAME_TIME = 2.5;
const THUMB = 160;

const params = new URLSearchParams(location.search);
const onlyTheme = params.get('theme');
const onlyView = VIEWS.find((v) => v.name === params.get('view'));
const allIds = Object.keys(THEME_MODULES);
const themeIds = onlyTheme && allIds.includes(onlyTheme) ? [onlyTheme] : allIds;
const views = onlyView ? [onlyView] : VIEWS;

const grid = document.getElementById('grid');
const thumbs = document.getElementById('thumbs');
const statusEl = document.getElementById('status');

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function link(text, patch) {
  const q = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(patch)) {
    if (v) q.set(k, v);
    else q.delete(k);
  }
  const a = el('a', '', text);
  const s = q.toString();
  a.href = s ? `?${s}` : location.pathname;
  const same = Object.entries(patch).every(([k, v]) => (params.get(k) || '') === (v || ''));
  a.setAttribute('aria-current', String(same));
  return a;
}

function buildNav() {
  const nav = document.getElementById('nav');
  nav.append(link('All views', { view: '' }));
  for (const v of VIEWS) nav.append(link(v.name, { view: v.name }));
  nav.append(link('All themes', { theme: '' }));
  for (const id of allIds) nav.append(link(id, { theme: id }));
}

function taglineFor(THEME) {
  return THEME.tagline || (THEME.words && THEME.words.note) || 'No tagline in THEME data';
}

function setView(stage, mod, w, h) {
  const { renderer, camera } = stage;
  renderer.setSize(w, h, false);
  const view = layoutCamera(mod, w, h);
  camera.aspect = w / h;
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
  camera.position.set(...view.position);
  camera.lookAt(new THREE.Vector3(...view.target));
  camera.updateMatrixWorld(true);
}

function copyTo(source, w, h, sx, sy, sw, sh, outW, outH) {
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);
  return c;
}

function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose();
      m.dispose();
    }
  });
}

function renderTheme(id) {
  const THEME = THEMES[id];
  const mod = THEME_MODULES[id];
  interactables.clear();
  pickMeshes.length = 0;
  const canvas = document.createElement('canvas');
  const stage = createStage({ $: () => canvas, THEME, themeModule: mod, onResize: () => {} });
  stage.renderer.setPixelRatio(1);
  initRegistry(THEME);
  buildBase({ THEME, scene: stage.scene, layout: mod.layout, custom: mod.base });
  const ambient = mod.build({ THEME, layout: mod.layout });
  createKeyMesh(stage.scene);
  createHintArrow(stage.scene);
  createRoomRat(stage.scene, mod.layout.ratStart);
  if (typeof ambient === 'function') ambient(FRAME_TIME, 0.016);

  const out = { frames: [], thumb: null, cost: null };
  for (const v of views) {
    setView(stage, mod, v.w, v.h);
    stage.renderer.info.reset();
    stage.renderer.render(stage.scene, stage.camera);
    if (v.name === 'desktop' || !out.cost) out.cost = { calls: stage.renderer.info.render.calls, triangles: stage.renderer.info.render.triangles };
    const scale = v.name === 'desktop' ? 0.6 : 0.7;
    out.frames.push({ view: v, canvas: copyTo(stage.renderer.domElement, v.w, v.h, 0, 0, v.w, v.h, Math.round(v.w * scale), Math.round(v.h * scale)) });
  }
  setView(stage, mod, 1280, 800);
  stage.renderer.info.reset();
  stage.renderer.render(stage.scene, stage.camera);
  out.cost = { calls: stage.renderer.info.render.calls, triangles: stage.renderer.info.render.triangles };
  out.thumb = copyTo(stage.renderer.domElement, 1280, 800, 240, 0, 800, 800, THUMB, THUMB);

  disposeScene(stage.scene);
  stage.renderer.dispose();
  stage.renderer.forceContextLoss();
  return out;
}

function addCard(id, result, error) {
  const THEME = THEMES[id];
  const mod = THEME_MODULES[id];
  const card = el('section', 'card');
  const head = el('header');
  head.append(el('h3', '', THEME.name), el('span', 'id', id));
  const ready = mod.ready === true;
  head.append(el('span', `badge ${ready ? 'ready' : 'notready'}`, ready ? 'ready' : 'not ready'));
  card.append(head, el('p', 'tag', taglineFor(THEME)));
  if (error) {
    card.append(el('p', 'err', error));
    grid.append(card);
    return;
  }
  card.append(el('p', 'stats', `${result.cost.calls} draw calls, ${result.cost.triangles.toLocaleString('en-US')} triangles (desktop frame)`));
  const frames = el('div', `frames${onlyView ? ' single' : ''}`);
  for (const f of result.frames) {
    const fig = el('figure', 'frame');
    f.canvas.setAttribute('role', 'img');
    if (!onlyView) f.canvas.style.width = `${Math.round(f.view.w * (f.view.name === 'desktop' ? 0.34 : 0.4))}px`;
    f.canvas.setAttribute('aria-label', `${THEME.name} ${f.view.name}`);
    fig.append(f.canvas, el('figcaption', '', f.view.label));
    frames.append(fig);
  }
  card.append(frames);
  grid.append(card);

  const tf = el('figure', 'thumb');
  result.thumb.setAttribute('role', 'img');
  result.thumb.setAttribute('aria-label', `${THEME.name} thumbnail`);
  tf.append(result.thumb, el('figcaption', '', id));
  thumbs.append(tf);
}

async function run() {
  buildNav();
  let errors = 0;
  for (const id of themeIds) {
    statusEl.textContent = `Rendering ${id}...`;
    await new Promise((r) => setTimeout(r, 0));
    try {
      addCard(id, renderTheme(id), null);
    } catch (err) {
      errors++;
      addCard(id, null, String(err && err.stack ? err.stack : err));
    }
  }
  statusEl.textContent = `Done: ${themeIds.length - errors} of ${themeIds.length} theme(s) rendered`;
  statusEl.dataset.done = '1';
}

run().catch((err) => {
  statusEl.textContent = `Gallery crashed: ${err && err.message}`;
  console.error(err);
});
