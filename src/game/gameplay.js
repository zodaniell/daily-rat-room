import * as THREE from 'three';
import { stepOfKind } from '../core/generation.js';
import { nextTarget as pickTarget } from '../puzzles/notebook.js';
import { kindName } from '../puzzles/kinds/index.js';
import { propText, noteText } from '../puzzles/statements.js';
import { ensureAudio, sfx } from '../audio/sfx.js';
import { setMusicLevel } from '../audio/music.js';
import { net, submitRun } from '../net/server.js';
import { state, isSolved, currentStep, HINT_PENALTY } from '../game/state.js';
import { openPad } from '../puzzles/code.js';
import { openChoice } from '../puzzles/ui/choice.js';
import { openPipes } from '../puzzles/ui/pipes.js';
import { openScramble } from '../puzzles/ui/scramble.js';
import { CHOICE_KINDS } from '../puzzles/kinds/choice-kinds.js';
import { KINDS } from '../puzzles/kinds/index.js';
import { openMath } from '../puzzles/ui/math.js';
import { showResult } from '../ui/result.js';
import { THEME_MODULES } from '../themes/index.js';
import { walkBounds, standPoint, doorStandPoint, startWalk, cancelWalk } from '../rat/walk.js';
import { emote } from '../rat/emote.js';
import { refreshTapList } from '../ui/hud.js';
import { fx, fxPoke } from '../core/markers.js';

let $, room, THEME, keyStep, noteStep, rat, interactables, camFocus, lightMats, keyMesh, hintArrow, DOOR_POS, reduceMotion, clock;
let stats, saveStats, todayKey, yesterdayKey, syncRuns, dust, burst, toast, showClue, hideClue, markNote, renderSteps, setInventory;

export function initGameplay(d) {
  ({ $, room, THEME, rat, interactables, camFocus, lightMats, keyMesh, hintArrow, DOOR_POS, reduceMotion, clock } = d);
  ({ stats, saveStats, todayKey, yesterdayKey, syncRuns, dust, burst, toast, showClue, hideClue, markNote, renderSteps, setInventory } = d);
  keyStep = stepOfKind(room, 'key');
  noteStep = room.steps.find((s) => KINDS[s.kind].fed === 'note');
}

function lookAt(worldPos) {
  state.ratYaw = Math.atan2(worldPos.x - rat.position.x, worldPos.z - rat.position.z);
  if (!reduceMotion) state.hopT = 0;
}

export function onTap(id, point) {
  if (state.phase !== 'playing' || state.paused) return;
  ensureAudio();
  fxPoke(fx);
  if (!$('padOverlay').hidden || !$('mathOverlay').hidden || !$('choiceOverlay').hidden || !$('pipesOverlay').hidden || !$('scrambleOverlay').hidden) return;
  if (!$('confirmCard').hidden) $('confirmCard').hidden = true;
  state.started = true;
  const it = interactables.get(id);
  it.pop = 0;
  sfx.squeak();
  const wp = new THREE.Vector3();
  it.root.getWorldPosition(wp);
  if (!reduceMotion) {
    camFocus.pos.copy(wp);
    camFocus.t = 0;
  }
  if (point) dust(point);
  hideClue();

  const to = standFor(id, it, wp);
  const arrive = () => onArrive(id, it, wp);
  if (reduceMotion) {
    cancelWalk(state.walk);
    rat.position.x = to.x;
    rat.position.z = to.z;
    arrive();
  } else {
    startWalk(state.walk, { x: rat.position.x, z: rat.position.z }, to, { onArrive: arrive });
  }
}

let boundsCache = null;
function boundsFor() {
  if (boundsCache) return boundsCache;
  const pts = [];
  const v = new THREE.Vector3();
  interactables.forEach((it) => {
    it.root.getWorldPosition(v);
    pts.push({ x: v.x, z: v.z });
  });
  boundsCache = walkBounds(THEME_MODULES[room.theme]?.layout?.walk, pts);
  return boundsCache;
}

let blockedCache = null;
function blockedFor() {
  if (blockedCache) return blockedCache;
  const raw = THEME_MODULES[room.theme]?.layout?.walk?.blocked;
  blockedCache = raw ? raw.map((r) => [r[0] - 0.2, r[1] + 0.2, r[2] - 0.2, r[3] + 0.2]) : null;
  return blockedCache;
}

export function standFor(id, it, wp) {
  const bounds = boundsFor();
  const override = THEME_MODULES[room.theme]?.layout?.walk?.stand?.[id];
  if (override) return { x: override[0], z: override[1] };
  const blocked = blockedFor();
  if (it.type === 'door') return doorStandPoint({ x: wp.x, z: wp.z }, bounds, undefined, blocked);
  return standPoint({ x: wp.x, z: wp.z }, { x: rat.position.x, z: rat.position.z }, it.radius, bounds, blocked);
}

function onArrive(id, it, wp) {
  if (state.phase !== 'playing') return;
  lookAt(wp);
  if (it.type === 'door') {
    onDoorTap();
    return;
  }
  it.seen = true;
  refreshTapList();

  if (it.type === 'clue') {
    showClue(propText(room, id, THEME));
    if (!state.found.has(id)) {
      state.found.add(id);
      for (const e of room.clueMap[id]) {
        const list = (state.notes[e.step] ??= []);
        if (!list.includes(e.stmt)) list.push(e.stmt);
      }
      markNote();
    }
  } else if (it.type === 'note') {
    if (noteStep) {
      state.noteSeen = true;
      showClue(noteText(room, noteStep, THEME));
    } else {
      showClue(THEME.words?.noteBlank ?? 'A crumpled note with nothing useful on it. Rude.');
    }
  } else if (it.type === 'board') {
    showClue(THEME.words?.boardBlank ?? 'A board of glowing lanterns. Pretty, but no use today.');
  } else if (it.type === 'hide') {
    const spec = THEME.hides[id];
    if (keyStep && id === keyStep.hide && !state.keyFound) {
      revealKey(it);
      showClue(spec.found);
    } else {
      showClue(spec.plain);
    }
  } else if (it.type === 'flavour') {
    showClue(THEME.flavour[id]);
  } else if (id === 'window') {
    showClue(THEME.moon);
  }
}

