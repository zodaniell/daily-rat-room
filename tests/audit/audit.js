import * as THREE from 'three';
import { THEMES } from '../../src/themes/data.js';
import { THEME_MODULES, READY_THEME_IDS } from '../../src/themes/index.js';
import { layoutCamera } from '../../src/scene/camera.js';
import { initRegistry, interactables, pickMeshes, sceneRef, padBounds } from '../../src/scene/builders.js';
import { buildBase } from '../../src/scene/base.js';
import { createStage, createKeyMesh, createHintArrow, createRoomRat } from '../../src/scene/stage.js';

const IDS = ['clue1', 'clue2', 'clue3', 'hideA', 'hideB', 'hideC', 'note', 'board', 'door'];
const VIEWPORTS = [
  { name: 'portrait', w: 390, h: 844 },
  { name: 'landscape', w: 844, h: 390 },
  { name: 'desktop', w: 1280, h: 800 },
];
const MIN_TAP = 40;
const MIN_ON_SCREEN = 0.5;
const MIN_VISIBLE = 0.5;
const MAX_GRID = 32;

const params = new URLSearchParams(location.search);
const only = params.get('theme');
const themeIds = only ? Object.keys(THEME_MODULES).filter((id) => id === only) : READY_THEME_IDS;

const isShown = (o) => {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};

function buildTheme(id) {
  const THEME = THEMES[id];
  const mod = THEME_MODULES[id];
  interactables.clear();
  pickMeshes.length = 0;
  const canvas = document.createElement('canvas');
  const stage = createStage({ $: () => canvas, THEME, themeModule: mod, onResize: () => {} });
  initRegistry(THEME);
  buildBase({ THEME, scene: stage.scene, layout: mod.layout, custom: mod.base });
  mod.build({ THEME, layout: mod.layout });
  createKeyMesh(stage.scene);
  createHintArrow(stage.scene);
  const rat = createRoomRat(stage.scene, mod.layout.ratStart);
  return { mod, stage, rat: rat.rat };
}

function measureCost(stage, mod) {
  const { renderer, scene, camera } = stage;
  const w = 1280;
  const h = 800;
  renderer.setSize(w, h, false);
  const view = layoutCamera(mod, w, h);
  camera.aspect = w / h;
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
  camera.position.set(...view.position);
  camera.lookAt(new THREE.Vector3(...view.target));
  camera.updateMatrixWorld(true);
  renderer.info.reset();
  renderer.render(scene, camera);
  return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
}

function audit(stage, mod, rat, vp) {
  const { scene } = stage;
  const camera = new THREE.PerspectiveCamera(45, vp.w / vp.h, 0.1, 100);
  const view = layoutCamera(mod, vp.w, vp.h);
  camera.fov = view.fov;
  camera.aspect = vp.w / vp.h;
  camera.position.set(...view.position);
  camera.lookAt(new THREE.Vector3(...view.target));
  camera.updateProjectionMatrix();
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  const occluders = [];
  scene.traverse((o) => {
    if (!o.isMesh || !isShown(o)) return;
    if (o.userData.baseY !== undefined) return;
    for (let p = o; p; p = p.parent) if (p === rat) return;
    if (o.material && o.material.visible === false) return;
    occluders.push(o);
  });

  const raycaster = new THREE.Raycaster();
  raycaster.camera = camera;
  const rows = [];
  const corner = new THREE.Vector3();
  const box = new THREE.Box3();

  for (const id of IDS) {
    const item = interactables.get(id);
    const row = { id, status: 'FAIL', reasons: [], tapPx: 0, effPx: 0, effW: 0, effH: 0, tapW: 0, tapH: 0, onScreen: 0, visible: 0 };
    rows.push(row);
    if (!item) {
      row.reasons.push('not registered');
      continue;
    }
    const own = occluders.filter((m) => m.userData.pickId === id);
    if (!own.length) {
      row.reasons.push('no visible meshes');
      continue;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let behind = false;
    for (const m of own) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
        const inCam = corner.clone().applyMatrix4(camera.matrixWorldInverse);
        if (inCam.z > -camera.near) {
          behind = true;
          continue;
        }
        corner.project(camera);
        const sx = (corner.x * 0.5 + 0.5) * vp.w;
        const sy = (-corner.y * 0.5 + 0.5) * vp.h;
        minX = Math.min(minX, sx);
        maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy);
        maxY = Math.max(maxY, sy);
      }
    }
    if (!Number.isFinite(minX) || behind) {
      row.reasons.push('behind camera');
      continue;
    }
    const fullArea = Math.max(1e-6, (maxX - minX) * (maxY - minY));
    const cx0 = Math.max(0, minX);
    const cx1 = Math.min(vp.w, maxX);
    const cy0 = Math.max(0, minY);
    const cy1 = Math.min(vp.h, maxY);
    const clipW = Math.max(0, cx1 - cx0);
    const clipH = Math.max(0, cy1 - cy0);
    row.onScreen = +((clipW * clipH) / fullArea).toFixed(2);
    if (clipW <= 0 || clipH <= 0 || row.onScreen < MIN_ON_SCREEN) {
      row.reasons.push(`off screen (${Math.round(row.onScreen * 100)}% inside)`);
      continue;
    }
    const cols = Math.min(MAX_GRID, Math.max(2, Math.ceil(clipW / 4)));
    const rowsN = Math.min(MAX_GRID, Math.max(2, Math.ceil(clipH / 4)));
    const cellW = clipW / cols;
    const cellH = clipH / rowsN;
    let ownHits = 0;
    let visHits = 0;
    let vx0 = Infinity;
    let vx1 = -Infinity;
    let vy0 = Infinity;
    let vy1 = -Infinity;
    const blockers = new Map();
    for (let r = 0; r < rowsN; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = cx0 + (c + 0.5) * cellW;
        const sy = cy0 + (r + 0.5) * cellH;
        raycaster.setFromCamera(new THREE.Vector2((sx / vp.w) * 2 - 1, -(sy / vp.h) * 2 + 1), camera);
        const first = raycaster.intersectObjects(occluders, false)[0];
        if (first && first.object.userData.pickId === id) {
          ownHits++;
          visHits++;
          vx0 = Math.min(vx0, sx - cellW / 2);
          vx1 = Math.max(vx1, sx + cellW / 2);
          vy0 = Math.min(vy0, sy - cellH / 2);
          vy1 = Math.max(vy1, sy + cellH / 2);
        } else if (raycaster.intersectObjects(own, false).length) {
          ownHits++;
          if (first) {
            let p = first.object;
            let name = p.userData.pickId;
            while (!name && p.parent) {
              p = p.parent;
              name = p.userData.pickId || p.name;
            }
            const key = name || first.object.geometry.type;
            blockers.set(key, (blockers.get(key) || 0) + 1);
          }
        }
      }
    }
    if (!ownHits) {
      row.reasons.push('no ray hits the item');
      continue;
    }
    row.visible = +(visHits / ownHits).toFixed(2);
    if (visHits) {
      row.tapW = Math.round(vx1 - vx0);
      row.tapH = Math.round(vy1 - vy0);
      row.tapPx = Math.min(row.tapW, row.tapH);
      const eff = padBounds({ minX: vx0, maxX: vx1, minY: vy0, maxY: vy1 }, MIN_TAP);
      row.effW = Math.round(eff.w);
      row.effH = Math.round(eff.h);
      row.effPx = Math.min(row.effW, row.effH);
    }
    if (row.visible < MIN_VISIBLE) {
      const by = [...blockers.entries()].sort((a, b) => b[1] - a[1])[0];
      row.reasons.push(`occluded (${Math.round(row.visible * 100)}% visible${by ? `, behind ${by[0]}` : ''})`);
    }
    if (row.effPx < MIN_TAP) row.reasons.push(`effective tap size ${row.effPx}px under ${MIN_TAP}px (visible ${row.tapPx}px)`);
    if (!row.reasons.length) row.status = 'PASS';
  }
  return rows;
}

