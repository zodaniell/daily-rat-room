const RINGS = 3;
const SLOTS = 6;
const HOURS = [12, 2, 4, 6, 8, 10];
const RING_NAMES = ['outer', 'middle', 'inner'];
const ALL = [];
for (let a = 0; a < SLOTS; a++) for (let b = 0; b < SLOTS; b++) for (let c = 0; c < SLOTS; c++) ALL.push([a, b, c]);

const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];
const mod = (n) => ((n % SLOTS) + SLOTS) % SLOTS;

export const dialPos = (step, ring, sym, rot) => mod(step.rings[ring].indexOf(sym) + rot[ring]);

export function holdsStmt(step, rot, s) {
  if (s.k === 'at') return dialPos(step, s.ring, s.sym, rot) === s.pos;
  return mod(dialPos(step, s.ringB, s.symB, rot) - dialPos(step, s.ringA, s.symA, rot)) === s.d;
}

function shuffled(rand, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function treeFor(rand, tier, anchor) {
  const others = [0, 1, 2].filter((r) => r !== anchor);
  if (tier === 0) return others.map((r) => [anchor, r]);
  if (tier === 1) {
    const centre = pick(rand, [0, 1, 2]);
    return [0, 1, 2].filter((r) => r !== centre).map((r) => [centre, r]);
  }
  const mid = pick(rand, others);
  const far = others.find((r) => r !== mid);
  return [[anchor, mid], [mid, far]];
}

function build(rand, tier) {
  const rings = [0, 1, 2].map(() => shuffled(rand, [0, 1, 2, 3, 4, 5]));
  const solution = [0, 1, 2].map(() => Math.floor(rand() * SLOTS));
  const step = { kind: 'dial', tier, symbols: [0, 1, 2, 3, 4, 5], rings, solution, start: [0, 0, 0], stmts: [] };
  const anchor = tier === 0 ? 0 : pick(rand, [0, 1, 2]);
  const anchorPos = tier === 0 ? 0 : Math.floor(rand() * SLOTS);
  const anchorSym = rings[anchor][mod(anchorPos - solution[anchor])];
  const stmts = [{ k: 'at', ring: anchor, sym: anchorSym, pos: anchorPos }];
  for (const [a, b] of treeFor(rand, tier, anchor)) {
    let symA = pick(rand, step.symbols);
    let symB = pick(rand, step.symbols);
    const posA = dialPos(step, a, symA, solution);
    if (tier === 0) symB = rings[b][mod(posA - solution[b])];
    let d = mod(dialPos(step, b, symB, solution) - posA);
    let guard = 0;
    while (tier === 2 && d === 0 && guard++ < 40) {
      symB = pick(rand, step.symbols);
      d = mod(dialPos(step, b, symB, solution) - posA);
    }
    stmts.push({ k: 'rel', ringA: a, symA, ringB: b, symB, d });
  }
  step.stmts = stmts;
  let start;
  do {
    start = [0, 1, 2].map(() => Math.floor(rand() * SLOTS));
  } while (start.filter((r, i) => r !== solution[i]).length < 2);
  step.start = start;
  return step;
}

function accept(step) {
  const all = ALL.filter((r) => step.stmts.every((s) => holdsStmt(step, r, s)));
  if (all.length !== 1 || all[0].join() !== step.solution.join()) return false;
  if (step.tier === 1 && step.stmts.every((s) => s.k === 'at' || s.d === 0)) return false;
  const seen = new Set(step.stmts.map((s) => JSON.stringify(s)));
  if (seen.size !== step.stmts.length) return false;
  return step.stmts.every((_, i) => ALL.filter((r) => step.stmts.every((s, j) => j === i || holdsStmt(step, r, s))).length > 1);
}

export function symbolText(sym, theme) {
  const s = theme?.puzzle?.dial?.symbols?.[sym];
  return s ? `${s.emoji} ${s.name}` : `symbol ${sym + 1}`;
}

export const ringName = (ring, theme) => theme?.puzzle?.dial?.rings?.[ring] ?? RING_NAMES[ring];

function render(s, step, theme) {
  if (s.k === 'at') return `The ${ringName(s.ring, theme)} ${symbolText(s.sym, theme)} sits at ${HOURS[s.pos]} o'clock.`;
  const a = `${ringName(s.ringA, theme)} ${symbolText(s.symA, theme)}`;
  const b = `${ringName(s.ringB, theme)} ${symbolText(s.symB, theme)}`;
  if (s.d === 0) return `The ${b} lines up with the ${a}.`;
  if (s.d === 3) return `The ${b} is directly across from the ${a}.`;
  return `The ${b} is ${s.d} ${s.d === 1 ? 'step' : 'steps'} clockwise from the ${a}.`;
}

export const dial = {
  id: 'dial',
  enabled: false,
  novel: true,
  fed: 'clue',
  icon: '🎛️',
  name: 'dial lock',
  gen(rand, difficulty) {
    for (let tier = difficulty; tier >= 0; tier--) {
      for (let t = 0; t < 200; t++) {
        const step = build(rand, tier);
        if (accept(step)) return step;
      }
    }
    return null;
  },
  answer: (step) => step.solution,
  solutions: (step, skip = -1) => ALL.filter((r) => step.stmts.every((s, i) => i === skip || holdsStmt(step, r, s))),
  isAnswer: (step, rot) => Array.isArray(rot) && rot.length === RINGS && rot.every((r, i) => mod(r) === step.solution[i]),
  stmtCount: (step) => step.stmts.length,
  render,
};
