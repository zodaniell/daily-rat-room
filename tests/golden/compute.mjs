import { pad2 } from '../../src/core/seed.js';

export const MELODY_THEMES = ['kitchen', 'lab', 'pantry', 'pirate'];

const keyOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export function computeRooms(api, count = 400) {
  const rooms = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(2026, 0, 1 + i);
    const date = keyOf(d);
    const difficulty = api.difficultyFor(d.getDay());
    const r = api.generateRoom(date, difficulty);
    const { theme, order, code, clues, pattern, hide } = r;
    rooms.push({ date, difficulty, room: { theme, order, code, clues, pattern, hide, difficulty: r.difficulty } });
  }
  return rooms;
}

export function computeMelodies(api) {
  const out = {};
  for (const theme of MELODY_THEMES) {
    out[theme] = {};
    for (let day = 1; day <= 20; day++) {
      const date = `2026-03-${pad2(day)}`;
      out[theme][date] = api.buildMelody(api.MUSIC[theme], api.mulberry32(api.xmur3(`${date}#music`)()));
    }
  }
  return out;
}
