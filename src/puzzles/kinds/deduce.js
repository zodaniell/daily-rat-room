const ORD = ['first', 'second', 'third'];
const ALL_CODES = [];
for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (let c = 0; c < 10; c++) ALL_CODES.push([a, b, c]);

const holds = (code, s) => code[s.p] === s.v;

const lexOf = (theme) => ({ digit: 'digit', ord: ORD, ...(theme?.lex ?? {}) });

const render = (s, step, theme) => {
  const lx = lexOf(theme);
  return `The ${lx.ord[s.p]} ${lx.digit} is ${s.v}.`;
};

export const deduce = {
  id: 'deduce',
  enabled: true,
  novel: false,
  fed: 'clue',
  icon: '🔢',
  name: 'code lock',
  gen(rand) {
    let code;
    do code = [0, 1, 2].map(() => Math.floor(rand() * 10));
    while (code[0] === code[1] && code[1] === code[2]);
    return { kind: 'deduce', code, stmts: code.map((v, p) => ({ k: 'eq', p, v })) };
  },
  answer: (step) => step.code,
  solutions: (step, skip = -1) => ALL_CODES.filter((c) => step.stmts.every((s, i) => i === skip || holds(c, s))),
  isAnswer: (step, entered) => entered.length === 3 && entered.every((d, i) => d === step.code[i]),
  stmtCount: (step) => step.stmts.length,
  render,
};
