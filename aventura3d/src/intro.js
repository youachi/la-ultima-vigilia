// La apertura de una partida nueva en solitario. Dura unos 45 segundos y se salta con cualquier tecla.
// Para cambiarla basta con tocar SHOTS: qué significa cada cosa está explicado en film.js.

import { WORLD } from './sim/world-data.js';
import { DUNGEON } from './sim/dungeon-data.js';

const L = WORLD.lighthouse;
const S = WORLD.start;
const FIRE = [9.5, 31.5];
const LAIR = { x: DUNGEON.boss.x, z: DUNGEON.boss.z };

// El faro parpadea y se apaga para siempre en el segundo OUT de su plano
const OUT = 2.6;
const flicker = (t) => {
  if (t < OUT - 1.7) return 1;
  if (t > OUT) return 0;
  const k = (t - OUT + 1.7) / 1.7;
  return Math.sin(t * 31) * Math.sin(t * 17 + 1) > k * 1.5 - 1 ? 1 - k * 0.6 : 0.06;
};
// El farol del barco aguanta un rato más
const dying = (t) => (t < 4.6 ? 1 : t > 6 ? 0 : Math.sin(t * 37) * Math.sin(t * 19) > 0 ? 0.8 : 0.08);
// Un vecino junto a la hoguera, mirándola: ángulo alrededor del fuego y distancia
const atFire = (id, a, d, talks = false) => ({ id, x: FIRE[0] + Math.sin(a) * d, z: FIRE[1] + Math.cos(a) * d, facing: a, talks });

export const SHOTS = [
  { // cuando el faro ardía: a ras del agua y hacia arriba, con la luz barriendo la noche
    seconds: 8, hours: [21.5, 21.7], fog: [0.7, 0.9], clear: 0.7, lamp: () => 1, fade: [1.6, 0], fov: [54, 44], low: 0.7,
    cam: [[122, 0.9, 40], [106, 1.6, 54], [99, 13, 70], [91, 18, 92]], look: [[L.x + 8, 11, L.z - 4], [L.x, 13.5, L.z]],
    cues: [{ t: 1.4, text: 'Mientras el faro arde, los barcos vuelven a Halmar.' }, { t: 7.2, text: '' }],
  },
  { // la linterna, de cerca: parpadea y se apaga
    seconds: 5.6, hours: [21.7, 21.8], fog: [0.9, 2.8], clear: 0.5, lamp: flicker, fade: [0, 1.1], fov: [40, 33], sway: 1.8,
    cam: [[L.x + 15, 15, L.z + 13], [L.x + 11.5, 15.2, L.z + 11]], look: [[L.x, 14.6, L.z], [L.x, 15, L.z]],
    cues: [
      { t: OUT - 1.7, sfx: 'lampFails' }, { t: OUT, sfx: 'lampOut' },
      { t: OUT + 0.5, text: 'Hace once noches se apagó.' }, { t: 5.2, text: '' },
    ],
  },
  { // bajo tierra, algo se ha llevado la luz
    seconds: 5, hours: [21.8, 21.9], floor: DUNGEON.floor, dim: 0.5, fade: [1.2, 0.7], fov: [36, 30], sway: 2.4,
    puppet: (t) => ({ type: 'boss', mode: 'roar', modeT: Math.max(0, t - 1.4) * 0.34, facing: Math.PI }),
    cam: [[LAIR.x + 2.6, 0.5, LAIR.z + 7.6], [LAIR.x + 1.7, 0.8, LAIR.z + 5.4]], look: [[LAIR.x, 0.8, LAIR.z], [LAIR.x, 0.95, LAIR.z]],
    cues: [{ t: 0.5, sfx: 'heart' }, { t: 1.6, sfx: 'heart' }, { t: 1.5, text: 'Nadie vio quién se llevó la luz.' }, { t: 2.6, sfx: 'heart' }, { t: 3.4, sfx: 'heart' }, { t: 4.4, text: '' }],
  },
  { // mar adentro, un barco sin luz a la que volver
    seconds: 7.4, hours: [5.72, 5.95], fog: [3.2, 5.6], fade: [0.9, 0.9], fov: [46, 36], sway: 2.6,
    boat: { x: 86, z: 652, turn: -0.75, drift: [-0.9, 0.45], roll: 2.1, lamp: dying },
    cam: [[70, 0.8, 636], [68, 1.5, 641], [68, 2.1, 645]], look: [[84, 2.1, 653.5], [79, 2.5, 654]],
    cues: [
      { t: 0.3, sfx: 'foghorn' }, { t: 1, text: 'Desde entonces solo hay niebla. Ningún barco ha vuelto a puerto.' },
      { t: 2.6, sfx: 'creak' }, { t: 4.5, sfx: 'lampFails' }, { t: 5.6, sfx: 'creak' }, { t: 6.7, text: '' },
    ],
  },
  { // la plaza, antes de que amanezca: los que quedan, alrededor del único fuego
    seconds: 6.4, hours: [5.0, 5.3], fog: [2, 2.4], fade: [0.9, 0.7], fov: [44, 36],
    cam: [[4.2, 0.8, 37.4], [6.6, 1.1, 38], [9.2, 1.6, 37.2]], look: [[FIRE[0], 1, FIRE[1]], [FIRE[0] - 0.2, 1.35, FIRE[1]]],
    cast: [atFire('ilen', 2.5, 2.1, true), atFire('odon', 3.4, 2.2), atFire('mirta', -1.75, 2.2), atFire('brisa', -2.35, 1.9)],
    walk: { from: [0, 72], to: [0, 72], seconds: 1 },
    cues: [{ t: 0.9, text: 'En la aldea solo queda una hoguera encendida.' }, { t: 5.6, text: '' }],
  },
  { // unas botas por el camino del sur
    seconds: 2.7, hours: [7.1, 7.18], fog: [2.6, 2.4], fade: [0.7, 0], fov: [38, 36], sway: 1.8,
    walk: { from: [0, 67], to: [0, 62.4], seconds: 2.7 },
    cam: [{ maren: [1.15, 0.42, 1.7] }, { maren: [1.35, 0.44, 0.5] }], look: [{ maren: [0, 0.35, -0.3] }, { maren: [0, 0.45, -0.3] }],
    cues: [],
  },
  { // y quien las lleva
    seconds: 4.8, hours: [7.18, 7.3], fog: [2.4, 2], fov: [40, 32], sway: 1.5,
    walk: { from: [0, 62.4], to: [0, 54.2], seconds: 4.8 },
    cam: [{ maren: [1.7, 0.6, -4.4] }, { maren: [1.05, 1.5, -3.1] }], look: [{ maren: [0, 1, 0] }, { maren: [0, 1.5, 0] }],
    cues: [{ t: 0.4, text: 'Aldren ha llamado a Maren, su mejor aprendiz.' }, { t: 4.3, text: '' }],
  },
  { // la aldea desde arriba, y a jugar
    seconds: 10, hours: [7.5, 9.5], fog: [1.7, 1], fov: [50, null],
    walk: { from: [0, S.z + 13.5], to: [S.x, S.z], seconds: 7.4, stop: true },
    cam: [[-17, 15, 74], [-9, 10, 62], [-3, 6, 52], 'play'], look: [[6, 3, 26], [2, 2, 30], [1, 1.6, 32], 'play'],
    cues: [
      { t: 0.4, text: 'Que vea lo que hay, y vuelva para contarlo.' }, { t: 3.3, text: '' },
      { t: 3.9, title: true }, { t: 3.9, sfx: 'titleBell' }, { t: 8.7, bars: 'out' },
    ],
  },
];
