import { shuffle } from '../../core/seed.js';

export const CHOICE_KINDS = ['trivia', 'oddone'];

export function choiceStep(kind, entry, rand) {
  const order = shuffle(entry.a.map((_, i) => i), rand);
  return { kind, tier: entry.tier, stmts: [{ k: 'q', text: entry.q }], choices: order.map((i) => entry.a[i]), answer: order.indexOf(0) };
}

export function choiceKind({ id, bank, icon, name }) {
  return {
    id,
    enabled: true,
    novel: false,
    fed: 'note',
    icon,
    name,
    gen(rand, difficulty) {
      const pool = bank.filter((t) => t.tier === difficulty);
      return choiceStep(id, pool[Math.floor(rand() * pool.length)], rand);
    },
    answer: (step) => step.answer,
    solutions: (step, skip = -1) => (skip === 0 ? step.choices.map((_, i) => i) : [step.answer]),
    isAnswer: (step, index) => index === step.answer,
    stmtCount: (step) => step.stmts.length,
    render: (s) => s.text,
  };
}
