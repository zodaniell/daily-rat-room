import { STEP_META } from '../core/generation.js';

const ORD_SHORT = ['1st', '2nd', '3rd'];

let $, room, state;

export function initHud(d) {
  ({ $, room, state } = d);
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

export function showClue(text) {
  $('confirmCard').hidden = true;
  $('clueText').textContent = text;
  $('clueCard').hidden = false;
}
export const hideClue = () => ($('clueCard').hidden = true);

export function markNote(pos, digit) {
  const chip = document.querySelector(`.chip[data-pos="${pos}"]`);
  chip.textContent = `${ORD_SHORT[pos]} ${digit}`;
  chip.classList.add('found');
}

export function renderSteps() {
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

export function setInventory(on) {
  const inv = $('inv');
  inv.hidden = !on;
  inv.textContent = on ? '🔑' : '';
}
