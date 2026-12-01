import { deduce } from './deduce.js';
import { lantern } from './lantern.js';
import { key } from './key.js';

const pending = (id, fed, icon, name) => ({
  id,
  enabled: false,
  novel: true,
  fed,
  icon,
  name,
  stmtCount: () => 0,
  render: () => '',
});

export const KINDS = {
  deduce,
  dial: pending('dial', 'clue', '🎛️', 'dial lock'),
  wire: pending('wire', 'clue', '🔌', 'wire lock'),
  sort: pending('sort', 'clue', '🔀', 'order lock'),
  switch: pending('switch', 'self', '💡', 'switch lock'),
  lantern,
  key,
};

export const enabledKinds = (only) => Object.keys(KINDS).filter((id) => KINDS[id].enabled && (!only || only.includes(id)));

export function kindName(kind, theme) {
  const words = theme?.words ?? {};
  return words[`${kind}Name`] ?? (kind === 'lantern' ? words.patternName : undefined) ?? KINDS[kind].name;
}
