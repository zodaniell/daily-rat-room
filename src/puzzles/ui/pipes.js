import { currentStep, currentStepData, isSolved } from '../../game/state.js';
import { KINDS } from '../kinds/index.js';
import { connects, flow } from '../pipes-logic.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';

const SIDE = ['up', 'right', 'down', 'left'];

let $, completeStep;
let loaded = null;
let rots = [];
let turns = [];
let tiles = [];
let solving = false;

export function initPipes(d) {
  ({ $, completeStep } = d);
}

const svgFor = (type) => {
  const d = type === 'S' ? 'M50 0 V100' : 'M50 0 V50 H100';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}" fill="none" stroke-width="26" stroke-linejoin="round" stroke-linecap="butt"/></svg>`;
};

function buildGrid() {
  const grid = $('pipesGrid');
  grid.innerHTML = '';
  grid.style.setProperty('--pcols', String(loaded.cols));
  tiles = loaded.tiles.map((type, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ptile';
    b.innerHTML = svgFor(type);
    b.addEventListener('click', () => turn(i));
    grid.appendChild(b);
    return b;
  });
}

function paint() {
  const { wet } = flow(loaded, rots);
  tiles.forEach((b, i) => {
    b.querySelector('svg').style.transform = `rotate(${turns[i] * 90}deg)`;
    b.classList.toggle('wet', wet.has(i));
    const dirs = connects(loaded.tiles[i], rots[i]).map((d) => SIDE[d]);
    const row = Math.floor(i / loaded.cols) + 1;
    const col = (i % loaded.cols) + 1;
    b.setAttribute('aria-label', `Row ${row}, column ${col}: ${loaded.tiles[i] === 'S' ? 'straight' : 'elbow'} pipe, open ${dirs.join(' and ')}${wet.has(i) ? ', wet' : ''}. Press to turn.`);
  });
}

export function buildPipesUi() {
  $('pipesClose').addEventListener('click', closePipes);
  $('pipesOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('pipesOverlay')) closePipes();
  });
}

export function openPipes() {
  const step = currentStepData();
  if (!step || step.kind !== 'pipes') return;
  if (loaded !== step) {
    loaded = step;
    rots = step.start.slice();
    turns = step.start.slice();
    solving = false;
    buildGrid();
  }
  $('pipesBoard').style.setProperty('--prows', String(loaded.rows));
  $('pipesStatus').textContent = 'Tap a pipe to turn it. Get the water to the door.';
  paint();
  $('pipesOverlay').hidden = false;
  tiles[0]?.focus({ preventScroll: true });
}

export function closePipes() {
  $('pipesOverlay').hidden = true;
}

function turn(i) {
  if (solving || currentStep() !== 'pipes' || isSolved()) return;
  ensureAudio();
  sfx.click();
  turns[i] += 1;
  rots[i] = (rots[i] + 1) % 4;
  paint();
  if (!KINDS.pipes.isAnswer(loaded, rots)) return;
  solving = true;
  $('pipesStatus').textContent = 'The water flows!';
  setTimeout(() => {
    closePipes();
    completeStep();
  }, 650);
}
