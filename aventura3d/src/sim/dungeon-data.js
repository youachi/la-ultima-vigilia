// La Cripta del Vigía (la mazmorra bajo las ruinas), definida como DATOS.
//
// No está de verdad "debajo" de la isla: es una zona aparte, muy al este (x = 2000), a la que se
// llega por la escalera de las ruinas. Así no hay que hacer agujeros en el terreno.
//
// Plano (norte arriba):
//
//                 [ 8 Extinto ]
//   [ 7 Grieta ]--[ 6 Llamas   ]--[ 5 Arco    ]
//                       |               |
//   [ 3 Nido   ]--[ 2 Pilares  ]--[ 4 Bloques ]
//                       |
//                 [ 1 Vestíbulo ]
//
// Nadie se puede quedar atascado: las llaves no se gastan mal (cada puerta tiene la suya), lo
// que se abre queda abierto para siempre, los bloques vuelven a su sitio con la palanca, y las
// flechas y bombas se recuperan solas.

import { PONIENTE } from './poniente-data.js';

export const DUNGEON = {
  name: 'Cripta del Vigía',
  minX: 1500,            // todo lo que esté más al este que esto es mazmorra
  floor: 10,             // altura del suelo
  doorWidth: 3,
  doorHeight: 3.4,
  wall: 1,               // grosor de los muros

  // Escalera de entrada (en la isla) y salida (en el vestíbulo)
  entrance: { x: -10, z: -72.4 },
  outside: { x: -10, z: -61 },     // donde apareces al salir
  exit: { x: 2000, z: 8 },
  inside: { x: 2000, z: 4 },       // donde apareces al entrar

  // Salas: rectángulos (x0..x1, z0..z1) y altura del techo
  rooms: [
    { id: 'vestibulo', name: 'Vestíbulo', x0: 1990, x1: 2010, z0: -10, z1: 10, h: 5 },
    { id: 'pilares', name: 'Sala de los Pilares', x0: 1990, x1: 2010, z0: -30, z1: -10, h: 6 },
    { id: 'nido', name: 'El Nido', x0: 1970, x1: 1990, z0: -30, z1: -10, h: 5 },
    { id: 'bloques', name: 'Almacén de Piedra', x0: 2010, x1: 2030, z0: -30, z1: -10, h: 5 },
    { id: 'arco', name: 'Cámara del Arco', x0: 2010, x1: 2030, z0: -50, z1: -30, h: 6 },
    { id: 'llamas', name: 'Sala de las Llamas', x0: 1990, x1: 2010, z0: -50, z1: -30, h: 6 },
    { id: 'grieta', name: 'La Grieta', x0: 1970, x1: 1990, z0: -50, z1: -30, h: 5 },
    { id: 'tragaluz', name: 'Cámara del Extinto', x0: 1984, x1: 2016, z0: -78, z1: -50, h: 10 },
  ],

  // Huecos entre salas. dir: 'ns' = se cruza de norte a sur; 'ew' = de este a oeste.
  //  flag: la puerta está abierta cuando el grupo tiene esa marca (sin flag: siempre abierta)
  //  key:  se abre pulsando E si tenéis esa marca (una llave)
  doors: [
    { id: 'd1', x: 2000, z: -10, dir: 'ns' },
    { id: 'd2', x: 1990, z: -20, dir: 'ew' },
    { id: 'cerradura', x: 2010, z: -20, dir: 'ew', flag: 'abierta:cerradura', key: 'llave', label: 'la puerta cerrada' },
    { id: 'reja-bloques', x: 2020, z: -30, dir: 'ns', flag: 'abierta:bloques' },
    { id: 'reja-ojo', x: 2010, z: -40, dir: 'ew', flag: 'abierta:ojo' },
    { id: 'reja-atajo', x: 2000, z: -30, dir: 'ns', flag: 'abierta:llamas' },
    { id: 'reja-grieta', x: 1990, z: -40, dir: 'ew', flag: 'abierta:llamas' },
    { id: 'jefe', x: 2000, z: -50, dir: 'ns', flag: 'abierta:jefe', key: 'llave-grande', label: 'el portón del Extinto' },
  ],

  // Muro agrietado: divide la sala 7. Solo cae con una bomba.
  crackedWall: { flag: 'rota:grieta', x: 1977, z: -40, w: 1, d: 3.4, h: 3.4 },
  // Muros interiores fijos (caja: centro, ancho en X, fondo en Z, alto)
  innerWalls: [
    { x: 1977, z: -45.85, w: 1, d: 8.3, h: 5 },
    { x: 1977, z: -34.15, w: 1, d: 8.3, h: 5 },
    { x: 1977, z: -40, w: 1, d: 3.4, h: 1.6, y: 3.4 }, // dintel sobre la grieta
  ],
  pillars: [
    { x: 1995, z: -25, r: 0.8, h: 6 }, { x: 2005, z: -25, r: 0.8, h: 6 },
    { x: 1995, z: -15, r: 0.8, h: 6 }, { x: 2005, z: -15, r: 0.8, h: 6 },
    { x: 1991, z: -57, r: 1, h: 10 }, { x: 2009, z: -57, r: 1, h: 10 },
    { x: 1991, z: -71, r: 1, h: 10 }, { x: 2009, z: -71, r: 1, h: 10 },
  ],

  // Cofres. need: marca necesaria para que aparezca. gives: marca que da.
  chests: [
    { id: 'cofre-llave', x: 1974, z: -20, facing: -Math.PI / 2, need: 'limpio:nido', gives: 'llave', text: 'Una llave de hierro. Abrirá alguna puerta de la cripta.' },
    { id: 'cofre-arco', x: 2020, z: -46, facing: Math.PI, gives: 'arco', text: 'El arco del Vigía. Elígelo con {item}. Mantén {use} para apuntar y suelta para disparar. Con {lock} fijas al enemigo o a la presa.' },
    { id: 'cofre-bombas', x: 1984, z: -46, facing: Math.PI, gives: 'bombas', text: 'Cargas de pólvora. Elígelas con {item}, suéltalas con {use} y ponte a cubierto.' },
    { id: 'cofre-llave-grande', x: 1973, z: -40, facing: -Math.PI / 2, gives: 'llave-grande', text: 'La llave grande. Abre el portón de la Sala de las Llamas.' },
  ],

  // Bloques que se empujan en pasos de 2 m, y placas que hay que tapar con ellos
  blockSize: 1.9,
  blockStep: 2,
  blocks: [{ x: 2016, z: -18 }, { x: 2022, z: -22 }],
  blockArea: { x0: 2012, x1: 2028, z0: -28, z1: -12 },
  plates: [{ x: 2014, z: -26 }, { x: 2026, z: -26 }],
  platesFlag: 'abierta:bloques',
  lever: { x: 2028.8, z: -14 },

  // Ojo de cristal: se activa de un flechazo
  eye: { x: 2011.2, y: 3.6, z: -46, flag: 'abierta:ojo' },

  // Fuego: el brasero siempre arde; las antorchas se encienden con flechas que lo atraviesen
  brazier: { x: 2000, z: -40 },
  torches: [{ x: 1993, z: -47 }, { x: 2007, z: -47 }, { x: 1993, z: -33 }, { x: 2007, z: -33 }],
  torchesFlag: 'abierta:llamas',

  // Enemigos: [tipo, x, z, sala]. Al vaciar el Nido aparece el cofre de la llave.
  enemies: [
    ['slime', 1996, -22, 'pilares'], ['slime', 2004, -18, 'pilares'],
    ['slime', 1976, -15, 'nido'], ['slime', 1984, -26, 'nido'], ['crab', 1976, -25, 'nido'],
    ['spitter', 2026, -34, 'arco'], ['spitter', 2014, -34, 'arco'],
    ['crab', 1983, -36, 'grieta'],
  ],
  clearRooms: { nido: 'limpio:nido' },

  hearts: [{ x: 2008, z: -12 }, { x: 1992, z: -28 }, { x: 2028, z: -48 }, { x: 1972, z: -48 }, { x: 1972, z: -32 }],

  boss: { type: 'boss', x: 2000, z: -66, room: 'tragaluz', flag: 'jefe-vencido' },
  // braseros solo de adorno: alumbran la pelea con el jefe
  fires: [[1986, -52], [2014, -52], [1986, -78], [2014, -78]],
};

