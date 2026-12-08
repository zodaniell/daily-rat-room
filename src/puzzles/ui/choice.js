import { currentStep, currentStepData, isSolved, state, CHOICE_PENALTY } from '../../game/state.js';
import { renderNotes } from '../../ui/hud.js';
import { KINDS, kindName } from '../kinds/index.js';
import { CHOICE_KINDS } from '../kinds/choice-kinds.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';
import { emote } from '../../rat/emote.js';

const LETTERS = ['A', 'B', 'C', 'D'];

let $, THEME, toast, completeStep;
let loaded = null;
let wrong = new Set();
let buttons = [];
let shakeTimer = 0;

export function initChoice(d) {
  ({ $, THEME, toast, completeStep } = d);
}

const isKnown = () => KINDS[loaded.kind].fed === 'self' || state.noteSeen;
const findHint = () => `You have not found the question yet. ${THEME.words?.triviaFind ?? 'Look for a note in the room.'}`;

function clearShake() {
  clearTimeout(shakeTimer);
  $('choice').classList.remove('shake');
}

function say(msg) {
  $('choiceStatus').textContent = msg;
}

function buildChoices() {
  const list = $('choiceChoices');
  list.innerHTML = '';
  buttons = loaded.choices.map((text, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tchoice';
    const letter = document.createElement('span');
    letter.className = 'tletter';
    letter.setAttribute('aria-hidden', 'true');
    letter.textContent = LETTERS[i];
    const t = document.createElement('span');
    t.className = 'ttext';
    t.textContent = text;
    b.append(letter, t);
    b.addEventListener('click', () => pick(i));
    list.appendChild(b);
    return b;
  });
}

function paint() {
  $('choiceQuestion').textContent = !isKnown() ? '???' : loaded.kind === 'oddone' ? loaded.prompt : KINDS[loaded.kind].render(loaded.stmts[0]);
  buttons.forEach((b, i) => {
    const out = wrong.has(i);
    b.disabled = out;
    b.classList.toggle('wrong', out);
    b.setAttribute('aria-label', `${LETTERS[i]}: ${loaded.choices[i]}${out ? '. Wrong.' : ''}`);
  });
}

export function buildChoiceUi() {
  $('choiceClose').addEventListener('click', closeChoice);
  $('choiceOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('choiceOverlay')) closeChoice();
  });
}

export function openChoice() {
  const step = currentStepData();
  if (!step || !CHOICE_KINDS.includes(step.kind)) return;
  if (loaded !== step) {
    loaded = step;
    wrong = new Set();
    buildChoices();
  }
  const name = kindName(step.kind, THEME);
  $('choiceHeading').textContent = name.charAt(0).toUpperCase() + name.slice(1);
  $('choice').setAttribute('aria-label', name);
  renderNotes($('choiceNotes'));
  clearShake();
  say(isKnown() ? 'Pick the right answer. A wrong guess costs time.' : findHint());
  paint();
  $('choiceOverlay').hidden = false;
  buttons.find((b) => !b.disabled)?.focus({ preventScroll: true });
}

export function closeChoice() {
  $('choiceOverlay').hidden = true;
}

function pick(i) {
  if (!loaded || !CHOICE_KINDS.includes(currentStep()) || isSolved()) return;
  ensureAudio();
  clearShake();
  if (!isKnown()) {
    sfx.buzz();
    say(findHint());
    return;
  }
  if (KINDS[loaded.kind].isAnswer(loaded, i)) {
    closeChoice();
    completeStep();
    return;
  }
  sfx.buzz();
  emote('fail');
  wrong.add(i);
  state.elapsed += CHOICE_PENALTY;
  say(`Not that one. +${CHOICE_PENALTY}s`);
  paint();
  const card = $('choice');
  void card.offsetWidth;
  card.classList.add('shake');
  shakeTimer = setTimeout(() => card.classList.remove('shake'), 500);
  buttons.find((b) => !b.disabled)?.focus({ preventScroll: true });
}
