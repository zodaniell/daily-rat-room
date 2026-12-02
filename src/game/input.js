import * as THREE from 'three';
import { clamp } from '../core/seed.js';
import { pickMeshes, padTap, interactables, hoverRef } from '../scene/builders.js';
import { closet, preview } from '../ui/closet.js';
import { state } from './state.js';
import { padKey, closePad } from '../puzzles/code.js';
import { patPress, closePattern } from '../puzzles/pattern.js';
import { closeDial } from '../puzzles/ui/dial.js';
import { closeWire } from '../puzzles/ui/wire.js';
import { closeSort } from '../puzzles/ui/sort.js';
import { closeMath } from '../puzzles/ui/math.js';
import { closeSwitch } from '../puzzles/ui/switch.js';

export function initInput({ $, canvas, camera, orbit, hideClue, onTap }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickMeshes, false);
    if (hits.length) return { id: hits[0].object.userData.pickId, point: hits[0].point };
    const id = padTap(e.clientX - r.left, e.clientY - r.top, camera, r.width, r.height);
    if (!id) return null;
    const root = interactables.get(id).root;
    return { id, point: root.getWorldPosition(new THREE.Vector3()) };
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
  let hoverQueued = false;
  function setHover(id) {
    hoverRef.hoverId = id;
    canvas.style.cursor = id ? 'pointer' : '';
  }
  function updateHover(e) {
    if (hoverQueued) return;
    hoverQueued = true;
    const x = e.clientX;
    const y = e.clientY;
    requestAnimationFrame(() => {
      hoverQueued = false;
      if (closet.open || state.phase !== 'playing' || state.paused) return setHover(null);
      const hit = pick({ clientX: x, clientY: y });
      setHover(hit ? hit.id : null);
    });
  }
  canvas.addEventListener('pointerleave', () => setHover(null));
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !drag && !closet.open) updateHover(e);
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
    if (drag.moved) orbit.az = clamp(drag.az0 + dx * orbit.speed, -orbit.limit, orbit.limit);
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

  window.addEventListener('keydown', (e) => {
    if (!$('padOverlay').hidden) {
      if (/^[0-9]$/.test(e.key)) padKey(e.key);
      else if (e.key === 'Backspace') padKey('del');
      else if (e.key === 'Enter') padKey('go');
      else if (e.key === 'Escape') closePad();
    } else if (!$('dialOverlay').hidden) {
      if (e.key === 'Escape') closeDial();
    } else if (!$('wireOverlay').hidden) {
      if (e.key === 'Escape') closeWire();
    } else if (!$('sortOverlay').hidden) {
      if (e.key === 'Escape') closeSort();
    } else if (!$('mathOverlay').hidden) {
      if (e.key === 'Escape') closeMath();
    } else if (!$('switchOverlay').hidden) {
      if (e.key === 'Escape') closeSwitch();
    } else if (!$('patOverlay').hidden) {
      if (/^[1-4]$/.test(e.key)) patPress(Number(e.key) - 1);
      else if (e.key === 'Escape') closePattern();
    }
  });
}
