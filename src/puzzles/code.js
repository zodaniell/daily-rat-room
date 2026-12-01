import { state, isSolved, currentStep, currentStepData } from '../game/state.js';
import { KINDS } from './kinds/index.js';
import { renderNotes } from '../ui/hud.js';
import { ensureAudio, sfx } from '../audio/sfx.js';
import { emote } from '../rat/emote.js';

let $, room, toast, completeStep;

export function initCode(d) {
  ({ $, room, toast, completeStep } = d);
}

export function buildPad() {
  const keys = $('padKeys');
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'].forEach((k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.k = k;
    b.textContent = k === 'del' ? '⌫' : k === 'go' ? '✓' : k;
    if (k === 'go') b.className = 'go';
    b.setAttribute('aria-label', k === 'del' ? 'Delete' : k === 'go' ? 'Unlock' : `Digit ${k}`);
    keys.appendChild(b);
  });
  keys.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) padKey(b.dataset.k);
  });
  $('padClose').addEventListener('click', closePad);
  $('padOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('padOverlay')) closePad();
  });
}
function renderPad() {
  [...$('padDisplay').children].forEach((slot, i) => {
    slot.textContent = state.entered[i] ?? '';
  });
}
export function openPad() {
  state.entered = [];
  renderPad();
  renderNotes($('padNotes'));
  $('pad').classList.remove('shake');
  $('padOverlay').hidden = false;
}
export function closePad() {
  $('padOverlay').hidden = true;
}
export function padKey(k) {
  if (currentStep() !== 'deduce' || isSolved()) return;
  ensureAudio();
  if (k === 'del') {
    state.entered.pop();
    sfx.click();
  } else if (k === 'go') {
    submitCode();
    return;
  } else if (state.entered.length < 3) {
    state.entered.push(Number(k));
    sfx.click();
  }
  renderPad();
}
function submitCode() {
  if (state.entered.length < 3) {
    toast('Three digits, please!');
    return;
  }
  if (KINDS.deduce.isAnswer(currentStepData(), state.entered)) {
    closePad();
    completeStep();
  } else {
    sfx.buzz();
    emote('fail');
    const pad = $('pad');
    pad.classList.remove('shake');
    void pad.offsetWidth;
    pad.classList.add('shake');
    setTimeout(() => {
      state.entered = [];
      renderPad();
    }, 450);
  }
}
