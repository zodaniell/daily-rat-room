import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORD = ['first', 'second', 'third'];
const ORD_SHORT = ['1st', '2nd', '3rd'];
const HINT_PENALTY = 30;

/* ---------- date, seed, PRNG ---------- */

const pad2 = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
function parseKey(k) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return dateKey(d) === k ? d : null;
}

const override = parseKey(new URLSearchParams(location.search).get('date'));
const today = override || new Date();
const todayKey = dateKey(today);
const yesterdayKey = dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1));
const LAUNCH = new Date(2026, 0, 1);
const roomNumber =
  Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - LAUNCH) / 86400000) + 1;
const weekday = today.getDay();
const difficultyFor = (day) => (day === 1 || day === 2 ? 0 : day === 3 || day === 4 ? 1 : 2);

function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ---------- themes ---------- */

const CLUE_IDS = ['clue1', 'clue2', 'clue3'];
const HIDE_IDS = ['hideA', 'hideB', 'hideC'];

const STEP_META = {
  code: { icon: '🔢', name: 'code lock' },
  pattern: { icon: '🎵', name: 'lantern lock' },
  item: { icon: '🔑', name: 'key lock' },
};
const PATTERN_COLORS = [0xff6b6b, 0x6bb6ff, 0x6be08a, 0xffd75e];
const PATTERN_CSS = ['#ff6b6b', '#6bb6ff', '#6be08a', '#ffd75e'];
const PATTERN_GLYPHS = ['●', '■', '▲', '★'];
const LANTERN_IDLE = 0.32;

const rugHide = {
  label: 'rug',
  plain: 'A very cozy rug. Perfect for a rat nap.',
  found: 'You found a tiny key under the rug!',
  hint: 'Psst: the key is under the rug.',
  riddle: 'I like to sleep under soft things.',
};

const THEMES = {
  kitchen: {
    name: 'Cozy Kitchen',
    bg: 0x2b2640,
    back: 0xcdb8e8,
    left: 0xb7d3f2,
    floorA: '#f7e3d4',
    floorB: '#f2c9c0',
    slab: 0x5b4b7a,
    trim: 0xf6eefc,
    rug: [0xf59fb7, 0xffc9d8],
    table: 0xd9a066,
    tableLeg: 0xb37d49,
    counter: 0xf4d6e0,
    counterTop: 0xd9a066,
    frame: 0x7a5a45,
    hemi: [0xfff1e0, 0x4a4068, 1.0],
    key: [0xffe2b8, 2.0],
    door: [0xc98f5a, 0xb27a46],
    emoji: '🧀',
    moon: 'A big round moon. Freedom is out there somewhere.',
    flavor: 'The kitchen is quiet. Too quiet.',
    clues: {
      clue1: { label: 'fridge', text: (w, n, d) => `A sticky note on the fridge says: "The ${w} digit is ${d}."` },
      clue2: { label: 'cheese wheel', text: (w, n, d) => `Tiny teeth marks in the cheese spell out: "${w} digit = ${d}".` },
      clue3: { label: 'poster', text: (w, n, d) => `Scribbled behind the poster: "Number ${n} is ${d}. Shh."` },
    },
    hides: {
      hideA: {
        label: 'soup pot',
        plain: 'Smells like soup. You are a rat. You are thinking about soup.',
        found: 'You found a tiny key in the soup pot!',
        hint: 'Psst: the key is in the soup pot.',
        riddle: 'I swim where the soup lives.',
      },
      hideB: rugHide,
      hideC: {
        label: 'flour sack',
        plain: 'A fluffy flour sack. Achoo!',
        found: 'You found a tiny key in the flour sack!',
        hint: 'Psst: the key is in the flour sack by the door.',
        riddle: 'Powdery and plump, I sit by the door.',
      },
    },
  },
  lab: {
    name: 'Mad Scientist Lab',
    bg: 0x1d2b38,
    back: 0xbfe3e0,
    left: 0xd3e3f3,
    floorA: '#e8f1f2',
    floorB: '#c4dadd',
    slab: 0x3f5560,
    trim: 0xf2fbfb,
    rug: [0x7fd0c2, 0xa9e6dc],
    table: 0xcfd8dc,
    tableLeg: 0x90a4ae,
    counter: 0xdfe9ee,
    counterTop: 0x90a4ae,
    frame: 0x6b5a45,
    hemi: [0xeaffff, 0x3d5a6a, 1.05],
    key: [0xdff6ff, 1.9],
    door: [0xe3ecf2, 0xc3d3de],
    emoji: '🧪',
    moon: 'The moon looks like a giant wheel of cheese. Science!',
    flavor: 'Something in here hums. Probably fine.',
    clues: {
      clue1: { label: 'lab computer', text: (w, n, d) => `The lab computer blinks: "Digit ${n}: ${d}."` },
      clue2: { label: 'beakers', text: (w, n, d) => `A beaker label reads: "${w} digit - ${d}".` },
      clue3: { label: 'chalkboard', text: (w, n, d) => `Chalked on the board: "${n}) ${d}".` },
    },
    hides: {
      hideA: {
        label: 'bubbling flask',
        plain: 'It bubbles. It glows. It is probably fine.',
        found: 'You found a tiny key in the bubbling flask!',
        hint: 'Psst: the key is in the bubbling flask.',
        riddle: 'I bubble and glow, and something sinks in me.',
      },
      hideB: rugHide,
      hideC: {
        label: 'rat cage',
        plain: 'An empty cage. The rats are on a coffee break.',
        found: 'You found a tiny key in the rat cage!',
        hint: 'Psst: the key is in the cage by the door.',
        riddle: 'Bars on all sides, a home for lab rats, by the door.',
      },
    },
  },
  pantry: {
    name: 'Haunted Pantry',
    bg: 0x1c1630,
    back: 0x8b6bb8,
    left: 0x6a5a9a,
    floorA: '#7a68a0',
    floorB: '#625088',
    slab: 0x2c2144,
    trim: 0xd9c9f0,
    rug: [0xff9f43, 0xffc78a],
    table: 0x7a5646,
    tableLeg: 0x5a3e32,
    counter: 0x5a4a7a,
    counterTop: 0x7a5646,
    frame: 0xd9b04a,
    hemi: [0xd9c8ff, 0x2a1f4a, 0.95],
    key: [0xffb36b, 1.6],
    door: [0xb9783f, 0x9a5f2e],
    emoji: '🎃',
    moon: 'A pale moon. Something waves back from the glass.',
    flavor: 'The pantry creaks. Spooky, but cute.',
    clues: {
      clue1: { label: 'tall shelf', text: (w, n, d) => `A jar label on the shelf says: "The ${w} digit is ${d}."` },
      clue2: { label: 'ghost jar', text: (w, n, d) => `The candle flickers and spells: "${w} = ${d}".` },
      clue3: { label: 'portrait', text: (w, n, d) => `The portrait whispers: "Number ${n} is ${d}..."` },
    },
    hides: {
      hideA: {
        label: 'cauldron',
        plain: 'Something green is bubbling. It smells like regret.',
        found: 'You found a tiny key in the cauldron!',
        hint: 'Psst: the key is in the cauldron.',
        riddle: 'Stirred by a witch, I hold a green brew.',
      },
      hideB: rugHide,
      hideC: {
        label: 'pumpkin',
        plain: 'A grinning pumpkin. It grins back.',
        found: 'You found a tiny key in the pumpkin!',
        hint: 'Psst: the key is in the pumpkin by the door.',
        riddle: 'Orange and grinning, I sit by the door.',
      },
    },
  },
  pirate: {
    name: 'Pirate Ship Cabin',
    bg: 0x14223a,
    back: 0xa57a55,
    left: 0x8d6445,
    floorA: '#c19564',
    floorB: '#a97f50',
    slab: 0x4a3524,
    trim: 0x5d3f27,
    rug: [0x3a7ca5, 0x6fb1d6],
    table: 0x8b5e3c,
    tableLeg: 0x5d3f27,
    counter: 0x7a5233,
    counterTop: 0x9a6b3f,
    frame: 0x5d3f27,
    hemi: [0xfff0d6, 0x3a3050, 0.95],
    key: [0xffd9a0, 1.9],
    door: [0x3f7d8c, 0x2f6472],
    emoji: '🏴‍☠️',
    moon: 'Moonlight on the waves. The sea wants you home by dawn.',
    flavor: 'The cabin sways. Yo ho ho, little rat.',
    clues: {
      clue1: { label: 'barrels', text: (w, n, d) => `Carved into a barrel: "${w} digit: ${d}".` },
      clue2: { label: 'treasure chest', text: (w, n, d) => `Scratched on the chest: "Digit ${n} is ${d}".` },
      clue3: { label: 'treasure map', text: (w, n, d) => `In the map margin: "X marks digit ${n}: ${d}".` },
    },
    hides: {
      hideA: {
        label: 'rum bottle',
        plain: 'Empty. Rats do not drink rum. Probably.',
        found: 'You found a tiny key in the bottle!',
        hint: 'Psst: the key is in the bottle.',
        riddle: 'A message in a bottle? No, a key in one.',
      },
      hideB: rugHide,
      hideC: {
        label: 'crates',
        plain: 'Just crates. Crates are for crates.',
        found: 'You found a tiny key in the crates!',
        hint: 'Psst: the key is in the crates by the door.',
        riddle: 'Wooden and stacked, I sit by the door.',
      },
    },
  },
};
const THEME_KEYS = Object.keys(THEMES);

/* ---------- room generation ---------- */

function isSolvable(room) {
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

function generateRoom(key, difficulty) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const rand = mulberry32(xmur3(`${key}#${attempt}`)());
    const theme = THEME_KEYS[Math.floor(rand() * THEME_KEYS.length)];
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

const room = generateRoom(todayKey, difficultyFor(weekday));
const THEME = THEMES[room.theme];

/* ---------- storage ---------- */

const memStore = {};
const storage = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return memStore[k] ?? null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      memStore[k] = v;
    }
  },
};
const STATS_KEY = override ? 'drr-stats-test' : 'drr-stats';
const blankStats = () => ({ days: {}, best: null, streak: 0, longest: 0, total: 0, lastDate: null });
function loadStats() {
  try {
    const s = JSON.parse(storage.get(STATS_KEY));
    if (s && typeof s === 'object') return { ...blankStats(), ...s };
  } catch {}
  return blankStats();
}
const serverMode = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const syncRuns = serverMode && !override;
if (serverMode) $('loginScreen').hidden = false;
const stats = syncRuns ? blankStats() : loadStats();
const saveStats = () => {
  if (!syncRuns) storage.set(STATS_KEY, JSON.stringify(stats));
};

/* ---------- audio ---------- */

let ac = null;
let muted = storage.get('drr-muted') === '1';
function ensureAudio() {
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
  } catch {}
}
function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}
const sfx = {
  squeak() {
    tone(1100, 1750, 0.09, 'sine', 0.12);
    tone(1500, 2100, 0.07, 'sine', 0.08, 0.08);
  },
  click() {
    tone(520, 380, 0.05, 'square', 0.06);
  },
  buzz() {
    tone(150, 90, 0.3, 'sawtooth', 0.1);
  },
  chime() {
    [660, 880, 1320].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.14, i * 0.1));
  },
  pop() {
    tone(300, 900, 0.14, 'sine', 0.14);
  },
  note(i) {
    tone(lanternFreq(i), lanternFreq(i), 0.32, 'triangle', 0.15);
  },
  jingle() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.13, i * 0.11));
  },
};
function updateMuteIcon() {
  $('muteBtn').textContent = muted ? '🔇' : '🔊';
}

/* ---------- music ---------- */

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MUSIC_VOL = 0.6;

const MUSIC = {
  kitchen: {
    bpm: 112, spb: 16, root: 60, reg: 12, third: 4, swing: 0.2,
    scale: [0, 2, 4, 7, 9],
    prog: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]],
    bass: { 0: 'r', 6: 'f', 8: 'r', 12: 'f' },
    lead: { type: 'triangle', cut: 3400, attack: 0.008, len: 1.6, vol: 0.11 },
    density: 0.62, kick: [0, 8], hat: [2, 6, 10, 14], arp: [0, 3, 6, 9, 12], pad: 0.03,
  },
  lab: {
    bpm: 122, spb: 16, root: 57, reg: 12, third: 3, swing: 0,
    scale: [0, 3, 5, 7, 10],
    prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]],
    bass: { 0: 'r', 2: 'r', 4: 'r', 6: 'r', 8: 'r', 10: 'r', 12: 'r', 14: 'r' },
    lead: { type: 'square', cut: 1700, attack: 0.005, len: 1.2, vol: 0.06 },
    density: 0.7, kick: [0, 4, 8, 12], hat: [2, 6, 10, 14], arp: [0, 2, 4, 6, 8, 10, 12, 14], pad: 0.025,
  },
  pantry: {
    bpm: 84, spb: 16, root: 62, reg: 24, third: 3, swing: 0,
    scale: [0, 2, 3, 5, 7, 8, 11],
    prog: [[0, 3, 7], [-4, 0, 3], [5, 8, 12], [7, 11, 14]],
    bass: { 0: 'r', 8: 'f' },
    lead: { type: 'sine', cut: 5200, attack: 0.004, len: 3.2, vol: 0.12, partial: 2 },
    density: 0.5, kick: [], hat: [], arp: [0, 4, 8, 12], pad: 0.04,
  },
  pirate: {
    bpm: 128, spb: 12, root: 57, reg: 12, third: 3, swing: 0,
    scale: [0, 2, 3, 5, 7, 8, 10],
    prog: [[0, 3, 7], [-2, 2, 5], [0, 3, 7], [-5, -1, 2]],
    bass: { 0: 'r', 4: 'f', 8: 'f' },
    lead: { type: 'sawtooth', cut: 1500, attack: 0.03, len: 2.2, vol: 0.055 },
    density: 0.55, kick: [0], hat: [4, 8], arp: [0, 4, 8], pad: 0.03,
  },
};
const MUS = MUSIC[room.theme];
const lanternFreq = (i) => midiHz(MUS.root + 12 + [0, MUS.third, 7, 12][i]);

