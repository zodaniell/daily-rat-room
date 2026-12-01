import { shuffle } from '../../core/seed.js';

export const HIDE_IDS = ['hideA', 'hideB', 'hideC'];
export const HIDE_ATTRS = ['texture', 'height', 'shape', 'sheen'];
export const POLE_CHARS = ['SH', 'DU', 'RB', 'NY'];
export const KEY_STMT_MAX = 60;

const IS = [
  ['is soft', 'is hard'],
  ['sits low', 'sits high'],
  ['is round', 'is boxy'],
  ['is dull', 'is shiny'],
];
const ISNT = [
  ['is not soft', 'is not hard'],
  ['does not sit low', 'does not sit high'],
  ['is not round', 'is not boxy'],
  ['is not dull', 'is not shiny'],
];

export const poleOf = (tags, attr) => POLE_CHARS[attr].indexOf(tags[attr]);

const litHolds = (l, tags) => (poleOf(tags, l.attr) === l.val) !== !!l.not;
const clauseOf = (l) => (l.not ? ISNT : IS)[l.attr][l.val];

export function holds(s, tags) {
  if (s.k === 'or') return litHolds(s.a, tags) || litHolds(s.b, tags);
  return litHolds({ attr: s.attr, val: s.val, not: s.k === 'isnt' }, tags);
}

function sentence(s) {
  if (s.k === 'or') return `it ${clauseOf(s.a)} and/or ${clauseOf(s.b)}`;
  return `it ${clauseOf({ attr: s.attr, val: s.val, not: s.k === 'isnt' })}`;
}

function candidates(tags) {
  const lits = [];
  for (let attr = 0; attr < 4; attr++) for (let val = 0; val < 2; val++) for (const not of [false, true]) lits.push({ attr, val, not });
  const singles = lits.map((l) => ({ k: l.not ? 'isnt' : 'is', attr: l.attr, val: l.val })).filter((s) => holds(s, tags));
  const ors = [];
  for (let i = 0; i < lits.length; i++) {
    for (let j = i + 1; j < lits.length; j++) {
      if (lits[i].attr === lits[j].attr) continue;
      ors.push({ k: 'or', a: lits[i], b: lits[j] });
    }
  }
  return { singles, ors };
}

const spotsFor = (stmts, tagsOf, skip = -1) => HIDE_IDS.filter((id) => stmts.every((s, i) => i === skip || holds(s, tagsOf[id])));

const renderWith = (s, theme) => {
  if (s.k === 'hint' || s.k === 'riddle') return theme.hides[s.spot][s.k];
  const voice = theme.keyVoice ?? '{s}.';
  const text = voice.replace('{s}', sentence(s));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function pickPair(rand, theme, tagsOf, target, tier) {
  const { singles, ors } = candidates(tagsOf[target]);
  const fit = (s) => renderWith(s, theme).length <= KEY_STMT_MAX;
  const ok = (pair) => spotsFor(pair, tagsOf).length === 1 && spotsFor(pair, tagsOf, 0).length > 1 && spotsFor(pair, tagsOf, 1).length > 1;
  const pools = tier === 1 ? [singles.filter(fit), singles.concat(ors).filter(fit)] : [ors.filter(fit)];
  for (const pool of pools) {
    const order = shuffle(pool.slice(), rand);
    const firsts = order.slice(0, 40);
    for (const a of firsts) {
      for (const b of order) {
        if (a === b) continue;
        if (tier === 2 && a.k !== 'or' && b.k !== 'or') continue;
        if (ok([a, b])) return [a, b];
      }
    }
  }
  return null;
}

export const key = {
  id: 'key',
  enabled: true,
  novel: false,
  fed: 'note',
  icon: '🔑',
  name: 'key lock',
  gen(rand, difficulty, theme) {
    const hide = HIDE_IDS[Math.floor(rand() * 3)];
    const tagsOf = theme?.hideTags;
    if (difficulty > 0 && tagsOf) {
      for (let tier = difficulty; tier >= 1; tier--) {
        const pair = pickPair(rand, theme, tagsOf, hide, tier);
        if (pair) return { kind: 'key', tier, hide, tags: { ...tagsOf }, stmts: pair };
      }
    }
    return { kind: 'key', tier: 0, hide, stmts: [{ k: 'hint', spot: hide }] };
  },
  answer: (step) => step.hide,
  solutions: (step, skip = -1) => {
    if (step.stmts[0]?.k === 'hint') return HIDE_IDS.filter((id) => step.stmts.every((s, i) => i === skip || s.spot === id));
    return spotsFor(step.stmts, step.tags, skip);
  },
  isAnswer: (step, spot) => spot === step.hide,
  stmtCount: (step) => step.stmts.length,
  render: (s, step, theme) => renderWith(s, theme),
};
