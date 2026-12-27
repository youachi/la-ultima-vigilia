// Lo que se ve detrás del menú principal: vistas tranquilas de la isla que se van relevando.
// Cada plano se explica en film.js.

import { WORLD } from './sim/world-data.js';

const L = WORLD.lighthouse;
const fade = [1.8, 1.4];

export const TITLE_SHOTS = [
  { // el faro apagado, al caer la tarde
    seconds: 16, hours: [17.3, 17.7], fog: [1.3, 1.6], fade, fov: [44, 40],
    cam: [[20, 24, 142], [42, 26, 150], [66, 25, 148]], look: [[L.x - 24, 13, L.z], [L.x - 20, 13, L.z]],
  },
  { // la aldea de noche, con su única hoguera
    seconds: 16, hours: [20.9, 21.2], fog: [1, 1.2], fade, fov: [46, 42],
    cam: [[-16, 5.5, 56], [-6, 4.6, 55], [4, 4.2, 53]], look: [[4, 2.4, 30], [8, 2, 31]],
  },
  { // un barco perdido en la niebla
    seconds: 14, hours: [5.72, 5.9], fog: [3.2, 4], fade, fov: [42, 38], sway: 2,
    boat: { x: 86, z: 654, turn: -0.6, drift: [-0.4, 0.1] },
    cam: [[60, 1.8, 638], [62, 2, 648]], look: [[85, 2.4, 645], [82, 2.4, 647]],
  },
];
