import { buildKitchen } from './kitchen.js';
import { buildLab } from './lab.js';
import { buildPantry } from './pantry.js';
import { buildPirate } from './pirate.js';

export const THEME_BUILDERS = { kitchen: buildKitchen, lab: buildLab, pantry: buildPantry, pirate: buildPirate };
