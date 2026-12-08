import { shuffle, subRng } from './seed.js';
import { THEMES, THEME_KEYS } from '../themes/data.js';
import { themeForDate } from '../themes/pick.js';
import { KINDS, enabledKinds } from '../puzzles/kinds/index.js';
import { HIDE_IDS, KEY_STMT_MAX } from '../puzzles/kinds/key.js';
import { CHOICE_KINDS } from '../puzzles/kinds/choice-kinds.js';
import * as PIPES from '../puzzles/pipes-logic.js';
import { renderStatement, propText } from '../puzzles/statements.js';

export const CLUE_IDS = ['clue1', 'clue2', 'clue3'];
export { HIDE_IDS };

export const clueCap = (difficulty) => (difficulty === 0 ? 1 : 2);
export const kindsOf = (room) => room.steps.map((s) => s.kind);
export const stepOfKind = (room, kind) => room.steps.find((s) => s.kind === kind);
export const stepIndexOfKind = (room, kind) => room.steps.findIndex((s) => s.kind === kind);
export const clueFedSteps = (room) => room.steps.filter((s) => KINDS[s.kind].fed === 'clue');

const sharedPropClash = (kinds) => ['note', 'board'].some((f) => kinds.filter((k) => KINDS[k].fed === f).length > 1);
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const STMT_MAX = 90;
const PROP_MAX = 190;

export function isSolvable(room) {
  const theme = THEMES[room?.theme];
  if (!theme || room.v !== 2 || !Array.isArray(room.steps) || room.steps.length !== 3) return false;
  const kinds = kindsOf(room);
  if (new Set(kinds).size !== 3 || !kinds.every((k) => KINDS[k])) return false;
  if (!sameJson(room.order, kinds)) return false;
  if (sharedPropClash(kinds)) return false;
  const fedSteps = room.steps.map((s, i) => [s, i]).filter(([s]) => KINDS[s.kind].fed === 'clue');
  if (fedSteps.length > clueCap(room.difficulty)) return false;
  if (!room.steps.some((s) => KINDS[s.kind].fed !== 'self')) return false;
  for (const step of room.steps) {
    const kind = KINDS[step.kind];
    if (!kind.solutions || !kind.enabled) return false;
    const sols = kind.solutions(step);
    if (sols.length !== 1 || !sameJson(sols[0], kind.answer(step))) return false;
    for (let i = 0; i < kind.stmtCount(step); i++) {
      if (kind.solutions(step, i).length < 2) return false;
      const text = renderStatement(step, i, theme);
      if (!text || text.length > STMT_MAX) return false;
    }
    if (CHOICE_KINDS.includes(step.kind)) {
      if (!Array.isArray(step.choices) || step.choices.length !== 4 || new Set(step.choices).size !== 4) return false;
      if (!step.choices.every((c) => typeof c === 'string' && c.length > 0 && c.length <= 40)) return false;
      if (!Number.isInteger(step.answer) || step.answer < 0 || step.answer > 3) return false;
      if (step.kind === 'oddone' ? step.stmts.length !== 0 || !step.prompt : step.stmts.length !== 1) return false;
    }
    if (step.kind === 'scramble') {
      if (!/^[A-Z]{4,7}$/.test(step.word) || step.letters.length !== step.word.length || step.letters.join('') === step.word) return false;
      if (step.letters.slice().sort().join('') !== step.word.split('').sort().join('') || !step.hint) return false;
    }
    if (step.kind === 'pipes') {
      if (!PIPES.valid(step)) return false;
    }
    if (step.kind === 'key') {
      if (!HIDE_IDS.includes(step.hide) || !theme.hides[step.hide]) return false;
      if (step.stmts[0]?.k !== 'hint') {
        if (!sameJson(step.tags, theme.hideTags)) return false;
        if (step.stmts.some((s) => renderStatement(step, step.stmts.indexOf(s), theme).length > KEY_STMT_MAX)) return false;
      }
    }
  }
  const seen = new Set();
  for (const id of CLUE_IDS) {
    const entries = room.clueMap?.[id];
    if (!entries || entries.length !== fedSteps.length) return false;
    if (new Set(entries.map((e) => e.step)).size !== fedSteps.length) return false;
    for (const e of entries) {
      const step = room.steps[e.step];
      if (!step || KINDS[step.kind].fed !== 'clue' || !Number.isInteger(e.stmt) || e.stmt < 0 || e.stmt >= step.stmts.length) return false;
      seen.add(`${e.step}:${e.stmt}`);
    }
    const text = propText(room, id, theme);
    if (!text || text.length > PROP_MAX) return false;
  }
  const expected = fedSteps.reduce((n, [s]) => n + s.stmts.length, 0);
  return seen.size === expected;
}

function weightedDraw(pool, weightOf, rand, n) {
  const left = pool.slice();
  const out = [];
  while (out.length < n && left.length) {
    const total = left.reduce((sum, k) => sum + weightOf(k), 0);
    let r = rand() * total;
    let idx = left.findIndex((k) => (r -= weightOf(k)) < 0);
    if (idx < 0) idx = left.length - 1;
    out.push(left.splice(idx, 1)[0]);
  }
  return out;
}

function drawKinds(key, attempt, difficulty, theme, enabled) {
  const weightOf = (k) => THEMES[theme].puzzle?.weights?.[k] ?? 2;
  const pool = enabled.filter((k) => weightOf(k) > 0);
  if (pool.length < 3) throw new Error('Need at least three enabled kinds');
  const rand = subRng(key, attempt, 'kinds');
  for (let t = 0; t < 50; t++) {
    const draw = weightedDraw(pool, weightOf, rand, 3);
    const fed = draw.filter((k) => KINDS[k].fed === 'clue').length;
    if (fed > clueCap(difficulty)) continue;
    if (draw.every((k) => KINDS[k].fed === 'self')) continue;
    if (sharedPropClash(draw)) continue;
    return draw;
  }
  return null;
}

export function generateRoom(key, difficulty, readyIds = THEME_KEYS, opts = {}) {
  const enabled = enabledKinds(opts.kinds);
  for (let attempt = 0; attempt < 40; attempt++) {
    const theme = themeForDate(key, readyIds);
    const drawn = drawKinds(key, attempt, difficulty, theme, enabled);
    if (!drawn) continue;
    const kinds = shuffle(drawn.slice(), subRng(key, attempt, 'order'));
    const steps = kinds.map((k, i) => KINDS[k].gen(subRng(key, attempt, `step${i}`), difficulty, THEMES[theme]));
    if (steps.some((s) => !s)) continue;
    const clueMap = { clue1: [], clue2: [], clue3: [] };
    steps.forEach((step, i) => {
      if (KINDS[step.kind].fed !== 'clue') return;
      const perm = shuffle(CLUE_IDS.map((_, j) => j), subRng(key, attempt, `clues${i}`));
      CLUE_IDS.forEach((id, j) => clueMap[id].push({ step: i, stmt: perm[j] }));
    });
    const room = { v: 2, theme, difficulty, special: opts.special ?? null, steps, clueMap, order: kinds };
    if (isSolvable(room)) return room;
  }
  throw new Error('Could not generate a solvable room');
}
