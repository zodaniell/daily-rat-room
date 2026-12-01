const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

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

export function holdsStmt(perm, s) {
  const n = perm.length;
  switch (s.k) {
    case 'pair':
      return perm[s.i] === s.j;
    case 'not':
      return perm[s.i] !== s.j;
    case 'above':
      return perm[s.i] < perm[s.m];
    case 'adj':
      return Math.abs(perm[s.i] - perm[s.m]) === 1;
    case 'end':
      return perm[s.i] === 0 || perm[s.i] === n - 1;
    case 'gap':
      return perm[s.i] - perm[s.m] === s.d;
    case 'far':
      return Math.abs(perm[s.i] - perm[s.m]) === n - 1;
    default:
      return false;
  }
}

const KIND_SETS = [['pair', 'not', 'above'], ['pair', 'not', 'above', 'adj', 'end', 'gap', 'far'], ['pair', 'not', 'above', 'adj', 'end', 'gap', 'far']];

function randomStmt(rand, perm, kinds) {
  const n = perm.length;
  for (let t = 0; t < 40; t++) {
    const k = pick(rand, kinds);
    const i = Math.floor(rand() * n);
    let m = Math.floor(rand() * n);
    if (m === i) m = (m + 1) % n;
    let s;
    if (k === 'pair') s = { k, i, j: perm[i] };
    else if (k === 'not') s = { k, i, j: pick(rand, Array.from({ length: n }, (_, j) => j).filter((j) => j !== perm[i])) };
    else if (k === 'above') s = perm[i] < perm[m] ? { k, i, m } : { k, i: m, m: i };
    else if (k === 'adj') s = { k, i: Math.min(i, m), m: Math.max(i, m) };
    else if (k === 'end') s = { k, i };
    else if (k === 'gap') s = perm[i] > perm[m] ? { k, i, m, d: perm[i] - perm[m] } : { k, i: m, m: i, d: perm[m] - perm[i] };
    else if (k === 'far') s = { k, i: Math.min(i, m), m: Math.max(i, m) };
    if (s && holdsStmt(perm, s)) return s;
  }
  return null;
}

function build(rand, tier) {
  const n = tier === 0 ? 3 : 4;
  const ids = Array.from({ length: n }, (_, i) => i);
  const left = shuffled(rand, ids);
  let partner;
  do {
    partner = shuffled(rand, ids);
  } while (partner.some((v, i) => v === i));
  let right;
  let perm;
  do {
    right = shuffled(rand, ids);
    perm = left.map((id) => right.indexOf(partner[id]));
  } while (perm.every((v, i) => v === i));
  const kinds = KIND_SETS[tier].filter((k) => !(k === 'far' && n < 4));
  const stmts = [];
  for (let i = 0; i < 3; i++) {
    const s = randomStmt(rand, perm, kinds);
    if (!s) return null;
    stmts.push(s);
  }
  return { kind: 'wire', tier, n, left, right, partner, perm, stmts };
}

const solutionsOf = (n, stmts, skip = -1) => permsOf(n).filter((p) => stmts.every((s, i) => i === skip || holdsStmt(p, s)));

function accept(step) {
  if (step.tier === 2 && step.stmts.filter((s) => s.k === 'pair').length > 1) return false;
  const seen = new Set(step.stmts.map((s) => JSON.stringify(s)));
  if (seen.size !== step.stmts.length) return false;
  const all = solutionsOf(step.n, step.stmts);
  if (all.length !== 1 || all[0].join() !== step.perm.join()) return false;
  return step.stmts.every((_, i) => solutionsOf(step.n, step.stmts, i).length > 1);
}

const leftName = (step, i, theme) => theme?.puzzle?.wire?.left?.[step.left[i]]?.name ?? `left ${step.left[i] + 1}`;
const rightName = (step, j, theme) => theme?.puzzle?.wire?.right?.[step.right[j]]?.name ?? `right ${step.right[j] + 1}`;
const poss = (name) => `${name}'s`;

function render(s, step, theme) {
  const a = leftName(step, s.i, theme);
  const b = s.m === undefined ? '' : leftName(step, s.m, theme);
  switch (s.k) {
    case 'pair':
      return `${a} goes with ${rightName(step, s.j, theme)}.`;
    case 'not':
      return `${a} does NOT go with ${rightName(step, s.j, theme)}.`;
    case 'above':
      return `${poss(a)} partner sits higher than ${poss(b)}.`;
    case 'adj':
      return `${a} and ${b} have neighbouring partners.`;
    case 'end':
      return `${poss(a)} partner is at the very top or very bottom.`;
    case 'gap':
      return `${poss(a)} partner is ${s.d} ${s.d === 1 ? 'row' : 'rows'} below ${poss(b)}.`;
    case 'far':
      return `${poss(a)} and ${poss(b)} partners are at opposite ends.`;
    default:
      return '';
  }
}

export const wire = {
  id: 'wire',
  enabled: true,
  novel: false,
  fed: 'clue',
  icon: '🔌',
  name: 'wire lock',
  gen(rand, difficulty) {
    for (let tier = difficulty; tier >= 0; tier--) {
      for (let t = 0; t < 1500; t++) {
        const step = build(rand, tier);
        if (step && accept(step)) return step;
      }
    }
    return null;
  },
  answer: (step) => step.perm,
  solutions: (step, skip = -1) => solutionsOf(step.n, step.stmts, skip),
  isAnswer: (step, links) => Array.isArray(links) && links.length === step.n && links.every((v, i) => v === step.perm[i]),
  stmtCount: (step) => step.stmts.length,
  render,
};
