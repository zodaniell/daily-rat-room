import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeRooms, computeMelodies } from './compute.mjs';
import { generateRoom } from '../../src/core/generation.js';
import { difficultyFor, mulberry32, xmur3 } from '../../src/core/seed.js';
import { buildMelody, MUSIC } from '../../src/audio/music.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const write = (name, data) => {
  fs.writeFileSync(path.join(root, 'tests/golden', name), JSON.stringify(data) + '\n');
  console.log(`wrote tests/golden/${name}`);
};

write('rooms.json', computeRooms({ generateRoom, difficultyFor }));
write('melodies.json', computeMelodies({ buildMelody, MUSIC, mulberry32, xmur3 }));
