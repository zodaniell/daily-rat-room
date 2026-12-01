import { currentStep, currentStepData, isSolved } from '../../game/state.js';
import { KINDS } from '../kinds/index.js';
import { renderNotes } from '../../ui/hud.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';

let $, THEME, toast, completeStep;
let loaded = null;
let picked = [];
let bulbs = [];
let ghosts = [];
let switchBtns = [];

export function initSwitch(d) {
  ({ $, THEME, toast, completeStep } = d);
}

const lightData = (j) => THEME.puzzle.switch.lights[j];
const switchData = (i) => THEME.puzzle.switch.switches[i];
const lightsNow = () => picked.reduce((m, i) => m ^ loaded.wiring[i], loaded.start);
const isOn = (mask, j) => ((mask >> j) & 1) === 1;

function cell(data, cls) {
  const c = document.createElement('div');
  c.className = cls;
  const e = document.createElement('span');
  e.className = 'lemoji';
  e.setAttribute('aria-hidden', 'true');
  e.textContent = data.emoji;
  const n = document.createElement('span');
  n.className = 'lname';
  n.textContent = data.name;
  c.append(e, n);
  return c;
}

function buildBoard() {
  const cols = loaded.L > 5 ? 3 : loaded.L;
  const lights = $('switchLights');
  const goal = $('switchGoal');
  const btns = $('switchBtnsRow');
  lights.innerHTML = '';
  goal.innerHTML = '';
  btns.innerHTML = '';
  btns.style.setProperty('--scols', String(loaded.n === 4 ? 2 : 3));
  lights.style.setProperty('--cols', String(cols));
  goal.style.setProperty('--cols', String(cols));
  bulbs = [];
  ghosts = [];
  switchBtns = [];
  for (let j = 0; j < loaded.L; j++) {
    const b = cell(lightData(j), 'bulb');
    lights.appendChild(b);
    bulbs.push(b);
    const g = cell(lightData(j), 'goalcell');
    goal.appendChild(g);
    ghosts.push(g);
  }
  for (let i = 0; i < loaded.n; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swbtn';
    const e = document.createElement('span');
    e.className = 'swemoji';
    e.setAttribute('aria-hidden', 'true');
    e.textContent = switchData(i).emoji;
    const n = document.createElement('span');
    n.className = 'swname';
    n.textContent = switchData(i).name;
    b.append(e, n);
    b.addEventListener('click', () => flip(i));
    btns.appendChild(b);
    switchBtns.push(b);
  }
}

function paint() {
  const now = lightsNow();
  bulbs.forEach((b, j) => {
    const on = isOn(now, j);
    b.classList.toggle('on', on);
    b.classList.toggle('match', on === isOn(loaded.goal, j));
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', `${lightData(j).name} is ${on ? 'on' : 'off'}, goal is ${isOn(loaded.goal, j) ? 'on' : 'off'}`);
  });
  ghosts.forEach((g, j) => {
    g.classList.toggle('on', isOn(loaded.goal, j));
    g.setAttribute('aria-hidden', 'true');
  });
  switchBtns.forEach((b, i) => {
    const on = picked.includes(i);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', `${switchData(i).name}, ${on ? 'flipped' : 'not flipped'}. Press to flip.`);
  });
}

function pulse(mask) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  bulbs.forEach((b, j) => {
    if (!isOn(mask, j)) return;
    b.classList.remove('pulse');
    void b.offsetWidth;
    b.classList.add('pulse');
  });
}

function flip(i) {
  if (!loaded || currentStep() !== 'switch' || isSolved()) return;
  ensureAudio();
  sfx.click();
  const at = picked.indexOf(i);
  if (at >= 0) picked.splice(at, 1);
  else picked.push(i);
  paint();
  pulse(loaded.wiring[i]);
  const changed = bulbs.filter((_, j) => isOn(loaded.wiring[i], j)).length;
  $('switchStatus').textContent = `${switchData(i).name} flipped. ${changed} ${changed === 1 ? 'light' : 'lights'} changed.`;
  if (KINDS.switch.isAnswer(loaded, picked)) {
    $('switchStatus').textContent = 'Click! Every light matches.';
    setTimeout(
      () => {
        if (currentStep() !== 'switch') return;
        closeSwitch();
        completeStep();
      },
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 120 : 380
    );
  }
}

export function buildSwitchUi() {
  $('switchReset').addEventListener('click', () => {
    if (!loaded) return;
    sfx.click();
    picked = [];
    paint();
    $('switchStatus').textContent = 'Back to the start. Flip one switch at a time and watch which lights change.';
  });
  $('switchClose').addEventListener('click', closeSwitch);
  $('switchOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('switchOverlay')) closeSwitch();
  });
}

export function openSwitch() {
  const step = currentStepData();
  if (!step || step.kind !== 'switch') return;
  if (loaded !== step) {
    loaded = step;
    picked = [];
    buildBoard();
  }
  renderNotes($('switchNotes'));
  paint();
  $('switchStatus').textContent = 'Flip one switch at a time and watch which lights change.';
  $('switchOverlay').hidden = false;
  switchBtns[0]?.focus({ preventScroll: true });
}

export function closeSwitch() {
  $('switchOverlay').hidden = true;
}
