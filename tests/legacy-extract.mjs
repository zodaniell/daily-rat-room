const sectionStart = (src, name) => {
  const marker = `/* ---------- ${name}`;
  const i = src.indexOf(marker);
  if (i < 0) throw new Error(`section not found in game.js: ${name}`);
  return i;
};

const section = (src, from, to) => src.slice(sectionStart(src, from), sectionStart(src, to));

const audioNode = () => ({
  connect(n) { return n || this; },
  start() {},
  stop() {},
  frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
  gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} },
  detune: { value: 0 },
  Q: { value: 0 },
  type: '',
});

const audioStub = () => ({
  currentTime: 0,
  state: 'running',
  sampleRate: 44100,
  destination: audioNode(),
  createOscillator: audioNode,
  createGain: audioNode,
  createBiquadFilter: audioNode,
  createDynamicsCompressor: audioNode,
  createBufferSource: () => Object.assign(audioNode(), { buffer: null }),
  createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
});

export function extractLegacy(gameJsText) {
  const dateSeed = section(gameJsText, 'date, seed', 'themes');
  const themes = section(gameJsText, 'themes', 'room generation');
  const genStart = sectionStart(gameJsText, 'room generation');
  const genEnd = gameJsText.indexOf('const room = generateRoom', genStart);
  if (genEnd < 0) throw new Error('generateRoom call site not found in game.js');
  const generation = gameJsText.slice(genStart, genEnd);
  const music = section(gameJsText, 'music', 'renderer');

  const pure = dateSeed
    .split('\n')
    .filter((l) => !/location|override|today|yesterday|LAUNCH|roomNumber|weekday/.test(l))
    .join('\n');

  const prelude = `
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ORD = ['first', 'second', 'third'];
const ORD_SHORT = ['1st', '2nd', '3rd'];
`;

  const body = `${prelude}
${pure}
${themes}
${generation}
const todayKey = '2026-06-01';
const ac = __stubs.audio();
let muted = false;
const state = { step: 0 };
const room = { theme: 'kitchen' };
${music}
return { generateRoom, isSolvable, difficultyFor, buildMelody, MUSIC, mulberry32, xmur3, THEMES };
`;

  const saved = {};
  const globals = {
    location: { search: '' },
    matchMedia: () => ({ matches: false }),
    document: { getElementById: () => null },
  };
  for (const k of Object.keys(globals)) {
    saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: globals[k], configurable: true, writable: true });
  }
  try {
    return new Function('__stubs', body)({ audio: audioStub });
  } finally {
    for (const k of Object.keys(globals)) {
      if (saved[k]) Object.defineProperty(globalThis, k, saved[k]);
      else delete globalThis[k];
    }
  }
}

export const MELODY_THEMES = ['kitchen', 'lab', 'pantry', 'pirate'];

const pad2 = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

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
