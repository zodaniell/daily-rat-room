import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerThreeStubForRoot } from './stub-three.mjs';
import { computeRooms, computeMelodies, MELODY_THEMES } from './compute.mjs';
import { generateRoom } from '../../src/core/generation.js';
import { difficultyFor, mulberry32, xmur3 } from '../../src/core/seed.js';
import { buildMelody } from '../../src/audio/music.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerThreeStubForRoot(root);

const { THEME_MODULES } = await import('../../src/themes/index.js');
const MUSIC = Object.fromEntries(MELODY_THEMES.map((k) => [k, THEME_MODULES[k].music]));

const write = (name, data) => {
  fs.writeFileSync(path.join(root, 'tests/golden', name), JSON.stringify(data) + '\n');
  console.log(`wrote tests/golden/${name}`);
};

write('rooms.json', computeRooms({ generateRoom, difficultyFor }));
write('melodies.json', computeMelodies({ buildMelody, MUSIC, mulberry32, xmur3 }));