function esc(s) {
  return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
}

async function run() {
  const results = [];
  for (const id of themeIds) {
    const entry = { theme: id, cost: null, error: null, viewports: [] };
    results.push(entry);
    try {
      const { mod, stage, rat } = buildTheme(id);
      entry.cost = measureCost(stage, mod);
      for (const vp of VIEWPORTS) {
        entry.viewports.push({ viewport: `${vp.name} ${vp.w}x${vp.h}`, rows: audit(stage, mod, rat, vp) });
      }
      stage.renderer.dispose();
      stage.renderer.forceContextLoss();
    } catch (err) {
      entry.error = String(err && err.stack ? err.stack : err);
    }
    await new Promise((r) => setTimeout(r, 0));
  }
  return results;
}

function render(results) {
  const root = document.getElementById('results');
  let pass = 0;
  let fail = 0;
  const parts = [];
  for (const t of results) {
    if (t.error) {
      fail++;
      parts.push(`<h2>${esc(t.theme)}</h2><p class="fail">ERROR ${esc(t.error)}</p>`);
      continue;
    }
    parts.push(`<h2>${esc(t.theme)}: ${t.cost.calls} draw calls, ${t.cost.triangles} triangles</h2>`);
    parts.push('<table><tr><th>viewport</th><th>item</th><th>status</th><th>visible px (w x h)</th><th>effective px (w x h)</th><th>visible</th><th>on screen</th><th>reasons</th></tr>');
    for (const v of t.viewports) {
      for (const r of v.rows) {
        if (r.status === 'PASS') pass++;
        else fail++;
        parts.push(
          `<tr class="${r.status === 'PASS' ? 'pass' : 'fail'}"><td>${esc(v.viewport)}</td><td>${r.id}</td><td class="status">${r.status}</td><td>${r.tapPx} (${r.tapW} x ${r.tapH})</td><td>${r.effPx} (${r.effW} x ${r.effH})</td><td>${r.visible}</td><td>${r.onScreen}</td><td>${esc(r.reasons.join('; '))}</td></tr>`,
        );
      }
    }
    parts.push('</table>');
  }
  root.innerHTML = parts.join('');
  document.getElementById('summary').textContent = `Done: ${pass} PASS, ${fail} FAIL across ${results.length} theme(s)`;
  document.getElementById('json').textContent = JSON.stringify({ minTapPx: MIN_TAP, themes: results }, null, 2);
}

run().then(render).catch((err) => {
  document.getElementById('summary').textContent = `Audit crashed: ${err && err.message}`;
  console.error(err);
});