function buildMelody(cfg, rand) {
  const base = cfg.root + cfg.reg - 12;
  const pool = [];
  for (let o = 0; o < 3; o++) cfg.scale.forEach((n) => pool.push(base + 12 * o + n));
  const bars = cfg.prog.length * 2;
  const mel = new Array(bars * cfg.spb).fill(null);
  const pcs = (bar) => cfg.prog[bar % cfg.prog.length].map((c) => ((c % 12) + 12) % 12);
  const pc = (m) => (((m - cfg.root) % 12) + 12) % 12;
  const nearestChordTone = (idx, bar) => {
    const set = pcs(bar);
    for (let off = 0; off < pool.length; off++) {
      for (const dir of [1, -1]) {
        const j = idx + off * dir;
        if (j >= 0 && j < pool.length && set.includes(pc(pool[j]))) return j;
      }
    }
    return idx;
  };
  const steps = [-2, -1, -1, 0, 1, 1, 2];
  let idx = cfg.scale.length + 2;
  for (let bar = 0; bar < bars; bar++) {
    if (bar === 4 || bar === 5) {
      for (let s = 0; s < cfg.spb; s++) mel[bar * cfg.spb + s] = mel[(bar - 4) * cfg.spb + s];
      continue;
    }
    for (let s = 0; s < cfg.spb; s += 2) {
      const strong = s === 0 || s === cfg.spb / 2;
      if (s === 0) {
        idx = nearestChordTone(idx, bar);
        mel[bar * cfg.spb + s] = pool[idx];
      } else if (rand() < cfg.density) {
        idx = clamp(idx + steps[Math.floor(rand() * steps.length)], 0, pool.length - 1);
        if (strong) idx = nearestChordTone(idx, bar);
        mel[bar * cfg.spb + s] = pool[idx];
      }
    }
  }
  const lastBar = (bars - 1) * cfg.spb;
  for (let s = 0; s < cfg.spb; s++) mel[lastBar + s] = null;
  mel[lastBar] = cfg.root + cfg.reg;
  return mel;
}

const music = { bus: null, timer: 0, nextTime: 0, stepIdx: 0, level: 1, melody: null, noise: null, arpN: 0 };

function voice(type, freq, t, dur, { vol = 0.1, attack = 0.01, cut = 0, q = 0.7, detune = 0 } = {}) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.value = freq;
  if (detune) o.detune.value = detune;
  let node = o;
  if (cut) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cut;
    f.Q.value = q;
    o.connect(f);
    node = f;
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  node.connect(g).connect(music.bus);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
}
function hat(t, vol) {
  const src = ac.createBufferSource();
  src.buffer = music.noise;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7500;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(hp).connect(g).connect(music.bus);
  src.start(t, Math.random() * 0.3);
  src.stop(t + 0.07);
}
function kick(t, vol = 0.2) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.13);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(music.bus);
  o.start(t);
  o.stop(t + 0.2);
}

function playStep(i, t0) {
  const cfg = MUS;
  const total = cfg.prog.length * 2 * cfg.spb;
  const pos = i % total;
  const bar = Math.floor(pos / cfg.spb);
  const s = pos % cfg.spb;
  const chord = cfg.prog[bar % cfg.prog.length];
  const stepDur = 60 / cfg.bpm / 4;
  const t = t0 + (cfg.swing && s % 4 === 2 ? stepDur * cfg.swing : 0);
  const layer = state.step;

  if (s === 0) {
    chord.forEach((c, k) => {
      voice('sine', midiHz(cfg.root - 12 + c), t, stepDur * cfg.spb * 0.95, { vol: cfg.pad, attack: 0.35, cut: 900 });
      voice('triangle', midiHz(cfg.root - 12 + c), t, stepDur * cfg.spb * 0.95, { vol: cfg.pad * 0.6, attack: 0.45, cut: 700, detune: k * 4 - 4 });
    });
  }
  const b = cfg.bass[s];
  if (b !== undefined) {
    const n = b === 'r' ? chord[0] : chord[2];
    voice('triangle', midiHz(cfg.root - 24 + n), t, stepDur * 2.2, { vol: 0.16, attack: 0.01, cut: 600 });
  }
  const m = music.melody[pos];
  if (m !== null && m !== undefined) {
    const L = cfg.lead;
    voice(L.type, midiHz(m), t, stepDur * L.len, { vol: L.vol, attack: L.attack, cut: L.cut });
    if (L.partial) voice('sine', midiHz(m) * L.partial, t, stepDur * 1.2, { vol: L.vol * 0.35, attack: 0.003 });
  }
  if (layer >= 1 && cfg.arp.includes(s)) {
    const k = music.arpN++ % 3;
    voice('triangle', midiHz(cfg.root + 12 + chord[k] + (k === 2 ? 12 : 0)), t, stepDur * 1.1, { vol: 0.035, attack: 0.004, cut: 4200 });
  }
  if (cfg.kick.includes(s)) kick(t, layer >= 2 ? 0.24 : 0.18);
  if (cfg.hat.includes(s)) hat(t, 0.03);
  if (layer >= 2 && cfg.spb === 16 && s % 2 === 1 && cfg.hat.length) hat(t, 0.014);
}

function scheduleMusic() {
  if (!ac || muted || !music.bus || ac.state !== 'running') return;
  const cfg = MUS;
  const stepDur = 60 / cfg.bpm / 4;
  if (music.nextTime < ac.currentTime - 0.5) music.nextTime = ac.currentTime + 0.05;
  while (music.nextTime < ac.currentTime + 0.3) {
    playStep(music.stepIdx, music.nextTime);
    music.nextTime += stepDur;
    music.stepIdx++;
  }
}
function setMusicLevel(level) {
  music.level = level;
  if (music.bus && ac) music.bus.gain.setTargetAtTime(muted ? 0 : MUSIC_VOL * level, ac.currentTime, 0.12);
}
function startMusic() {
  if (!ac || music.bus) return;
  try {
    music.bus = ac.createGain();
    music.bus.gain.value = muted ? 0 : MUSIC_VOL * music.level;
    const comp = ac.createDynamicsCompressor();
    music.bus.connect(comp).connect(ac.destination);
    music.noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
    const data = music.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    music.melody = buildMelody(MUS, mulberry32(xmur3(`${todayKey}#music`)()));
    music.nextTime = ac.currentTime + 0.1;
    music.timer = setInterval(scheduleMusic, 40);
  } catch {}
}
function applyMute() {
  if (!music.bus || !ac) return;
  music.bus.gain.setTargetAtTime(muted ? 0 : MUSIC_VOL * music.level, ac.currentTime, 0.05);
  if (!muted) music.nextTime = ac.currentTime + 0.1;
}

/* ---------- renderer, scene, camera ---------- */

const canvas = $('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (err) {
  $('startScreen').hidden = true;
  $('noWebgl').hidden = false;
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.bg);
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `#${THEME.bg.toString(16).padStart(6, '0')}`);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
const orbit = { az: 0, cur: 0 };
const CAM_TARGET = new THREE.Vector3(0, 1.7, 0);
const CAM_BASE_ANGLE = Math.atan2(7, 9);
const CAM_BASE_RADIUS = Math.hypot(7, 9);
const CAM_HEIGHT = 5.8;
const camFocus = { pos: new THREE.Vector3(), t: 99 };
const lookTarget = new THREE.Vector3();
let camScale = 1;
let previewScene = null;
let previewCam = null;
let previewModel = null;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? 55 : 45;
  camera.updateProjectionMatrix();
  camScale = clamp(1.2 / aspect, 1, 2.1);
  layoutPreviewCamera();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

scene.add(new THREE.HemisphereLight(THEME.hemi[0], THEME.hemi[1], THEME.hemi[2]));
const keyLight = new THREE.DirectionalLight(THEME.key[0], THEME.key[1]);
keyLight.position.set(4, 9, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 7;
keyLight.shadow.camera.bottom = -7;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 25;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

/* ---------- builders ---------- */

const matCache = new Map();
function mat(color, opts = {}) {
  const k = `${color}|${JSON.stringify(opts)}`;
  if (!matCache.has(k)) {
    matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts }));
  }
  return matCache.get(k);
}
function mesh(geo, m, x = 0, y = 0, z = 0, parent = null) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  if (parent) parent.add(o);
  return o;
}
const rbox = (w, h, d, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
const sphere = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
function grp(x = 0, y = 0, z = 0, parent = scene) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function barrelGeo(r = 0.5, h = 1.1) {
  const pts = [
    [r * 0.78, 0],
    [r * 0.95, h * 0.25],
    [r, h * 0.5],
    [r * 0.95, h * 0.75],
    [r * 0.78, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function planeWithTexture(w, h, tex, parent, x, y, z) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

const interactables = new Map();
const pickMeshes = [];
const sparkleGeo = new THREE.OctahedronGeometry(0.13);
const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });

function register(id, root, { type, sparkleY = null }) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.userData.pickId = id;
      pickMeshes.push(o);
    }
  });
  let sparkle = null;
  if (sparkleY !== null) {
    sparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    sparkle.position.set(0, sparkleY, 0);
    sparkle.userData.baseY = sparkleY;
    root.add(sparkle);
  }
  const extra = { note: 'crumpled note', board: 'lantern board', door: 'door', window: 'window' };
  const label = THEME.clues[id]?.label ?? THEME.hides[id]?.label ?? extra[id] ?? id;
  interactables.set(id, { id, root, type, label, sparkle, sparkleY: sparkleY ?? 1, pop: -1, seen: false });
}

/* ---------- room ---------- */

const lightMats = [];
const lanterns = [];
let doorPivot = null;
const DOOR_POS = new THREE.Vector3(2.4, 0, -3.86);

function buildBase() {
  const floorTex = canvasTexture(256, 256, (x, w) => {
    const n = 8;
    const s = w / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        x.fillStyle = (i + j) % 2 ? THEME.floorA : THEME.floorB;
        x.fillRect(i * s, j * s, s, s);
      }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  mesh(rbox(8.6, 0.4, 8.6, 0.12), mat(THEME.slab), 0, -0.24, 0, scene);
  mesh(rbox(8.6, 4.6, 0.3, 0.1), mat(THEME.back), 0, 2.3, -4.15, scene);
  mesh(rbox(0.3, 4.6, 8.6, 0.1), mat(THEME.left), -4.15, 2.3, 0, scene);
  mesh(rbox(8.6, 0.25, 0.1, 0.04), mat(THEME.trim), 0, 0.13, -3.98, scene);
  mesh(rbox(0.1, 0.25, 8.6, 0.04), mat(THEME.trim), -3.98, 0.13, 0, scene);

  const exitBack = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 3.45), new THREE.MeshBasicMaterial({ color: 0x7a5a45 }));
  exitBack.position.set(DOOR_POS.x, 1.72, -3.995);
  scene.add(exitBack);
  const exitLight = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.2), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
  exitLight.position.set(DOOR_POS.x, 1.6, -3.985);
  scene.add(exitLight);

  const door = grp(DOOR_POS.x, 0, DOOR_POS.z);
  doorPivot = grp(-0.9, 0, 0, door);
  mesh(rbox(1.8, 3.2, 0.1, 0.06), mat(THEME.door[0]), 0.9, 1.6, 0, doorPivot);
  mesh(rbox(1.4, 0.9, 0.04, 0.05), mat(THEME.door[1]), 0.9, 2.3, 0.06, doorPivot);
  mesh(rbox(1.4, 1.3, 0.04, 0.05), mat(THEME.door[1]), 0.9, 0.95, 0.06, doorPivot);
  mesh(sphere(0.1), mat(0xffd75e, { metalness: 0.4, roughness: 0.4 }), 1.55, 1.5, 0.1, doorPivot);
  const lockPanel = grp(-1.55, 1.7, 0.02, door);
  mesh(rbox(0.62, 0.8, 0.12, 0.05), mat(0x6d6a85), 0, 0, 0, lockPanel);
  mesh(rbox(0.5, 0.2, 0.04, 0.03), mat(0x1c1830), 0, 0.15, 0.07, lockPanel);
  [-0.17, 0, 0.17].forEach((lx) => {
    const m = new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xff3b3b, emissiveIntensity: 0.9 });
    lightMats.push(m);
    mesh(sphere(0.07, 12, 10), m, lx, -0.12, 0.08, lockPanel);
  });
  register('door', door, { type: 'door', sparkleY: 3.8 });
  interactables.get('door').sparkle.position.x = -0.2;

  const table = grp(-2.5, 0, 0.4);
  mesh(rbox(1.9, 0.14, 1.9, 0.06), mat(THEME.table), 0, 1.1, 0, table);
  [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]].forEach(([lx, lz]) => {
    mesh(cyl(0.08, 0.08, 1.1, 10), mat(THEME.tableLeg), lx, 0.55, lz, table);
  });
  const counter = grp(-3.35, 0, 2.7);
  mesh(rbox(1.3, 1.1, 1.8, 0.08), mat(THEME.counter), 0, 0.55, 0, counter);
  mesh(rbox(1.36, 0.1, 1.86, 0.04), mat(THEME.counterTop), 0, 1.12, 0, counter);

  const win = grp(-3.95, 2.9, -0.8);
  mesh(rbox(0.12, 1.7, 1.7, 0.05), mat(THEME.trim), 0, 0, 0, win);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ color: 0x2f3a78 }));
  glass.rotation.y = Math.PI / 2;
  glass.position.x = 0.07;
  win.add(glass);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: 0xfff1b8 }));
  moon.rotation.y = Math.PI / 2;
  moon.position.set(0.08, 0.25, 0.2);
  win.add(moon);
  register('window', win, { type: 'flavor' });

  const rug = grp(0.4, 0, 1.3);
  mesh(cyl(1.7, 1.7, 0.05, 36), mat(THEME.rug[0]), 0, 0.025, 0, rug);
  mesh(cyl(1.2, 1.2, 0.06, 36), mat(THEME.rug[1]), 0, 0.03, 0, rug);
  register('hideB', rug, { type: 'hide', sparkleY: 0.9 });

  const noteTex = canvasTexture(128, 96, (x, w, h) => {
    x.fillStyle = '#fff7e0';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c9b88a';
    x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(14, 22 + i * 18);
      x.lineTo(w - 14 - (i === 3 ? 40 : 0), 22 + i * 18);
      x.stroke();
    }
  });
  const note = grp(2.4, 0.03, 2.3);
  const paper = planeWithTexture(0.9, 0.68, noteTex, note, 0, 0, 0);
  paper.rotation.x = -Math.PI / 2;
  paper.rotation.z = 0.4;
  paper.receiveShadow = true;
  register('note', note, { type: 'note', sparkleY: 0.7 });

  const board = grp(-3.93, 2.75, 1.7);
  mesh(rbox(0.14, 0.85, 2.5, 0.05), mat(THEME.frame), 0, 0, 0, board);
  [-0.9, -0.3, 0.3, 0.9].forEach((lz, i) => {
    const m = new THREE.MeshStandardMaterial({ color: PATTERN_COLORS[i], emissive: PATTERN_COLORS[i], emissiveIntensity: LANTERN_IDLE, roughness: 0.5 });
    mesh(sphere(0.22, 20, 14), m, 0.16, 0, lz, board);
    const gtex = canvasTexture(128, 128, (x, w, h) => {
      x.fillStyle = 'rgba(43,37,64,0.85)';
      x.font = 'bold 92px system-ui, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(PATTERN_GLYPHS[i], w / 2, h / 2 + 6);
    });
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: gtex, transparent: true }));
    gp.rotation.y = Math.PI / 2;
    gp.position.set(0.385, 0, lz);
    board.add(gp);
    lanterns.push({ mat: m });
  });
  register('board', board, { type: 'board', sparkleY: 0.9 });
}

