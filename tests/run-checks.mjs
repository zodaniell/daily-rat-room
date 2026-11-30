import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extractLegacy, computeRooms, computeMelodies } from './legacy-extract.mjs';
import { generateRoom, isSolvable } from '../src/core/generation.js';
import { difficultyFor, mulberry32, xmur3 } from '../src/core/seed.js';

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

const api = extractLegacy(fs.readFileSync(path.join(root, 'game.js'), 'utf8'));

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

const melodies = computeMelodies({ ...api, mulberry32, xmur3 });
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
