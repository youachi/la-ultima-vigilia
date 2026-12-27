// La apertura de una partida nueva en solitario. Dura unos 38 segundos y se salta con cualquier tecla.
// Para cambiarla basta con tocar SHOTS: qué significa cada cosa está explicado en film.js.

import { WORLD } from './sim/world-data.js';

const L = WORLD.lighthouse;
const S = WORLD.start;
const FIRE = [9.5, 31.5];

// El faro parpadea y se apaga para siempre en el segundo OUT
const OUT = 5.6;
const flicker = (t) => {
  if (t < OUT - 1.5) return 1;
  if (t > OUT) return 0;
  const k = (t - OUT + 1.5) / 1.5;
  return Math.sin(t * 31) * Math.sin(t * 17 + 1) > k * 1.5 - 1 ? 1 - k * 0.6 : 0.06;
};

export const SHOTS = [
  { // hace once noches
    seconds: 9.5, hours: [21.6, 21.9], fog: [0.7, 2.6], clear: 0.6, lamp: flicker, fade: [1.6, 0.9], fov: [48, 40],
    cam: [[72, 29, 176], [44, 26, 146], [27, 22, 124]], look: [[L.x, 12, L.z], [L.x, 13, L.z]],
    cues: [
      { t: 1.3, text: 'Mientras el faro arde, los barcos vuelven a Halmar.' },
      { t: OUT - 1.5, sfx: 'lampFails' }, { t: OUT - 0.4, text: '' }, { t: OUT, sfx: 'lampOut' },
      { t: OUT + 0.8, text: 'Hace once noches se apagó.' }, { t: 8.9, text: '' },
    ],
  },
  { // mar adentro
    seconds: 8, hours: [5.72, 5.95], fog: [3.4, 5], fade: [1.1, 0.9], fov: [44, 36], sway: 2.2,
    boat: { x: 86, z: 652, turn: -0.75, drift: [-0.7, 0.35] },
    cam: [[62, 1.3, 640], [63.5, 1.6, 643], [66, 2, 645]], look: [[84, 2.1, 653.5], [80, 2.5, 654]],
    cues: [
      { t: 0.4, sfx: 'foghorn' }, { t: 1.3, text: 'Desde entonces solo hay niebla. Ningún barco ha vuelto a puerto.' },
      { t: 3.4, sfx: 'creak' }, { t: 6.1, sfx: 'creak' }, { t: 7.2, text: '' },
    ],
  },
  { // la plaza, antes de que amanezca
    seconds: 6.5, hours: [5.0, 5.3], fog: [2, 2.4], fade: [0.9, 0.8], fov: [44, 38],
    cam: [[5.4, 0.7, 35.2], [7.2, 0.95, 36], [9.4, 1.35, 36.4]], look: [[FIRE[0], 1.1, FIRE[1]], [FIRE[0] - 0.4, 1.35, FIRE[1]]],
    walk: { from: [0, 72], to: [0, 72], seconds: 1 },
    cues: [{ t: 0.9, text: 'En la aldea solo queda una hoguera encendida.' }, { t: 5.7, text: '' }],
  },
  { // Maren llega por el camino del sur
    seconds: 6.5, hours: [7.1, 7.3], fog: [2.6, 2], fade: [0.9, 0], fov: [40, 34], sway: 1.6,
    walk: { from: [0, 66], to: [0, 54.5], seconds: 6.5 },
    cam: [{ maren: [1.9, 0.75, -4.6] }, { maren: [1.2, 1.35, -3.6] }], look: [{ maren: [0, 1.15, 0] }, { maren: [0, 1.45, 0] }],
    cues: [{ t: 0.8, text: 'Aldren ha llamado a Maren, su mejor aprendiz.' }, { t: 5.9, text: '' }],
  },
  { // la aldea, y a jugar
    seconds: 10, hours: [7.5, 9.5], fog: [1.8, 1], fov: [46, null],
    walk: { from: [0, S.z + 13.5], to: [S.x, S.z], seconds: 7.4, stop: true },
    cam: [[-8.5, 7.5, 62], [-4, 6, 53], 'play'], look: [[2, 2.2, 30], [1, 1.6, 32], 'play'],
    cues: [
      { t: 0.4, text: 'Que vea lo que hay, y vuelva para contarlo.' }, { t: 3.3, text: '' },
      { t: 3.9, title: true }, { t: 3.9, sfx: 'titleBell' }, { t: 8.7, bars: 'out' },
    ],
  },
];
