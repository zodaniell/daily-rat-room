export const HIDE_IDS = ['hideA', 'hideB', 'hideC'];

export const key = {
  id: 'key',
  enabled: true,
  novel: false,
  fed: 'note',
  icon: '🔑',
  name: 'key lock',
  gen(rand) {
    const hide = HIDE_IDS[Math.floor(rand() * 3)];
    return { kind: 'key', hide, stmts: [{ k: 'hint', spot: hide }] };
  },
  answer: (step) => step.hide,
  solutions: (step, skip = -1) => HIDE_IDS.filter((id) => step.stmts.every((s, i) => i === skip || s.spot === id)),
  isAnswer: (step, spot) => spot === step.hide,
  stmtCount: (step) => step.stmts.length,
  render: (s, step, theme) => theme.hides[s.spot].hint,
};