// Las dos criptas: por dónde se entra, por dónde se sale, quién la guarda y qué ascua hay al final
const D = DUNGEON;
D.crypts = [
  {
    id: 'vigia', name: D.name, z0: -100, z1: 50, entrance: D.entrance, outside: D.outside, exit: D.exit, inside: D.inside, boss: D.boss,
    enter: 'cripta', ember: 'luz', down: 'Bajar a la cripta', up: 'Subir a las ruinas', rooms: [...D.rooms],
  },
  PONIENTE,
];
// El pozo de Poniente usa el mismo sistema: sus salas, puertas, cofres... se suman a los de aquí
for (const k of ['rooms', 'doors', 'pillars', 'chests', 'enemies', 'hearts', 'fires']) D[k] = [...D[k], ...PONIENTE[k]];
D.clearRooms = { ...D.clearRooms, ...PONIENTE.clearRooms };

// En qué cripta está algo que ya sabemos que está en la zona de criptas
export const cryptAt = (z) => D.crypts.find((c) => z < c.z1) ?? D.crypts[0];

export const inDungeon = (x) => x > DUNGEON.minX;

export function roomAt(x, z) {
  return DUNGEON.rooms.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) ?? null;
}

// Muros de las salas con sus huecos. Los usan la física y el dibujo.
// Devuelve cajas { x, z, w, d, y (sobre el suelo), h }
export function dungeonWalls() {
  const D = DUNGEON;
  const out = [];
  const seen = new Set();
  const add = (b) => {
    const k = [b.x, b.z, b.w, b.d, b.y].join();
    if (b.w > 0.01 && b.d > 0.01 && !seen.has(k)) { seen.add(k); out.push(b); }
  };
  for (const r of D.rooms) {
    // cada lado: una recta con huecos donde haya puertas
    const sides = [
      { along: 'x', at: r.z0, a: r.x0, b: r.x1 }, { along: 'x', at: r.z1, a: r.x0, b: r.x1 },
      { along: 'z', at: r.x0, a: r.z0, b: r.z1 }, { along: 'z', at: r.x1, a: r.z0, b: r.z1 },
    ];
    for (const s of sides) {
      const horizontal = s.along === 'x';
      const gaps = D.doors
        .filter((d) => (horizontal ? d.dir === 'ns' && d.z === s.at && d.x > s.a && d.x < s.b : d.dir === 'ew' && d.x === s.at && d.z > s.a && d.z < s.b))
        .map((d) => (horizontal ? d.x : d.z)).sort((p, q) => p - q);
      let from = s.a - D.wall / 2;
      const end = s.b + D.wall / 2;
      const piece = (a, b, y, h) => add(horizontal
        ? { x: (a + b) / 2, z: s.at, w: b - a, d: D.wall, y, h }
        : { x: s.at, z: (a + b) / 2, w: D.wall, d: b - a, y, h });
      for (const g of gaps) {
        piece(from, g - D.doorWidth / 2, 0, r.h);
        piece(g - D.doorWidth / 2, g + D.doorWidth / 2, D.doorHeight, r.h - D.doorHeight);
        from = g + D.doorWidth / 2;
      }
      piece(from, end, 0, r.h);
    }
  }
  for (const w of D.innerWalls) add({ y: 0, ...w });
  return out;
}
