import { kitchenTheme } from './kitchen.js';
import { labTheme } from './lab.js';
import { pantryTheme } from './pantry.js';
import { pirateTheme } from './pirate.js';
import { officeTheme } from './office.js';
import { spaceTheme } from './space.js';
import { libraryTheme } from './library.js';
import { candyTheme } from './candy.js';
import { treehouseTheme } from './treehouse.js';
import { greenhouseTheme } from './greenhouse.js';

export const THEME_MODULES = {
  kitchen: kitchenTheme,
  lab: labTheme,
  pantry: pantryTheme,
  pirate: pirateTheme,
  office: officeTheme,
  space: spaceTheme,
  library: libraryTheme,
  candy: candyTheme,
  treehouse: treehouseTheme,
  greenhouse: greenhouseTheme,
};

export const READY_THEME_IDS = Object.keys(THEME_MODULES).filter((id) => THEME_MODULES[id].ready === true);
