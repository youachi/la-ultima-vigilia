// La aldea como DATOS: casas (con sus muebles), huertos, vallas, embarcadero y objetos sueltos.
// Los dibuja src/village.js; con lo que se choca lo calcula src/sim/village.js.

import { build } from './house-kinds.js';
import { HAMLET_HOUSES, HAMLET_GARDENS, HAMLET_YARD } from './hamlets-data.js';

// Casas. x, z: centro; w (ancho en X), d (fondo en Z), h (altura del techo por dentro)
//   door:    lado de la puerta ('n' = norte/-Z, 's' = sur/+Z, 'e' = este/+X, 'w' = oeste/-X)
//   wall:    material de las paredes ('yeso', 'piedra' o 'tabla') y su color
//   roof:    material del tejado ('teja', 'paja' o 'tabla') y su color; rise: lo que sube la cumbrera
//   loft:    metros de pared por encima del techo (un piso de arriba que solo se ve desde fuera)
//   windows: ventanas de cada pared: a qué distancia del centro está cada una
//   inside:  muebles [tipo, x, z, giro]: x, z desde el centro de la casa; giro en cuartos de vuelta
//            (0 = de cara al sur, 1 = al este, 2 = al norte, 3 = al oeste). Los tipos, en FURNITURE
//   plot:    sitio reservado al colocar los árboles. No lo cambies: movería todos los de la isla
//   town:    el caserío al que pertenece (hamlets-data.js); sin él, es de Halmar
//   late:    casa añadida después; en vez de reservar sitio, quita los árboles que tenga encima

