import { shuffle } from '../core/seed.js';

const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];
const opposite = (d) => (d + 2) % 4;

export const connects = (type, rot) => (type === 'S' ? (rot % 2 === 0 ? [0, 2] : [1, 3]) : [rot % 4, (rot + 1) % 4]);

export function flow(step, rots) {
  const { rows, cols, tiles } = step;
  const wet = new Set();
  let reached = false;
  const stack = [];
  const at = (i) => connects(tiles[i], rots[i]);
  if (at(0).includes(3)) {
    wet.add(0);
    stack.push(0);
  }
  while (stack.length) {
    const i = stack.pop();
    const r = Math.floor(i / cols);
    const c = i % cols;
    for (const d of at(i)) {
      if (i === rows * cols - 1 && d === 1) reached = true;
      const nr = r + DR[d];
      const nc = c + DC[d];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const j = nr * cols + nc;
      if (wet.has(j) || !at(j).includes(opposite(d))) continue;
      wet.add(j);
      stack.push(j);
    }
  }
  return { ok: reached, wet };
}

export function valid(step) {
  const n = step.rows * step.cols;
  if (!Number.isInteger(step.rows) || !Number.isInteger(step.cols) || step.rows < 2 || step.cols < 2 || n > 20) return false;
  for (const arr of [step.tiles, step.start, step.solution]) if (!Array.isArray(arr) || arr.length !== n) return false;
  if (!step.tiles.every((t) => t === 'S' || t === 'E')) return false;
  if (![...step.start, ...step.solution].every((r) => Number.isInteger(r) && r >= 0 && r < 4)) return false;
  return flow(step, step.solution).ok && !flow(step, step.start).ok;
}

function randomPath(rows, cols, minLen, rand) {
  const goal = rows * cols - 1;
  const seen = new Set([0]);
  const path = [0];
  let budget = 4000;
  const walk = (i) => {
    if (budget-- <= 0) return false;
    if (i === goal) return path.length >= minLen;
    const r = Math.floor(i / cols);
    const c = i % cols;
    const order = shuffle([0, 1, 2, 3], rand);
    for (const d of order) {
      const nr = r + DR[d];
      const nc = c + DC[d];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const j = nr * cols + nc;
      if (seen.has(j)) continue;
      seen.add(j);
      path.push(j);
      if (walk(j)) return true;
      path.pop();
      seen.delete(j);
    }
    return false;
  };
  return walk(0) ? path.slice() : null;
}

const sameConnects = (a, b) => a.length === b.length && a.every((d) => b.includes(d));

export function build(rows, cols, minLen, rand) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const path = randomPath(rows, cols, minLen, rand);
    if (!path) continue;
    const n = rows * cols;
    const tiles = new Array(n);
    const solution = new Array(n);
    const start = new Array(n);
    const onPath = new Set(path);
    path.forEach((cell, k) => {
      const dirTo = (to) => [0, 1, 2, 3].find((d) => Math.floor(cell / cols) + DR[d] === Math.floor(to / cols) && (cell % cols) + DC[d] === to % cols);
      const a = k === 0 ? 3 : dirTo(path[k - 1]);
      const b = k === path.length - 1 ? 1 : dirTo(path[k + 1]);
      if (opposite(a) === b) {
        tiles[cell] = 'S';
        solution[cell] = a % 2;
      } else {
        tiles[cell] = 'E';
        solution[cell] = [0, 1, 2, 3].find((r) => sameConnects(connects('E', r), [a, b]));
      }
    });
    for (let i = 0; i < n; i++) {
      if (onPath.has(i)) continue;
      tiles[i] = rand() < 0.5 ? 'S' : 'E';
      solution[i] = Math.floor(rand() * 4);
    }
    for (let i = 0; i < n; i++) {
      if (!onPath.has(i)) {
        start[i] = solution[i];
        continue;
      }
      const options = [0, 1, 2, 3].filter((r) => !sameConnects(connects(tiles[i], r), connects(tiles[i], solution[i])));
      start[i] = options[Math.floor(rand() * options.length)];
    }
    const step = { rows, cols, tiles, start, solution };
    if (valid(step)) return step;
  }
  return null;
}
