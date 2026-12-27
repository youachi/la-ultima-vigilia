// El mando: qué hace cada botón y cómo se llama. Lo que se lee en pantalla («E hablar», «Y hablar»)
// sale de actionName(), que da la tecla o el botón según lo último que se haya usado.

import { keysFor, keyName } from './settings.js';

// Mando estándar: botón -> acción
export const PAD = {
  0: 'jump', 1: 'roll', 2: 'attack', 3: 'interact', 4: 'item', 5: 'use', 6: 'lock', 7: 'sprint', 8: 'map', 9: 'menu', 10: 'sprint', 11: 'lock',
  12: 'menuUp', 13: 'menuDown', 14: 'menuLeft', 15: 'menuRight',
};
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3', '↑', '↓'],
  play: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓'],
};

// Los de PlayStation se conocen por el fabricante (054c) o por el nombre; el resto se rotula como Xbox
export const padKind = (id = '') => (/054c|dualsense|dualshock|playstation/i.test(id) ? 'play' : 'xbox');

// Lo que hace un botón de los menús mientras se juega
export const PLAYING = { menuUp: 'call', menuDown: 'eat' };

let using = null; // 'xbox', 'play' o null (teclado y ratón)
export const usingPad = () => using !== null;
export const setPadKind = (kind) => { using = kind; };

export function actionName(action) {
  if (!using) return keyName(keysFor(action)[0]);
  return NAMES[using][Object.keys(PAD).find((i) => PAD[i] === action || PLAYING[PAD[i]] === action)];
}
