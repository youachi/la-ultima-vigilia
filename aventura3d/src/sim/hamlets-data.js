// Los caseríos: aldeas pequeñas repartidas por la isla, como DATOS. Aquí, los cuatro primeros; el resto, en hamlets-more-data.js. Se juntan con Halmar en village-data.js, así que
// casas, huertos y objetos funcionan igual que allí. Sus vecinos: neighbors-data.js. Sus animales: wildlife-data.js.
//
//   x, z:   el centro, un claro donde no hay nada (los vecinos pasan por él para ir de un sitio a otro)
//   y:      altura a la que se aplana el suelo · flat: hasta qué distancia es llano · edge: dónde vuelve a ser el de siempre
//   lane:   el caminito que lo une a un camino, en metros de la isla
//   Lo demás va en metros DESDE EL CENTRO, con el mismo formato que en village-data.js
//   pens:   corrales (como un huerto, pero sin sembrar)
//
// Para añadir otro: copia uno y busca un sitio llano. Los árboles y las rocas que estorben se quitan solos.

import { MORE_HAMLETS } from './hamlets-more-data.js';

export const HAMLETS = [
  { // pastores
    id: 'rediles', name: 'Los Rediles', x: 0, z: 192, y: 2.4, flat: 21, edge: 37,
    lane: [[40, 150], [24, 164], [6, 174], [1, 184], [0, 191]],
    houses: [
      {
        id: 'rediles-casa', name: 'Casa de Jacinta', x: -12, z: -4, w: 7, d: 6, h: 2.7, door: 'e', doorColor: '#4a3b2c',
        wall: ['piedra', '#b0a48e'], beams: 'vigas', roof: ['paja', '#94825a'], rise: 2.4, porch: true, chimney: true,
        windows: { n: [2], s: [-1.6, 1.6], w: [-1.4] },
        inside: [['hogar', -1, -2.45, 0], ['cama', -2.7, 1.7, 2], ['mesa', 1.1, 1.9, 0], ['banqueta', 0.5, 1.2, 0], ['alacena', -3.05, -0.6, 1], ['alfombra', -0.7, -0.2, 0, '#6a5a3e'], ['rueca', 1.6, -2, 3]],
      },
      {
        id: 'rediles-tome', name: 'Casa de Tomé', x: -9.5, z: 11, w: 6, d: 5.5, h: 2.6, door: 'e', doorColor: '#5a3b36',
        wall: ['yeso', '#ada38f'], beams: 'cruz', roof: ['paja', '#85754f'], rise: 2.1, chimney: true,
        windows: { n: [-1.2], s: [1.2] },
        inside: [['hogar', -2.45, 0.2, 1], ['cama', -1.9, -2, 1], ['mesa', 0.9, 1.9, 0], ['banqueta', 0, 1.8, 0], ['cajon', 1.6, -2.1, 0], ['alfombra', -0.5, 0, 0, '#4a5a48']],
      },
      {
        id: 'rediles-esquileo', name: 'Cobertizo de esquileo', x: 11.5, z: -9, w: 6.5, d: 5.5, h: 2.8, door: 'w', doorColor: '#54442f',
        wall: ['tabla', '#80705a'], beams: 'esquinas', roof: ['paja', '#7a6b4a'], rise: 2.1,
        windows: { n: [0.8], s: [-0.8] },
        inside: [['sacos', 2.2, -1.9, 0], ['sacos', 2.2, 1.9, 0], ['banqueta', 0.6, 0.6, 0], ['cajon', -0.4, -2.1, 0], ['mesa', 0.2, 1.9, 0], ['farol', 0, 0, 0]],
      },
    ],
    gardens: [{ x: -13.5, z: 3.7, w: 5, d: 4.2, crop: ['nabo', 'col'], gate: 'e' }],
    pens: [{ x: 11.5, z: 8, w: 13, d: 11, gate: 'w' }],
    yard: [
      { type: 'hay', x: 3.4, z: 12.6, w: 1.8, d: 1.8, h: 1.3 }, { type: 'trough', x: 15.5, z: 4.6, w: 0.6, d: 1.4, h: 0.55 },
      { type: 'woodpile', x: -4.4, z: -12.6, w: 2.6, d: 0.7, h: 1.1 }, { type: 'line', x: -3.4, z: 16.5, w: 3.6, d: 0.15, h: 1.8 },
      { type: 'wool', x: 6.4, z: -4.4, w: 1.6, d: 1.2, h: 0.9 },
    ],
    props: [{ type: 'lamp', x: 3.2, z: -5.6 }, { type: 'sign', x: 8.4, z: -17.4 }, { type: 'barrel', x: -7.6, z: -7.8 }],
  },
  { // leñadores y una cazadora, en el claro del bosque
    id: 'tala', name: 'Tala Honda', x: -200, z: 108, y: 4.6, flat: 20, edge: 33,
    lane: [[-183.6, 125.8], [-190, 117], [-198, 110]],
    houses: [
      {
        id: 'tala-casa', name: 'Casa de Anselmo', x: -12, z: -3, w: 7, d: 6, h: 2.7, door: 'e', doorColor: '#3d4a3a',
        wall: ['tabla', '#75644e'], beams: 'esquinas', roof: ['tabla', '#55524a'], rise: 2.3, chimney: true,
        windows: { n: [-1.4, 1.6], s: [1.4], w: [1] },
        inside: [['hogar', -2.95, 0, 1], ['cama', -2.2, 2.2, 1], ['mesa', 0.8, -2, 0], ['banqueta', -0.3, -1.8, 0], ['banqueta', 1.9, -1.2, 0], ['cajon', 2.6, 2.4, 0], ['alfombra', -0.9, 0, 0, '#4b4436']],
      },
      {
        id: 'tala-caza', name: 'Casa de Rufina', x: 2, z: -13, w: 6.5, d: 5.5, h: 2.6, door: 's', doorColor: '#6b4a33',
        wall: ['tabla', '#6a5a48'], beams: 'cruz', roof: ['paja', '#7c6d4a'], rise: 2.2, chimney: true,
        windows: { e: [0], w: [0.6] },
        inside: [['hogar', -1.2, -2.2, 0], ['cama', 2.4, -1.5, 2], ['armas', 1, 2.35, 2], ['mesa', -2.1, 1.6, 1], ['banqueta', -1.3, 1.7, 0], ['alfombra', 0.2, -0.3, 0, '#5a4632']],
      },
      {
        id: 'tala-lena', name: 'Leñera', x: 12.5, z: -4, w: 6, d: 5.5, h: 2.8, door: 'w', doorColor: '#54442f',
        wall: ['tabla', '#7d6a52'], beams: 'esquinas', roof: ['tabla', '#5a554c'], rise: 1.7,
        windows: { n: [0], s: [0] },
        inside: [['barril', 2.3, -2.1, 0], ['barril', 2.3, 2.1, 0], ['cajon', 0.6, 2.2, 0], ['estante', 0.4, -2.35, 0], ['farol', 0, 0, 0]],
      },
    ],
    gardens: [{ x: -12, z: 8, w: 5, d: 4.2, crop: ['col', 'nabo'], gate: 'e' }],
    pens: [],
    yard: [
      { type: 'logs', x: 11.5, z: 4.6, w: 4.4, d: 1.8, h: 1.3 }, { type: 'logs', x: -2.6, z: 14.4, w: 4.4, d: 1.8, h: 1.3 },
      { type: 'chop', x: 6.6, z: 1.4, w: 0.8, d: 0.8, h: 0.6 }, { type: 'woodpile', x: 8.2, z: -10.4, w: 2.6, d: 0.7, h: 1.1 },
      { type: 'cart', x: 5.4, z: 11.4, w: 1.7, d: 2.8, h: 0.9 }, { type: 'skins', x: -4.4, z: -9.2, w: 2.2, d: 0.2, h: 1.9 }, { type: 'log', x: 0.2, z: 5.6, w: 1.9, d: 0.4, h: 0.34 },
    ],
    props: [{ type: 'lamp', x: 4.4, z: -6.4 }, { type: 'sign', x: 15.6, z: 12.6 }, { type: 'barrel', x: -7.6, z: -6.6 }],
  },
  { // en el este, resguardados del viento por muros de piedra
    id: 'albarradas', name: 'Las Albarradas', x: 448, z: 182, y: 5.9, flat: 21, edge: 37,
    lane: [[400, 175], [422, 180], [446, 182]],
    houses: [
      {
        id: 'albarradas-casa', name: 'Casa de Remedios', x: -1, z: -13, w: 7, d: 6, h: 2.8, door: 's', doorColor: '#48616b',
        wall: ['piedra', '#bdb6a6'], beams: 'vigas', roof: ['teja', '#54433d'], rise: 1.9, chimney: true,
        windows: { e: [0], w: [0.8], n: [1.6] },
        inside: [['hogar', -1.4, -2.45, 0], ['cama', 2.7, -1.7, 2], ['mesa', -2.4, 1.3, 1], ['banqueta', -1.5, 1.4, 0], ['alacena', 1.9, 2.6, 2], ['alfombra', 0.2, -0.4, 0, '#48616b']],
      },
      {
        id: 'albarradas-gaspar', name: 'Casa de Gaspar', x: 12, z: -4, w: 6.5, d: 6, h: 2.6, door: 'w', doorColor: '#6b3b35',
        wall: ['piedra', '#a89f90'], beams: 'vigas', roof: ['paja', '#8a7a55'], rise: 2.3, chimney: true,
        windows: { n: [-0.8], s: [0.8] },
        inside: [['hogar', 2.7, 0.4, 3], ['cama', 1.9, -2.25, 3], ['mesa', -0.4, 2, 0], ['banqueta', 0.7, 1.9, 0], ['cajon', -1.6, -2.4, 0], ['alfombra', 0.4, 0, 0, '#5a3b36']],
      },
      {
        id: 'albarradas-queso', name: 'Quesería', x: 11, z: 10.5, w: 6, d: 5.5, h: 2.6, door: 'w', doorColor: '#54442f',
        wall: ['yeso', '#b8b09c'], beams: 'esquinas', roof: ['teja', '#4c4f4a'], rise: 1.7,
        windows: { n: [0.6], s: [0] },
        inside: [['estante', 2.55, 0, 3], ['estante', 0.4, 2.35, 2], ['mesa', 0.4, -2, 0], ['barril', 2.3, -2.1, 0], ['farol', 0, 0, 0]],
      },
    ],
    gardens: [{ x: -12.5, z: -8, w: 5, d: 4.6, crop: ['calabaza', 'col'], gate: 'e' }],
    pens: [{ x: -9.5, z: 11, w: 11, d: 9, gate: 'n' }],
    yard: [
      { type: 'hay', x: -1.6, z: 14, w: 1.8, d: 1.8, h: 1.3 }, { type: 'trough', x: -13.6, z: 12.4, w: 0.6, d: 1.4, h: 0.55 },
      { type: 'hives', x: 16.4, z: 3.4, w: 0.7, d: 1.6, h: 1.1 }, { type: 'woodpile', x: 7.6, z: -11.4, w: 2.6, d: 0.7, h: 1.1 }, { type: 'line', x: 4, z: 17, w: 3.6, d: 0.15, h: 1.8 },
    ],
    props: [{ type: 'lamp', x: 4, z: -5.4 }, { type: 'sign', x: -18.4, z: 1.6 }, { type: 'crate', x: 7, z: 14.4 }],
  },
  { // una granja sola, a un paseo de Halmar
    id: 'vaguada', name: 'La Vaguada', x: 94, z: 14, y: 2.8, flat: 21, edge: 35,
    lane: [[25, 41], [48, 28], [72, 18], [92, 14]],
    houses: [
      {
        id: 'vaguada-casa', name: 'Casa de Celso', x: 12, z: -7, w: 7, d: 6, h: 2.7, door: 'w', doorColor: '#3d3129',
        wall: ['yeso', '#b5ab95'], beams: 'cruz', roof: ['paja', '#927f56'], rise: 2.5, chimney: true,
        windows: { n: [-1.4, 1.6], s: [1.4] },
        inside: [['hogar', 2.95, 0.6, 3], ['cama', 2.2, -2.25, 3], ['mesa', -0.6, 2, 0], ['banqueta', 0.5, 1.8, 0], ['banqueta', -1.8, 1.4, 0], ['alacena', -0.8, -2.6, 0], ['alfombra', 0.6, 0, 0, '#5d3a4a']],
      },
      {
        id: 'vaguada-establo', name: 'Establo', x: -5, z: -13, w: 8, d: 6, h: 3, door: 's', doorColor: '#54442f',
        wall: ['tabla', '#806a50'], beams: 'esquinas', roof: ['paja', '#80714f'], rise: 2.6,
        windows: { e: [0], w: [0], n: [-2, 2] },
        inside: [['sacos', 3, -2.1, 0], ['sacos', 1.5, -2.1, 0], ['barril', -3.3, 2.2, 0], ['cajon', -3.2, -2.2, 0], ['farol', 0, 0, 0]],
      },
    ],
    gardens: [{ x: 13, z: 2.6, w: 5, d: 4.4, crop: ['col', 'calabaza'], gate: 'w' }],
    pens: [{ x: 1, z: 12.5, w: 16, d: 11, gate: 'n' }],
    yard: [
      { type: 'hay', x: -11.4, z: 5, w: 1.8, d: 1.8, h: 1.3 }, { type: 'trough', x: -4.6, z: 16, w: 0.6, d: 1.4, h: 0.55 },
      { type: 'cart', x: -11.6, z: -5.4, w: 1.7, d: 2.8, h: 0.9 }, { type: 'woodpile', x: 13.2, z: -12, w: 2.6, d: 0.7, h: 1.1 },
    ],
    props: [{ type: 'lamp', x: 5, z: -8.6 }, { type: 'sign', x: -18, z: -1.6 }, { type: 'barrel', x: 7.4, z: -11 }],
  },
  ...MORE_HAMLETS,
];

