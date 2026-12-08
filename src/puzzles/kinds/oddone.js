import { shuffle } from '../../core/seed.js';
import { ODDONE_SETS, ODDONE_NEAR, ODDONE_PROMPT } from '../oddone-bank.js';

const IDS = Object.keys(ODDONE_SETS);
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

export const oddone = {
  id: 'oddone',
  enabled: true,
  novel: false,
  fed: 'self',
  icon: '🔍',
  name: 'odd-one-out lock',
  gen(rand, difficulty) {
    const groupId = pick(IDS, rand);
    const near = ODDONE_NEAR.filter((p) => p.includes(groupId)).map((p) => p.find((x) => x !== groupId));
    const far = IDS.filter((id) => id !== groupId && !near.includes(id));
    const intruderId = difficulty === 2 && near.length ? pick(near, rand) : pick(far, rand);
    const group = shuffle(ODDONE_SETS[groupId].items.slice(), rand).slice(0, 3);
    const intruder = pick(ODDONE_SETS[intruderId].items, rand);
    const all = shuffle(group.concat(intruder), rand);
    return { kind: 'oddone', tier: difficulty, stmts: [], prompt: ODDONE_PROMPT, rule: ODDONE_SETS[groupId].label, choices: all, answer: all.indexOf(intruder) };
  },
  answer: (step) => step.answer,
  solutions: (step) => [step.answer],
  isAnswer: (step, index) => index === step.answer,
  stmtCount: () => 0,
  render: () => '',
};