/* ---------- theme props ---------- */

function buildKitchen() {
  const fridge = grp(-2.9, 0, -3.1);
  mesh(rbox(1.7, 3.6, 1.6, 0.14), mat(0xbfe6d4), 0, 1.8, 0, fridge);
  mesh(rbox(1.62, 0.05, 0.05, 0.02), mat(0x7fb7a0), 0, 2.45, 0.8, fridge);
  mesh(rbox(0.1, 0.7, 0.12, 0.04), mat(0xf6f1ea), 0.6, 1.5, 0.84, fridge);
  mesh(rbox(0.1, 0.55, 0.12, 0.04), mat(0xf6f1ea), 0.6, 2.9, 0.84, fridge);
  const sticky = mesh(new THREE.PlaneGeometry(0.42, 0.42), mat(0xffe97a), -0.3, 2.75, 0.805, fridge);
  sticky.rotation.z = 0.12;
  mesh(sphere(0.07, 10, 8), mat(0xff6b8a), -0.3, 2.95, 0.83, fridge);
  register('clue1', fridge, { type: 'clue', sparkleY: 4.1 });

  const cheese = grp(-2.5, 1.17, 0.4);
  mesh(cyl(0.58, 0.58, 0.46, 28), mat(0xffd75e), 0, 0.23, 0, cheese);
  [[0.2, 0.15], [-0.25, 0.1], [0.05, -0.3], [-0.2, -0.28], [0.34, -0.12]].forEach(([hx, hz]) => {
    mesh(cyl(0.1, 0.1, 0.03, 14), mat(0xe5ae2b), hx, 0.465, hz, cheese);
  });
  mesh(cyl(0.06, 0.06, 0.04, 10), mat(0xe5ae2b), 0.57, 0.3, 0.1, cheese);
  register('clue2', cheese, { type: 'clue', sparkleY: 1.2 });

  const posterTex = canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#fff4e6';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffd75e';
    x.beginPath();
    x.moveTo(30, 150);
    x.lineTo(226, 150);
    x.lineTo(226, 70);
    x.closePath();
    x.fill();
    x.fillStyle = '#e5ae2b';
    [[160, 125, 14], [110, 135, 10], [195, 105, 9]].forEach(([cx, cy, r]) => {
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    });
    x.fillStyle = '#7a5a45';
    x.font = 'bold 30px system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText('MORE CHEESE', w / 2, 44);
  });
  const poster = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.6, 1.2, 0.08, 0.04), mat(THEME.frame), 0, 0, 0, poster);
  planeWithTexture(1.4, 1.05, posterTex, poster, 0, 0, 0.05);
  register('clue3', poster, { type: 'clue', sparkleY: 1.0 });

  const pot = grp(-3.35, 1.17, 2.7);
  mesh(cyl(0.42, 0.38, 0.5, 20), mat(0x8f8aa8, { metalness: 0.3, roughness: 0.5 }), 0, 0.25, 0, pot);
  mesh(cyl(0.44, 0.44, 0.06, 20), mat(0xa9a4c2, { metalness: 0.3, roughness: 0.5 }), 0, 0.53, 0, pot);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e), 0, 0.61, 0, pot);
  register('hideA', pot, { type: 'hide', sparkleY: 1.1 });

  const sack = grp(3.35, 0, -1.7);
  mesh(sphere(0.55, 20, 14), mat(0xf3e9d6), 0, 0.5, 0, sack).scale.set(1, 0.95, 0.9);
  mesh(cyl(0.16, 0.22, 0.25, 12), mat(0xf3e9d6), 0, 1.08, 0, sack);
  mesh(cyl(0.2, 0.2, 0.07, 12), mat(0xd9a066), 0, 0.98, 0, sack);
  const labelTex = canvasTexture(128, 64, (x, w, h) => {
    x.fillStyle = '#f3e9d6';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#a5784a';
    x.font = 'bold 34px system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText('FLOUR', w / 2, 44);
  });
  planeWithTexture(0.6, 0.3, labelTex, sack, 0, 0.5, 0.5);
  register('hideC', sack, { type: 'hide', sparkleY: 1.7 });
}

function buildLab() {
  const screenTex = canvasTexture(256, 160, (x, w, h) => {
    x.fillStyle = '#0d2b24';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#6bffb0';
    x.font = 'bold 20px monospace';
    ['> SYSTEM OK', '> CHEESE: 98%', '> RATS: 5', '> DOOR: LOCKED', '> _'].forEach((t, i) => x.fillText(t, 14, 34 + i * 26));
  });
  const comp = grp(-2.9, 0, -3.1);
  mesh(rbox(1.7, 3.2, 1.2, 0.12), mat(0x9fb4c7, { metalness: 0.2 }), 0, 1.6, 0, comp);
  mesh(rbox(1.3, 0.9, 0.06, 0.04), mat(0x1c2b36), 0, 2.4, 0.6, comp);
  planeWithTexture(1.2, 0.8, screenTex, comp, 0, 2.4, 0.64);
  [-0.4, 0, 0.4].forEach((kx, i) => mesh(sphere(0.1, 12, 10), mat([0xff6b6b, 0xffd75e, 0x6be08a][i]), kx, 1.7, 0.62, comp));
  mesh(rbox(1.2, 0.35, 0.06, 0.03), mat(0x5d7385), 0, 1.15, 0.62, comp);
  mesh(cyl(0.03, 0.03, 0.7, 8), mat(0x5d7385), 0.6, 3.55, 0, comp);
  mesh(sphere(0.09, 10, 8), mat(0xff6b6b, { emissive: 0xff3b3b, emissiveIntensity: 0.6 }), 0.6, 3.95, 0, comp);
  register('clue1', comp, { type: 'clue', sparkleY: 4.3 });

  const beakers = grp(-2.5, 1.17, 0.4);
  [[-0.4, 0, 0xff8fb4], [0.1, 0.25, 0x7ee0a0], [0.45, -0.1, 0x7fb8ff]].forEach(([bx, bz, col]) => {
    mesh(cyl(0.2, 0.2, 0.55, 16), mat(0xdff6ff, { transparent: true, opacity: 0.45, roughness: 0.2 }), bx, 0.28, bz, beakers);
    mesh(cyl(0.17, 0.17, 0.32, 16), mat(col, { emissive: col, emissiveIntensity: 0.25 }), bx, 0.19, bz, beakers);
  });
  const lab = mesh(rbox(0.35, 0.22, 0.02, 0.01), mat(0xfff7e0), 0.1, 0.3, 0.46, beakers);
  lab.castShadow = false;
  register('clue2', beakers, { type: 'clue', sparkleY: 1.0 });

  const boardTex = canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#2f4a3f';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#f2f2e6';
    x.fillStyle = '#f2f2e6';
    x.lineWidth = 4;
    x.beginPath();
    x.arc(70, 100, 32, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(48, 66, 14, 0, Math.PI * 2);
    x.arc(92, 66, 14, 0, Math.PI * 2);
    x.stroke();
    x.font = 'bold 30px system-ui, sans-serif';
    x.fillText('E = mc²', 130, 60);
    x.fillText('cheese → ?', 120, 120);
    x.beginPath();
    x.moveTo(120, 140);
    x.lineTo(230, 140);
    x.lineTo(216, 128);
    x.moveTo(230, 140);
    x.lineTo(216, 152);
    x.stroke();
  });
  const chalk = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.7, 1.25, 0.08, 0.04), mat(THEME.frame), 0, 0, 0, chalk);
  planeWithTexture(1.5, 1.1, boardTex, chalk, 0, 0, 0.05);
  register('clue3', chalk, { type: 'clue', sparkleY: 1.0 });

  const flask = grp(-3.35, 1.17, 2.7);
  mesh(sphere(0.36, 20, 14), mat(0xd9f7ff, { transparent: true, opacity: 0.4, roughness: 0.15 }), 0, 0.38, 0, flask);
  mesh(sphere(0.3, 20, 14), mat(0x6be08a, { emissive: 0x2fbf63, emissiveIntensity: 0.5 }), 0, 0.3, 0, flask).scale.set(1, 0.7, 1);
  mesh(cyl(0.12, 0.12, 0.4, 14), mat(0xd9f7ff, { transparent: true, opacity: 0.4, roughness: 0.15 }), 0, 0.82, 0, flask);
  [[0.1, 0.62, 0.08], [-0.12, 0.74, -0.05], [0.04, 0.95, 0.02]].forEach(([bx, by, bz]) => mesh(sphere(0.06, 8, 6), mat(0xbaffd0, { emissive: 0x8ff0b0, emissiveIntensity: 0.5 }), bx, by, bz, flask));
  register('hideA', flask, { type: 'hide', sparkleY: 1.5 });

  const cage = grp(3.35, 0, -1.7);
  const steel = mat(0xb7c3cf, { metalness: 0.5, roughness: 0.4 });
  mesh(rbox(1.1, 0.1, 0.9, 0.03), steel, 0, 0.05, 0, cage);
  mesh(rbox(1.1, 0.1, 0.9, 0.03), steel, 0, 0.95, 0, cage);
  for (let i = 0; i < 6; i++) {
    const cx = -0.5 + i * 0.2;
    mesh(cyl(0.02, 0.02, 0.9, 6), steel, cx, 0.5, 0.4, cage);
    mesh(cyl(0.02, 0.02, 0.9, 6), steel, cx, 0.5, -0.4, cage);
  }
  mesh(cyl(0.3, 0.3, 0.06, 18), mat(0xff9fbc), -0.2, 0.13, 0, cage);
  register('hideC', cage, { type: 'hide', sparkleY: 1.5 });
}

function buildPantry() {
  const shelf = grp(-2.9, 0, -3.1);
  const wood = mat(0x6d4c41);
  mesh(rbox(0.12, 3.6, 0.9, 0.04), wood, -0.8, 1.8, 0, shelf);
  mesh(rbox(0.12, 3.6, 0.9, 0.04), wood, 0.8, 1.8, 0, shelf);
  mesh(rbox(1.7, 3.6, 0.06, 0.02), mat(0x4a3a35), 0, 1.8, -0.42, shelf);
  const jarCols = [0xff8fb4, 0x9fe3c3, 0xffd75e, 0xb59cff, 0xff9f43];
  [0.15, 0.95, 1.75, 2.55, 3.4].forEach((sy, si) => {
    mesh(rbox(1.7, 0.08, 0.9, 0.02), wood, 0, sy, 0, shelf);
    if (si === 4) return;
    [-0.5, 0, 0.5].forEach((jx, ji) => {
      const c = jarCols[(si + ji) % jarCols.length];
      mesh(cyl(0.16, 0.16, 0.42, 12), mat(c, { transparent: true, opacity: 0.8, roughness: 0.3 }), jx, sy + 0.25, 0.05, shelf);
      mesh(cyl(0.17, 0.17, 0.07, 12), mat(0x4a3a35), jx, sy + 0.5, 0.05, shelf);
    });
  });
  register('clue1', shelf, { type: 'clue', sparkleY: 4.1 });

  const ghostJar = grp(-2.5, 1.17, 0.4);
  mesh(cyl(0.38, 0.38, 0.8, 18), mat(0xdff6ff, { transparent: true, opacity: 0.3, roughness: 0.15 }), -0.2, 0.4, 0, ghostJar);
  mesh(cyl(0.2, 0.3, 0.38, 14), mat(0xffffff, { emissive: 0x9a9acb, emissiveIntensity: 0.5 }), -0.2, 0.3, 0, ghostJar);
  mesh(sphere(0.2, 14, 10), mat(0xffffff, { emissive: 0x9a9acb, emissiveIntensity: 0.5 }), -0.2, 0.55, 0, ghostJar);
  [-0.07, 0.07].forEach((ex) => mesh(sphere(0.035, 8, 6), mat(0x2b2540), -0.2 + ex, 0.58, 0.18, ghostJar));
  mesh(cyl(0.34, 0.34, 0.08, 18), mat(0x4a3a35), -0.2, 0.84, 0, ghostJar);
  mesh(cyl(0.1, 0.1, 0.45, 12), mat(0xfff0d6), 0.55, 0.23, 0.1, ghostJar);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e, { emissive: 0xffa31a, emissiveIntensity: 1.2 }), 0.55, 0.52, 0.1, ghostJar).scale.set(0.7, 1.2, 0.7);
  register('clue2', ghostJar, { type: 'clue', sparkleY: 1.3 });

  const portraitTex = canvasTexture(192, 256, (x, w, h) => {
    x.fillStyle = '#2a1f3d';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#f2f0ff';
    x.beginPath();
    x.ellipse(w / 2, h / 2 + 10, 56, 74, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#2a1f3d';
    x.beginPath();
    x.ellipse(w / 2 - 20, h / 2 - 8, 9, 14, 0, 0, Math.PI * 2);
    x.ellipse(w / 2 + 20, h / 2 - 8, 9, 14, 0, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.ellipse(w / 2, h / 2 + 40, 12, 18, 0, 0, Math.PI * 2);
    x.fill();
  });
  const portrait = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.2, 1.55, 0.08, 0.04), mat(THEME.frame, { metalness: 0.3, roughness: 0.5 }), 0, 0, 0, portrait);
  planeWithTexture(1.0, 1.33, portraitTex, portrait, 0, 0, 0.05);
  register('clue3', portrait, { type: 'clue', sparkleY: 1.2 });

  const cauldron = grp(-3.35, 1.17, 2.7);
  mesh(sphere(0.5, 20, 14), mat(0x2b2540, { roughness: 0.5 }), 0, 0.42, 0, cauldron).scale.set(1, 0.85, 1);
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.06, 10, 24), mat(0x3d3560), 0, 0.72, 0, cauldron);
  rim.rotation.x = Math.PI / 2;
  mesh(cyl(0.4, 0.4, 0.02, 20), mat(0x6be08a, { emissive: 0x2fbf63, emissiveIntensity: 0.9 }), 0, 0.7, 0, cauldron);
  [-0.35, 0.35].forEach((lx) => mesh(cyl(0.05, 0.05, 0.22, 8), mat(0x2b2540), lx, 0.08, 0.2, cauldron));
  register('hideA', cauldron, { type: 'hide', sparkleY: 1.3 });

  const pumpkin = grp(3.35, 0, -1.7);
  mesh(sphere(0.55, 20, 14), mat(0xff8f2f), 0, 0.5, 0, pumpkin).scale.set(1.1, 0.88, 1.1);
  mesh(cyl(0.07, 0.09, 0.22, 8), mat(0x4f8f3f), 0, 1.04, 0, pumpkin);
  [-0.2, 0.2].forEach((ex) => mesh(new THREE.ConeGeometry(0.1, 0.16, 3), mat(0x3a1f12), ex, 0.62, 0.52, pumpkin));
  mesh(rbox(0.36, 0.1, 0.06, 0.03), mat(0x3a1f12), 0, 0.36, 0.55, pumpkin);
  register('hideC', pumpkin, { type: 'hide', sparkleY: 1.6 });
}

