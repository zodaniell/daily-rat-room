const ORD = ['first', 'second', 'third'];
const POS_PAIRS = [[0, 1], [0, 2], [1, 2]];
const ALL_CODES = [];
for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (let c = 0; c < 10; c++) ALL_CODES.push([a, b, c]);

const PREDICATE = {
  eq: (c, s) => c[s.p] === s.v,
  par: (c, s) => c[s.p] % 2 === s.e,
  sum2: (c, s) => c[s.p] + c[s.q] === s.n,
  sum3: (c, s) => c[0] + c[1] + c[2] === s.n,
  gt: (c, s) => c[s.p] > c[s.q],
  diff: (c, s) => c[s.p] - c[s.q] === s.n,
  absd: (c, s) => Math.abs(c[s.p] - c[s.q]) === s.n,
  mul: (c, s) => c[s.q] !== 0 && c[s.p] === s.n * c[s.q],
  prod: (c, s) => c[s.p] * c[s.q] === s.n,
  max: (c, s) => [0, 1, 2].every((i) => i === s.p || c[s.p] > c[i]),
  min: (c, s) => [0, 1, 2].every((i) => i === s.p || c[s.p] < c[i]),
  alldiff: (c) => c[0] !== c[1] && c[0] !== c[2] && c[1] !== c[2],
};

const POOL = [
  ['eq', [0, 1]],
  ['par', [0, 1, 2]],
  ['sum2', [0, 1, 2]],
  ['sum3', [0, 1, 2]],
  ['gt', [0, 1, 2]],
  ['diff', [0, 1, 2]],
  ['absd', [1, 2]],
  ['mul', [1, 2]],
  ['prod', [1, 2]],
  ['max', [1, 2]],
  ['min', [1, 2]],
  ['alldiff', [1, 2]],
];

const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

export const holdsStmt = (code, s) => PREDICATE[s.k](code, s);

function propose(rand, code, k) {
  const pair = pick(rand, POS_PAIRS);
  const [p, q] = rand() < 0.5 ? pair : [pair[1], pair[0]];
  const [lo, hi] = pair;
  const one = pick(rand, [0, 1, 2]);
  switch (k) {
    case 'eq': return { k, p: one, v: code[one] };
    case 'par': return { k, p: one, e: code[one] % 2 };
    case 'sum2': return { k, p: lo, q: hi, n: code[lo] + code[hi] };
    case 'sum3': return { k, n: code[0] + code[1] + code[2] };
    case 'gt': return { k, p, q };
    case 'diff': return { k, p, q, n: code[p] - code[q] };
    case 'absd': return { k, p: lo, q: hi, n: Math.abs(code[lo] - code[hi]) };
    case 'mul': return { k, p, q, n: code[q] === 0 ? 0 : code[p] / code[q] };
    case 'prod': return { k, p: lo, q: hi, n: code[lo] * code[hi] };
    case 'max':
    case 'min': return { k, p: one };
    default: return { k };
  }
}

function usable(s) {
  if (s.k === 'diff' || s.k === 'absd') return s.n !== 0;
  if (s.k === 'mul') return Number.isInteger(s.n) && s.n >= 2;
  return true;
}

const span = (s) => (s.p === undefined ? '012' : s.q === undefined ? String(s.p) : [s.p, s.q].sort().join(''));

function accept(stmts, tier) {
  const seen = new Set();
  for (const s of stmts) {
    const key = `${s.k}:${s.p ?? ''}:${s.q ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  if (stmts.filter((s) => s.k === 'eq').length > 1) return false;
  if (tier === 2 && new Set(stmts.map(span)).size < 2) return false;
  if (ALL_CODES.filter((c) => stmts.every((s) => holdsStmt(c, s))).length !== 1) return false;
  return stmts.every((_, i) => {
    const rest = stmts.filter((__, j) => j !== i);
    return ALL_CODES.filter((c) => rest.every((s) => holdsStmt(c, s))).length > 1;
  });
}

function tryTier(rand, tier) {
  const allowed = POOL.filter(([, tiers]) => tiers.includes(tier)).map(([k]) => k);
  for (let t = 0; t < 1500; t++) {
    const code = [0, 1, 2].map(() => Math.floor(rand() * 10));
    const stmts = [];
    let guard = 0;
    while (stmts.length < 3 && guard++ < 60) {
      const s = propose(rand, code, pick(rand, allowed));
      if (usable(s) && holdsStmt(code, s)) stmts.push(s);
    }
    if (stmts.length === 3 && accept(stmts, tier)) return { kind: 'deduce', tier, code, stmts };
  }
  return null;
}

const lexOf = (theme) => ({ digit: 'digit', digits: 'digits', ord: ORD, ...(theme?.lex ?? {}) });
const MUL_WORD = { 2: 'double', 3: 'triple' };

function render(s, step, theme) {
  const lx = lexOf(theme);
  const o = (i) => lx.ord[i];
  switch (s.k) {
    case 'eq': return `The ${o(s.p)} ${lx.digit} is ${s.v}.`;
    case 'par': return `The ${o(s.p)} ${lx.digit} is ${s.e ? 'odd' : 'even'}.`;
    case 'sum2': return s.p === 0 && s.q === 1 ? `The first two ${lx.digits} add up to ${s.n}.` : `The ${o(s.p)} and ${o(s.q)} ${lx.digits} add up to ${s.n}.`;
    case 'sum3': return `All three ${lx.digits} add up to ${s.n}.`;
    case 'gt': return `The ${o(s.p)} ${lx.digit} is bigger than the ${o(s.q)} one.`;
    case 'diff': return `The ${o(s.p)} ${lx.digit} is ${Math.abs(s.n)} ${s.n > 0 ? 'more' : 'less'} than the ${o(s.q)} one.`;
    case 'absd': return `The ${o(s.p)} and ${o(s.q)} ${lx.digits} differ by ${s.n}.`;
    case 'mul': return `The ${o(s.p)} ${lx.digit} is ${MUL_WORD[s.n] ?? `${s.n} times`} the ${o(s.q)} one.`;
    case 'prod': return `The ${o(s.p)} and ${o(s.q)} ${lx.digits} multiply to ${s.n}.`;
    case 'max': return `The ${o(s.p)} ${lx.digit} is the biggest.`;
    case 'min': return `The ${o(s.p)} ${lx.digit} is the smallest.`;
    default: return `No ${lx.digit} appears twice.`;
  }
}

export const deduce = {
  id: 'deduce',
  enabled: true,
  novel: false,
  fed: 'clue',
  icon: '🔢',
  name: 'code lock',
  gen(rand, difficulty) {
    for (let tier = difficulty; tier >= 0; tier--) {
      const step = tryTier(rand, tier);
      if (step) return step;
    }
    return null;
  },
  answer: (step) => step.code,
  solutions: (step, skip = -1) => {
    const used = step.stmts.filter((_, i) => i !== skip);
    return ALL_CODES.filter((c) => used.every((s) => holdsStmt(c, s)));
  },
  isAnswer: (step, entered) => entered.length === 3 && entered.every((d, i) => d === step.code[i]),
  stmtCount: (step) => step.stmts.length,
  render,
};
