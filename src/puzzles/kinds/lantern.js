const LEN = [4, 4, 5];
const REVERSE_LEN = 4;

const answerOf = (step) => (step.reverse ? step.seq.slice().reverse() : step.seq);

export const lantern = {
  id: 'lantern',
  enabled: true,
  novel: false,
  fed: 'board',
  icon: '🎵',
  name: 'lantern lock',
  gen(rand, difficulty) {
    const reverse = difficulty === 2 && rand() < 0.5;
    const len = reverse ? REVERSE_LEN : LEN[difficulty];
    const seq = [];
    while (seq.length < len) {
      const s = Math.floor(rand() * 4);
      const n = seq.length;
      if (n >= 2 && seq[n - 1] === s && seq[n - 2] === s) continue;
      seq.push(s);
    }
    if (new Set(seq).size < 3) return null;
    return { kind: 'lantern', tier: difficulty, seq, reverse };
  },
  answer: answerOf,
  solutions: (step) => [answerOf(step)],
  isAnswer: (step, input) => {
    const ans = answerOf(step);
    return input.length === ans.length && input.every((v, i) => v === ans[i]);
  },
  stmtCount: () => 0,
  render: () => '',
};
