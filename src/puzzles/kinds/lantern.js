const LEN = [4, 4, 5];

export const lantern = {
  id: 'lantern',
  enabled: true,
  novel: false,
  fed: 'board',
  icon: '🎵',
  name: 'lantern lock',
  gen(rand, difficulty) {
    const seq = [];
    while (seq.length < LEN[difficulty]) {
      const s = Math.floor(rand() * 4);
      const n = seq.length;
      if (n >= 2 && seq[n - 1] === s && seq[n - 2] === s) continue;
      seq.push(s);
    }
    if (new Set(seq).size < 3) return null;
    return { kind: 'lantern', tier: difficulty, seq };
  },
  answer: (step) => step.seq,
  solutions: (step) => [step.seq],
  isAnswer: (step, input) => input.length === step.seq.length && input.every((v, i) => v === step.seq[i]),
  stmtCount: () => 0,
  render: () => '',
};
