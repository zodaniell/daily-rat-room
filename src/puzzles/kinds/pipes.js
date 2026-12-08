import { build, flow } from '../pipes-logic.js';

const SIZE = [
  { rows: 3, cols: 3, minLen: 5 },
  { rows: 3, cols: 4, minLen: 8 },
  { rows: 4, cols: 4, minLen: 9 },
];

export const pipes = {
  id: 'pipes',
  enabled: true,
  novel: false,
  fed: 'self',
  icon: '🚰',
  name: 'pipe lock',
  gen(rand, difficulty) {
    const { rows, cols, minLen } = SIZE[difficulty];
    const grid = build(rows, cols, minLen, rand);
    if (!grid) return null;
    return { kind: 'pipes', tier: difficulty, stmts: [], ...grid };
  },
  answer: (step) => step.solution,
  solutions: (step) => [step.solution],
  isAnswer: (step, rots) => flow(step, rots).ok,
  stmtCount: () => 0,
  render: () => '',
};
