import { currentStep, currentStepData, isSolved } from '../../game/state.js';
import { KINDS } from '../kinds/index.js';
import { renderNotes } from '../../ui/hud.js';
import { ensureAudio, sfx } from '../../audio/sfx.js';
import { emote } from '../../rat/emote.js';

const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#ffb347', '#6ee7b7', '#a5b4fc', '#ff8fb1'];

let $, THEME, toast, completeStep;
let loaded = null;
let links = [];
let selected = -1;
let leftBtns = [];
let rightBtns = [];
let badTimer = 0;

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function initWire(d) {
  ({ $, THEME, toast, completeStep } = d);
}

const leftData = (i) => THEME.puzzle.wire.left[loaded.left[i]];
const rightData = (j) => THEME.puzzle.wire.right[loaded.right[j]];
const rowOf = (i) => links[i];
const leftOfRow = (j) => links.indexOf(j);

function makeNode(data, role) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'wnode';
  const e = document.createElement('span');
  e.className = 'wemoji';
  e.setAttribute('aria-hidden', 'true');
  e.textContent = data.emoji;
  const n = document.createElement('span');
  n.className = 'wname';
  n.textContent = data.name;
  b.append(e, n);
  b.dataset.role = role;
  return b;
}

function label(text, hidden) {
  const d = document.createElement('div');
  d.className = 'wlabel';
  d.textContent = text;
  if (hidden) d.setAttribute('aria-hidden', 'true');
  return d;
}

function buildColumns() {
  const L = $('wireLeft');
  const R = $('wireRight');
  L.innerHTML = '';
  R.innerHTML = '';
  leftBtns = [];
  rightBtns = [];
  L.appendChild(label('', true));
  R.appendChild(label('▲ top'));
  for (let i = 0; i < loaded.n; i++) {
    const b = makeNode(leftData(i), 'left');
    b.addEventListener('click', () => tapLeft(i));
    L.appendChild(b);
    leftBtns.push(b);
  }
  for (let j = 0; j < loaded.n; j++) {
    const b = makeNode(rightData(j), 'right');
    b.addEventListener('click', () => tapRight(j));
    R.appendChild(b);
    rightBtns.push(b);
  }
  L.appendChild(label('', true));
  R.appendChild(label('▼ bottom'));
}

function lineEl(x1, y1, x2, y2, color) {
  const l = document.createElementNS(NS, 'line');
  l.setAttribute('x1', x1);
  l.setAttribute('y1', y1);
  l.setAttribute('x2', x2);
  l.setAttribute('y2', y2);
  l.setAttribute('stroke', color);
  l.style.stroke = color;
  return l;
}

function drawLines() {
  const svg = $('wireLines');
  svg.innerHTML = '';
  if (!loaded || $('wireOverlay').hidden) return;
  const box = $('wireBoard').getBoundingClientRect();
  links.forEach((j, i) => {
    if (j < 0) return;
    const a = leftBtns[i].getBoundingClientRect();
    const b = rightBtns[j].getBoundingClientRect();
    const l = lineEl(a.right - box.left, a.top + a.height / 2 - box.top, b.left - box.left, b.top + b.height / 2 - box.top, COLORS[i % COLORS.length]);
    l.dataset.row = String(i);
    svg.appendChild(l);
  });
}

function describeNodes() {
  for (let i = 0; i < loaded.n; i++) {
    const j = rowOf(i);
    const b = leftBtns[i];
    b.setAttribute('aria-pressed', selected === i ? 'true' : 'false');
    b.setAttribute('aria-label', `${leftData(i).name}${j >= 0 ? `, linked to ${rightData(j).name}. Press to unlink.` : selected === i ? ', selected. Pick a partner on the right.' : '. Press to select.'}`);
    b.classList.toggle('sel', selected === i);
    b.classList.toggle('linked', j >= 0);
    b.style.setProperty('--wc', COLORS[i % COLORS.length]);
  }
  for (let j = 0; j < loaded.n; j++) {
    const i = leftOfRow(j);
    const pos = j === 0 ? ', top row' : j === loaded.n - 1 ? ', bottom row' : `, row ${j + 1}`;
    const b = rightBtns[j];
    b.setAttribute('aria-label', `${rightData(j).name}${pos}${i >= 0 ? `, linked to ${leftData(i).name}. Press to unlink.` : '. Press to link the selected item here.'}`);
    b.classList.toggle('linked', i >= 0);
    b.style.setProperty('--wc', i >= 0 ? COLORS[i % COLORS.length] : '');
  }
  $('wireGo').disabled = links.some((j) => j < 0);
}

