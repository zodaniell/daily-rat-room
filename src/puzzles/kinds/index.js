import { deduce } from './deduce.js';
import { key } from './key.js';
import { math } from './math.js';
import { trivia } from './trivia.js';
import { oddone } from './oddone.js';
import { scramble } from './scramble.js';
import { pipes } from './pipes.js';

export const KINDS = {
  deduce,
  math,
  key,
  trivia,
  oddone,
  scramble,
  pipes,
};

export const enabledKinds = (only) => Object.keys(KINDS).filter((id) => KINDS[id].enabled && (!only || only.includes(id)));

export function kindName(kind, theme) {
  const words = theme?.words ?? {};
  return words[`${kind}Name`] ?? KINDS[kind].name;
}
