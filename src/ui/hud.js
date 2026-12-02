import { KINDS, kindName } from '../puzzles/kinds/index.js';
import { notebookRows } from '../puzzles/notebook.js';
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
  let wasShort = isShort();
  window.addEventListener('resize', () => {
    const now = isShort();
    if (now === wasShort) return;
    wasShort = now;
    notesOpen = false;
    renderNotebook();
  });
}

const isShort = () => window.innerHeight < SHORT_HEIGHT;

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

const TAP_BLOCKERS = ['startScreen', 'pauseScreen', 'resultScreen', 'loginScreen', 'padOverlay', 'dialOverlay', 'wireOverlay', 'sortOverlay', 'mathOverlay', 'switchOverlay', 'patOverlay', 'closetScreen', 'confirmCard'];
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

const SHORT_HEIGHT = 560;
let notesOpen = false;

export function renderNotes(container, opts = {}) {
  const rows = notebookRows(room, state, THEME);
  const short = !!opts.compactable && isShort();
  const long = !!opts.compactable && (short || rows.filter((r) => r.slots.length > 1).length > 1);
  const collapsed = long && !notesOpen;
  container.innerHTML = '';
  container.classList.toggle('collapsible', long);
  container.classList.toggle('collapsed', collapsed);
  container.classList.toggle('short', short);
  if (opts.compactable) container.parentElement?.classList.toggle('short', short);
  if (short && collapsed) {
    const all = rows.flatMap((r) => r.slots);
    const got = all.filter((sl) => sl.found).length;
    const el = document.createElement('div');
    el.className = 'nrow nsummary current';
    const current = rows.find((r) => r.current) ?? rows[rows.length - 1];
    el.style.setProperty('--lock', current?.color ?? '#ffd166');
    const icon = document.createElement('span');
    icon.className = 'nicon';
    icon.textContent = '📒';
    el.appendChild(icon);
    const body = document.createElement('span');
    body.className = 'nbody';
    const sl = document.createElement('span');
    sl.className = 'nslot' + (got === all.length ? ' found' : '');
    sl.textContent = `${got}/${all.length} clues found (tap to read)`;
    body.appendChild(sl);
    el.appendChild(body);
    container.appendChild(el);
    return rows;
  }
  rows.forEach((row) => {
    const el = document.createElement('div');
    el.className = 'nrow' + (row.current ? ' current' : '') + (row.done ? ' done' : '');
    el.style.setProperty('--lock', row.color);
    const icon = document.createElement('span');
    icon.className = 'nicon';
    icon.textContent = row.icon;
    icon.title = row.name;
    el.appendChild(icon);
    const body = document.createElement('span');
    body.className = 'nbody';
    if (collapsed && row.slots.length > 1) {
      const got = row.slots.filter((sl) => sl.found).length;
      const s = document.createElement('span');
      s.className = 'nslot' + (got === row.slots.length ? ' found' : '');
      s.textContent = `${got}/${row.slots.length} clues found (tap to read)`;
      body.appendChild(s);
    } else {
      row.slots.forEach((slot) => {
        const s = document.createElement('span');
        s.className = 'nslot' + (slot.found ? ' found' : '');
        s.textContent = slot.text;
        body.appendChild(s);
      });
    }
    el.appendChild(body);
    container.appendChild(el);
  });
  return rows;
}

export function renderNotebook() {
  const wrap = $('notes');
  wrap.setAttribute('aria-label', 'Clues found');
  renderNotes(wrap, { compactable: true });
  const pad = $('padNotes');
  if (pad) renderNotes(pad);
  const dialNotes = $('dialNotes');
  if (dialNotes) renderNotes(dialNotes);
  const wireNotes = $('wireNotes');
  if (wireNotes) renderNotes(wireNotes);
  const sortNotes = $('sortNotes');
  if (sortNotes) renderNotes(sortNotes);
  const mathNotes = $('mathNotes');
  if (mathNotes) renderNotes(mathNotes);
}
export const markNote = renderNotebook;

export function toggleNotes() {
  const wrap = $('notes');
  if (!wrap.classList.contains('collapsible')) return;
  notesOpen = !notesOpen;
  renderNotebook();
}

export function renderSteps() {
  const wrap = $('steps');
  wrap.innerHTML = '';
  renderNotebook();
  room.steps.forEach((step, i) => {
    const type = step.kind;
    const name = kindName(type, THEME);
    const s = document.createElement('span');
    s.className = 'step' + (i < state.step ? ' done' : i === state.step ? ' current' : '');
    s.textContent = KINDS[type].icon;
    s.title = name;
    s.setAttribute('aria-label', `${name}: ${i < state.step ? 'open' : i === state.step ? 'current' : 'locked'}`);
    wrap.appendChild(s);
  });
}

export function setInventory(on) {
  const inv = $('inv');
  inv.hidden = !on;
  inv.textContent = on ? '🔑' : '';
}