function buildPirate() {
  const barrels = grp(-2.9, 0, -3.1);
  const woodMat = mat(0x9a6b3f);
  const ringMat = mat(0x3d2a1a);
  [[-0.55, 0.1], [0.5, 0.15]].forEach(([bx, bz]) => {
    mesh(barrelGeo(0.55, 1.2), woodMat, bx, 0, bz, barrels);
    [0.2, 0.6, 1.0].forEach((ry) => {
      const ring = mesh(new THREE.TorusGeometry(ry === 0.6 ? 0.55 : 0.5, 0.03, 8, 24), ringMat, bx, ry, bz, barrels);
      ring.rotation.x = Math.PI / 2;
    });
  });
  mesh(barrelGeo(0.5, 1.1), woodMat, 0, 1.2, 0.0, barrels);
  [1.4, 1.8, 2.2].forEach((ry) => {
    const ring = mesh(new THREE.TorusGeometry(ry === 1.8 ? 0.5 : 0.46, 0.03, 8, 24), ringMat, 0, ry, 0, barrels);
    ring.rotation.x = Math.PI / 2;
  });
  register('clue1', barrels, { type: 'clue', sparkleY: 3.0 });

  const chest = grp(-2.5, 1.17, 0.4);
  mesh(rbox(1.1, 0.5, 0.7, 0.06), mat(0x8b5e3c), 0, 0.25, 0, chest);
  mesh(rbox(1.14, 0.3, 0.74, 0.14), mat(0x9a6b3f), 0, 0.62, 0, chest);
  mesh(rbox(0.14, 0.82, 0.76, 0.03), mat(0xffd75e, { metalness: 0.5, roughness: 0.4 }), -0.35, 0.4, 0, chest);
  mesh(rbox(0.14, 0.82, 0.76, 0.03), mat(0xffd75e, { metalness: 0.5, roughness: 0.4 }), 0.35, 0.4, 0, chest);
  mesh(sphere(0.07, 10, 8), mat(0xffd75e, { metalness: 0.5 }), 0, 0.55, 0.38, chest);
  register('clue2', chest, { type: 'clue', sparkleY: 1.2 });

  const mapTex = canvasTexture(256, 192, (x, w, h) => {
    x.fillStyle = '#f0dcb0';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#d9c28a';
    x.beginPath();
    x.moveTo(30, 120);
    x.quadraticCurveTo(70, 40, 130, 70);
    x.quadraticCurveTo(190, 50, 220, 110);
    x.quadraticCurveTo(160, 160, 80, 150);
    x.closePath();
    x.fill();
    x.strokeStyle = '#7a5a45';
    x.lineWidth = 4;
    x.setLineDash([8, 8]);
    x.beginPath();
    x.moveTo(60, 120);
    x.quadraticCurveTo(110, 80, 150, 110);
    x.quadraticCurveTo(180, 120, 190, 95);
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = '#d63b3b';
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(180, 85);
    x.lineTo(204, 109);
    x.moveTo(204, 85);
    x.lineTo(180, 109);
    x.stroke();
  });
  const map = grp(-0.5, 2.8, -3.9);
  mesh(rbox(1.6, 1.2, 0.06, 0.03), mat(THEME.frame), 0, 0, 0, map);
  planeWithTexture(1.45, 1.05, mapTex, map, 0, 0, 0.04);
  register('clue3', map, { type: 'clue', sparkleY: 1.0 });

  const bottle = grp(-3.35, 1.17, 2.7);
  mesh(cyl(0.25, 0.25, 0.7, 16), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 0.35, 0, bottle);
  mesh(cyl(0.09, 0.2, 0.2, 14), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 0.8, 0, bottle);
  mesh(cyl(0.08, 0.08, 0.3, 12), mat(0x2f6b4f, { transparent: true, opacity: 0.85, roughness: 0.25 }), 0, 1.0, 0, bottle);
  mesh(cyl(0.07, 0.07, 0.12, 10), mat(0xd9a066), 0, 1.2, 0, bottle);
  register('hideA', bottle, { type: 'hide', sparkleY: 1.7 });

  const crates = grp(3.35, 0, -1.7);
  const crateMat = mat(0xc08a52);
  const plank = mat(0x8a5a2e);
  mesh(rbox(1.0, 1.0, 1.0, 0.05), crateMat, 0, 0.5, 0, crates);
  mesh(rbox(0.7, 0.7, 0.7, 0.05), crateMat, 0.05, 1.35, 0, crates).rotation.y = 0.5;
  [-0.3, 0, 0.3].forEach((px) => mesh(rbox(0.08, 1.02, 1.02, 0.02), plank, px, 0.5, 0, crates));
  register('hideC', crates, { type: 'hide', sparkleY: 2.0 });
}

const THEME_BUILDERS = { kitchen: buildKitchen, lab: buildLab, pantry: buildPantry, pirate: buildPirate };

/* ---------- key, hint arrow ---------- */

const keyMesh = new THREE.Group();
(() => {
  const gold = mat(0xffd75e, { metalness: 0.6, roughness: 0.3, emissive: 0xaa7a10, emissiveIntensity: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), gold);
  ring.position.y = 0.3;
  keyMesh.add(ring);
  const shaft = new THREE.Mesh(cyl(0.035, 0.035, 0.45, 8), gold);
  shaft.position.y = 0;
  keyMesh.add(shaft);
  [-0.14, -0.05].forEach((ty) => {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), gold);
    tooth.position.set(0.08, ty - 0.06, 0);
    keyMesh.add(tooth);
  });
  keyMesh.visible = false;
  scene.add(keyMesh);
})();

const hintArrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 12), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
hintArrow.rotation.x = Math.PI;
hintArrow.visible = false;
scene.add(hintArrow);

/* ---------- rat ---------- */

let rat = null;
let ratParts = null;
let ratModel = null;

const FURS = {
  fur_lilac: { color: 0xcdbfe3, belly: 0xf3ecfa },
  fur_snow: { color: 0xf4f1f8, belly: 0xffffff },
  fur_cocoa: { color: 0x9b6b4e, belly: 0xd8b79b },
  fur_peach: { color: 0xffc9a8, belly: 0xfff0e4 },
  fur_midnight: { color: 0x45406b, belly: 0x7b76a3 },
};

function createRatModel() {
  const rat = new THREE.Group();
  const ratParts = { head: null, tail: null, ears: [] };
  const fur = new THREE.MeshStandardMaterial({ color: FURS.fur_lilac.color, roughness: 0.85, metalness: 0 });
  const belly = new THREE.MeshStandardMaterial({ color: FURS.fur_lilac.belly, roughness: 0.85, metalness: 0 });
  const pink = mat(0xffb8cc);
  const dark = mat(0x2b2540);
  const body = mesh(sphere(0.55, 24, 16), fur, 0, 0.55, 0, rat);
  body.scale.set(1, 0.85, 1.3);
  mesh(sphere(0.34), belly, 0, 0.5, 0.18, rat).scale.set(0.9, 0.9, 1);

  const head = grp(0, 0.88, 0.72, rat);
  ratParts.head = head;
  mesh(sphere(0.4, 24, 16), fur, 0, 0, 0, head).scale.set(1, 0.92, 1.1);
  mesh(sphere(0.2), fur, 0, -0.08, 0.34, head).scale.set(1, 0.8, 1.2);
  mesh(sphere(0.075, 12, 10), mat(0xff6f94), 0, -0.02, 0.57, head);
  [-1, 1].forEach((s) => {
    mesh(sphere(0.065, 12, 10), dark, s * 0.17, 0.1, 0.31, head);
    mesh(sphere(0.02, 8, 6), mat(0xffffff), s * 0.15, 0.13, 0.36, head);
    const ear = grp(s * 0.3, 0.36, -0.04, head);
    mesh(sphere(0.25), fur, 0, 0, 0, ear).scale.set(1, 1, 0.35);
    mesh(sphere(0.17), pink, 0, -0.01, 0.06, ear).scale.set(1, 1, 0.3);
    ear.rotation.z = -s * 0.35;
    ratParts.ears.push({ ear, base: -s * 0.35, s });
    for (let i = 0; i < 3; i++) {
      const w = mesh(cyl(0.006, 0.006, 0.5, 4), mat(0x9b91b3), s * 0.38, -0.06 + (i - 1) * 0.06, 0.42, head);
      w.castShadow = false;
      w.rotation.z = Math.PI / 2;
      w.rotation.y = s * (0.35 + (i - 1) * 0.22);
    }
  });

  [[-0.3, 0.55], [0.3, 0.55], [-0.36, -0.42], [0.36, -0.42]].forEach(([fx, fz]) => {
    mesh(sphere(0.13, 12, 10), pink, fx, 0.1, fz, rat).scale.set(1, 0.7, 1.3);
  });

  const tail = grp(0, 0.35, -0.62, rat);
  ratParts.tail = tail;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.05, -0.15, -0.43),
    new THREE.Vector3(0.45, -0.21, -0.78),
    new THREE.Vector3(0.75, -0.05, -0.83),
    new THREE.Vector3(0.9, 0.25, -0.63),
  ]);
  mesh(new THREE.TubeGeometry(curve, 24, 0.05, 8), pink, 0, 0, 0, tail);

  return { rat, ratParts, fur, belly, acc: {} };
}

function buildRat() {
  ratModel = createRatModel();
  rat = ratModel.rat;
  ratParts = ratModel.ratParts;
  rat.position.set(0.4, 0.05, 1.3);
  rat.rotation.y = 0.6;
  scene.add(rat);
}

/* ---------- outfit pieces ---------- */

const holder = (x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
};
const goldMat = () => mat(0xffd75e, { metalness: 0.5, roughness: 0.35 });

