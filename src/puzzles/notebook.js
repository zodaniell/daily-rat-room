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
  if (fed === 'note') {
    if (step.kind !== 'key') return st.noteSeen ? 'door' : 'note';
    if (st.hasKey) return 'door';
    return st.noteSeen ? step.hide : 'note';
  }
  return 'door';
}

export function knownDigits(step, found = []) {
  const digits = [null, null, null];
  found.forEach((j) => {
    const s = step.stmts[j];
    if (s?.k === 'eq') digits[s.p] = s.v;
  });
  return digits;
}

export function nextLine(room, st) {
  const step = room.steps[st.step];
  if (!step) return 'You are out!';
  const target = nextTarget(room, st);
  if (target === 'door') return 'Next: tap the door';
  if (target === 'note') return 'Next: tap the note';
  if (KINDS[step.kind].fed !== 'clue') return 'Next: find the key';
  const total = step.stmts.length;
  const got = (st.notes?.[st.step] ?? []).length;
  const what = step.kind === 'deduce' ? 'digits' : 'clues';
  return `Next: find the ${total} ${what} (${got}/${total})`;
}
