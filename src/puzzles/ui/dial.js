import { currentStep, currentStepData, isSolved } from '../../game/state.js';
import { KINDS } from '../kinds/index.js';
import { ringName } from '../kinds/dial.js';
import { renderNotes } from '../../ui/hud.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';
import { emote } from '../../rat/emote.js';

const NS = 'http://www.w3.org/2000/svg';
const C = 180;
const BANDS = [
  { mid: 132, width: 40, fill: '#5b4a8f' },
  { mid: 90, width: 40, fill: '#6b5aa3' },
  { mid: 48, width: 40, fill: '#7d6bb7' },
];
const HOURS = [12, 2, 4, 6, 8, 10];
const STEP_MS = 150;

let $, THEME, toast, completeStep;
let rot = [0, 0, 0];
let angle = [0, 0, 0];
let dir = 1;
let rings = [];
let anim = null;
let loaded = null;

const el = (name, attrs = {}) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const polar = (r, deg) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];
const wrap = (n) => ((n % 6) + 6) % 6;

export function initDial(d) {
  ({ $, THEME, toast, completeStep } = d);
}

function placeRing(i) {
  const step = loaded;
  const slots = rings[i].texts;
  slots.forEach((t, sym) => {
    const idx = step.rings[i].indexOf(sym);
    const [x, y] = polar(BANDS[i].mid, idx * 60 + angle[i]);
    t.setAttribute('x', x.toFixed(1));
    t.setAttribute('y', y.toFixed(1));
  });
}

function describe(i) {
  const step = loaded;
  const top = step.rings[i][wrap(-rot[i])];
  const spoke = HOURS.map((h, p) => `${h} o'clock ${THEME.puzzle.dial.symbols[step.rings[i][wrap(p - rot[i])]].name}`).join(', ');
  const name = ringName(i, THEME);
  rings[i].g.setAttribute('aria-label', `${name} ring, ${THEME.puzzle.dial.symbols[top].name} at 12 o'clock. Press to turn it ${dir === 1 ? 'clockwise' : 'counter-clockwise'}. Positions: ${spoke}.`);
}

function tick(now) {
  let busy = false;
  for (let i = 0; i < 3; i++) {
    const a = anim[i];
    if (!a) continue;
    const t = Math.min(1, (now - a.t0) / STEP_MS);
    const e = 1 - (1 - t) * (1 - t);
    angle[i] = a.from + (a.to - a.from) * e;
    placeRing(i);
    if (t >= 1) anim[i] = null;
    else busy = true;
  }
  if (busy) requestAnimationFrame(tick);
  else anim.running = false;
}

function turn(i) {
  if (!loaded) return;
  ensureAudio();
  sfx.click();
  rot[i] = wrap(rot[i] + dir);
  const target = angle[i] + dir * 60;
  if (reduced()) {
    angle[i] = target;
    placeRing(i);
  } else {
    anim[i] = { from: angle[i], to: target, t0: performance.now() };
    if (!anim.running) {
      anim.running = true;
      requestAnimationFrame(tick);
    }
  }
  describe(i);
  $('dialSvg').setAttribute('aria-describedby', 'dialNotes');
}

function drawSvg() {
  const svg = $('dialSvg');
  svg.innerHTML = '';
  svg.appendChild(el('circle', { cx: C, cy: C, r: 176, fill: '#2b2540' }));
  rings = [];
  for (let i = 0; i < 3; i++) {
    const g = el('g', { role: 'button', tabindex: '0', class: 'dring' });
    g.appendChild(el('circle', { cx: C, cy: C, r: BANDS[i].mid, fill: 'none', stroke: BANDS[i].fill, 'stroke-width': BANDS[i].width, class: 'dband' }));
    const texts = [];
    for (let sym = 0; sym < 6; sym++) {
      const t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'dsym', 'font-size': 24 });
      t.textContent = THEME.puzzle.dial.symbols[sym].emoji;
      g.appendChild(t);
      texts.push(t);
    }
    g.addEventListener('click', () => turn(i));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        turn(i);
      }
    });
    svg.appendChild(g);
    rings.push({ g, texts });
  }
  svg.appendChild(el('circle', { cx: C, cy: C, r: 24, fill: '#1c1830', stroke: '#3d3560', 'stroke-width': 3, 'pointer-events': 'none' }));
  const hub = el('text', { x: C, y: C, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 22, fill: '#ffd166', 'pointer-events': 'none', id: 'dialHub' });
  svg.appendChild(hub);
  HOURS.forEach((h, p) => {
    const [x1, y1] = polar(154, p * 60);
    const [x2, y2] = polar(160, p * 60);
    if (p !== 0) svg.appendChild(el('line', { x1, y1, x2, y2, stroke: '#8f84b8', 'stroke-width': 2, 'pointer-events': 'none' }));
    const [tx, ty] = polar(169, p * 60);
    const t = el('text', { x: tx, y: p === 0 ? 12 : ty, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 12, fill: '#bfb5e0', 'font-weight': 800, 'pointer-events': 'none' });
    t.textContent = h;
    svg.appendChild(t);
  });
  svg.appendChild(el('path', { d: `M ${C - 9} 18 L ${C + 9} 18 L ${C} 34 Z`, fill: '#ffd166', stroke: '#2b2540', 'stroke-width': 2, 'pointer-events': 'none' }));
  svg.appendChild(el('path', { d: `M ${C} 36 L ${C} 160`, stroke: 'rgba(255, 209, 102, 0.45)', 'stroke-width': 2, 'stroke-dasharray': '3 5', 'pointer-events': 'none' }));
}

function setDir(d) {
  dir = d;
  $('dialDir').textContent = dir === 1 ? '↻ Clockwise' : '↺ Counter';
  $('dialDir').setAttribute('aria-label', `Turning ${dir === 1 ? 'clockwise' : 'counter-clockwise'}. Press to switch direction.`);
  $('dialHub').textContent = dir === 1 ? '↻' : '↺';
  for (let i = 0; i < 3; i++) describe(i);
}

export function buildDialUi() {
  $('dialDir').addEventListener('click', () => {
    sfx.click();
    setDir(-dir);
  });
  $('dialGo').addEventListener('click', submitDial);
  $('dialClose').addEventListener('click', closeDial);
  $('dialOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('dialOverlay')) closeDial();
  });
}

export function openDial() {
  const step = currentStepData();
  if (!step || step.kind !== 'dial') return;
  if (loaded !== step) {
    loaded = step;
    rot = step.start.slice();
    angle = rot.map((r) => r * 60);
    anim = [null, null, null];
    anim.running = false;
    drawSvg();
    for (let i = 0; i < 3; i++) placeRing(i);
    dir = 1;
  }
  setDir(dir);
  renderNotes($('dialNotes'));
  $('dial').classList.remove('shake');
  $('dialOverlay').hidden = false;
  rings[0].g.focus({ preventScroll: true });
}

export function closeDial() {
  $('dialOverlay').hidden = true;
}

function submitDial() {
  if (currentStep() !== 'dial' || isSolved()) return;
  ensureAudio();
  if (KINDS.dial.isAnswer(currentStepData(), rot)) {
    closeDial();
    completeStep();
  } else {
    sfx.buzz();
    emote('fail');
    const card = $('dial');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
  }
}
