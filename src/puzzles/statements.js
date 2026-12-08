import { KINDS } from './kinds/index.js';
import { THEMES } from '../themes/data.js';

const themeOf = (theme) => (typeof theme === 'string' ? THEMES[theme] : theme);

export function renderStatement(step, i, theme) {
  const t = themeOf(theme);
  return KINDS[step.kind].render(step.stmts[i], step, t);
}

export function propLines(room, id, theme) {
  const entries = room.clueMap[id] ?? [];
  const multi = new Set(entries.map((e) => e.step)).size > 1;
  return entries.map((e) => {
    const step = room.steps[e.step];
    const text = renderStatement(step, e.stmt, theme);
    return multi ? `${KINDS[step.kind].icon} ${text}` : text;
  });
}

export function propText(room, id, theme) {
  const t = themeOf(theme);
  const lines = propLines(room, id, t);
  if (!lines.length) return `The ${t.clues[id].label} has nothing useful on it today.`;
  return t.clues[id].frame(lines.join('\n'));
}

export function noteText(room, step, theme) {
  const t = themeOf(theme);
  const lines = step.stmts.map((_, i) => renderStatement(step, i, t));
  const head = t.words?.note ?? 'A crumpled note';
  if (step.stmts[0]?.k === 'hint') return `${head}: "${lines.join(' ')}"`;
  return `${head}:\n${lines.join('\n')}`;
}
