import { KINDS, kindName } from '../puzzles/kinds/index.js';
import { renderStatement } from '../puzzles/statements.js';

let $, room, state, THEME;

export function initHud(d) {
  ({ $, room, state, THEME } = d);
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

export function renderNotebook() {
  const wrap = $('notes');
  wrap.setAttribute('aria-label', 'Clues found');
  wrap.innerHTML = '';
  room.steps.forEach((step, i) => {
    if (KINDS[step.kind].fed !== 'clue') return;
    const found = state.notes[i] ?? [];
    for (let j = 0; j < step.stmts.length; j++) {
      const chip = document.createElement('span');
      const hit = found.includes(j);
      chip.className = 'chip stmt' + (hit ? ' found' : '');
      chip.textContent = hit ? `${KINDS[step.kind].icon} ${renderStatement(step, j, THEME)}` : `${KINDS[step.kind].icon} ?`;
      wrap.appendChild(chip);
    }
  });
}
export const markNote = renderNotebook;

export function renderSteps() {
  const wrap = $('steps');
  wrap.innerHTML = '';
  renderNotebook();
  room.order.forEach((type, i) => {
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