// De metros desde el centro a metros de la isla
const move = (h, list) => list.map((o) => ({ ...o, x: h.x + o.x, z: h.z + o.z, town: h.id, late: true }));
const all = (key, extra = {}) => HAMLETS.flatMap((h) => move(h, h[key]).map((o) => ({ ...o, ...extra })));

export const HAMLET_HOUSES = all('houses');
export const HAMLET_GARDENS = [...all('gardens'), ...all('pens', { pen: true })];
export const HAMLET_YARD = all('yard');
export const HAMLET_PROPS = HAMLETS.flatMap((h) => move(h, h.props).map((p) => (p.type === 'sign' ? { ...p, text: h.name } : p)));
export const LANES = HAMLETS.map((h) => h.lane).filter((l) => l.length); // los que están al pie de un camino no lo necesitan
export const LANE_WIDTH = 2.2;

export const hamlet = (id) => HAMLETS.find((h) => h.id === id);

// Distancia (m) al caminito más cercano. Con "far", los tramos que estén más lejos ni se miran (es mucho más rápido)
const PIECES = LANES.flatMap((lane) => lane.slice(1).map(([bx, bz], i) => {
  const [ax, az] = lane[i];
  return { ax, az, dx: bx - ax, dz: bz - az, len2: (bx - ax) ** 2 + (bz - az) ** 2, x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
}));
export function laneDistance(x, z, far = Infinity) {
  let best = Infinity;
  for (const p of PIECES) {
    if (x < p.x0 - far || x > p.x1 + far || z < p.z0 - far || z > p.z1 + far) continue;
    const t = Math.max(0, Math.min(1, ((x - p.ax) * p.dx + (z - p.az) * p.dz) / p.len2));
    best = Math.min(best, Math.hypot(x - p.ax - p.dx * t, z - p.az - p.dz * t));
  }
  return best;
}

// Rellanos sueltos para las casas nuevas de Halmar, que caen donde empieza la cuesta
const TERRACES = [{ x: -22.8, z: 41.4, y: 4.5, flat: 5, edge: 11 }, { x: 14, z: 54, y: 4.45, flat: 4.6, edge: 9 }, { x: -9.4, z: 60, y: 3.95, flat: 4.4, edge: 7.6 }];
const LEVEL = [...HAMLETS, ...TERRACES];

// Altura del suelo en (x, z) una vez aplanados los caseríos; h: la que había
export function hamletHeight(x, z, h) {
  for (const p of LEVEL) {
    const dx = x - p.x;
    const dz = z - p.z;
    if (Math.abs(dx) > p.edge || Math.abs(dz) > p.edge) continue;
    const t = Math.min(1, Math.max(0, (p.edge - Math.hypot(dx, dz)) / (p.edge - p.flat)));
    return h + (p.y - h) * t * t * (3 - 2 * t);
  }
  return h;
}

// ¿Está (x, z) en el llano de un caserío o en su caminito? Ahí no quedan árboles ni rocas
export const onHamlet = (x, z, margin = 0) => HAMLETS.some((h) => Math.hypot(x - h.x, z - h.z) < h.flat + margin) || laneDistance(x, z, LANE_WIDTH / 2 + 1 + margin) < LANE_WIDTH / 2 + 1 + margin;
