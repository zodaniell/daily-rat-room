import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { computeRooms, computeMelodies } from './golden/compute.mjs';
import { generateRoom, isSolvable } from '../src/core/generation.js';
import { difficultyFor, mulberry32, xmur3 } from '../src/core/seed.js';
import { register } from 'node:module';
import { buildMelody } from '../src/audio/music.js';
import { validateTheme } from '../src/themes/contract.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
};

const listJs = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name.startsWith('.')) return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return listJs(p);
    return /\.m?js$/.test(e.name) ? [p] : [];
  });

const files = listJs(root);
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    fail(`syntax check failed for ${path.relative(root, f)}\n${e.stderr}`);
  }
}
console.log(`syntax ok: ${files.length} files`);

const threeNames = new Set(['Object3D']);
for (const f of files.filter((f) => f.includes(`${path.sep}src${path.sep}`))) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/THREE\.([A-Za-z0-9_]+)/g)) threeNames.add(m[1]);
}
const stubSource = [...threeNames].map((n) => `export class ${n} { constructor() {} }`).join('\n') + '\nexport class RoundedBoxGeometry { constructor() {} }\n';
const hooks = `
export async function resolve(specifier, context, next) {
  if (specifier === 'three' || specifier.startsWith('three/')) return { url: 'three-stub:' + specifier, shortCircuit: true };
  return next(specifier, context);
}
export async function load(url, context, next) {
  if (url.startsWith('three-stub:')) return { format: 'module', source: ${JSON.stringify(stubSource)}, shortCircuit: true };
  return next(url, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(hooks)}`);

const golden = (name) => JSON.parse(fs.readFileSync(path.join(root, 'tests/golden', name), 'utf8'));

const rooms = computeRooms({ generateRoom, difficultyFor });
const goldenRooms = golden('rooms.json');
if (rooms.length !== goldenRooms.length) fail(`rooms count ${rooms.length} != golden ${goldenRooms.length}`);
rooms.forEach((r, i) => {
  if (JSON.stringify(r) !== JSON.stringify(goldenRooms[i])) {
    fail(`room differs for ${r.date}\n got:    ${JSON.stringify(r)}\n golden: ${JSON.stringify(goldenRooms[i])}`);
  }
});
console.log(`rooms match golden: ${rooms.length}`);

rooms.forEach((r) => {
  if (!isSolvable(r.room)) fail(`room not solvable for ${r.date}`);
});
console.log(`all ${rooms.length} rooms solvable`);

const THEME_FILES = ['kitchen', 'lab', 'pantry', 'pirate'];
const registered = {};
for (const key of THEME_FILES) {
  const mod = await import(`../src/themes/${key}.js`);
  registered[key] = mod[`${key}Theme`];
  const errors = validateTheme(registered[key], key);
  if (errors.length) fail(`theme contract violated\n${errors.join('\n')}`);
}
console.log(`themes valid: ${THEME_FILES.length}`);

const MUSIC = Object.fromEntries(THEME_FILES.map((k) => [k, registered[k].music]));
const melodies = computeMelodies({ buildMelody, MUSIC, mulberry32, xmur3 });
const goldenMelodies = golden('melodies.json');
for (const theme of Object.keys(goldenMelodies)) {
  for (const date of Object.keys(goldenMelodies[theme])) {
    if (JSON.stringify(melodies[theme]?.[date]) !== JSON.stringify(goldenMelodies[theme][date])) {
      fail(`melody differs for ${theme} ${date}`);
    }
  }
}
if (JSON.stringify(Object.keys(melodies)) !== JSON.stringify(Object.keys(goldenMelodies))) fail('melody themes differ');
console.log(`melodies match golden: ${Object.keys(goldenMelodies).length} themes x 20 dates`);

console.log('all checks passed');
