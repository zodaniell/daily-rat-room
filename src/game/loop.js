import * as THREE from 'three';
import { clamp } from '../core/seed.js';
import { interactables, hoverRef, ensureCue, setRingStyle, setOutline } from '../scene/builders.js';
import { fx, fxStep, fxLayerAlpha, fxElastic, glowAlpha, createTwinkle, stepTwinkle, cueSizes, twinkleCorner, TWINKLE_STATIC_ALPHA } from '../core/markers.js';
import { DOOR_POS } from '../scene/base.js';
import { closet, preview, updatePreview } from '../ui/closet.js';
import { fmt, syncTapList, tapsBlockedNow } from '../ui/hud.js';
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
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const rnd = Math.random;
  let ringBold = null;
  const toScreen = (v, r, viewW, viewH) => {
    corner.copy(v).project(camera);
    return { x: r.left + (corner.x * 0.5 + 0.5) * viewW, y: r.top + (-corner.y * 0.5 + 0.5) * viewH, behind: corner.z > 1 };
  };

  function boxRect(box, r, viewW, viewH) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 8; i++) {
      markerPos.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      const p = toScreen(markerPos, r, viewW, viewH);
      if (p.behind) return null;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
  }

  function updateMarkers(dt) {
    const viewH = renderer.domElement.clientHeight || 1;
    const viewW = renderer.domElement.clientWidth || 1;
    const r = renderer.domElement.getBoundingClientRect();
    const blocked = tapsBlockedNow();
    const playing = state.phase === 'playing' && !$('hud').hidden && !state.paused;
    const live = state.phase === 'playing' || state.phase === 'start';
    const counting = state.phase === 'playing' && !blocked;
    fxStep(fx, dt, counting);
    const layer = counting ? fxLayerAlpha(fx, reduceMotion) : 0;
    const elastic = fxElastic(fx);
    const bold = fx.mode === 'contrast';
    const activeId = playing && !blocked ? hoverRef.focusId ?? hoverRef.hoverId : null;
    const wpp = (2 * Math.tan((camera.fov * Math.PI) / 360)) / viewH;
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    let active = null;
    interactables.forEach((it) => {
      const sp = it.sparkle;
      const on = !!sp && sp.visible && live;
      const cue = on ? ensureCue(it, scene) : it.cue;
      if (!cue) {
        if (it.id === activeId) active = { it };
        return;
      }
      const rect = on ? boxRect(cue.box, r, viewW, viewH) : null;
      if (!on || !rect) {
        cue.glow.visible = false;
        cue.star.visible = false;
        cue.ring.visible = false;
        if (it.id === activeId) active = { it };
        return;
      }
      const dist = camera.position.distanceTo(cue.center);
      const unit = dist * wpp;
      const sizes = cueSizes(rect.w, rect.h);
      const seen = it.seen;
      const isActive = it.id === activeId;
      if (!seen && !isActive) {
        cue.glow.visible = true;
        cue.glow.material.opacity = glowAlpha(time, cue.phase, elastic, reduceMotion);
        cue.glow.position.copy(cue.center);
        cue.glow.scale.setScalar(sizes.glow * unit);
        let sa = 0;
        if (reduceMotion) sa = TWINKLE_STATIC_ALPHA * 0.8;
        else {
          cue.tw ??= createTwinkle(rnd(), rnd(), elastic);
          sa = stepTwinkle(cue.tw, dt, elastic, rnd);
        }
        if (sa > 0.01 && layer < 0.5) {
          const [cx, cy] = twinkleCorner(reduceMotion ? it.id.length : cue.tw.corner);
          cue.star.visible = true;
          cue.star.material.opacity = sa;
          cue.star.position.copy(cue.center).addScaledVector(camRight, (rect.w / 2) * cx * unit).addScaledVector(camUp, (rect.h / 2) * cy * unit);
          const grow = reduceMotion ? 0.8 : 0.7 + 0.3 * sa;
          cue.star.scale.setScalar(sizes.star * grow * unit);
        } else cue.star.visible = false;
      } else {
        cue.glow.visible = false;
        cue.star.visible = false;
      }
      if (layer > 0.01) {
        if (ringBold !== bold) {
          ringBold = bold;
          interactables.forEach((o) => o.cue && setRingStyle(o.cue, bold));
        }
        cue.ring.visible = true;
        cue.ring.material.opacity = layer * (seen ? 0.55 : 1);
        cue.ring.position.copy(cue.center);
        cue.ring.scale.setScalar(sizes.ring * (bold ? 1.12 : 1) * unit);
      } else {
        cue.ring.visible = false;
      }
      if (isActive) active = { it };
    });
    setOutline(active ? active.it.id : null, { w: viewW, h: viewH }, bold ? 4 : 3);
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
    updateMarkers(dt);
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
