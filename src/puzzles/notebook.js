import { KINDS, kindName } from './kinds/index.js';
import { renderStatement } from './statements.js';
import { CLUE_IDS } from '../core/generation.js';

export const LOCK_COLORS = ['#ffd166', '#6ee7b7', '#a5b4fc'];

const themeOf = (theme) => theme ?? {};

export function notebookRows(room, st, theme) {
  const t = themeOf(theme);
  const rows = [];
  room.steps.forEach((step, i) => {
    const kind = KINDS[step.kind];
    const base = {
      step: i,
      kind: step.kind,
      icon: kind.icon,
      name: kindName(step.kind, t),
      color: LOCK_COLORS[i % LOCK_COLORS.length],
      current: i === st.step,
      done: i < st.step,
    };
    if (kind.fed === 'clue') {
      const found = st.notes?.[i] ?? [];
      const slots = step.stmts.map((_, j) => ({ found: found.includes(j), text: found.includes(j) ? renderStatement(step, j, t) : '?' }));
      rows.push({ ...base, slots });
    } else if (kind.fed === 'note') {
      const slots = step.stmts.map((_, j) => ({ found: !!st.noteSeen, text: st.noteSeen ? renderStatement(step, j, t) : '?' }));
      rows.push({ ...base, slots });
    } else if (kind.fed === 'board') {
      rows.push({ ...base, slots: [{ found: !!st.boardSeen, text: st.boardSeen ? t.words?.boardLabel ?? 'Watched the board' : '?' }] });
    }
  });
  return rows;
}

export function nextTarget(room, st) {
  const idx = st.step;
  const step = room.steps[idx];
  if (!step) return 'door';
  const fed = KINDS[step.kind].fed;
  if (fed === 'clue') {
    return CLUE_IDS.find((id) => !st.found.has(id) && room.clueMap[id].some((e) => e.step === idx)) ?? 'door';
  }
  if (fed === 'board') return st.boardSeen ? 'door' : 'board';
  if (fed === 'note') {
    if (st.hasKey) return 'door';
    return st.noteSeen ? step.hide : 'note';
  }
  return 'door';
}
