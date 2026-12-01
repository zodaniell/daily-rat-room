const SIZES = [
  { n: 3, L: 4, per: [2, 3], press: [2, 3] },
  { n: 4, L: 5, per: [2, 3], press: [2, 3] },
  { n: 5, L: 6, per: [3, 4], press: [3, 4] },
];

const pop = (m) => {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
};

function shuffled(rand, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function rankOf(masks) {
  const rows = masks.slice();
  let rank = 0;
  for (let bit = 0; bit < 16; bit++) {
    const idx = rows.findIndex((r, i) => i >= rank && (r >> bit) & 1);
    if (idx < 0) continue;
    [rows[rank], rows[idx]] = [rows[idx], rows[rank]];
    for (let i = 0; i < rows.length; i++) if (i !== rank && (rows[i] >> bit) & 1) rows[i] ^= rows[rank];
    rank++;
  }
  return rank;
}

export const effectOf = (wiring, picked) => picked.reduce((m, i) => m ^ wiring[i], 0);

const maskOfBits = (bits) => bits.reduce((m, b) => m | (1 << b), 0);

function randomMask(rand, L, lo, hi) {
  const count = lo + Math.floor(rand() * (hi - lo + 1));
  return maskOfBits(shuffled(rand, Array.from({ length: L }, (_, i) => i)).slice(0, count));
}

function build(rand, tier) {
  const { n, L, per, press: pr } = SIZES[tier];
  let wiring;
  let guard = 0;
  do {
    wiring = Array.from({ length: n }, () => randomMask(rand, L, per[0], per[1]));
    guard++;
  } while (rankOf(wiring) < n && guard < 400);
  if (rankOf(wiring) < n) return null;
  const count = pr[0] + Math.floor(rand() * (pr[1] - pr[0] + 1));
  const press = shuffled(rand, Array.from({ length: n }, (_, i) => i))
    .slice(0, count)
    .sort((a, b) => a - b);
  const start = Math.floor(rand() * (1 << L));
  const goal = start ^ effectOf(wiring, press);
  return { kind: 'switch', tier, n, L, wiring, start, goal, press, stmts: [] };
}

const subsets = (n) => Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, i) => i).filter((i) => (m >> i) & 1));

function solutionsOf(step) {
  return subsets(step.n).filter((x) => (step.start ^ effectOf(step.wiring, x)) === step.goal);
}

function accept(step) {
  if (step.goal === step.start || !step.press.length) return false;
  if (step.press.length < 2) return false;
  for (let i = 0; i < step.n; i++) if ((step.start ^ step.wiring[i]) === step.goal) return false;
  if (step.wiring.some((m) => pop(m) < 2)) return false;
  const all = solutionsOf(step);
  return all.length === 1 && all[0].join() === step.press.join();
}

export const switchKind = {
  id: 'switch',
  enabled: true,
  novel: true,
  fed: 'self',
  icon: '💡',
  name: 'switch lock',
  gen(rand, difficulty) {
    for (let tier = difficulty; tier >= 0; tier--) {
      for (let t = 0; t < 400; t++) {
        const step = build(rand, tier);
        if (step && accept(step)) return step;
      }
    }
    return null;
  },
  answer: (step) => step.press,
  solutions: (step) => solutionsOf(step),
  isAnswer: (step, picked) => Array.isArray(picked) && (step.start ^ effectOf(step.wiring, picked)) === step.goal,
  stmtCount: () => 0,
  render: () => '',
};
