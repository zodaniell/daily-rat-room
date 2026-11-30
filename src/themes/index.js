import { kitchenTheme } from './kitchen.js';
import { labTheme } from './lab.js';
import { pantryTheme } from './pantry.js';
import { pirateTheme } from './pirate.js';

export const THEME_MODULES = {
  kitchen: kitchenTheme,
  lab: labTheme,
  pantry: pantryTheme,
  pirate: pirateTheme,
};

export const READY_THEME_IDS = Object.keys(THEME_MODULES).filter((id) => THEME_MODULES[id].ready === true);
