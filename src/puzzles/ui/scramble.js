import { currentStep, currentStepData, isSolved } from '../../game/state.js';
import { KINDS } from '../kinds/index.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';
import { emote } from '../../rat/emote.js';

let $, completeStep;
let loaded = null;
let placed = [];
let tileBtns = [];
let slotBtns = [];
let shakeTimer = 0;
let busy = false;

export function initScramble(d) {
  ({ $, completeStep } = d);
}

function clearShake() {
  clearTimeout(shakeTimer);
  $('scramble').classList.remove('shake');
}

function build() {
  const slots = $('scrambleSlots');
  const pool = $('scrambleTiles');
  slots.innerHTML = '';
  pool.innerHTML = '';
  slotBtns = loaded.letters.map((_, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sslot';
    b.addEventListener('click', () => removeAt(k));
    slots.appendChild(b);
    return b;
  });
  tileBtns = loaded.letters.map((ch, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'stile';
    b.textContent = ch;
    b.setAttribute('aria-label', `Letter ${ch}`);
    b.addEventListener('click', () => addTile(i));
    pool.appendChild(b);
    return b;
  });
}

function paint() {
  slotBtns.forEach((b, k) => {
    const idx = placed[k];
    b.textContent = idx === undefined ? '' : loaded.letters[idx];
    b.classList.toggle('filled', idx !== undefined);
    b.setAttribute('aria-label', idx === undefined ? `Empty slot ${k + 1}` : `Slot ${k + 1}: ${loaded.letters[idx]}. Press to remove.`);
  });
  tileBtns.forEach((b, i) => {
    b.disabled = placed.includes(i);
  });
}

export function buildScrambleUi() {
  $('scrambleClose').addEventListener('click', closeScramble);
  $('scrambleClear').addEventListener('click', () => {
    if (busy) return;
    placed = [];
    $('scrambleStatus').textContent = '';
    paint();
  });
  $('scrambleOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('scrambleOverlay')) closeScramble();
  });
}

export function openScramble() {
  const step = currentStepData();
  if (!step || step.kind !== 'scramble') return;
  if (loaded !== step) {
    loaded = step;
    placed = [];
    busy = false;
    build();
  }
  $('scrambleHint').textContent = `Unscramble the word. Hint: ${loaded.hint}`;
  $('scrambleStatus').textContent = '';
  clearShake();
  paint();
  $('scrambleOverlay').hidden = false;
  tileBtns.find((b) => !b.disabled)?.focus({ preventScroll: true });
}

export function closeScramble() {
  $('scrambleOverlay').hidden = true;
}

function addTile(i) {
  if (busy || currentStep() !== 'scramble' || isSolved() || placed.includes(i)) return;
  ensureAudio();
  sfx.click();
  clearShake();
  placed.push(i);
  paint();
  if (placed.length === loaded.letters.length) check();
}

function removeAt(k) {
  if (busy || placed[k] === undefined) return;
  sfx.click();
  placed.splice(k, 1);
  $('scrambleStatus').textContent = '';
  paint();
}

function check() {
  const guess = placed.map((i) => loaded.letters[i]).join('');
  if (KINDS.scramble.isAnswer(loaded, guess)) {
    busy = true;
    closeScramble();
    completeStep();
    return;
  }
  busy = true;
  sfx.buzz();
  emote('fail');
  $('scrambleStatus').textContent = 'Not quite. Try again.';
  const card = $('scramble');
  void card.offsetWidth;
  card.classList.add('shake');
  shakeTimer = setTimeout(() => {
    card.classList.remove('shake');
    placed = [];
    busy = false;
    paint();
  }, 450);
}