function buildPartyHat() {
  const g = holder(0, 0.33, 0.06);
  g.rotation.set(-0.1, 0, 0.1);
  mesh(new THREE.ConeGeometry(0.2, 0.5, 24), mat(0xff7eb6), 0, 0.25, 0, g);
  [[0.12, 0.155], [0.27, 0.095]].forEach(([y, r]) => {
    const t = mesh(new THREE.TorusGeometry(r, 0.016, 8, 24), mat(0xffd75e), 0, y, 0, g);
    t.rotation.x = Math.PI / 2;
  });
  mesh(sphere(0.06, 12, 10), mat(0xffd75e), 0, 0.52, 0, g);
  return g;
}
function buildChefHat() {
  const g = holder(0, 0.31, 0.05);
  const white = mat(0xffffff, { roughness: 0.9 });
  mesh(cyl(0.21, 0.21, 0.14, 24), white, 0, 0.07, 0, g);
  mesh(sphere(0.2, 16, 12), white, 0, 0.3, 0, g);
  [[0.16, 0.22, 0], [-0.16, 0.22, 0], [0, 0.22, 0.15], [0, 0.22, -0.15]].forEach(([x, y, z]) => mesh(sphere(0.13, 12, 10), white, x, y, z, g));
  return g;
}
function buildTopHat() {
  const g = holder(0, 0.29, 0.05);
  g.rotation.x = -0.08;
  const black = mat(0x2b2540, { roughness: 0.5 });
  mesh(cyl(0.34, 0.34, 0.04, 28), black, 0, 0.02, 0, g);
  mesh(cyl(0.21, 0.21, 0.3, 24), black, 0, 0.19, 0, g);
  mesh(cyl(0.215, 0.215, 0.07, 24), mat(0xd9376e), 0, 0.08, 0, g);
  return g;
}
function buildPirateHat() {
  const g = holder(0, 0.31, 0.04);
  const black = mat(0x1f1b2e, { roughness: 0.6 });
  mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.07, 3), black, 0, 0.05, 0, g);
  mesh(cyl(0.17, 0.2, 0.12, 20), black, 0, 0.12, 0, g);
  mesh(sphere(0.05, 10, 8), mat(0xffffff), 0, 0.07, 0.31, g);
  [-0.02, 0.02].forEach((x) => mesh(sphere(0.012, 6, 4), black, x, 0.08, 0.35, g));
  return g;
}
function buildWizardHat() {
  const g = holder(0, 0.3, 0.04);
  g.rotation.x = -0.1;
  const purple = mat(0x5b4bcf);
  mesh(cyl(0.38, 0.38, 0.03, 28), purple, 0, 0.015, 0, g);
  const cone = mesh(new THREE.ConeGeometry(0.25, 0.7, 24), purple, 0.03, 0.38, 0, g);
  cone.rotation.z = -0.12;
  [[0, 0.16, 0.2], [0.13, 0.32, 0.11], [-0.1, 0.3, 0.13]].forEach(([x, y, z]) => mesh(sphere(0.028, 8, 6), mat(0xffd75e), x, y, z, g));
  return g;
}
function buildCrown() {
  const g = holder(0, 0.31, 0.04);
  const gold = mat(0xffd75e, { metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.12, 20, 1, true), gold, 0, 0.06, 0, g);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    mesh(new THREE.ConeGeometry(0.05, 0.15, 8), gold, Math.sin(a) * 0.2, 0.19, Math.cos(a) * 0.2, g);
    mesh(sphere(0.022, 6, 4), mat(0xff4d6d), Math.sin(a) * 0.2, 0.28, Math.cos(a) * 0.2, g);
  }
  mesh(sphere(0.03, 8, 6), mat(0x4db8ff), 0, 0.06, 0.21, g);
  return g;
}

function buildRoundGlasses() {
  const g = holder();
  const frame = mat(0x3a3550);
  [-1, 1].forEach((s) => {
    mesh(new THREE.TorusGeometry(0.105, 0.02, 10, 24), frame, s * 0.175, 0.1, 0.405, g);
    mesh(new THREE.CircleGeometry(0.1, 20), mat(0xbfe8ff, { transparent: true, opacity: 0.35 }), s * 0.175, 0.1, 0.4, g).castShadow = false;
  });
  mesh(cyl(0.012, 0.012, 0.09, 6), frame, 0, 0.12, 0.405, g).rotation.z = Math.PI / 2;
  return g;
}
function buildSunglasses() {
  const g = holder();
  const dark = mat(0x14111f, { roughness: 0.2, metalness: 0.2 });
  [-1, 1].forEach((s) => {
    mesh(rbox(0.21, 0.13, 0.035, 0.04), dark, s * 0.175, 0.09, 0.41, g);
    mesh(rbox(0.06, 0.02, 0.01, 0.005), mat(0xffffff), s * 0.175 - 0.04, 0.12, 0.43, g);
  });
  mesh(rbox(0.5, 0.03, 0.03, 0.01), dark, 0, 0.14, 0.405, g);
  return g;
}
function buildMonocle() {
  const g = holder();
  const gold = goldMat();
  mesh(new THREE.TorusGeometry(0.11, 0.02, 10, 24), gold, 0.175, 0.1, 0.41, g);
  mesh(new THREE.CircleGeometry(0.1, 20), mat(0xbfe8ff, { transparent: true, opacity: 0.35 }), 0.175, 0.1, 0.405, g).castShadow = false;
  const chain = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, -0.01, 0.41),
    new THREE.Vector3(0.26, -0.12, 0.38),
    new THREE.Vector3(0.22, -0.24, 0.34),
    new THREE.Vector3(0.14, -0.34, 0.3),
  ]);
  mesh(new THREE.TubeGeometry(chain, 16, 0.008, 6), gold, 0, 0, 0, g);
  return g;
}

function buildBowTie() {
  const g = holder(0, 0.56, 0.76);
  const red = mat(0xd9376e);
  [-1, 1].forEach((s) => {
    const wing = mesh(new THREE.ConeGeometry(0.1, 0.2, 16), red, s * 0.1, 0, 0, g);
    wing.rotation.z = s * (Math.PI / 2);
  });
  mesh(sphere(0.05, 10, 8), mat(0xb02556), 0, 0, 0.01, g);
  return g;
}
function buildScarf() {
  const g = holder(0, 0.68, 0.5);
  const red = mat(0xe85d75);
  const ring = mesh(new THREE.TorusGeometry(0.4, 0.085, 12, 28), red, 0, 0, 0, g);
  ring.scale.set(1, 0.88, 1);
  const end = mesh(rbox(0.15, 0.38, 0.05, 0.025), red, 0.17, -0.28, 0.2, g);
  end.rotation.set(0.18, 0, 0.08);
  mesh(rbox(0.152, 0.05, 0.055, 0.02), mat(0xffd75e), 0.17, -0.42, 0.22, g).rotation.set(0.18, 0, 0.08);
  return g;
}

function buildCape() {
  const g = holder();
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.96, 0.44),
    new THREE.Vector3(0, 1.1, 0.1),
    new THREE.Vector3(0, 1.08, -0.3),
    new THREE.Vector3(0, 0.92, -0.65),
    new THREE.Vector3(0, 0.58, -0.95),
    new THREE.Vector3(0, 0.2, -1.1),
  ]);
  const cols = 14;
  const rows = 18;
  const pos = [];
  const idx = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const p = path.getPoint(v);
    const half = 0.3 + 0.38 * v;
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const fold = Math.sin(u * 5) * 0.035 * v;
      pos.push(u * half, p.y - 0.07 * u * u * v - 0.02 + fold * 0.5, p.z + fold - 0.05 * u * u * (1 - v));
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * (cols + 1) + c;
      idx.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  mesh(geo, mat(0xd9344f, { roughness: 0.7, side: THREE.DoubleSide }), 0, 0, 0, g);
  [-1, 1].forEach((s) => mesh(sphere(0.05, 8, 6), goldMat(), s * 0.3, 0.95, 0.44, g));
  const collar = mesh(new THREE.TorusGeometry(0.31, 0.04, 8, 20, Math.PI), mat(0xb02556), 0, 0.95, 0.44, g);
  collar.rotation.set(0, Math.PI / 2, 0);
  collar.rotation.y = 0;
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1, 0.6, 1);
  return g;
}
function buildBackpack() {
  const g = holder(0, 1.14, -0.1);
  g.rotation.x = -0.18;
  const brown = mat(0x8b5a3c, { roughness: 0.8 });
  mesh(rbox(0.52, 0.46, 0.28, 0.09), brown, 0, 0, 0, g);
  mesh(rbox(0.54, 0.17, 0.3, 0.07), mat(0xa66d49), 0, 0.17, 0, g);
  mesh(rbox(0.3, 0.17, 0.06, 0.03), mat(0xa66d49), 0, -0.08, -0.16, g);
  mesh(sphere(0.03, 8, 6), goldMat(), 0, 0.1, 0.16, g);
  [-1, 1].forEach((s) => {
    const strap = mesh(rbox(0.07, 0.5, 0.04, 0.02), mat(0x6d4630), s * 0.17, -0.12, 0.17, g);
    strap.rotation.x = 0.6;
  });
  return g;
}

const ITEM_UI = {
  fur_lilac: { color: FURS.fur_lilac.color },
  fur_snow: { color: FURS.fur_snow.color },
  fur_cocoa: { color: FURS.fur_cocoa.color },
  fur_peach: { color: FURS.fur_peach.color },
  fur_midnight: { color: FURS.fur_midnight.color },
  hat_party: { icon: '🎉', build: buildPartyHat, yaw: 0.5 },
  hat_chef: { icon: '👨‍🍳', build: buildChefHat, yaw: 0.5 },
  hat_top: { icon: '🎩', build: buildTopHat, yaw: 0.5 },
  hat_pirate: { icon: '🏴‍☠️', build: buildPirateHat, yaw: 0.5 },
  hat_wizard: { icon: '🧙', build: buildWizardHat, yaw: 0.5 },
  hat_crown: { icon: '👑', build: buildCrown, yaw: 0.5 },
  face_round: { icon: '👓', build: buildRoundGlasses, yaw: 0.35 },
  face_sun: { icon: '🕶️', build: buildSunglasses, yaw: 0.35 },
  face_monocle: { icon: '🧐', build: buildMonocle, yaw: 0.35 },
  neck_bow: { icon: '🎀', build: buildBowTie, yaw: 0.35 },
  neck_scarf: { icon: '🧣', build: buildScarf, yaw: 0.45 },
  back_cape: { icon: '🦸', build: buildCape, yaw: Math.PI - 0.6 },
  back_pack: { icon: '🎒', build: buildBackpack, yaw: Math.PI - 0.6 },
};

function disposeGroup(group) {
  group.traverse((o) => o.geometry?.dispose());
}

function applyOutfit(model, outfit = {}) {
  const furId = FURS[outfit.fur] ? outfit.fur : 'fur_lilac';
  model.fur.color.setHex(FURS[furId].color);
  model.belly.color.setHex(FURS[furId].belly);
  ['hat', 'face', 'neck', 'back'].forEach((slot) => {
    const wanted = ITEM_UI[outfit[slot]]?.build ? outfit[slot] : null;
    if ((model.acc[slot]?.id ?? null) === wanted) return;
    if (model.acc[slot]) {
      model.acc[slot].group.removeFromParent();
      disposeGroup(model.acc[slot].group);
      model.acc[slot] = null;
    }
    if (wanted) {
      const group = ITEM_UI[wanted].build();
      (slot === 'hat' || slot === 'face' ? model.ratParts.head : model.rat).add(group);
      model.acc[slot] = { id: wanted, group };
    }
  });
}

/* ---------- state ---------- */

const state = {
  phase: 'start',
  started: false,
  paused: false,
  elapsed: 0,
  finalTime: 0,
  step: 0,
  hasKey: false,
  keyFound: false,
  noteSeen: false,
  boardSeen: false,
  hintUsed: false,
  doorT: 0,
  escapeT: 0,
  escapeFrom: new THREE.Vector3(),
  ratYaw: 0.6,
  hopT: -1,
  entered: [],
  found: new Set(),
  patInput: [],
  patPlaying: false,
  keyAnim: -1,
  keyFrom: new THREE.Vector3(),
  hintT: -1,
  coinsEarned: 0,
  syncPending: false,
};
const isSolved = () => state.step >= 3;
const currentStep = () => room.order[state.step];

/* ---------- UI helpers ---------- */

const fmt = (t) => {
  const tenths = Math.floor(t * 10);
  const m = Math.floor(tenths / 600);
  const s = (tenths % 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

let toastTimer = 0;
function toast(msg, ms = 1900) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function showClue(text) {
  $('confirmCard').hidden = true;
  $('clueText').textContent = text;
  $('clueCard').hidden = false;
}
const hideClue = () => ($('clueCard').hidden = true);

function markNote(pos, digit) {
  const chip = document.querySelector(`.chip[data-pos="${pos}"]`);
  chip.textContent = `${ORD_SHORT[pos]} ${digit}`;
  chip.classList.add('found');
}

function renderSteps() {
  const wrap = $('steps');
  wrap.innerHTML = '';
  room.order.forEach((type, i) => {
    const s = document.createElement('span');
    s.className = 'step' + (i < state.step ? ' done' : i === state.step ? ' current' : '');
    s.textContent = STEP_META[type].icon;
    s.title = STEP_META[type].name;
    s.setAttribute('aria-label', `${STEP_META[type].name}: ${i < state.step ? 'open' : i === state.step ? 'current' : 'locked'}`);
    wrap.appendChild(s);
  });
}

function setInventory(on) {
  const inv = $('inv');
  inv.hidden = !on;
  inv.textContent = on ? '🔑' : '';
}

const isOverlayOpen = () => !$('padOverlay').hidden || !$('patOverlay').hidden || !$('confirmCard').hidden;

/* ---------- code pad ---------- */

function buildPad() {
  const keys = $('padKeys');
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'].forEach((k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.k = k;
    b.textContent = k === 'del' ? '⌫' : k === 'go' ? '✓' : k;
    if (k === 'go') b.className = 'go';
    b.setAttribute('aria-label', k === 'del' ? 'Delete' : k === 'go' ? 'Unlock' : `Digit ${k}`);
    keys.appendChild(b);
  });
  keys.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) padKey(b.dataset.k);
  });
  $('padClose').addEventListener('click', closePad);
  $('padOverlay').addEventListener('pointerdown', (e) => {
    if (e.target === $('padOverlay')) closePad();
  });
}
function renderPad() {
  [...$('padDisplay').children].forEach((slot, i) => {
    slot.textContent = state.entered[i] ?? '';
  });
}
function openPad() {
  state.entered = [];
  renderPad();
  $('pad').classList.remove('shake');
  $('padOverlay').hidden = false;
}
function closePad() {
  $('padOverlay').hidden = true;
}
function padKey(k) {
  if (currentStep() !== 'code' || isSolved()) return;
  ensureAudio();
  if (k === 'del') {
    state.entered.pop();
    sfx.click();
  } else if (k === 'go') {
    submitCode();
    return;
  } else if (state.entered.length < 3) {
    state.entered.push(Number(k));
    sfx.click();
  }
  renderPad();
}
function submitCode() {
  if (state.entered.length < 3) {
    toast('Three digits, please!');
    return;
  }
  if (state.entered.every((d, i) => d === room.code[i])) {
    closePad();
    completeStep();
  } else {
    sfx.buzz();
    const pad = $('pad');
    pad.classList.remove('shake');
    void pad.offsetWidth;
    pad.classList.add('shake');
    setTimeout(() => {
      state.entered = [];
      renderPad();
    }, 450);
  }
}

/* ---------- lantern pattern ---------- */