function onDoorTap() {
  if (isSolved()) return;
  const type = currentStep();
  if (type === 'deduce') {
    openPad();
  } else if (CHOICE_KINDS.includes(type)) {
    openChoice();
  } else if (type === 'math') {
    openMath();
  } else if (type === 'scramble') {
    openScramble();
  } else if (type === 'pipes') {
    openPipes();
  } else if (type === 'key' && state.hasKey) {
    state.hasKey = false;
    setInventory(false);
    sfx.click();
    completeStep();
  } else if (type === 'key') {
    sfx.buzz();
    showClue(THEME.words?.noKey ?? 'This lock needs a tiny key. Where would a rat hide one?');
  }
}

function revealKey(it) {
  state.keyFound = true;
  state.hasKey = true;
  it.root.getWorldPosition(state.keyFrom);
  state.keyFrom.y += it.sparkleY * 0.6;
  keyMesh.position.copy(state.keyFrom);
  keyMesh.scale.setScalar(1);
  keyMesh.visible = true;
  state.keyAnim = 0;
  sfx.pop();
  setInventory(true);
  emote('success');
}

export function completeStep() {
  const idx = state.step;
  lightMats[idx].color.set(0x59e08a);
  lightMats[idx].emissive.set(0x35d06a);
  state.step++;
  sfx.chime();
  if (!reduceMotion) state.hopT = 0;
  emote('success');
  renderSteps();
  if (isSolved()) {
    beginEscape();
  } else {
    toast(`Lock ${idx + 1} is open! Next: the ${kindName(currentStep(), THEME)}.`, 2600);
  }
}

function beginEscape() {
  state.finalTime = state.elapsed;
  state.phase = 'escaping';
  cancelWalk(state.walk);
  hideClue();
  const door = interactables.get('door');
  if (door.sparkle) door.sparkle.visible = false;
  state.escapeFrom.copy(rat.position);
  state.escapeT = 0;
  state.doorT = 0;
}

function recordLocal(t) {
  if (!stats.days[todayKey]) {
    stats.days[todayKey] = { time: t, hint: state.hintUsed };
    stats.total += 1;
    stats.streak = stats.lastDate === yesterdayKey ? stats.streak + 1 : 1;
    stats.longest = Math.max(stats.longest, stats.streak);
    stats.lastDate = todayKey;
  }
  const newBest = stats.best === null || t < stats.best;
  if (newBest) stats.best = t;
  saveStats();
  return newBest;
}

export function finish() {
  state.phase = 'won';
  setMusicLevel(0.5);
  rat.visible = false;
  const t = state.finalTime;
  burst(new THREE.Vector3(DOOR_POS.x, 2.2, -3.2));
  sfx.jingle();
  if (syncRuns) {
    const saving = submitRun(t, state.hintUsed);
    setTimeout(async () => {
      const res = await Promise.race([saving, new Promise((resolve) => setTimeout(() => resolve({ ok: false }), 4000))]);
      if (res.ok) {
        const d = res.data;
        stats.days[todayKey] = { time: t, hint: state.hintUsed };
        stats.best = d.best_time === null ? null : Number(d.best_time);
        stats.streak = d.streak;
        stats.longest = d.longest_streak;
        stats.total = d.total_escapes;
        stats.lastDate = todayKey;
        net.profile.coins = d.coins;
        state.coinsEarned = d.already ? 0 : d.coins_earned;
        showResult(t, d.is_new_best);
      } else {
        state.syncPending = true;
        showResult(t, recordLocal(t));
      }
    }, 900);
    return;
  }
  const newBest = recordLocal(t);
  setTimeout(() => showResult(t, newBest), 900);
}

const nextTarget = () => pickTarget(room, state);
export function askHint() {
  if (state.phase !== 'playing' || state.paused || state.hintUsed) return;
  hideClue();
  $('confirmText').textContent = `Use your daily hint? It adds ${HINT_PENALTY} seconds to your time.`;
  $('confirmCard').hidden = false;
}
export function applyHint() {
  $('confirmCard').hidden = true;
  if (state.hintUsed || state.phase !== 'playing') return;
  state.hintUsed = true;
  state.started = true;
  state.elapsed += HINT_PENALTY;
  $('hintBtn').disabled = true;
  const id = nextTarget();
  const it = interactables.get(id);
  const wp = new THREE.Vector3();
  it.root.getWorldPosition(wp);
  hintArrow.position.set(wp.x, wp.y + it.sparkleY + 0.55, wp.z);
  hintArrow.userData.baseY = hintArrow.position.y;
  hintArrow.visible = true;
  state.hintT = 0;
  sfx.pop();
  toast(`Hint: look at the ${it.label}! (+${HINT_PENALTY}s)`, 3600);
}

export function pauseGame() {
  if (state.phase !== 'playing' || state.paused) return;
  state.paused = true;
  setMusicLevel(0.25);
  $('pauseScreen').hidden = false;
}
export function resumeGame() {
  state.paused = false;
  setMusicLevel(1);
  $('pauseScreen').hidden = true;
  clock.getDelta();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'playing' && state.started) pauseGame();
});
