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
  if (typeof theme.ready !== 'boolean') err('ready must be a boolean');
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
  const vec3 = (v) => Array.isArray(v) && v.length === 3 && v.every(isNum);
  const cam = theme.camera;
  if (!cam || typeof cam !== 'object') {
    err('camera missing');
  } else {
    for (const name of ['landscape', 'portrait']) {
      const p = cam[name];
      if (!p || typeof p !== 'object') {
        err(`camera.${name} missing`);
        continue;
      }
      if (!vec3(p.position)) err(`camera.${name}.position must be [x, y, z] numbers`);
      if (!vec3(p.target)) err(`camera.${name}.target must be [x, y, z] numbers`);
      if (!isNum(p.fov) || p.fov <= 0 || p.fov >= 180) err(`camera.${name}.fov must be between 0 and 180`);
    }
    const f = cam.fit;
    if (!f || !isNum(f.ref) || f.ref <= 0 || !isNum(f.min) || !isNum(f.max) || f.min <= 0 || f.max < f.min) err('camera.fit needs ref > 0 and 0 < min <= max');
    const o = cam.orbit;
    if (!o || !isNum(o.azLimit) || o.azLimit < 0 || !isNum(o.dragSpeed) || o.dragSpeed <= 0 || !isNum(o.sway) || o.sway < 0) err('camera.orbit needs azLimit, dragSpeed and sway numbers');
  }
  const lt = theme.lighting;
  if (!lt || typeof lt !== 'object') {
    err('lighting missing');
  } else {
    if (!isNum(lt.background)) err('lighting.background must be a colour number');
    if (!Array.isArray(lt.hemi) || lt.hemi.length !== 3 || !lt.hemi.every(isNum)) err('lighting.hemi must be [sky, ground, intensity] numbers');
    const k = lt.key;
    if (!k || !isNum(k.color) || !isNum(k.intensity) || !vec3(k.position)) err('lighting.key needs color, intensity and position [x, y, z]');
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

export function validateHideTags(theme, key = 'theme') {
  const errors = [];
  const tags = theme?.hideTags;
  const ids = ['hideA', 'hideB', 'hideC'];
  const chars = ['SH', 'DU', 'RB', 'NY'];
  if (!tags || typeof tags !== 'object') return [`${key}: hideTags missing`];
  for (const id of ids) {
    const t = tags[id];
    if (typeof t !== 'string' || t.length !== 4 || ![...t].every((c, i) => chars[i].includes(c))) errors.push(`${key}: hideTags.${id} must be 4 letters (texture S/H, height D/U, shape R/B, sheen N/Y)`);
  }
  if (errors.length) return errors;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const diff = [...tags[ids[i]]].filter((c, k) => c !== tags[ids[j]][k]).length;
      if (diff < 2) errors.push(`${key}: ${ids[i]} and ${ids[j]} differ in only ${diff} tag(s)`);
    }
  }
  if (typeof theme.keyVoice !== 'string' || !theme.keyVoice.includes('{s}')) errors.push(`${key}: keyVoice must contain {s}`);
  for (const k of ['deduce', 'dial', 'wire', 'sort', 'switch', 'lantern', 'key']) {
    const w = theme.puzzle?.weights?.[k];
    if (!Number.isInteger(w) || w < 0 || w > 4) errors.push(`${key}: puzzle.weights.${k} must be an integer 0-4`);
  }
  return errors;
}
