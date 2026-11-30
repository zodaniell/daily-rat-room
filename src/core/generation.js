import { xmur3, mulberry32, shuffle } from './seed.js';
import { THEMES, THEME_KEYS } from '../themes/data.js';
import { themeForDate } from '../themes/pick.js';

export const CLUE_IDS = ['clue1', 'clue2', 'clue3'];
export const HIDE_IDS = ['hideA', 'hideB', 'hideC'];

export const STEP_META = {
  code: { icon: '🔢', name: 'code lock' },
  pattern: { icon: '🎵', name: 'lantern lock' },
  item: { icon: '🔑', name: 'key lock' },
};


export function isSolvable(room) {
  if (!THEMES[room.theme]) return false;
  const theme = THEMES[room.theme];
  if (room.order.length !== 3 || new Set(room.order).size !== 3) return false;
  if (!room.order.every((s) => STEP_META[s])) return false;
  if (room.code.length !== 3 || !room.code.every((d) => Number.isInteger(d) && d >= 0 && d <= 9)) return false;
  const positions = new Set();
  for (const id of CLUE_IDS) {
    const c = room.clues[id];
    if (!c || room.code[c.position] !== c.digit) return false;
    positions.add(c.position);
  }
  if (positions.size !== 3) return false;
  if (room.pattern.length < 4 || !room.pattern.every((s) => Number.isInteger(s) && s >= 0 && s <= 3)) return false;
  if (new Set(room.pattern).size < 3) return false;
  if (!HIDE_IDS.includes(room.hide) || !theme.hides[room.hide]) return false;
  return true;
}

export function generateRoom(key, difficulty, readyIds = THEME_KEYS) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const rand = mulberry32(xmur3(`${key}#${attempt}`)());
    rand();
    const theme = themeForDate(key, readyIds);
    const order = shuffle(['code', 'pattern', 'item'], rand);
    const code = [0, 1, 2].map(() => Math.floor(rand() * 10));
    const clues = {};
    shuffle(CLUE_IDS.slice(), rand).forEach((id, pos) => {
      clues[id] = { position: pos, digit: code[pos] };
    });
    const len = [4, 4, 5][difficulty];
    const pattern = [];
    while (pattern.length < len) {
      const s = Math.floor(rand() * 4);
      const n = pattern.length;
      if (n >= 2 && pattern[n - 1] === s && pattern[n - 2] === s) continue;
      pattern.push(s);
    }
    const hide = HIDE_IDS[Math.floor(rand() * 3)];
    const room = { theme, difficulty, order, code, clues, pattern, hide };
    if (isSolvable(room)) return room;
  }
  throw new Error('Could not generate a solvable room');
}
