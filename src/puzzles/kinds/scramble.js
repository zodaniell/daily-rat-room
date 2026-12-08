import { shuffle } from '../../core/seed.js';
import { SCRAMBLE_BANK } from '../scramble-bank.js';

export const scramble = {
  id: 'scramble',
  enabled: true,
  novel: false,
  fed: 'self',
  icon: '🔤',
  name: 'word lock',
  gen(rand, difficulty) {
    const pool = SCRAMBLE_BANK.filter((w) => w.tier === difficulty);
    const entry = pool[Math.floor(rand() * pool.length)];
    let letters = entry.word.split('');
    for (let tries = 0; tries < 20 && letters.join('') === entry.word; tries++) letters = shuffle(entry.word.split(''), rand);
    if (letters.join('') === entry.word) return null;
    return { kind: 'scramble', tier: difficulty, word: entry.word, hint: entry.hint, letters, stmts: [] };
  },
  answer: (step) => step.word,
  solutions: (step) => [step.word],
  isAnswer: (step, text) => text === step.word,
  stmtCount: () => 0,
  render: () => '',
};
