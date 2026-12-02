import { deduce } from './deduce.js';
import { lantern } from './lantern.js';
import { key } from './key.js';
import { dial } from './dial.js';
import { wire } from './wire.js';
import { sort } from './sort.js';
import { math } from './math.js';
import { switchKind } from './switch.js';

export const KINDS = {
  deduce,
  dial,
  wire,
  sort,
  math,
  switch: switchKind,
  lantern,
  key,
};

export const enabledKinds = (only) => Object.keys(KINDS).filter((id) => KINDS[id].enabled && (!only || only.includes(id)));

export function kindName(kind, theme) {
  const words = theme?.words ?? {};
  return words[`${kind}Name`] ?? (kind === 'lantern' ? words.patternName : undefined) ?? KINDS[kind].name;
}
