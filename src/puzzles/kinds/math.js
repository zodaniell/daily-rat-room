const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

function shuffled(rand, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const ALL = [];
for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) for (let c = 1; c <= 9; c++) ALL.push([a, b, c]);

export function holdsStmt(v, s) {
  switch (s.k) {
    case 'sum2':
      return v[s.a] + v[s.b] === s.n;
    case 'dbl':
      return 2 * v[s.a] === s.n;
    case 'diff':
      return v[s.a] - v[s.b] === s.n && s.n > 0;
    case 'sum3':
      return v[0] + v[1] + v[2] === s.n;
    default:
      return false;
  }
}

const POOLS = [['sum2', 'dbl'], ['sum2', 'dbl', 'diff', 'sum3'], ['sum2', 'dbl', 'diff', 'sum3']];

function candidates(vals, tier) {
  const out = [];
  const kinds = POOLS[tier];
  for (let a = 0; a < 3; a++) {
    if (kinds.includes('dbl')) out.push({ k: 'dbl', a, n: 2 * vals[a] });
    for (let b = 0; b < 3; b++) {
      if (b === a) continue;
      if (kinds.includes('sum2') && a < b) out.push({ k: 'sum2', a, b, n: vals[a] + vals[b] });
      if (kinds.includes('diff') && vals[a] > vals[b]) out.push({ k: 'diff', a, b, n: vals[a] - vals[b] });
    }
  }
  if (kinds.includes('sum3')) out.push({ k: 'sum3', n: vals[0] + vals[1] + vals[2] });
  return out;
}

const solutionsOf = (stmts, skip = -1) => ALL.filter((v) => stmts.every((s, i) => i === skip || holdsStmt(v, s)));

function accept(step) {
  const all = solutionsOf(step.stmts);
  if (all.length !== 1 || all[0].join() !== step.vals.join()) return false;
  if (step.tier >= 1 && !step.stmts.some((s) => s.k === 'diff' || s.k === 'sum3')) return false;
  return step.stmts.every((_, i) => solutionsOf(step.stmts, i).length > 1);
}

function build(rand, tier) {
  const vals = [0, 0, 0].map(() => 1 + Math.floor(rand() * 9));
  if (vals[0] === vals[1] && vals[1] === vals[2]) return null;
  const stmts = shuffled(rand, candidates(vals, tier)).slice(0, 3);
  if (stmts.length < 3) return null;
  const items = shuffled(rand, [0, 1, 2, 3, 4]).slice(0, 3);
  return { kind: 'math', tier, items, vals, stmts };
}

const nameOf = (step, idx, theme) => {
  const it = theme?.puzzle?.sort?.items?.[step.items[idx]];
  return it ? it.emoji : ['A', 'B', 'C'][idx];
};

function render(s, step, theme) {
  const a = s.a === undefined ? '' : nameOf(step, s.a, theme);
  const b = s.b === undefined ? '' : nameOf(step, s.b, theme);
  switch (s.k) {
    case 'sum2':
      return `${a} + ${b} = ${s.n}.`;
    case 'dbl':
      return `${a} + ${a} = ${s.n}.`;
    case 'diff':
      return `${a} - ${b} = ${s.n}.`;
    case 'sum3':
      return `${nameOf(step, 0, theme)} + ${nameOf(step, 1, theme)} + ${nameOf(step, 2, theme)} = ${s.n}.`;
    default:
      return '';
  }
}

export const math = {
  id: 'math',
  enabled: true,
  novel: true,
  fed: 'clue',
  icon: '🧮',
  name: 'number lock',
  gen(rand, difficulty) {
    for (let tier = difficulty; tier >= 0; tier--) {
      for (let t = 0; t < 2500; t++) {
        const step = build(rand, tier);
        if (step && accept(step)) return step;
      }
    }
    return null;
  },
  answer: (step) => step.vals,
  solutions: (step, skip = -1) => solutionsOf(step.stmts, skip),
  isAnswer: (step, vals) => Array.isArray(vals) && vals.length === 3 && vals.every((v, i) => v === step.vals[i]),
  stmtCount: (step) => step.stmts.length,
  render,
};