let flashTimers = [];
const patButtons = [];
function buildPatternUi() {
  const keys = $('patKeys');
  PATTERN_GLYPHS.forEach((g, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = g;
    b.style.background = PATTERN_CSS[i];
    b.setAttribute('aria-label', ['Red circle', 'Blue square', 'Green triangle', 'Yellow star'][i]);
    b.addEventListener('click', () => patPress(i));
    keys.appendChild(b);
    patButtons.push(b);
  });
  const dots = $('patDots');
  room.pattern.forEach(() => dots.appendChild(document.createElement('i')));
  $('patReplay').addEventListener('click', () => {
    if (!state.patPlaying) {
      ensureAudio();
      state.patInput = [];
      renderPatDots();
      playSequence();
    }
  });
  $('patClose').addEventListener('click', closePattern);
}
function renderPatDots() {
  [...$('patDots').children].forEach((d, i) => d.classList.toggle('on', i < state.patInput.length));
}
function flashLantern(i, ms = 420, lightButton = false) {
  lanterns[i].mat.emissiveIntensity = 2.4;
  if (lightButton) patButtons[i].classList.add('lit');
  sfx.note(i);
  setTimeout(() => {
    lanterns[i].mat.emissiveIntensity = LANTERN_IDLE;
    patButtons[i].classList.remove('lit');
  }, ms);
}
function clearFlashTimers() {
  flashTimers.forEach(clearTimeout);
  flashTimers = [];
}
function playSequence(onDone) {
  clearFlashTimers();
  state.patPlaying = true;
  $('patStatus').textContent = 'Watch the lantern board...';
  patButtons.forEach((b) => (b.disabled = true));
  room.pattern.forEach((s, k) => {
    flashTimers.push(setTimeout(() => flashLantern(s), 600 + k * 680));
  });
  flashTimers.push(
    setTimeout(() => {
      state.patPlaying = false;
      patButtons.forEach((b) => (b.disabled = false));
      $('patStatus').textContent = 'Your turn! Repeat it.';
      onDone?.();
    }, 600 + room.pattern.length * 680)
  );
}
function openPattern() {
  ensureAudio();
  state.boardSeen = true;
  state.patInput = [];
  renderPatDots();
  $('patSheet').classList.remove('shake');
  $('patOverlay').hidden = false;
  hideClue();
  playSequence();
}
function closePattern() {
  clearFlashTimers();
  state.patPlaying = false;
  $('patOverlay').hidden = true;
  lanterns.forEach((l) => (l.mat.emissiveIntensity = LANTERN_IDLE));
}
function patPress(i) {
  if (state.patPlaying || currentStep() !== 'pattern') return;
  ensureAudio();
  flashLantern(i, 250, true);
  const expected = room.pattern[state.patInput.length];
  if (i === expected) {
    state.patInput.push(i);
    renderPatDots();
    if (state.patInput.length === room.pattern.length) {
      $('patStatus').textContent = 'The lanterns hum happily!';
      clearFlashTimers();
      flashTimers.push(
        setTimeout(() => {
          closePattern();
          completeStep();
        }, 450)
      );
    }
  } else {
    sfx.buzz();
    const sheet = $('patSheet');
    sheet.classList.remove('shake');
    void sheet.offsetWidth;
    sheet.classList.add('shake');
    state.patInput = [];
    renderPatDots();
    $('patStatus').textContent = 'Oops! Watch again...';
    clearFlashTimers();
    flashTimers.push(setTimeout(() => playSequence(), 750));
  }
}

window.addEventListener('keydown', (e) => {
  if (!$('padOverlay').hidden) {
    if (/^[0-9]$/.test(e.key)) padKey(e.key);
    else if (e.key === 'Backspace') padKey('del');
    else if (e.key === 'Enter') padKey('go');
    else if (e.key === 'Escape') closePad();
  } else if (!$('patOverlay').hidden) {
    if (/^[1-4]$/.test(e.key)) patPress(Number(e.key) - 1);
    else if (e.key === 'Escape') closePattern();
  }
});

/* ---------- gameplay ---------- */

function lookAt(worldPos) {
  state.ratYaw = Math.atan2(worldPos.x - rat.position.x, worldPos.z - rat.position.z);
  if (!reduceMotion) state.hopT = 0;
}

function hintFor(spec) {
  return room.difficulty === 0 ? spec.hint : spec.riddle;
}

function onTap(id, point) {
  if (state.phase !== 'playing' || state.paused) return;
  ensureAudio();
  if (!$('patOverlay').hidden) {
    if (id === 'board' && !state.patPlaying) {
      state.patInput = [];
      renderPatDots();
      playSequence();
    }
    return;
  }
  if (!$('padOverlay').hidden) return;
  if (!$('confirmCard').hidden) $('confirmCard').hidden = true;
  state.started = true;
  const it = interactables.get(id);
  it.pop = 0;
  sfx.squeak();
  const wp = new THREE.Vector3();
  it.root.getWorldPosition(wp);
  lookAt(wp);
  if (!reduceMotion) {
    camFocus.pos.copy(wp);
    camFocus.t = 0;
  }
  if (point) dust(point);

  if (it.type === 'door') {
    hideClue();
    onDoorTap();
    return;
  }
  if (it.sparkle) it.sparkle.visible = false;
  it.seen = true;

  if (it.type === 'clue') {
    const c = room.clues[id];
    showClue(THEME.clues[id].text(ORD[c.position], c.position + 1, c.digit));
    if (!state.found.has(id)) {
      state.found.add(id);
      markNote(c.position, c.digit);
    }
  } else if (it.type === 'note') {
    state.noteSeen = true;
    showClue(`A crumpled note: "${hintFor(THEME.hides[room.hide])}"`);
  } else if (it.type === 'board') {
    state.boardSeen = true;
    flashSequenceOnBoard();
    showClue(
      currentStep() === 'pattern'
        ? 'The lantern board glows in a pattern. Tap the door when you can repeat it!'
        : 'The lantern board glows in a pattern. Remember it!'
    );
  } else if (it.type === 'hide') {
    const spec = THEME.hides[id];
    if (id === room.hide && !state.keyFound) {
      revealKey(it);
      showClue(spec.found);
    } else {
      showClue(spec.plain);
    }
  } else if (id === 'window') {
    showClue(THEME.moon);
  }
}

function flashSequenceOnBoard() {
  clearFlashTimers();
  room.pattern.forEach((s, k) => {
    flashTimers.push(
      setTimeout(() => {
        lanterns[s].mat.emissiveIntensity = 2.4;
        sfx.note(s);
        setTimeout(() => (lanterns[s].mat.emissiveIntensity = LANTERN_IDLE), 420);
      }, 300 + k * 680)
    );
  });
}

function onDoorTap() {
  if (isSolved()) return;
  const type = currentStep();
  if (type === 'code') {
    openPad();
  } else if (type === 'pattern') {
    openPattern();
  } else if (state.hasKey) {
    state.hasKey = false;
    setInventory(false);
    sfx.click();
    completeStep();
  } else {
    sfx.buzz();
    showClue('This lock needs a tiny key. Where would a rat hide one?');
  }
}

function revealKey(it) {
  state.keyFound = true;
  state.hasKey = true;
  it.root.getWorldPosition(state.keyFrom);
  state.keyFrom.y += it.sparkleY * 0.6;
  keyMesh.position.copy(state.keyFrom);
  keyMesh.scale.setScalar(1);
  keyMesh.visible = true;
  state.keyAnim = 0;
  sfx.pop();
  setInventory(true);
}

function completeStep() {
  const idx = state.step;
  lightMats[idx].color.set(0x59e08a);
  lightMats[idx].emissive.set(0x35d06a);
  state.step++;
  sfx.chime();
  if (!reduceMotion) state.hopT = 0;
  renderSteps();
  if (isSolved()) {
    beginEscape();
  } else {
    toast(`Lock ${idx + 1} is open! Next: the ${STEP_META[currentStep()].name}.`, 2600);
  }
}

function beginEscape() {
  state.finalTime = state.elapsed;
  state.phase = 'escaping';
  hideClue();
  const door = interactables.get('door');
  if (door.sparkle) door.sparkle.visible = false;
  state.escapeFrom.copy(rat.position);
  state.escapeT = 0;
  state.doorT = 0;
}

function recordLocal(t) {
  if (!stats.days[todayKey]) {
    stats.days[todayKey] = { time: t, hint: state.hintUsed };
    stats.total += 1;
    stats.streak = stats.lastDate === yesterdayKey ? stats.streak + 1 : 1;
    stats.longest = Math.max(stats.longest, stats.streak);
    stats.lastDate = todayKey;
  }
  const newBest = stats.best === null || t < stats.best;
  if (newBest) stats.best = t;
  saveStats();
  return newBest;
}

function finish() {
  state.phase = 'won';
  setMusicLevel(0.5);
  rat.visible = false;
  const t = state.finalTime;
  burst(new THREE.Vector3(DOOR_POS.x, 2.2, -3.2));
  sfx.jingle();
  if (syncRuns) {
    const saving = submitRun(t, state.hintUsed);
    setTimeout(async () => {
      const res = await Promise.race([saving, new Promise((resolve) => setTimeout(() => resolve({ ok: false }), 4000))]);
      if (res.ok) {
        const d = res.data;
        stats.days[todayKey] = { time: t, hint: state.hintUsed };
        stats.best = d.best_time === null ? null : Number(d.best_time);
        stats.streak = d.streak;
        stats.longest = d.longest_streak;
        stats.total = d.total_escapes;
        stats.lastDate = todayKey;
        profile.coins = d.coins;
        state.coinsEarned = d.already ? 0 : d.coins_earned;
        showResult(t, d.is_new_best);
      } else {
        state.syncPending = true;
        showResult(t, recordLocal(t));
      }
    }, 900);
    return;
  }
  const newBest = recordLocal(t);
  setTimeout(() => showResult(t, newBest), 900);
}

/* ---------- hint ---------- */

function nextTarget() {
  const type = currentStep();
  if (type === 'code') return CLUE_IDS.find((id) => !state.found.has(id)) ?? 'door';
  if (type === 'pattern') return state.boardSeen ? 'door' : 'board';
  if (state.hasKey) return 'door';
  return state.noteSeen ? room.hide : 'note';
}
function askHint() {
  if (state.phase !== 'playing' || state.paused || state.hintUsed) return;
  hideClue();
  $('confirmText').textContent = `Use your daily hint? It adds ${HINT_PENALTY} seconds to your time.`;
  $('confirmCard').hidden = false;
}
function applyHint() {
  $('confirmCard').hidden = true;
  if (state.hintUsed || state.phase !== 'playing') return;
  state.hintUsed = true;
  state.started = true;
  state.elapsed += HINT_PENALTY;
  $('hintBtn').disabled = true;
  const id = nextTarget();
  const it = interactables.get(id);
  const wp = new THREE.Vector3();
  it.root.getWorldPosition(wp);
  hintArrow.position.set(wp.x, wp.y + it.sparkleY + 0.55, wp.z);
  hintArrow.userData.baseY = hintArrow.position.y;
  hintArrow.visible = true;
  state.hintT = 0;
  sfx.pop();
  toast(`Hint: look at the ${it.label}! (+${HINT_PENALTY}s)`, 3200);
}

/* ---------- pause ---------- */

function pauseGame() {
  if (state.phase !== 'playing' || state.paused) return;
  state.paused = true;
  setMusicLevel(0.25);
  $('pauseScreen').hidden = false;
}
function resumeGame() {
  state.paused = false;
  setMusicLevel(1);
  $('pauseScreen').hidden = true;
  clock.getDelta();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'playing' && state.started) pauseGame();
});

/* ---------- result ---------- */

let countdownTimer = 0;
function tickCountdown() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const ms = next - now;
  if (ms <= 0 && !override) {
    clearInterval(countdownTimer);
    $('countdownLine').hidden = true;
    $('newRoomBtn').hidden = false;
    return;
  }
  const s = Math.max(0, Math.floor(ms / 1000));
  $('countdown').textContent = `${pad2(Math.floor(s / 3600))}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`;
}
function showResult(time, newBest) {
  $('hud').hidden = true;
  $('strip').hidden = true;
  $('inv').hidden = true;
  closePad();
  closePattern();
  $('confirmCard').hidden = true;
  hideClue();
  const hint = stats.days[todayKey]?.hint ?? state.hintUsed;
  $('resultTime').textContent = fmt(time);
  $('resultHint').textContent = hint ? `Hint used (+${HINT_PENALTY}s)` : 'No hint. Nicely done!';
  $('resultFlag').hidden = !newBest;
  renderCoinsLine();
  $('closetBtn2').hidden = !(closet.available && profile);
  $('statBest').textContent = stats.best === null ? '-' : fmt(stats.best);
  $('statStreak').textContent = stats.streak;
  $('statTotal').textContent = stats.total;
  $('resultScreen').hidden = false;
  tickCountdown();
  clearInterval(countdownTimer);
  countdownTimer = setInterval(tickCountdown, 500);
}

function shareText() {
  const day = stats.days[todayKey];
  const t = day?.time ?? state.finalTime;
  const hint = day?.hint ?? state.hintUsed;
  return `🐀 Daily Rat Room #${roomNumber} ${THEME.emoji}\n⏱ ${fmt(t)} (${hint ? `hint +${HINT_PENALTY}s` : 'no hint'})\n🔥 Streak: ${stats.streak}`;
}
async function share() {
  const text = shareText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {}
    ta.remove();
  }
  toast('Copied!');
}

/* ---------- particles ---------- */

const particles = [];
const confettiGeo = new THREE.PlaneGeometry(0.14, 0.14);
const confettiMats = [0xff9fbc, 0xffd75e, 0x9fe3c3, 0x9fc8ff, 0xd3b3ff].map(
  (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
);
const dustGeo = new THREE.SphereGeometry(0.08, 8, 6);
const dustMat = new THREE.MeshBasicMaterial({ color: 0xf3ecfa, transparent: true, opacity: 0.7 });
function burst(origin) {
  const n = reduceMotion ? 16 : 90;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
    m.position.copy(origin);
    scene.add(m);
    particles.push({
      kind: 'confetti',
      m,
      v: new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 4, (Math.random() - 0.2) * 5),
      spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
      life: 2.2 + Math.random() * 0.8,
      max: 3,
    });
  }
}
function dust(point) {
  if (reduceMotion) return;
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat);
    m.position.copy(point);
    scene.add(m);
    particles.push({
      kind: 'dust',
      m,
      v: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6),
      spin: new THREE.Vector3(),
      life: 0.5,
      max: 0.5,
    });
  }
}

