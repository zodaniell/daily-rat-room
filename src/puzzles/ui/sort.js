import { currentStep, currentStepData, isSolved } from '../../game/state.js';
import { KINDS } from '../kinds/index.js';
import { renderNotes } from '../../ui/hud.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';
import { emote } from '../../rat/emote.js';

let $, THEME, toast, completeStep;
let loaded = null;
let order = [];
let selected = -1;
let cards = [];
let shakeTimer = 0;

export function initSort(d) {
  ({ $, THEME, toast, completeStep } = d);
}

const itemOf = (idx) => THEME.puzzle.sort.items[loaded.items[idx]];

function buildCards() {
  const list = $('sortList');
  list.innerHTML = '';
  cards = order.map((_, slot) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'scard';
    const num = document.createElement('span');
    num.className = 'snum';
    num.setAttribute('aria-hidden', 'true');
    const e = document.createElement('span');
    e.className = 'semoji';
    e.setAttribute('aria-hidden', 'true');
    const n = document.createElement('span');
    n.className = 'sname';
    b.append(num, e, n);
    b.addEventListener('click', () => tap(slot));
    b.addEventListener('keydown', (ev) => onKey(ev, slot));
    list.appendChild(b);
    return b;
  });
}

function paint() {
  const last = order.length - 1;
  cards.forEach((b, slot) => {
    const it = itemOf(order[slot]);
    b.querySelector('.snum').textContent = String(slot + 1);
    b.querySelector('.semoji').textContent = it.emoji;
    b.querySelector('.sname').textContent = it.name;
    const sel = selected === slot;
    b.classList.toggle('sel', sel);
    b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    const where = slot === 0 ? `, slot 1, ${THEME.puzzle.sort.start}` : slot === last ? `, slot ${slot + 1}, ${THEME.puzzle.sort.end}` : `, slot ${slot + 1}`;
    b.setAttribute('aria-label', `${it.name}${where}${sel ? '. Selected. Press another card to swap, or use the arrow keys to move it.' : '. Press to select.'}`);
  });
}

function say(msg) {
  $('sortStatus').textContent = msg;
}

function swap(a, b) {
  [order[a], order[b]] = [order[b], order[a]];
}

function tap(slot) {
  ensureAudio();
  sfx.click();
  clearShake();
  if (selected < 0) {
    selected = slot;
    paint();
    say(`${itemOf(order[slot]).name} selected. Tap another card to swap places.`);
    return;
  }
  if (selected === slot) {
    selected = -1;
    paint();
    say('Tap a card, then another to swap their places.');
    return;
  }
  const a = itemOf(order[selected]).name;
  const b = itemOf(order[slot]).name;
  swap(selected, slot);
  selected = -1;
  paint();
  say(`Swapped ${a} and ${b}.`);
}

function onKey(ev, slot) {
  if (selected !== slot) return;
  const to = ev.key === 'ArrowUp' ? slot - 1 : ev.key === 'ArrowDown' ? slot + 1 : -1;
  if (to < 0 || to >= order.length) return;
  ev.preventDefault();
  swap(slot, to);
  selected = to;
  paint();
  cards[to].focus({ preventScroll: true });
  say(`${itemOf(order[to]).name} is now in slot ${to + 1}.`);
}

function clearShake() {
  clearTimeout(shakeTimer);
  $('sort').classList.remove('shake');
}

export function buildSortUi() {
  $('sortGo').addEventListener('click', submitSort);
  $('sortClose').addEventListener('click', closeSort);
  $('sortOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('sortOverlay')) closeSort();
  });
}

export function openSort() {
  const step = currentStepData();
  if (!step || step.kind !== 'sort') return;
  if (loaded !== step) {
    loaded = step;
    order = step.start.slice();
    selected = -1;
    buildCards();
  }
  const s = THEME.puzzle.sort;
  $('sortHeading').textContent = s.heading;
  $('sortAxis').textContent = `Top: ${s.start}. Bottom: ${s.end}.`;
  renderNotes($('sortNotes'));
  clearShake();
  say('Tap a card, then another to swap their places.');
  paint();
  $('sortOverlay').hidden = false;
  cards[0]?.focus({ preventScroll: true });
}

export function closeSort() {
  $('sortOverlay').hidden = true;
}

function submitSort() {
  if (currentStep() !== 'sort' || isSolved()) return;
  ensureAudio();
  if (KINDS.sort.isAnswer(currentStepData(), order)) {
    closeSort();
    completeStep();
  } else {
    sfx.buzz();
    emote('fail');
    const card = $('sort');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(() => card.classList.remove('shake'), 500);
  }
}
