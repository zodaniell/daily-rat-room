export const SLOTS = ['clue1', 'clue2', 'clue3', 'hideA', 'hideB', 'hideC', 'note', 'board', 'door', 'ratStart'];

export const MUSIC_KEYS = ['bpm', 'spb', 'root', 'reg', 'third', 'swing', 'scale', 'prog', 'bass', 'lead', 'density', 'kick', 'hat', 'arp', 'pad'];

export function placeSlot(group, slot) {
  group.position.set(slot.position[0], slot.position[1], slot.position[2]);
  group.rotation.y = slot.rotation ?? 0;
  return group;
}

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export function validateTheme(theme, key = 'theme') {
  const errors = [];
  const err = (m) => errors.push(`${key}: ${m}`);
  if (!theme || typeof theme !== 'object') return [`${key}: not an object`];
  if (typeof theme.build !== 'function') err('build must be a function');
  const layout = theme.layout;
  if (!layout || typeof layout !== 'object') {
    err('layout missing');
  } else {
    for (const slot of SLOTS) {
      const s = layout[slot];
      if (!s) {
        err(`layout.${slot} missing`);
        continue;
      }
      if (!Array.isArray(s.position) || s.position.length !== 3 || !s.position.every(isNum)) err(`layout.${slot}.position must be [x, y, z] numbers`);
      if (s.rotation !== undefined && !isNum(s.rotation)) err(`layout.${slot}.rotation must be a number`);
    }
    for (const slot of Object.keys(layout)) if (!SLOTS.includes(slot)) err(`layout.${slot} is not a known slot`);
  }
  const m = theme.music;
  if (!m || typeof m !== 'object') {
    err('music missing');
  } else {
    for (const k of MUSIC_KEYS) if (m[k] === undefined) err(`music.${k} missing`);
    if (!isNum(m.bpm) || m.bpm <= 0) err('music.bpm must be positive');
    if (!isNum(m.spb) || m.spb <= 0) err('music.spb must be positive');
    if (!Array.isArray(m.scale) || !m.scale.length) err('music.scale must be a non-empty array');
    if (!Array.isArray(m.prog) || !m.prog.length || !m.prog.every((c) => Array.isArray(c) && c.length === 3)) err('music.prog must be chords of 3 notes');
    if (!m.lead || typeof m.lead.type !== 'string') err('music.lead.type missing');
  }
  return errors;
}