/* ---------- input ---------- */

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(pickMeshes, false);
  return hits.length ? { id: hits[0].object.userData.pickId, point: hits[0].point } : null;
}

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (closet.open) {
    closet.dragging = true;
    closet.dragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  drag = { x: e.clientX, y: e.clientY, moved: false, az0: orbit.az };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (closet.open) {
    if (closet.dragging) {
      previewModel.rat.rotation.y += (e.clientX - closet.dragX) * 0.012;
      closet.dragX = e.clientX;
    }
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 8 || Math.abs(e.clientY - drag.y) > 8) drag.moved = true;
  if (drag.moved) orbit.az = clamp(drag.az0 + dx * 0.004, -0.35, 0.35);
});
canvas.addEventListener('pointerup', (e) => {
  if (closet.open) {
    closet.dragging = false;
    closet.holdT = 0;
    return;
  }
  if (!drag) return;
  const wasTap = !drag.moved;
  drag = null;
  if (!wasTap) return;
  const hit = pick(e);
  if (hit) onTap(hit.id, hit.point);
  else hideClue();
});
canvas.addEventListener('pointercancel', () => {
  drag = null;
  closet.dragging = false;
});

/* ---------- main loop ---------- */

let time = 0;
const clock = new THREE.Clock();
const shortest = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const ESCAPE_TO = new THREE.Vector3(DOOR_POS.x, 0.05, -4.3);
const tmpV = new THREE.Vector3();

function update(dt) {
  time += dt;

  if (state.phase === 'playing' && state.started && !state.paused) state.elapsed += dt;
  if (!$('hud').hidden) $('timer').textContent = fmt(state.phase === 'playing' ? state.elapsed : state.finalTime || state.elapsed);

  orbit.cur += (orbit.az - orbit.cur) * Math.min(1, dt * 8);
  const sway = reduceMotion ? 0 : Math.sin(time * 0.35) * 0.03;
  const a = CAM_BASE_ANGLE + orbit.cur + sway;
  const r = CAM_BASE_RADIUS * camScale;
  camera.position.set(CAM_TARGET.x + Math.sin(a) * r, CAM_HEIGHT * (0.85 + 0.15 * camScale), CAM_TARGET.z + Math.cos(a) * r);
  camFocus.t += dt;
  const w = camFocus.t < 1.2 ? Math.sin((camFocus.t / 1.2) * Math.PI) : 0;
  lookTarget.copy(CAM_TARGET).lerp(camFocus.pos, 0.2 * w);
  camera.lookAt(lookTarget);

  interactables.forEach((it) => {
    if (it.pop >= 0) {
      it.pop += dt;
      const p = it.pop / 0.35;
      it.root.scale.setScalar(p >= 1 ? 1 : 1 + 0.14 * Math.sin(p * Math.PI));
      if (p >= 1) it.pop = -1;
    }
    if (it.sparkle && it.sparkle.visible) {
      it.sparkle.rotation.y += dt * 2.4;
      it.sparkle.position.y = it.sparkle.userData.baseY + Math.sin(time * 3) * 0.08;
    }
  });

  if (state.hintT >= 0) {
    state.hintT += dt;
    hintArrow.position.y = hintArrow.userData.baseY + Math.sin(time * 8) * 0.15;
    hintArrow.rotation.y += dt * 3;
    if (state.hintT > 3.5) {
      state.hintT = -1;
      hintArrow.visible = false;
    }
  }

  if (state.keyAnim >= 0) {
    state.keyAnim += dt;
    const k = state.keyAnim;
    keyMesh.rotation.y += dt * 6;
    if (k < 0.6) {
      keyMesh.position.y = state.keyFrom.y + Math.sin((k / 0.6) * Math.PI * 0.5) * 1.0;
    } else if (k < 1.1) {
      keyMesh.scale.setScalar(clamp(1 - (k - 0.6) / 0.5, 0.001, 1));
    } else {
      keyMesh.visible = false;
      state.keyAnim = -1;
    }
  }

  if (state.phase === 'escaping') {
    state.escapeT += dt;
    state.doorT = clamp(state.escapeT / 0.8, 0, 1);
  } else if (state.phase === 'won') {
    state.doorT = 1;
  }
  doorPivot.rotation.y = -1.9 * (1 - Math.pow(1 - state.doorT, 3));

  if (state.phase === 'escaping') {
    const t = state.escapeT;
    const u = clamp((t - 0.5) / 1.1, 0, 1);
    rat.position.lerpVectors(state.escapeFrom, ESCAPE_TO, easeInOut(u));
    rat.position.y = 0.05 + (u > 0 && u < 1 ? Math.abs(Math.sin(u * Math.PI * 5)) * 0.25 : 0);
    state.ratYaw = Math.atan2(ESCAPE_TO.x - state.escapeFrom.x, ESCAPE_TO.z - state.escapeFrom.z);
    rat.rotation.y += shortest(state.ratYaw - rat.rotation.y) * Math.min(1, dt * 12);
    const shrink = 1 - clamp((t - 1.6) / 0.35, 0, 1);
    rat.scale.setScalar(Math.max(shrink, 0.001));
    if (t >= 1.95) finish();
  } else if (rat.visible) {
    rat.rotation.y += shortest(state.ratYaw - rat.rotation.y) * Math.min(1, dt * 8);
    let hop = 0;
    if (state.hopT >= 0) {
      state.hopT += dt;
      const h = state.hopT / 0.4;
      if (h >= 1) state.hopT = -1;
      else hop = Math.sin(h * Math.PI) * 0.35;
    }
    rat.position.y = 0.05 + hop;
    const breathe = reduceMotion ? 0 : Math.sin(time * 3) * 0.02;
    rat.scale.set(1, 1 + breathe, 1);
    if (ratParts.head && !reduceMotion) ratParts.head.rotation.x = Math.sin(time * 1.6) * 0.04;
    if (ratParts.tail && !reduceMotion) ratParts.tail.rotation.y = Math.sin(time * 2.6) * 0.18 + (state.hopT >= 0 ? 0.25 : 0);
    ratParts.ears.forEach((e) => {
      e.ear.rotation.z = e.base + (reduceMotion ? 0 : Math.sin(time * 2.2 + e.s) * 0.06);
    });
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.v.y -= (p.kind === 'dust' ? 1.5 : 9) * dt;
    p.m.position.addScaledVector(p.v, dt);
    if (p.kind === 'dust') {
      p.m.scale.setScalar(Math.max(p.life / p.max, 0.001));
    } else {
      p.m.rotation.x += p.spin.x * dt;
      p.m.rotation.y += p.spin.y * dt;
    }
    if (p.life <= 0) {
      scene.remove(p.m);
      particles.splice(i, 1);
    }
  }
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  update(dt);
  if (closet.open) updatePreview(dt);
  renderer.render(closet.open ? previewScene : scene, closet.open ? previewCam : camera);
}

/* ---------- server ---------- */

let sb = null;
let session = null;
let profile = null;

const loadPending = () => {
  try {
    const list = JSON.parse(storage.get('drr-pending'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const savePending = (list) => storage.set('drr-pending', JSON.stringify(list));
const isRejection = (e) => /out of range|implausible|missing fields|not signed in|no profile/.test(e?.message || '');

function readAuthError() {
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const msg = params.get('error_description') || hash.get('error_description');
  if (msg || params.has('error') || hash.has('error')) {
    history.replaceState(null, '', location.pathname + (override ? `?date=${todayKey}` : ''));
  }
  return msg || null;
}

let authMode = 'signin';
let recovering = false;
let authBusy = false;

const AUTH_MODES = {
  signin: { msg: 'Sign in to play.', submit: 'Sign in', toggle: 'New here? Create an account', name: false, email: true, pass: true, forgot: true, passAuto: 'current-password' },
  signup: { msg: 'Create your account.', submit: 'Create account', toggle: 'Already have an account? Sign in', name: true, email: true, pass: true, forgot: false, passAuto: 'new-password' },
  reset: { msg: "Enter your email and we'll send a reset link.", submit: 'Send reset link', toggle: 'Back to sign in', name: false, email: true, pass: false, forgot: false, passAuto: 'current-password' },
  newpass: { msg: 'Choose a new password.', submit: 'Save password', toggle: null, name: false, email: false, pass: true, forgot: false, passAuto: 'new-password' },
};

function setLoginMsg(text, kind = '') {
  const el = $('loginMsg');
  el.textContent = text;
  el.className = kind ? `how ${kind}` : 'how';
}
function setMode(mode, message, kind) {
  authMode = mode;
  const m = AUTH_MODES[mode];
  setLoginMsg(message ?? m.msg, kind);
  $('nameInput').hidden = !m.name;
  $('emailInput').hidden = !m.email;
  $('passInput').hidden = !m.pass;
  $('passInput').autocomplete = m.passAuto;
  $('authSubmit').textContent = m.submit;
  $('toggleMode').hidden = !m.toggle;
  if (m.toggle) $('toggleMode').textContent = m.toggle;
  $('forgotBtn').hidden = !m.forgot;
  $('authForm').hidden = false;
  $('authLinks').hidden = mode === 'newpass';
  $('loginNote').hidden = mode === 'newpass' || mode === 'reset';
  $('loginScreen').hidden = false;
}
function showLoginMessage(text, kind) {
  setLoginMsg(text, kind);
  $('authForm').hidden = true;
  $('authLinks').hidden = true;
  $('loginNote').hidden = true;
  $('loginScreen').hidden = false;
}

function friendlyAuthError(raw) {
  const msg = String(raw || '').replace(/\+/g, ' ');
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match.";
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already (been )?registered/i.test(msg)) return 'That email already has an account. Try signing in.';
  if (/saving new user|invite list|only email/i.test(msg)) return "That email isn't on the invite list yet. Ask for an invite, then try again.";
  if (/rate limit|too many|security purposes/i.test(msg)) return 'Too many tries. Wait a few minutes and try again.';
  if (/not authorized|error sending|smtp/i.test(msg)) return "We can't send emails yet. Tell whoever runs the game that email sending isn't set up.";
  if (/password/i.test(msg)) return msg;
  if (/invalid or has expired|otp_expired/i.test(msg)) return 'That link has expired. Request a new one.';
  return `Something went wrong: ${msg || 'unknown error'}`;
}

async function enterAfterAuth() {
  await loadServerData();
  $('passInput').value = '';
  $('loginScreen').hidden = true;
  enterGame();
}

async function runAuth(mode, { email, password, name }) {
  const redirect = location.origin + location.pathname;
  if (mode === 'signin') {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    session = data.session;
    await enterAfterAuth();
  } else if (mode === 'signup') {
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { display_name: name }, emailRedirectTo: redirect },
    });
    if (error) throw error;
    if (data.session) {
      session = data.session;
      await enterAfterAuth();
    } else {
      $('passInput').value = '';
      setMode('signin', 'Almost there! We sent a confirmation link to your email. Click it, then sign in.', 'ok');
    }
  } else if (mode === 'reset') {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect });
    if (error) throw error;
    setMode('signin', 'If that email has an account, a reset link is on its way.', 'ok');
  } else if (mode === 'newpass') {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw error;
    recovering = false;
    await enterAfterAuth();
  }
}

async function onAuthSubmit(e) {
  e.preventDefault();
  if (authBusy) return;
  const m = AUTH_MODES[authMode];
  const email = $('emailInput').value.trim().toLowerCase();
  const password = $('passInput').value;
  const name = $('nameInput').value.trim();
  if (m.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    setLoginMsg('Enter a valid email address.', 'err');
    return;
  }
  if (m.pass && password.length < 8) {
    setLoginMsg('Use a password with at least 8 characters.', 'err');
    return;
  }
  if (authMode === 'signup' && !name) {
    setLoginMsg('Pick a display name.', 'err');
    return;
  }
  authBusy = true;
  $('authSubmit').disabled = true;
  try {
    await runAuth(authMode, { email, password, name });
  } catch (err) {
    setLoginMsg(friendlyAuthError(err?.message), 'err');
  } finally {
    authBusy = false;
    $('authSubmit').disabled = false;
  }
}

async function signOut() {
  try {
    await sb.auth.signOut();
  } catch {}
  location.reload();
}

async function flushPending() {
  const mine = loadPending().filter((r) => r.uid === session.user.id);
  const others = loadPending().filter((r) => r.uid !== session.user.id);
  const rest = [];
  for (const run of mine) {
    try {
      const { error } = await sb.rpc('submit_run', { p_date: run.date, p_time: run.time, p_hint: run.hint });
      if (error && !isRejection(error)) rest.push(run);
    } catch {
      rest.push(run);
    }
  }
  savePending([...others, ...rest]);
}

async function submitRun(time, hint) {
  const run = { uid: session.user.id, date: todayKey, time, hint };
  try {
    const { data, error } = await sb.rpc('submit_run', { p_date: run.date, p_time: run.time, p_hint: run.hint });
    if (error) throw error;
    return { ok: true, data };
  } catch (e) {
    if (!isRejection(e)) savePending([...loadPending(), run]);
    return { ok: false };
  }
}