export const HOUSES = [
  {
    id: 'mirta', name: 'Casa de Edda', x: -12.5, z: 20, w: 7, d: 6, h: 2.8, door: 'e', doorColor: '#6b3b35',
    wall: ['yeso', '#b3aa98'], beams: 'cruz', roof: ['paja', '#8d7c56'], rise: 2.5, porch: true, chimney: true,
    windows: { n: [2.2], s: [-1.7, 1.7], w: [-1.6] },
    inside: [['hogar', -1, -2.45, 0], ['cama', -2.7, 1.7, 2], ['mesa', 1.1, 1.9, 0], ['banqueta', 0.5, 1.2, 0], ['banqueta', 1.7, 1.2, 0], ['alacena', -3.05, -0.6, 1], ['alfombra', -0.7, -0.3, 0, '#5d3a4a'], ['rueca', 1.5, -2, 3]],
    plot: { x: -12, z: 20, r: 6 },
  },
  {
    id: 'odon', name: 'Herrería de Bram', x: 12.5, z: 19, w: 8, d: 6, h: 3, door: 'w', doorColor: '#3d3129',
    wall: ['piedra', '#a59c8e'], beams: 'vigas', roof: ['teja', '#454a51'], rise: 1.7, awning: true, chimney: true, bigChimney: true,
    windows: { n: [-2, 2], s: [2.6] },
    inside: [['fragua', 3.25, -0.6, 3], ['cama', 0.6, -2.25, 1], ['armas', 0.4, 2.6, 2], ['mesa', 2.6, 2, 0], ['banqueta', 1.5, 1.7, 0], ['barril', -3.3, 2.3, 0], ['cajon', -3.2, -2.2, 0]],
    plot: { x: 12, z: 19, r: 6.5 },
  },
  {
    id: 'nilo', name: 'Casa de Osric', x: -13.5, z: 42, w: 7, d: 6, h: 2.6, door: 'e', doorColor: '#48616b',
    wall: ['tabla', '#8f9a9c'], beams: 'esquinas', roof: ['tabla', '#5c6468'], rise: 1.9, nets: true, chimney: true,
    windows: { n: [-1.4, 1.6], s: [1.4] },
    inside: [['hogar', -2.95, 0, 1], ['cama', -2.2, 2.2, 1], ['mesa', 0.7, -2.1, 0], ['banqueta', -0.4, -1.8, 0], ['red', 0.6, 2.7, 2], ['barril', 2.8, 2.3, 0], ['barril', 1.9, 2.4, 0], ['alfombra', -0.9, 0, 0, '#3f5560']],
    plot: { x: -13, z: 42, r: 6 },
  },
  {
    id: 'ilen', name: 'Taller del cartógrafo', x: 13.25, z: 42, w: 7, d: 7, h: 3, door: 'w', doorColor: '#2c4a4a',
    wall: ['yeso', '#aaa18e'], beams: 'cruz', roof: ['teja', '#3b4845'], rise: 2.6, loft: 2, vane: true, chimney: true,
    windows: { n: [-1.5, 1.9], s: [-2, 1.8] },
    inside: [['hogar', 2.95, 1.5, 3], ['escritorio', 1.4, -1.4, 0], ['banqueta', 1.4, -0.4, 0], ['libros', 3.1, -1.9, 3], ['libros', -1.4, -3.1, 0], ['mapa', -0.1, 3.24, 2], ['cajon', -2.7, 2.7, 0], ['escalera', 0.6, 2.7, 2], ['alfombra', 0.6, 0.6, 0, '#38504c']],
    plot: { x: 13, z: 42, r: 6.25 },
  },
  {
    id: 'brisa', name: 'Casa del farero', x: -19.5, z: 33, w: 5.5, d: 5, h: 2.5, door: 'e', doorColor: '#2f6070',
    wall: ['piedra', '#c9c4b8'], beams: 'vigas', roof: ['teja', '#5a3b36'], rise: 1.6, lantern: true, chimney: true,
    windows: { n: [1.5], s: [-0.8], e: [1.7] },
    inside: [['hogar', -0.7, -1.95, 0], ['cama', -1.95, 1.2, 2], ['mesa', 1.6, 1.75, 0], ['banqueta', 0.6, 1.7, 0], ['cajon', -2, -1.7, 0], ['alfombra', 0, -0.2, 0, '#5a3b36']],
    late: true,
  },
  {
    id: 'granero', name: 'Granero', x: 21, z: 26.5, w: 5, d: 5.5, h: 3, door: 'w', doorColor: '#54442f',
    wall: ['tabla', '#7d6a52'], beams: 'esquinas', roof: ['paja', '#80714f'], rise: 2.3,
    windows: { n: [0], s: [0] },
    // las estanterías casi vacías: queda harina para dos semanas
    inside: [['sacos', 1.6, -1.9, 0], ['estante', 2.05, 0.6, 3], ['estante', 0.2, 2.35, 2], ['barril', -1.8, 2.1, 0], ['cajon', -0.4, -2.1, 0], ['farol', 0, 0, 0]],
    late: true,
  },
  {
    id: 'vega', name: 'Casa de Vega', x: -9.5, z: 11.4, w: 6, d: 5.2, h: 2.6, door: 'e', doorColor: '#5b4a6b',
    wall: ['yeso', '#a9a091'], beams: 'cruz', roof: ['teja', '#4f4340'], rise: 2, chimney: true,
    windows: { n: [-1, 1.2], w: [0.4] },
    inside: [['hogar', -2.45, 0.2, 1], ['cama', -1.9, -1.85, 1], ['mesa', 0.6, 1.8, 0], ['banqueta', -0.5, 1.7, 0], ['alacena', 1, -2.2, 0], ['alfombra', -0.4, 0, 0, '#4d4058']],
    late: true,
  },
  {
    id: 'horno', name: 'El horno', x: 9.6, z: 10.4, w: 6, d: 4.8, h: 2.7, door: 'w', doorColor: '#6b4423',
    wall: ['piedra', '#b3a48c'], beams: 'vigas', roof: ['teja', '#5b4034'], rise: 1.7, chimney: true, bigChimney: true,
    windows: { n: [0.4], s: [-0.8] },
    inside: [['hogar', 2.45, 0, 3], ['mesa', -0.2, -1.75, 0], ['sacos', 1.9, 1.7, 0], ['estante', -0.4, 2, 2], ['cama', 1.8, -1.6, 3]],
    late: true,
  },
  {
    id: 'baltasar', name: 'Casa de Baltasar', x: -6.6, z: 52.6, w: 6, d: 5, h: 2.5, door: 'e', doorColor: '#3f5560',
    wall: ['tabla', '#878a80'], beams: 'esquinas', roof: ['paja', '#81734f'], rise: 2.1, chimney: true,
    windows: { n: [1], s: [-0.8], w: [0] },
    inside: [['hogar', -2.45, 0.2, 1], ['cama', -1.9, -1.75, 1], ['mesa', 0.8, 1.7, 0], ['banqueta', -0.3, 1.6, 0], ['cajon', 1.6, -1.9, 0], ['alfombra', -0.4, 0, 0, '#3f5560']],
    late: true,
  },
  build('matilde', 'Casa de Matilde', 'recia', 14, 54, 'w', 'cal', '#5d3a4a', { late: true }),
  build('teodoro', 'Casa de Teodoro', 'chica', -22.8, 41.4, 'e', 'gris', '#6b4a33', { late: true }),
  build('leandro', 'Casa de Leandro', 'chica', -9.4, 60, 'e', 'piedra', '#3d4a3a', { late: true }),
  ...HAMLET_HOUSES,
];

