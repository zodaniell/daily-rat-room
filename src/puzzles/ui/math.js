import { currentStep, currentStepData, isSolved } from '../../game/state.js';
import { KINDS } from '../kinds/index.js';
import { renderNotes } from '../../ui/hud.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';
import { emote } from '../../rat/emote.js';

let $, THEME, toast, completeStep;
let loaded = null;
let vals = [1, 1, 1];
let rows = [];
let shakeTimer = 0;

export function initMath(d) {
  ({ $, THEME, toast, completeStep } = d);
}

const itemOf = (i) => THEME.puzzle?.sort?.items?.[loaded.items[i]] ?? { emoji: ['A', 'B', 'C'][i], name: `Symbol ${['A', 'B', 'C'][i]}` };

function buildRows() {
  const list = $('mathList');
  list.innerHTML = '';
  rows = vals.map((_, i) => {
    const row = document.createElement('div');
    row.className = 'mrow';
    row.setAttribute('role', 'group');
    const sym = document.createElement('span');
    sym.className = 'msym';
    sym.setAttribute('aria-hidden', 'true');
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'mbtn';
    minus.textContent = '-';
    const out = document.createElement('output');
    out.className = 'mval';
    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'mbtn';
    plus.textContent = '+';
    minus.addEventListener('click', () => bump(i, -1));
    plus.addEventListener('click', () => bump(i, 1));
    row.append(sym, minus, out, plus);
    list.appendChild(row);
    return { row, sym, minus, plus, out };
  });
}

function paint() {
  rows.forEach((r, i) => {
    const it = itemOf(i);
    r.sym.textContent = it.emoji;
    r.out.textContent = String(vals[i]);
    r.row.setAttribute('aria-label', `${it.name}, now ${vals[i]}`);
    r.minus.setAttribute('aria-label', `Lower ${it.name} to ${Math.max(1, vals[i] - 1)}`);
    r.plus.setAttribute('aria-label', `Raise ${it.name} to ${Math.min(9, vals[i] + 1)}`);
    r.minus.disabled = vals[i] <= 1;
    r.plus.disabled = vals[i] >= 9;
  });
  $('mathNow').textContent = `Your numbers: ${vals.map((v, i) => `${itemOf(i).emoji} ${v}`).join('   ')}`;
}

function say(msg) {
  $('mathStatus').textContent = msg;
}

function bump(i, d) {
  ensureAudio();
  sfx.click();
  clearShake();
  const next = Math.min(9, Math.max(1, vals[i] + d));
  if (next === vals[i]) return;
  vals[i] = next;
  paint();
  say(`${itemOf(i).name} is ${next}.`);
  const r = rows[i];
  const btn = d > 0 ? r.plus : r.minus;
  if (btn.disabled) (d > 0 ? r.minus : r.plus).focus({ preventScroll: true });
}

function clearShake() {
  clearTimeout(shakeTimer);
  $('math').classList.remove('shake');
}

export function buildMathUi() {
  $('mathGo').addEventListener('click', submitMath);
  $('mathClose').addEventListener('click', closeMath);
  $('mathOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('mathOverlay')) closeMath();
  });
}

export function openMath() {
  const step = currentStepData();
  if (!step || step.kind !== 'math') return;
  if (loaded !== step) {
    loaded = step;
    vals = [1, 1, 1];
    buildRows();
  }
  renderNotes($('mathNotes'));
  clearShake();
  say('Each picture hides a number from 1 to 9. Use the clues, then set the numbers.');
  paint();
  $('mathOverlay').hidden = false;
  rows[0]?.plus.focus({ preventScroll: true });
}

export function closeMath() {
  $('mathOverlay').hidden = true;
}

function submitMath() {
  if (currentStep() !== 'math' || isSolved()) return;
  ensureAudio();
  if (KINDS.math.isAnswer(currentStepData(), vals)) {
    closeMath();
    completeStep();
  } else {
    sfx.buzz();
    emote('fail');
    const card = $('math');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(() => card.classList.remove('shake'), 500);
    say('Not quite. Check each clue again.');
  }
}
