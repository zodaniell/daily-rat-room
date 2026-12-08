import { KINDS, kindName } from '../puzzles/kinds/index.js';
import { notebookRows, nextLine, knownDigits } from '../puzzles/notebook.js';
import { hoverRef, interactables } from '../scene/builders.js';
import { orderTapList, tapLabel, fx, fxReveal, loadMarkerMode, saveMarkerMode, nextMode, normalizeMode, MODE_LABELS, REVEAL_KEY } from '../core/markers.js';

let $, room, state, THEME;

let outsideBound = false;

export function initHud(d) {
  ({ $, room, state, THEME } = d);
  if (outsideBound) return;
  outsideBound = true;
  document.addEventListener('pointerdown', (e) => {
    if (!notesOpen) return;
    const wrap = $('notes');
    if (wrap && !wrap.contains(e.target)) {
      notesOpen = false;
      renderNotebook();
    }
  }, true);
}

export const fmt = (t) => {
  const tenths = Math.floor(t * 10);
  const m = Math.floor(tenths / 600);
  const s = (tenths % 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

let toastTimer = 0;
export function toast(msg, ms = 1900) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

let announceTimer = 0;
function announce(text) {
  const el = $('srLive');
  if (!el) return;
  el.textContent = '';
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => (el.textContent = text), 40);
}

export function showClue(text) {
  $('confirmCard').hidden = true;
  $('clueText').textContent = text;
  $('clueCard').hidden = false;
  announce(text);
}

const TAP_BLOCKERS = ['startScreen', 'pauseScreen', 'resultScreen', 'loginScreen', 'padOverlay', 'choiceOverlay', 'pipesOverlay', 'scrambleOverlay', 'closetScreen', 'confirmCard'];
const tapButtons = new Map();
let tapListEl = null;
let tapBlocked = null;

export function initTapList(onTap) {
  tapListEl = $('tapList');
  if (!tapListEl) return;
  tapListEl.innerHTML = '';
  const items = orderTapList([...interactables.values()]);
  items.forEach((it) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = it.label;
    b.setAttribute('aria-label', tapLabel(it));
    b.dataset.id = it.id;
    b.addEventListener('click', () => onTap(it.id, null));
    li.appendChild(b);
    tapListEl.appendChild(li);
    tapButtons.set(it.id, b);
  });
  tapListEl.inert = true;
  tapBlocked = true;
}

export function refreshTapList() {
  interactables.forEach((it) => {
    const b = tapButtons.get(it.id);
    if (b) b.setAttribute('aria-label', tapLabel(it));
  });
}

export function tapsBlockedNow() {
  return state.phase !== 'playing' || state.paused || TAP_BLOCKERS.some((id) => $(id) && !$(id).hidden);
}

export function syncTapList() {
  if (!tapListEl) return;
  const a = document.activeElement;
  hoverRef.focusId = a && a.dataset && a.dataset.id && tapListEl.contains(a) ? a.dataset.id : null;
  const blocked = tapsBlockedNow();
  if (blocked === tapBlocked) return;
  tapBlocked = blocked;
  tapListEl.inert = blocked;
  const eye = $('revealBtn');
  if (eye) eye.inert = blocked;
}

export function initMarkerSettings({ storage }) {
  const radios = [...document.querySelectorAll('input[name="markerMode"]')];
  const link = $('hintsLink');
  const apply = (mode, save) => {
    fx.mode = normalizeMode(mode);
    if (save) saveMarkerMode(storage, fx.mode);
    document.body.dataset.markers = fx.mode;
    radios.forEach((r) => (r.checked = r.value === fx.mode));
    if (link) link.textContent = `Tappable hints: ${MODE_LABELS[fx.mode]}`;
  };
  apply(loadMarkerMode(storage), false);
  radios.forEach((r) => r.addEventListener('change', () => r.checked && apply(r.value, true)));
  link?.addEventListener('click', () => apply(nextMode(fx.mode), true));
  const eye = $('revealBtn');
  eye?.addEventListener('click', () => {
    if (!tapsBlockedNow()) fxReveal(fx);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== REVEAL_KEY || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (!tapsBlockedNow()) fxReveal(fx);
  });
}
export const hideClue = () => ($('clueCard').hidden = true);

let notesOpen = false;

const currentSlots = () => notebookRows(room, state, THEME).find((r) => r.current)?.slots ?? [];

function clueLines(container, lines) {
  container.innerHTML = '';
  lines.forEach((text) => {
    const p = document.createElement('p');
    p.className = 'nclue';
    p.textContent = text;
    container.appendChild(p);
  });
  container.hidden = !lines.length;
}

export function renderPadNotes() {
  const step = room.steps[state.step];
  if (!step) return;
  const found = state.notes[state.step] ?? [];
  const digits = knownDigits(step, found);
  const known = $('padKnown');
  [...known.querySelectorAll('.kslot')].forEach((el, i) => {
    el.textContent = digits[i] ?? '?';
    el.classList.toggle('found', digits[i] !== null);
  });
  known.setAttribute('aria-label', `Digits found: ${digits.map((d) => d ?? 'unknown').join(', ')}`);
  const slots = currentSlots();
  clueLines($('padNotes'), slots.filter((sl, j) => sl.found && step.stmts[j]?.k !== 'eq').map((sl) => sl.text));
}

export function renderNotebook() {
  const wrap = $('notes');
  const clues = currentSlots().filter((sl) => sl.found).map((sl) => sl.text);
  if (!clues.length) notesOpen = false;
  wrap.innerHTML = '';
  wrap.classList.toggle('collapsible', clues.length > 0);
  const line = document.createElement('button');
  line.type = 'button';
  line.className = 'nnext';
  line.textContent = nextLine(room, state);
  if (clues.length) {
    line.setAttribute('aria-expanded', String(notesOpen));
    const caret = document.createElement('span');
    caret.className = 'ncaret';
    caret.setAttribute('aria-hidden', 'true');
    caret.textContent = notesOpen ? '▴' : '▾';
    line.appendChild(caret);
  }
  wrap.appendChild(line);
  if (notesOpen) {
    const list = document.createElement('div');
    list.className = 'nlist';
    clueLines(list, clues);
    wrap.appendChild(list);
  }
}
export const markNote = renderNotebook;

export function toggleNotes() {
  if (!$('notes').classList.contains('collapsible')) return;
  notesOpen = !notesOpen;
  renderNotebook();
}

const shortName = (kind) => {
  const name = kindName(kind, THEME).replace(/ lock$/, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
};

export function renderSteps() {
  const wrap = $('steps');
  wrap.innerHTML = '';
  renderNotebook();
  room.steps.forEach((step, i) => {
    const type = step.kind;
    const status = i < state.step ? 'done' : i === state.step ? 'current' : 'locked';
    const s = document.createElement('span');
    s.className = `step ${status}`;
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = KINDS[type].icon;
    s.append(icon, ` ${shortName(type)}`);
    s.setAttribute('aria-label', `Lock ${i + 1}, ${kindName(type, THEME)}: ${status === 'done' ? 'open' : status}`);
    wrap.appendChild(s);
  });
}

export function setInventory(on) {
  const inv = $('inv');
  inv.hidden = !on;
  inv.textContent = on ? '🔑' : '';
}
