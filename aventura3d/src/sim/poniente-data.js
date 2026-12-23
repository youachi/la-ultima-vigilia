// El pozo de Poniente: la segunda cripta, bajo el segundo faro, como DATOS. Se añade a la primera
// en dungeon-data.js (mismo sistema de salas, puertas, cofres y enemigos). Lo propio de aquí son las
// válvulas, los espejos y la lente: sus reglas están en poniente.js y su dibujo en views/poniente-view.js.
//
// Plano (norte arriba):
//
//                 [ 5 Celadora ]
//                       |
//   [ 3 Cisterna ]--[ 2 Mareas ]--[ 4 Espejos ]
//                       |
//                 [ 1 Pie del pozo ]

export const PONIENTE = {
  id: 'poniente',
  name: 'Pozo de Poniente',
  z0: 50, z1: 200,                       // franja de la zona de criptas que ocupa
  entrance: { x: -445.5, z: 289.5 },     // la boca del pozo, en la isla
  outside: { x: -441.5, z: 286 },
  exit: { x: 2000, z: 166 },
  inside: { x: 2000, z: 162 },
  boss: { type: 'sira', x: 2000, z: 106, room: 'celadora', flag: 'jefa-vencida' },
  enter: 'pozo',                         // marca al bajar por primera vez
  needs: 'faro',                         // hasta entonces el pozo está inundado
  ember: 'luz2',                         // marca del ascua
  down: 'Bajar al pozo', up: 'Subir por el pozo',

  rooms: [
    { id: 'brocal', name: 'Pie del Pozo', x0: 1990, x1: 2010, z0: 148, z1: 168, h: 6 },
    { id: 'mareas', name: 'Sala de las Mareas', x0: 1990, x1: 2010, z0: 128, z1: 148, h: 6 },
    { id: 'cisterna', name: 'La Cisterna', x0: 1970, x1: 1990, z0: 128, z1: 148, h: 5 },
    { id: 'galeria', name: 'Galería de los Espejos', x0: 2010, x1: 2030, z0: 128, z1: 148, h: 5 },
    { id: 'celadora', name: 'Cámara de la Celadora', x0: 1984, x1: 2016, z0: 100, z1: 128, h: 10 },
  ],
  doors: [
    { id: 'p-brocal', x: 2000, z: 148, dir: 'ns' },
    { id: 'p-cisterna', x: 1990, z: 138, dir: 'ew', flag: 'abierta:mareas' },
    { id: 'p-galeria', x: 2010, z: 138, dir: 'ew', flag: 'abierta:galeria', key: 'llave-pozo', label: 'la puerta de la galería' },
    { id: 'p-honda', x: 2000, z: 128, dir: 'ns', flag: 'abierta:honda' },
  ],
  pillars: [
    { x: 1995, z: 133, r: 0.8, h: 6 }, { x: 2005, z: 133, r: 0.8, h: 6 },
    { x: 1995, z: 143, r: 0.8, h: 6 }, { x: 2005, z: 143, r: 0.8, h: 6 },
    { x: 2019, z: 142, r: 0.6, h: 5 }, // corta el atajo de la luz en la galería
    { x: 1991, z: 107, r: 1, h: 10 }, { x: 2009, z: 107, r: 1, h: 10 },
    { x: 1991, z: 121, r: 1, h: 10 }, { x: 2009, z: 121, r: 1, h: 10 },
  ],
  chests: [
    { id: 'cofre-pozo', x: 1973, z: 138, facing: -Math.PI / 2, need: 'limpio:cisterna', gives: 'llave-pozo', text: 'Una llave verde de sal. Abre la puerta del otro lado de las mareas.' },
  ],
  enemies: [
    ['ahogado', 1975, 133, 'cisterna'], ['ahogado', 1985, 144, 'cisterna'], ['losero', 1977, 141, 'cisterna'],
    ['spitter', 2013, 130.5, 'galeria'], ['crab', 2023, 135.5, 'galeria'],
  ],
  clearRooms: { cisterna: 'limpio:cisterna' },
  hearts: [{ x: 2008, z: 150 }, { x: 1972, z: 146 }, { x: 2028, z: 129.6 }, { x: 1986, z: 124 }, { x: 2014, z: 103.5 }],
  fires: [[1986, 102], [2014, 102], [1986, 126], [2014, 126]],

  // Válvulas: "waves" es cuántas olas lleva grabadas. Hay que cerrarlas en el orden de "order"
  // (lo cuenta la nota de Sira). Si te equivocas, vuelven a abrirse y algo sale del agua.
  valves: [
    { x: 1991.6, z: 130.4, waves: 3 }, { x: 2008.4, z: 130.4, waves: 1 },
    { x: 1991.6, z: 145.6, waves: 4 }, { x: 2008.4, z: 145.6, waves: 2 },
  ],
  order: [4, 3, 2, 1],
  valvesFlag: 'abierta:mareas',

  // Espejos: la luz sale de "lamp" hacia "dir" y tiene que llegar a "crystal". Cada E gira un espejo
  // 45 grados. turn: cómo está al principio (0 = a lo largo de X, 1 y 3 = en diagonal, 2 = a lo largo de Z)
  lamp: { x: 2011.6, z: 145, dir: { x: 1, z: 0 } },
  mirrors: [
    { x: 2019, z: 145, turn: 3 }, { x: 2027, z: 145, turn: 2 }, { x: 2027, z: 132, turn: 0 },
    { x: 2019, z: 132, turn: 0 }, { x: 2019, z: 139, turn: 2 },
  ],
  solution: [0, 3, 1, 3, 1],
  crystal: { x: 2024, z: 139 },
  mirrorsFlag: 'abierta:honda',

  // La lente de la cámara: al golpearla, lanza su luz hacia el lado contrario de quien la golpea
  lens: { x: 2000, z: 114, time: 2.4, width: 1.1 },
};