function refresh(msg) {
  clearTimeout(badTimer);
  $('wire').classList.remove('shake');
  describeNodes();
  drawLines();
  if (msg) $('wireStatus').textContent = msg;
}

function tapLeft(i) {
  ensureAudio();
  sfx.click();
  if (links[i] >= 0) {
    links[i] = -1;
    selected = i;
    refresh(`Unlinked ${leftData(i).name}. Pick its partner on the right.`);
    return;
  }
  selected = selected === i ? -1 : i;
  refresh(selected === i ? `${leftData(i).name} selected. Now tap its partner on the right.` : 'Tap one on the left, then its partner on the right.');
}

function tapRight(j) {
  ensureAudio();
  sfx.click();
  if (selected >= 0) {
    const old = leftOfRow(j);
    if (old >= 0) links[old] = -1;
    links[selected] = j;
    const name = leftData(selected).name;
    selected = -1;
    refresh(links.every((v) => v >= 0) ? 'All plugged in. Press Plug in to test it.' : `${name} linked to ${rightData(j).name}.`);
    return;
  }
  const i = leftOfRow(j);
  if (i >= 0) {
    links[i] = -1;
    refresh(`Unlinked ${rightData(j).name}.`);
  } else {
    refresh('Pick an item on the left first.');
  }
}

export function buildWireUi() {
  $('wireGo').addEventListener('click', submitWire);
  $('wireReset').addEventListener('click', () => {
    if (!loaded) return;
    sfx.click();
    links = links.map(() => -1);
    selected = -1;
    refresh('All unplugged. Tap one on the left, then its partner on the right.');
  });
  $('wireClose').addEventListener('click', closeWire);
  $('wireOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('wireOverlay')) closeWire();
  });
  window.addEventListener('resize', () => {
    if (!$('wireOverlay').hidden) drawLines();
  });
}

export function openWire() {
  const step = currentStepData();
  if (!step || step.kind !== 'wire') return;
  if (loaded !== step) {
    loaded = step;
    links = step.left.map(() => -1);
    selected = -1;
    buildColumns();
  }
  renderNotes($('wireNotes'));
  $('wire').classList.remove('shake');
  $('wireOverlay').hidden = false;
  $('wireStatus').textContent = 'Tap one on the left, then its partner on the right.';
  describeNodes();
  requestAnimationFrame(drawLines);
  drawLines();
  leftBtns[0]?.focus({ preventScroll: true });
}

export function closeWire() {
  $('wireOverlay').hidden = true;
}

function submitWire() {
  if (currentStep() !== 'wire' || isSolved() || links.some((j) => j < 0)) return;
  ensureAudio();
  if (KINDS.wire.isAnswer(currentStepData(), links)) {
    $('wireStatus').textContent = 'Click! Everything is plugged in right.';
    closeWire();
    completeStep();
  } else {
    sfx.buzz();
    emote('fail');
    const card = $('wire');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    const lines = [...$('wireLines').children];
    lines.forEach((l) => l.classList.add('bad'));
    $('wireStatus').textContent = 'Zzzt! Something is wired wrong. Tap a node to unplug it and fix it.';
    clearTimeout(badTimer);
    badTimer = setTimeout(() => {
      lines.forEach((l) => l.classList.remove('bad'));
      card.classList.remove('shake');
    }, reduced() ? 1600 : 1000);
  }
}
