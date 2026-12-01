import { state, currentStep } from '../game/state.js';
import { stepOfKind } from '../core/generation.js';
import { KINDS } from './kinds/index.js';
import { ensureAudio, sfx } from '../audio/sfx.js';
import { emote } from '../rat/emote.js';

export const PATTERN_COLORS = [0xff6b6b, 0x6bb6ff, 0x6be08a, 0xffd75e];
const PATTERN_CSS = ['#ff6b6b', '#6bb6ff', '#6be08a', '#ffd75e'];
export const PATTERN_GLYPHS = ['●', '■', '▲', '★'];
export const LANTERN_IDLE = 0.32;
export const REVERSE_TITLE = 'Play it back to front!';

let $, room, seq, answer, reverse, lanterns, hideClue, completeStep, words;

export function initPattern(d) {
  ({ $, room, lanterns, hideClue, completeStep } = d);
  const step = stepOfKind(room, 'lantern');
  seq = step?.seq ?? [];
  reverse = !!step?.reverse;
  answer = step ? KINDS.lantern.answer(step) : [];
  lanterns = lanterns ?? [];
  words = d.words || {};
  if (!seq.length) return;
  if (words.patternTitle) $('patOverlay').querySelector('h2').textContent = words.patternTitle;
  if (reverse) $('patOverlay').querySelector('h2').textContent = REVERSE_TITLE;
  if (words.patternWatch) $('patStatus').textContent = words.patternWatch;
}

export const flashTimers = [];
const patButtons = [];
export function buildPatternUi() {
  if (!seq?.length) return;
  const keys = $('patKeys');
  PATTERN_GLYPHS.forEach((g, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = g;
    b.style.background = PATTERN_CSS[i];
    b.setAttribute('aria-label', ['Red circle', 'Blue square', 'Green triangle', 'Yellow star'][i]);
    b.addEventListener('click', () => patPress(i));
    keys.appendChild(b);
    patButtons.push(b);
  });
  const dots = $('patDots');
  seq.forEach(() => dots.appendChild(document.createElement('i')));
  $('patReplay').addEventListener('click', () => {
    if (!state.patPlaying) {
      ensureAudio();
      state.patInput = [];
      renderPatDots();
      playSequence();
    }
  });
  $('patClose').addEventListener('click', closePattern);
}
export function renderPatDots() {
  [...$('patDots').children].forEach((d, i) => d.classList.toggle('on', i < state.patInput.length));
}
function flashLantern(i, ms = 420, lightButton = false) {
  if (!lanterns[i]) return;
  lanterns[i].mat.emissiveIntensity = 2.4;
  if (lightButton) patButtons[i]?.classList.add('lit');
  sfx.note(i);
  setTimeout(() => {
    lanterns[i].mat.emissiveIntensity = LANTERN_IDLE;
    patButtons[i]?.classList.remove('lit');
  }, ms);
}
export function clearFlashTimers() {
  flashTimers.forEach(clearTimeout);
  flashTimers.length = 0;
}
export function playSequence(onDone) {
  if (!seq?.length) return;
  clearFlashTimers();
  state.patPlaying = true;
  $('patStatus').textContent = words.patternWatch ?? 'Watch the lantern board...';
  patButtons.forEach((b) => (b.disabled = true));
  seq.forEach((s, k) => {
    flashTimers.push(setTimeout(() => flashLantern(s), 600 + k * 680));
  });
  flashTimers.push(
    setTimeout(() => {
      state.patPlaying = false;
      patButtons.forEach((b) => (b.disabled = false));
      $('patStatus').textContent = reverse ? 'Your turn! Play it back to front.' : 'Your turn! Repeat it.';
      onDone?.();
    }, 600 + seq.length * 680)
  );
}
export function openPattern() {
  if (!seq?.length) return;
  ensureAudio();
  state.boardSeen = true;
  state.patInput = [];
  renderPatDots();
  $('patSheet').classList.remove('shake');
  $('patOverlay').hidden = false;
  hideClue();
  playSequence();
}
export function closePattern() {
  clearFlashTimers();
  state.patPlaying = false;
  $('patOverlay').hidden = true;
  (lanterns ?? []).forEach((l) => (l.mat.emissiveIntensity = LANTERN_IDLE));
}
export function patPress(i) {
  if (!seq?.length || state.patPlaying || currentStep() !== 'lantern') return;
  ensureAudio();
  flashLantern(i, 250, true);
  const expected = answer[state.patInput.length];
  if (i === expected) {
    state.patInput.push(i);
    renderPatDots();
    if (state.patInput.length === answer.length) {
      $('patStatus').textContent = words.patternWin ?? 'The lanterns hum happily!';
      clearFlashTimers();
      flashTimers.push(
        setTimeout(() => {
          closePattern();
          completeStep();
        }, 450)
      );
    }
  } else {
    sfx.buzz();
    emote('fail');
    const sheet = $('patSheet');
    sheet.classList.remove('shake');
    void sheet.offsetWidth;
    sheet.classList.add('shake');
    state.patInput = [];
    renderPatDots();
    $('patStatus').textContent = 'Oops! Watch again...';
    clearFlashTimers();
    flashTimers.push(setTimeout(() => playSequence(), 750));
  }
}
