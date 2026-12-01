import * as THREE from 'three';
import { clamp } from '../core/seed.js';
import { interactables, hoverRef, highlight, markerSprite, setMarkerKind } from '../scene/builders.js';
import { markerWorldSize, markerState, markerScaleFor, HIGHLIGHT_SCALE, chipPosition } from '../core/markers.js';
import { DOOR_POS } from '../scene/base.js';
import { closet, preview, updatePreview } from '../ui/closet.js';
import { fmt, syncTapList } from '../ui/hud.js';
import { state } from './state.js';
import { finish } from './gameplay.js';
import { stepWalk, cancelWalk, hopHeight } from '../rat/walk.js';
import { initEmote, updateEmote } from '../rat/emote.js';

export const shortest = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const ESCAPE_TO = new THREE.Vector3();

export function createLoop({ $, reduceMotion, renderer, scene, camera, orbit, rig, camFocus, hintArrow, keyMesh, doorPivot, rat, ratParts, particles, ambient }) {
  let time = 0;
  const clock = new THREE.Clock();
  const lookTarget = new THREE.Vector3();
  ESCAPE_TO.set(DOOR_POS.x, 0.05, -4.3);
  const projV = new THREE.Vector3();
  initEmote({
    el: $('emote'),
    reduce: reduceMotion,
    project: (x, y, z) => {
      projV.set(x, y, z).project(camera);
      if (projV.z > 1) return null;
      const r = renderer.domElement.getBoundingClientRect();
      return { x: r.left + (projV.x * 0.5 + 0.5) * r.width, y: r.top + (-projV.y * 0.5 + 0.5) * r.height };
    },
  });
  let lastShake = 0;
  const markerPos = new THREE.Vector3();
  const chipV = new THREE.Vector3();
  const hl = markerSprite('focus');
  hl.visible = false;
  highlight.sprite = hl;
  scene.add(hl);
  let chipId = null;
  let chipShown = false;

  function updateMarkers() {
    const viewH = renderer.domElement.clientHeight || 1;
    const viewW = renderer.domElement.clientWidth || 1;
    const activeId = hoverRef.focusId ?? hoverRef.hoverId;
    let active = null;
    interactables.forEach((it) => {
      const sp = it.sparkle;
      if (sp && sp.visible) {
        const seen = it.seen;
        setMarkerKind(sp, seen ? 'seen' : 'unseen');
        sp.getWorldPosition(markerPos);
        const dist = camera.position.distanceTo(markerPos);
        const st = markerState({ seen, active: it.id === activeId });
        const size = markerWorldSize({ dist, fovDeg: camera.fov, viewH }) * markerScaleFor(st);
        const pulse = reduceMotion || seen ? 1 : 1 + 0.08 * Math.sin(time * 3);
        const parentScale = sp.parent.matrixWorld.getMaxScaleOnAxis() || 1;
        sp.scale.setScalar((size * pulse) / parentScale);
        sp.position.y = sp.userData.baseY + (reduceMotion || seen ? 0 : Math.sin(time * 3) * 0.05);
        if (it.id === activeId) active = { it, size, x: markerPos.x, y: markerPos.y, z: markerPos.z };
      } else if (it.id === activeId) {
        it.root.getWorldPosition(markerPos);
        active = { it, size: 0, x: markerPos.x, y: markerPos.y + 1, z: markerPos.z };
      }
    });
    const chip = $('tapLabel');
    const playing = state.phase === 'playing' && !$('hud').hidden && !state.paused;
    if (active && playing) {
      if (active.size) {
        hl.visible = true;
        hl.position.set(active.x, active.y, active.z);
        hl.scale.setScalar(active.size * HIGHLIGHT_SCALE);
      } else hl.visible = false;
      const text = active.it.seen ? `${active.it.label} ✓` : active.it.label;
      if (chipId !== text) {
        chip.textContent = text;
        chipId = text;
      }
      chipV.set(active.x, active.y, active.z).project(camera);
      const r = renderer.domElement.getBoundingClientRect();
      const sx = r.left + (chipV.x * 0.5 + 0.5) * viewW;
      const sy = r.top + (-chipV.y * 0.5 + 0.5) * viewH;
      if (!chipShown) {
        chip.hidden = false;
        chipShown = true;
      }
      const p = chipPosition(sx, sy, chip.offsetWidth, chip.offsetHeight, window.innerWidth, window.innerHeight);
      chip.style.transform = `translate(${p.x - chip.offsetWidth / 2}px, ${p.y}px)`;
    } else {
      hl.visible = false;
      if (chipShown) {
        chip.hidden = true;
        chipShown = false;
        chipId = null;
      }
    }
  }

  function update(dt) {
    time += dt;

    if (state.phase === 'playing' && state.started && !state.paused) state.elapsed += dt;
    if (!$('hud').hidden) $('timer').textContent = fmt(state.phase === 'playing' ? state.elapsed : state.finalTime || state.elapsed);

    orbit.cur += (orbit.az - orbit.cur) * Math.min(1, dt * 8);
    const sway = reduceMotion ? 0 : Math.sin(time * 0.35) * orbit.sway;
    const a = rig.angle + orbit.cur + sway;
    const r = rig.radius;
    camera.position.set(rig.target.x + Math.sin(a) * r, rig.base.y, rig.target.z + Math.cos(a) * r);
    camFocus.t += dt;
    const w = camFocus.t < 1.2 ? Math.sin((camFocus.t / 1.2) * Math.PI) : 0;
    lookTarget.copy(rig.target).lerp(camFocus.pos, 0.2 * w);
    camera.lookAt(lookTarget);

    interactables.forEach((it) => {
      if (it.pop >= 0) {
        it.pop += dt;
        const p = it.pop / 0.35;
        it.root.scale.setScalar(p >= 1 ? 1 : 1 + 0.14 * Math.sin(p * Math.PI));
        if (p >= 1) it.pop = -1;
      }
    });
    updateMarkers();
    syncTapList();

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

    const em = updateEmote(dt, rat.visible, rat.position.x, rat.position.y, rat.position.z);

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
      const w = state.walk;
      let bob = 0;
      let arrived = null;
      if (state.phase !== 'playing') cancelWalk(w);
      else if (w.active && !state.paused) {
        const r = stepWalk(w, dt);
        rat.position.x = r.x;
        rat.position.z = r.z;
        if (r.moving) {
          state.ratYaw = r.yaw;
          if (!reduceMotion) bob = hopHeight(w);
        }
        if (r.done) arrived = r.cb;
      }
      rat.rotation.y -= lastShake;
      rat.rotation.y += shortest(state.ratYaw - rat.rotation.y) * Math.min(1, dt * 8);
      lastShake = em.shake;
      rat.rotation.y += lastShake;
      let hop = 0;
      if (state.hopT >= 0) {
        state.hopT += dt;
        const h = state.hopT / 0.4;
        if (h >= 1) state.hopT = -1;
        else hop = Math.sin(h * Math.PI) * 0.35;
      }
      rat.position.y = 0.05 + hop + bob + em.hop;
      const breathe = reduceMotion ? 0 : Math.sin(time * 3) * 0.02;
      rat.scale.set(1, 1 + breathe, 1);
      if (arrived) arrived();
      if (ratParts.head && !reduceMotion) ratParts.head.rotation.x = Math.sin(time * 1.6) * 0.04;
      if (ratParts.tail && !reduceMotion) ratParts.tail.rotation.y = Math.sin(time * 2.6) * 0.18 + (state.hopT >= 0 ? 0.25 : 0);
      ratParts.ears.forEach((e) => {
        e.ear.rotation.z = e.base + (reduceMotion ? 0 : Math.sin(time * 2.2 + e.s) * 0.06);
      });
    }

    if (ambient && !reduceMotion) ambient(time, dt);

    particles.step(dt);
  }

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.1);
    update(dt);
    if (closet.open) updatePreview(dt, time);
    renderer.render(closet.open ? preview.scene : scene, closet.open ? preview.cam : camera);
  }

  return { frame, clock };
}
