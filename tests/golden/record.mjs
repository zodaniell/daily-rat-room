import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractLegacy, computeRooms, computeMelodies } from '../legacy-extract.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const api = extractLegacy(fs.readFileSync(path.join(root, 'game.js'), 'utf8'));

const write = (name, data) => {
  fs.writeFileSync(path.join(root, 'tests/golden', name), JSON.stringify(data) + '\n');
  console.log(`wrote tests/golden/${name}`);
};

write('rooms.json', computeRooms(api));
write('melodies.json', computeMelodies(api));