async function loadServerData() {
  await flushPending();
  const profileQuery = sb.from('profiles').select('*').eq('id', session.user.id).single();
  const runsQuery = syncRuns
    ? sb.from('runs').select('play_date,time_seconds,hint_used').order('play_date', { ascending: false }).limit(500)
    : Promise.resolve({ data: [], error: null });
  const [p, r] = await Promise.all([profileQuery, runsQuery]);
  if (p.error) throw p.error;
  if (r.error) throw r.error;
  profile = p.data;
  closet.outfit = profile.outfit && typeof profile.outfit === 'object' ? { ...profile.outfit } : {};
  try {
    const [cat, inv] = await Promise.all([
      sb.from('shop_items').select('id,slot,name,price,sort').order('sort', { ascending: true }),
      sb.from('inventory').select('item_id'),
    ]);
    if (!cat.error && !inv.error && cat.data?.length) {
      closet.items = cat.data.filter((i) => ITEM_UI[i.id]);
      closet.owned = new Set(inv.data.map((r) => r.item_id));
      closet.available = closet.items.length > 0;
    }
  } catch {}
  if (!syncRuns) return;
  const days = {};
  r.data.forEach((row) => {
    days[row.play_date] = { time: Number(row.time_seconds), hint: row.hint_used };
  });
  const alive = profile.last_played && profile.last_played >= yesterdayKey;
  Object.assign(stats, {
    days,
    best: profile.best_time === null ? null : Number(profile.best_time),
    streak: alive ? profile.streak : 0,
    longest: profile.longest_streak,
    total: profile.total_escapes,
    lastDate: profile.last_played,
  });
}

async function connectServer() {
  const mod = await import('@supabase/supabase-js');
  sb = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      recovering = true;
      setMode('newpass');
    }
  });
}

/* ---------- closet ---------- */

const SLOTS = [
  { id: 'fur', label: 'Fur', icon: '🎨' },
  { id: 'hat', label: 'Hats', icon: '🎩' },
  { id: 'face', label: 'Face', icon: '👓' },
  { id: 'neck', label: 'Neck', icon: '🎀' },
  { id: 'back', label: 'Back', icon: '🦸' },
];
const closet = {
  available: false,
  open: false,
  slot: 'hat',
  items: [],
  owned: new Set(),
  outfit: {},
  tryOn: null,
  returnTo: 'start',
  queue: Promise.resolve(),
  busy: false,
  yawTarget: 0.5,
  holdT: 0,
  dragging: false,
  dragX: 0,
};
function layoutPreviewCamera() {
  if (!previewCam) return;
  const aspect = window.innerWidth / window.innerHeight;
  previewCam.aspect = aspect;
  previewCam.fov = aspect < 1 ? 50 : 42;
  previewCam.updateProjectionMatrix();
  const dist = aspect < 1 ? 7.6 : 6.4;
  previewCam.position.set(0, 1.9, dist);
  previewCam.lookAt(0, aspect < 1 ? -0.35 : -0.15, 0);
}

function ensurePreview() {
  if (previewScene) return;
  previewScene = new THREE.Scene();
  previewScene.background = new THREE.Color(0x2b2640);
  previewScene.add(new THREE.HemisphereLight(0xfff1e0, 0x4a4068, 1.15));
  const light = new THREE.DirectionalLight(0xffe2b8, 2.0);
  light.position.set(2, 5, 4);
  previewScene.add(light);
  const stage = new THREE.Mesh(cyl(1.5, 1.6, 0.18, 40), mat(0x5b4b7a));
  stage.position.y = -0.09;
  previewScene.add(stage);
  const ring = new THREE.Mesh(cyl(1.15, 1.15, 0.02, 40), mat(0xf59fb7));
  ring.position.y = 0.005;
  previewScene.add(ring);
  previewModel = createRatModel();
  previewModel.rat.position.set(0, 0.03, 0);
  previewModel.rat.rotation.y = 0.5;
  previewScene.add(previewModel.rat);
  previewCam = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  layoutPreviewCamera();
}

function updatePreview(dt) {
  const r = previewModel.rat;
  if (!closet.dragging) {
    if (closet.holdT > 0) {
      closet.holdT -= dt;
      r.rotation.y += shortest(closet.yawTarget - r.rotation.y) * Math.min(1, dt * 6);
    } else if (!reduceMotion) {
      r.rotation.y += dt * 0.5;
    }
  }
  if (reduceMotion) return;
  r.scale.set(1, 1 + Math.sin(time * 3) * 0.02, 1);
  previewModel.ratParts.tail.rotation.y = Math.sin(time * 2.6) * 0.18;
  previewModel.ratParts.ears.forEach((e) => {
    e.ear.rotation.z = e.base + Math.sin(time * 2.2 + e.s) * 0.06;
  });
}

const itemById = (id) => closet.items.find((i) => i.id === id);
const isOwned = (it) => it.price === 0 || closet.owned.has(it.id);

function previewOutfit() {
  const o = { ...closet.outfit };
  const t = closet.tryOn && itemById(closet.tryOn);
  if (t) o[t.slot] = t.id;
  return o;
}
function refreshPreview() {
  applyOutfit(previewModel, previewOutfit());
}

function refreshUserLine() {
  if (profile) $('startUser').textContent = `${profile.display_name}  ·  🪙 ${profile.coins}`;
}
function renderCoinsLine() {
  const el = $('resultCoins');
  if (state.syncPending) {
    el.textContent = 'Saved on this device. It will sync when you are back online.';
    el.hidden = false;
  } else if (profile) {
    el.textContent = state.coinsEarned > 0 ? `+${state.coinsEarned} 🪙  ·  ${profile.coins} total` : `🪙 ${profile.coins} total`;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

function friendlyShopError(raw) {
  const msg = String(raw || '');
  if (/not enough coins/i.test(msg)) return 'Not enough coins yet. Escape more rooms to earn them!';
  if (/already owned/i.test(msg)) return 'You already own that.';
  return 'Could not do that. Please try again.';
}

function renderClosetAction() {
  const buy = $('closetBuy');
  const note = $('closetNote');
  const it = closet.tryOn && itemById(closet.tryOn);
  if (!it) {
    buy.hidden = true;
    note.textContent = 'Tap an item to try it on.';
    return;
  }
  const need = it.price - profile.coins;
  note.textContent = need > 0 ? `${it.name} costs 🪙 ${it.price}. You need ${need} more.` : `${it.name}: 🪙 ${it.price}`;
  buy.hidden = false;
  buy.disabled = need > 0 || closet.busy;
  buy.textContent = `Buy for 🪙 ${it.price}`;
}

function renderCloset() {
  $('closetCoins').textContent = `🪙 ${profile.coins}`;
  const tabs = $('closetTabs');
  tabs.innerHTML = '';
  SLOTS.forEach((sl) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab' + (sl.id === closet.slot ? ' on' : '');
    b.textContent = `${sl.icon} ${sl.label}`;
    b.addEventListener('click', () => {
      closet.slot = sl.id;
      closet.tryOn = null;
      refreshPreview();
      renderCloset();
    });
    tabs.appendChild(b);
  });
  const grid = $('closetGrid');
  grid.innerHTML = '';
  const items = closet.items.filter((i) => i.slot === closet.slot);
  if (closet.slot !== 'fur') items.unshift({ id: null, slot: closet.slot, name: 'None', price: 0 });
  items.forEach((it) => {
    const worn = closet.outfit[it.slot] ?? (it.slot === 'fur' ? 'fur_lilac' : null);
    const equipped = worn === it.id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item' + (equipped ? ' equipped' : '') + (closet.tryOn && closet.tryOn === it.id ? ' selected' : '') + (it.id && !isOwned(it) ? ' locked' : '');
    const look = it.id ? ITEM_UI[it.id] : null;
    const icon = document.createElement('span');
    icon.className = 'icon';
    if (look && look.color !== undefined) {
      icon.classList.add('swatch');
      icon.style.background = `#${look.color.toString(16).padStart(6, '0')}`;
    } else {
      icon.textContent = look?.icon ?? '🚫';
    }
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = it.name;
    const status = document.createElement('span');
    status.className = 'status';
    status.textContent = equipped ? 'Wearing' : !it.id || isOwned(it) ? 'Owned' : `🪙 ${it.price}`;
    b.append(icon, name, status);
    b.addEventListener('click', () => onItemTap(it));
    grid.appendChild(b);
  });
  renderClosetAction();
}

function onItemTap(it) {
  ensureAudio();
  sfx.pop();
  closet.slot = it.slot;
  if (!it.id || isOwned(it)) {
    closet.tryOn = null;
    equip(it.slot, it.id);
  } else {
    closet.tryOn = it.id;
    refreshPreview();
    renderCloset();
  }
  closet.yawTarget = ITEM_UI[it.id]?.yaw ?? 0.5;
  closet.holdT = 2.4;
}

function equip(slot, itemId) {
  const prev = closet.outfit[slot];
  if (itemId) closet.outfit[slot] = itemId;
  else delete closet.outfit[slot];
  profile.outfit = { ...closet.outfit };
  applyOutfit(ratModel, closet.outfit);
  refreshPreview();
  renderCloset();
  closet.queue = closet.queue
    .then(async () => {
      const { error } = await sb.rpc('equip_item', { p_slot: slot, p_item: itemId });
      if (!error) return;
      if (prev) closet.outfit[slot] = prev;
      else delete closet.outfit[slot];
      profile.outfit = { ...closet.outfit };
      applyOutfit(ratModel, closet.outfit);
      if (closet.open) {
        refreshPreview();
        renderCloset();
      }
      toast('Could not save that outfit. Please try again.');
    })
    .catch(() => {});
}

async function buyTryOn() {
  const it = closet.tryOn && itemById(closet.tryOn);
  if (!it || closet.busy) return;
  closet.busy = true;
  renderClosetAction();
  try {
    const { data, error } = await sb.rpc('buy_item', { p_item: it.id });
    if (error) throw error;
    profile.coins = data.coins;
    closet.owned.add(it.id);
    closet.tryOn = null;
    sfx.chime();
    toast(`You bought the ${it.name.toLowerCase()}!`);
    equip(it.slot, it.id);
  } catch (e) {
    toast(friendlyShopError(e?.message));
  } finally {
    closet.busy = false;
    renderCloset();
  }
}

function openCloset(returnTo) {
  if (!closet.available || !profile) return;
  ensurePreview();
  closet.open = true;
  closet.returnTo = returnTo;
  closet.tryOn = null;
  $('startScreen').hidden = true;
  $('resultScreen').hidden = true;
  $('closetScreen').hidden = false;
  previewModel.rat.rotation.y = 0.5;
  closet.yawTarget = 0.5;
  closet.holdT = 1.5;
  applyOutfit(previewModel, closet.outfit);
  renderCloset();
  layoutPreviewCamera();
}
function closeCloset() {
  closet.open = false;
  closet.tryOn = null;
  $('closetScreen').hidden = true;
  $(closet.returnTo === 'result' ? 'resultScreen' : 'startScreen').hidden = false;
  refreshUserLine();
  renderCoinsLine();
}

/* ---------- boot ---------- */

function startPlaying() {
  ensureAudio();
  startMusic();
  sfx.click();
  $('startScreen').hidden = true;
  $('hud').hidden = false;
  $('strip').hidden = false;
  renderSteps();
  state.phase = 'playing';
  clock.getDelta();
}

function init() {
  buildBase();
  THEME_BUILDERS[room.theme]();
  buildRat();
  buildPad();
  buildPatternUi();
  $('roomLabel').innerHTML = `<span class="long">Room </span>#${roomNumber}`;
  $('startRoom').textContent = `Room #${roomNumber} · ${THEME.name}`;
  $('startFlavor').textContent = THEME.flavor;
  updateMuteIcon();
  $('muteBtn').addEventListener('click', () => {
    muted = !muted;
    storage.set('drr-muted', muted ? '1' : '0');
    updateMuteIcon();
    applyMute();
    if (!muted) {
      ensureAudio();
      startMusic();
      sfx.click();
    }
  });
  $('playBtn').addEventListener('click', startPlaying);
  $('clueClose').addEventListener('click', hideClue);
  $('shareBtn').addEventListener('click', share);
  $('hintBtn').addEventListener('click', askHint);
  $('confirmYes').addEventListener('click', applyHint);
  $('confirmNo').addEventListener('click', () => ($('confirmCard').hidden = true));
  $('pauseBtn').addEventListener('click', pauseGame);
  $('resumeBtn').addEventListener('click', resumeGame);
  $('newRoomBtn').addEventListener('click', () => location.reload());
  $('authForm').addEventListener('submit', onAuthSubmit);
  $('toggleMode').addEventListener('click', () => setMode(authMode === 'signin' ? 'signup' : 'signin'));
  $('forgotBtn').addEventListener('click', () => setMode('reset'));
  $('signOutBtn').addEventListener('click', signOut);
  $('closetBtn').addEventListener('click', () => openCloset('start'));
  $('closetBtn2').addEventListener('click', () => openCloset('result'));
  $('closetBack').addEventListener('click', closeCloset);
  $('closetBuy').addEventListener('click', buyTryOn);

  window.__drr = { room, state, todayKey, roomNumber, generateRoom, isSolvable, difficultyFor, THEMES };
  frame();
  boot();
}

function enterGame() {
  $('startStreak').textContent = stats.streak > 0 ? `🔥 ${stats.streak}-day streak` : 'Escape today to start a streak!';
  if (profile) {
    refreshUserLine();
    $('startUser').hidden = false;
    $('signOutBtn').hidden = false;
    $('closetBtn').hidden = !closet.available;
    applyOutfit(ratModel, closet.outfit);
  }
  const done = stats.days[todayKey];
  if (done) {
    state.phase = 'won';
    state.step = 3;
    state.finalTime = done.time;
    state.doorT = 1;
    rat.visible = false;
    lightMats.forEach((m) => {
      m.color.set(0x59e08a);
      m.emissive.set(0x35d06a);
    });
    interactables.forEach((it) => it.sparkle && (it.sparkle.visible = false));
    $('startScreen').hidden = true;
    showResult(done.time, false);
  }
}

async function boot() {
  if (!serverMode) {
    enterGame();
    return;
  }
  try {
    const authError = readAuthError();
    recovering = /(^|[#&])type=recovery/.test(location.hash);
    await connectServer();
    const { data } = await sb.auth.getSession();
    session = data.session;
    if (recovering && session) {
      setMode('newpass');
      return;
    }
    if (!session) {
      setMode('signin', authError ? friendlyAuthError(authError) : undefined, authError ? 'err' : undefined);
      return;
    }
    await enterAfterAuth();
  } catch (e) {
    showLoginMessage('Could not reach the server. Check your connection and refresh to try again.', 'err');
  }
}

init();
