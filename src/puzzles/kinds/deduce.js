const ALL_CODES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [d]);

const SUM_FORMS = ['dbl', 'half', 'add', 'sub', 'mul'];

const valueOf = (s) => {
  if (s.k === 'dbl') return s.a * 2;
  if (s.k === 'half') return s.a / 2;
  if (s.k === 'add') return s.a + s.b;
  if (s.k === 'sub') return s.a - s.b;
  return s.a * s.b;
};

const holds = ([d], s) => d === valueOf(s);

const lexOf = (theme) => ({ digit: 'digit', ...(theme?.lex ?? {}) });

const SAY = {
  dbl: (s) => `double ${s.a}`,
  half: (s) => `half of ${s.a}`,
  add: (s) => `${s.a} plus ${s.b}`,
  sub: (s) => `${s.a} minus ${s.b}`,
  mul: (s) => `${s.a} times ${s.b}`,
};

const render = (s, step, theme) => `The ${lexOf(theme).digit} is ${SAY[s.k](s)}.`;

const pick = (rand, lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

const DRAW = {
  dbl: (rand) => ({ k: 'dbl', a: pick(rand, 1, 4) }),
  half: (rand) => ({ k: 'half', a: 2 * pick(rand, 1, 9) }),
  add: (rand) => ({ k: 'add', a: pick(rand, 1, 8), b: pick(rand, 1, 8) }),
  sub: (rand) => ({ k: 'sub', a: pick(rand, 2, 12), b: pick(rand, 1, 11) }),
  mul: (rand) => ({ k: 'mul', a: pick(rand, 2, 4), b: pick(rand, 2, 4) }),
};

const fits = (s) => {
  const d = valueOf(s);
  if (!Number.isInteger(d) || d < 1 || d > 9) return false;
  return s.k !== 'sub' || s.a > s.b;
};

const solutions = (step, skip = -1) => ALL_CODES.filter((c) => step.stmts.every((s, i) => i === skip || holds(c, s)));

export const deduce = {
  id: 'deduce',
  enabled: true,
  novel: false,
  fed: 'clue',
  icon: '🔢',
  name: 'code lock',
  gen(rand) {
    const form = SUM_FORMS[Math.floor(rand() * SUM_FORMS.length)];
    for (let t = 0; t < 100; t++) {
      const s = DRAW[form](rand);
      if (fits(s)) return { kind: 'deduce', code: [valueOf(s)], stmts: [s] };
    }
    return null;
  },
  answer: (step) => step.code,
  solutions,
  isAnswer: (step, entered) => entered.length === 1 && entered[0] === step.code[0],
  stmtCount: (step) => step.stmts.length,
  render,
};
