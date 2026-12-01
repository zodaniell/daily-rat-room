const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];
const ORD = ['first', 'second', 'third', 'fourth', 'fifth'];

const permsCache = {};
function permsOf(n) {
  if (permsCache[n]) return permsCache[n];
  const out = [];
  const rec = (cur, rest) => {
    if (!rest.length) return out.push(cur);
    rest.forEach((v, i) => rec([...cur, v], rest.filter((_, j) => j !== i)));
  };
  rec([], Array.from({ length: n }, (_, i) => i));
  permsCache[n] = out;
  return out;
}

function shuffled(rand, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const posOf = (order) => {
  const pos = [];
  order.forEach((item, slot) => (pos[item] = slot));
  return pos;
};

export function holdsStmt(order, s) {
  const pos = posOf(order);
  const n = order.length;
  switch (s.k) {
    case 'before':
      return pos[s.a] < pos[s.b];
    case 'right':
      return pos[s.b] === pos[s.a] + 1;
    case 'at':
      return pos[s.a] === s.p;
    case 'first':
      return pos[s.a] === 0;
    case 'last':
      return pos[s.a] === n - 1;
    case 'notfirst':
      return pos[s.a] !== 0;
    case 'notlast':
      return pos[s.a] !== n - 1;
    case 'mid':
      return pos[s.a] !== 0 && pos[s.a] !== n - 1;
    case 'gap':
      return pos[s.b] - pos[s.a] === s.d;
    case 'between':
      return pos[s.b] < pos[s.a] && pos[s.a] < pos[s.c];
    default:
      return false;
  }
}

const POOLS = [
  ['before', 'right', 'first', 'last', 'at', 'notlast'],
  ['before', 'right', 'at', 'first', 'last', 'notfirst', 'notlast', 'mid', 'gap'],
  ['before', 'right', 'notfirst', 'notlast', 'mid', 'gap', 'between'],
];
const DIRECT = ['at', 'first', 'last'];

function randomStmt(rand, order, kinds) {
  const n = order.length;
  const pos = posOf(order);
  for (let t = 0; t < 60; t++) {
    const k = pick(rand, kinds);
    const a = Math.floor(rand() * n);
    let b = Math.floor(rand() * n);
    if (b === a) b = (b + 1) % n;
    let c = Math.floor(rand() * n);
    while (c === a || c === b) c = (c + 1) % n;
    let s = null;
    if (k === 'before') s = pos[a] < pos[b] ? { k, a, b } : { k, a: b, b: a };
    else if (k === 'right') s = pos[b] === pos[a] + 1 ? { k, a, b } : pos[a] === pos[b] + 1 ? { k, a: b, b: a } : null;
    else if (k === 'at') s = { k, a, p: pos[a] };
    else if (k === 'gap') s = pos[b] - pos[a] >= 2 ? { k, a, b, d: pos[b] - pos[a] } : pos[a] - pos[b] >= 2 ? { k, a: b, b: a, d: pos[a] - pos[b] } : null;
    else if (k === 'between') {
      const trio = [a, b, c].sort((x, y) => pos[x] - pos[y]);
      s = { k, a: trio[1], b: trio[0], c: trio[2] };
    } else s = { k, a };
    if (s && holdsStmt(order, s)) return s;
  }
  return null;
}

function build(rand, tier) {
  const n = tier === 2 ? 5 : 4;
  const order = shuffled(rand, Array.from({ length: n }, (_, i) => i));
  const stmts = [];
  for (let i = 0; i < 3; i++) {
    const s = randomStmt(rand, order, POOLS[tier]);
    if (!s) return null;
    stmts.push(s);
  }
  let start;
  do {
    start = shuffled(rand, order);
  } while (start.filter((v, i) => v !== order[i]).length < 3);
  const ids = shuffled(rand, [0, 1, 2, 3, 4]).slice(0, n);
  return { kind: 'sort', tier, n, items: ids, order, start, stmts };
}

const solutionsOf = (n, stmts, skip = -1) => permsOf(n).filter((p) => stmts.every((s, i) => i === skip || holdsStmt(p, s)));

function accept(step) {
  const directs = step.stmts.filter((s) => DIRECT.includes(s.k)).length;
  if (step.tier === 1 && directs > 1) return false;
  if (step.tier === 2 && directs > 0) return false;
  const seen = new Set(step.stmts.map((s) => JSON.stringify(s)));
  if (seen.size !== step.stmts.length) return false;
  const all = solutionsOf(step.n, step.stmts);
  if (all.length !== 1 || all[0].join() !== step.order.join()) return false;
  return step.stmts.every((_, i) => solutionsOf(step.n, step.stmts, i).length > 1);
}

const nameOf = (step, idx, theme) => {
  const it = theme?.puzzle?.sort?.items?.[step.items[idx]];
  return it ? `${it.emoji} ${it.name}` : `item ${idx + 1}`;
};

function render(s, step, theme) {
  const a = nameOf(step, s.a, theme);
  const b = s.b === undefined ? '' : nameOf(step, s.b, theme);
  switch (s.k) {
    case 'before':
      return `${a} comes somewhere before ${b}.`;
    case 'right':
      return `${b} comes immediately after ${a}.`;
    case 'at':
      return `${a} is ${ORD[s.p]}.`;
    case 'first':
      return `${a} is first.`;
    case 'last':
      return `${a} is last.`;
    case 'notfirst':
      return `${a} is not first.`;
    case 'notlast':
      return `${a} is not last.`;
    case 'mid':
      return `${a} is not at either end.`;
    case 'gap':
      return `${b} comes exactly ${s.d} places after ${a}.`;
    case 'between':
      return `${a} sits after ${b} and before ${nameOf(step, s.c, theme)}.`;
    default:
      return '';
  }
}

export const sort = {
  id: 'sort',
  enabled: true,
  novel: true,
  fed: 'clue',
  icon: '🔀',
  name: 'order lock',
  gen(rand, difficulty) {
    for (let tier = difficulty; tier >= 0; tier--) {
      for (let t = 0; t < 2500; t++) {
        const step = build(rand, tier);
        if (step && accept(step)) return step;
      }
    }
    return null;
  },
  answer: (step) => step.order,
  solutions: (step, skip = -1) => solutionsOf(step.n, step.stmts, skip),
  isAnswer: (step, order) => Array.isArray(order) && order.length === step.n && order.every((v, i) => v === step.order[i]),
  stmtCount: (step) => step.stmts.length,
  render,
};
