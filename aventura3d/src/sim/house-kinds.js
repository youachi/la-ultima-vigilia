// Modelos de casa: medidas, ventanas y muebles ya probados (se entra, se anda y se sale). Con build() se pone uno mirando
// a donde haga falta, sin escribir otra vez los muebles. Los usan los caseríos de hamlets-more-data.js y Halmar.
//
//   spots: dónde se está dentro sin estorbar: [x, z, hacia dónde mira] · los modelos con "work" son talleres, sin cama

const N = 0;
const S = Math.PI;
const E = -Math.PI / 2;
const W = Math.PI / 2;

export const KINDS = {
  hogar: {
    door: 'e', w: 7, d: 6, h: 2.7, rise: 2.4, chimney: true, windows: { n: [2], s: [-1.6, 1.6], w: [-1.4] }, spots: [[0.5, -1.1, N], [-1.7, 0.2, E]],
    inside: [['hogar', -1, -2.45, 0], ['cama', -2.7, 1.7, 2], ['mesa', 1.1, 1.9, 0], ['banqueta', 0.5, 1.2, 0], ['alacena', -3.05, -0.6, 1], ['alfombra', -0.7, -0.2, 0], ['rueca', 1.6, -2, 3]],
  },
  chica: {
    door: 'e', w: 6, d: 5.5, h: 2.6, rise: 2.1, chimney: true, windows: { n: [-1.2], s: [1.2] }, spots: [[-0.5, 0, W], [1.2, 0.5, S]],
    inside: [['hogar', -2.45, 0.2, 1], ['cama', -1.9, -2, 1], ['mesa', 0.9, 1.9, 0], ['banqueta', 0, 1.8, 0], ['cajon', 1.6, -2.1, 0], ['alfombra', -0.5, 0, 0]],
  },
  honda: {
    door: 'e', w: 7, d: 6, h: 2.7, rise: 2.3, chimney: true, windows: { n: [-1.4, 1.6], s: [1.4], w: [1] }, spots: [[-0.9, 0, W], [0.8, 0.8, W]],
    inside: [['hogar', -2.95, 0, 1], ['cama', -2.2, 2.2, 1], ['mesa', 0.8, -2, 0], ['banqueta', -0.3, -1.8, 0], ['banqueta', 1.9, -1.2, 0], ['cajon', 2.6, 2.4, 0], ['alfombra', -0.9, 0, 0]],
  },
  recia: {
    door: 'w', w: 6.5, d: 6, h: 2.6, rise: 2.2, chimney: true, windows: { n: [-0.8], s: [0.8] }, spots: [[0.8, 0, E], [-1, -0.6, S]],
    inside: [['hogar', 2.7, 0.4, 3], ['cama', 1.9, -2.25, 3], ['mesa', -0.4, 2, 0], ['banqueta', 0.7, 1.9, 0], ['cajon', -1.6, -2.4, 0], ['alfombra', 0.4, 0, 0]],
  },
  ancha: {
    door: 's', w: 7, d: 6, h: 2.8, rise: 1.9, chimney: true, windows: { e: [0], w: [0.8], n: [1.6] }, spots: [[0, -0.6, N], [1.4, 0.4, W]],
    inside: [['hogar', -1.4, -2.45, 0], ['cama', 2.7, -1.7, 2], ['mesa', -2.4, 1.3, 1], ['banqueta', -1.5, 1.4, 0], ['alacena', 1.9, 2.6, 2], ['alfombra', 0.2, -0.4, 0]],
  },
  establo: {
    door: 's', w: 8, d: 6, h: 3, rise: 2.6, work: true, windows: { e: [0], w: [0], n: [-2, 2] }, spots: [[0, 0, N], [-1.6, 0.4, E]],
    inside: [['sacos', 3, -2.1, 0], ['sacos', 1.5, -2.1, 0], ['barril', -3.3, 2.2, 0], ['cajon', -3.2, -2.2, 0], ['farol', 0, 0, 0]],
  },
  taller: {
    door: 'w', w: 6, d: 5.5, h: 2.8, rise: 1.7, work: true, windows: { n: [0], s: [0] }, spots: [[-0.5, 0, E], [0.8, 0.8, N]],
    inside: [['barril', 2.3, -2.1, 0], ['barril', 2.3, 2.1, 0], ['cajon', 0.6, 2.2, 0], ['estante', 0.4, -2.35, 0], ['farol', 0, 0, 0]],
  },
  despensa: {
    door: 'w', w: 6, d: 5.5, h: 2.6, rise: 1.7, work: true, windows: { n: [0.6], s: [0] }, spots: [[0, 0, E], [-1.2, 0.8, N]],
    inside: [['estante', 2.55, 0, 3], ['estante', 0.4, 2.35, 2], ['mesa', 0.4, -2, 0], ['barril', 2.3, -2.1, 0], ['farol', 0, 0, 0]],
  },
};

// Un cuarto de vuelta: lo que miraba al este pasa a mirar al sur
const NEXT = { e: 's', s: 'w', w: 'n', n: 'e' };
const flip = (list) => list?.map((v) => -v);
function turned(k) {
  const { n, e, s, w } = k.windows;
  const windows = Object.fromEntries(Object.entries({ e: n, s: flip(e), w: s, n: flip(w) }).filter(([, v]) => v));
  return {
    ...k, door: NEXT[k.door], w: k.d, d: k.w, windows,
    inside: k.inside.map(([type, x, z, turn]) => [type, -z, x, (turn + 3) % 4]),
    spots: k.spots.map(([x, z, face]) => [-z, x, face - Math.PI / 2]),
  };
}

// Aspecto: paredes, vigas y tejado que se repiten por la isla
const LOOKS = {
  cal: { wall: ['yeso', '#b5ab95'], beams: 'cruz', roof: ['paja', '#8f7d55'] },
  barro: { wall: ['yeso', '#a89a80'], beams: 'esquinas', roof: ['teja', '#54433d'] },
  piedra: { wall: ['piedra', '#b0a48e'], beams: 'vigas', roof: ['paja', '#94825a'] },
  pizarra: { wall: ['piedra', '#a59c8e'], beams: 'vigas', roof: ['teja', '#454a51'] },
  tabla: { wall: ['tabla', '#75644e'], beams: 'esquinas', roof: ['tabla', '#55524a'] },
  brea: { wall: ['tabla', '#5f564a'], beams: 'cruz', roof: ['paja', '#7c6d4a'] },
  gris: { wall: ['tabla', '#8f9a9c'], beams: 'esquinas', roof: ['tabla', '#5c6468'] },
};

// Una casa entera, con el formato de village-data.js. color: el de la puerta y la alfombra
export function build(id, name, kind, x, z, door, look, color, extra = {}) {
  let k = KINDS[kind];
  while (k.door !== door) k = turned(k);
  const { spots, work, inside, ...rest } = k;
  return { id, name, x, z, ...rest, doorColor: color, ...LOOKS[look], inside: inside.map((f) => (f[0] === 'alfombra' ? [...f, color] : f)), ...extra, spots };
}

// Cómo se llega a un sitio de dentro: por delante de la puerta, y recto hasta él
export function indoors(h, i = 0) {
  const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[h.door];
  const half = (dx ? h.w : h.d) / 2;
  const [x, z, face] = h.spots[i];
  return { at: [h.x + x, h.z + z], via: [1.9, -0.95].map((out) => [h.x + dx * (half + out), h.z + dz * (half + out)]), face };
}