// Muebles. w, d, h: medidas de choque (sin ellas se puede pasar por encima)
export const FURNITURE = {
  hogar: { w: 1.5, d: 0.6, h: 3 },
  fragua: { w: 2, d: 0.9, h: 3 },
  cama: { w: 1.05, d: 2, h: 0.55 },
  mesa: { w: 1.5, d: 0.8, h: 0.78 },
  escritorio: { w: 2.2, d: 1.1, h: 0.85 },
  alacena: { w: 1.3, d: 0.4, h: 1.9 },
  libros: { w: 1.5, d: 0.4, h: 2.1 },
  estante: { w: 2.2, d: 0.5, h: 1.8 },
  cajon: { w: 0.9, d: 0.55, h: 0.5 },
  barril: { w: 0.8, d: 0.8, h: 1 },
  sacos: { w: 1.3, d: 0.9, h: 0.6 },
  rueca: { w: 0.8, d: 0.5, h: 1 },
  escalera: { w: 0.6, d: 0.5, h: 3 },
  banqueta: {}, alfombra: {}, mapa: {}, red: {}, armas: {}, farol: {},
};

// La carta terminada, en la pared del sur del taller de Aldren, entre la ventana y la escalera. x, z: el centro, desde el
// de la casa; y: altura; w: ancho. reach: a qué distancia de look, justo delante, se puede mirar
export const WALL_CHART = { house: 'ilen', x: -0.58, y: 1.68, z: 3.24, w: 1.5, look: { x: 12.6, z: 44.3 }, reach: 1.1 };

// Fuego (o farol) que ilumina cada casa por dentro: el primero de estos muebles que tenga
export const FIRES = ['hogar', 'fragua', 'farol'];

// Huertos (la hierba no crece encima). crop: 'col', 'calabaza' o 'nabo'. pen: es un corral, sin nada sembrado
export const GARDENS = [
  { x: -20, z: 20, w: 5, d: 6, crop: ['col', 'nabo', 'col'], gate: 's' },
  { x: 6.5, z: 50.2, w: 5.4, d: 4.4, crop: ['calabaza', 'col'], gate: 'w' },
  ...HAMLET_GARDENS,
];

// Objetos de fuera. w, d, h: choque. "turn" en cuartos de vuelta
export const YARD = [
  { type: 'campfire', x: 9.5, z: 31.5, w: 1, d: 1, h: 0.9 }, // la única hoguera que sigue ardiendo: ver campfires.js
  { type: 'log', x: 9.5, z: 29.6, w: 1.9, d: 0.4, h: 0.34 },
  { type: 'woodpile', x: 13.6, z: 15.3, w: 2.6, d: 0.7, h: 1.1 },
  { type: 'cart', x: 15.2, z: 27.4, w: 1.7, d: 2.8, h: 0.9 },
  { type: 'hay', x: 18.8, z: 21.2, w: 1.8, d: 1.8, h: 1.3 },
  { type: 'rack', x: -13, z: 47.6, w: 3, d: 0.3, h: 1.7 },
  { type: 'line', x: -20.2, z: 38, w: 3.6, d: 0.15, h: 1.8 },
  { type: 'trough', x: 2.6, z: 31.8, w: 0.6, d: 1.4, h: 0.55 },
  { type: 'hives', x: -23, z: 25.2, w: 0.7, d: 1.6, h: 1.1 },
  { type: 'beached', x: -20.6, z: 47, w: 1.7, d: 4.2, h: 0.8 }, // una barca del revés, a medio arreglar
  ...HAMLET_YARD,
];

// Embarcadero de Lago Hondo, al final del camino. La pasarela va de x0 a x1; top: altura de las tablas
export const PIER = {
  z: -16, x0: -59, x1: -44.5, width: 2.2, top: 1.2,
  lamps: [[-46, -14.75], [-58.4, -14.95]],
  // Barcos amarrados desde que se apagó el faro. len y beam: eslora y manga; turn: radianes
  boats: [
    { x: -55.5, z: -12.6, len: 7.5, beam: 2.5, turn: Math.PI / 2, mast: true, color: '#5a3b36' },
    { x: -52, z: -18.7, len: 4.4, beam: 1.6, turn: Math.PI / 2 + 0.08, color: '#48616b' },
    { x: -57.6, z: -18.9, len: 4.4, beam: 1.6, turn: Math.PI / 2 - 0.1, color: '#7d6a47' },
  ],
  goods: [['crate', -45.6, -18.2], ['barrel', -44.4, -18.4], ['crate', -42.6, -18]],
};
