// Los cuatro retos de la isla, como DATOS: dónde está cada pieza, qué enemigos hay y qué tesoro
// se gana. Las reglas están en challenges.js y el dibujo en views/challenge-view.js.
//
//   Santuario de las Campanas   contrarreloj: las cuatro campanas encendidas a la vez
//   Torre de los Caídos           escalada: de losa en losa por fuera de la torre
//   Círculo de los Juramentos      memoria: repetir la melodía de las piedras
//   Lago de los Ahogados         saltos: encender tres faroles pasando por los nenúfares
//
// Alturas: "y" es la altura sobre el terreno que hay en "base" (o en la propia pieza si no se
// dice). En el lago, "abs" es la altura desde el nivel del agua.

import { terrainHeight } from './terrain.js';

const TOWER = { x: 120, z: 260, r: 3.4, h: 11 }; // la misma torre que hay en world-data.js

// Losas en espiral alrededor de la torre. Cada una está 0,95 m más alta que la anterior: se
// llega de un salto normal. "angle" en grados (0 = sur, 90 = este).
const slabs = Array.from({ length: 12 }, (_, i) => {
  const a = ((195 + i * 33) * Math.PI) / 180;
  return { x: TOWER.x + Math.sin(a) * 4.4, z: TOWER.z + Math.cos(a) * 4.4, r: 0.95, h: 0.45, y: -0.3 + i * 0.95, base: TOWER };
});

export const CHALLENGES = [
  {
    id: 'templo',
    place: 'Santuario de las Campanas',
    name: 'El toque de difuntos',
    area: { x: 400, z: -60, r: 32 },
    hint: 'Cuatro campanas y un solo aliento',
    help: 'Haz sonar las cuatro campanas antes de que se apague la primera',
    chest: { x: 400, z: -62.8, y: 0.5, base: { x: 400, z: -60 }, facing: Math.PI },
    prize: { flag: 'pluma', name: 'Pluma de azor', text: 'La Pluma de azor. Pulsa saltar otra vez en el aire para dar un segundo salto.' },
    enemies: [['vilano', 393, -66], ['vilano', 407, -66], ['vilano', 401, -53]],
    // campanas colgadas de un poste. dir: hacia dónde sale el brazo (radianes)
    bells: [{ x: 400, z: -67.6 }, { x: 408.6, z: -60 }, { x: 400, z: -51.6 }, { x: 391.6, z: -60 }],
    bellTime: 12, // segundos que sigue encendida cada campana
  },
  {
    id: 'torre',
    place: 'Torre de los Caídos',
    name: 'El ascenso',
    area: { x: 120, z: 260, r: 22 },
    hint: 'Los que cayeron de aquí subían por fuera',
    help: 'Sube hasta lo alto de la torre por las losas',
    chest: { x: 120, z: 260, y: TOWER.h, base: TOWER, facing: Math.PI, open: true }, // open: sin sello
    prize: { flag: 'catalejo', name: 'Catalejo del Vigía', text: 'El Catalejo del Vigía. El mapa muestra ahora las monedas y los corazones que te faltan.' },
    enemies: [['rodapiedra', 113, 261], ['rodapiedra', 126, 250], ['rodapiedra', 121, 270]],
    slabs,
  },
  {
    id: 'circulo',
    place: 'Círculo de los Juramentos',
    name: 'El canto de las piedras',
    area: { x: -260, z: 210, r: 26 },
    hint: 'Las piedras cantan para quien se acerca al altar',
    help: 'Escucha el canto en el altar y repítelo',
    chest: { x: -260, z: 213.6, y: 0, facing: Math.PI },
    prize: { flag: 'eco', name: 'Anillo del juramento', text: 'El Anillo del juramento. Tu tercer golpe seguido libera una onda que hiere a todo lo que te rodea.' },
    enemies: [['candelilla', -254, 212], ['candelilla', -266, 208]],
    altar: { x: -260, z: 210 },
    // las ocho piedras del círculo, en orden de nota (de grave a aguda). Son ruinas de world-data.js
    stones: [
      { x: -260, z: 219, w: 1.4, d: 0.8, h: 3.3 }, { x: -266.4, z: 216.4, w: 1, d: 1, h: 2.9 },
      { x: -269, z: 210, w: 0.8, d: 1.4, h: 3.4 }, { x: -266.4, z: 203.6, w: 1, d: 1, h: 1.2 },
      { x: -260, z: 201, w: 1.4, d: 0.8, h: 3.1 }, { x: -253.6, z: 203.6, w: 1, d: 1, h: 2.8 },
      { x: -251, z: 210, w: 0.8, d: 1.4, h: 3.2 }, { x: -253.6, z: 216.4, w: 1, d: 1, h: 3 },
    ],
    rounds: [3, 4, 5],  // notas de cada melodía
    beat: 0.8,          // segundos entre nota y nota
    patience: 25,       // segundos sin tocar ninguna antes de que se callen
  },
  {
    id: 'lago',
    place: 'Lago de los Ahogados',
    name: 'Luces para los ahogados',
    area: { x: 230, z: 141, r: 34 },
    hint: 'Tres faroles en medio del agua, y ningún puente',
    help: 'Enciende los tres faroles pasando por los nenúfares',
    chest: { x: 230.5, z: 139.5, abs: 0.6, facing: Math.PI },
    prize: { flag: 'escama', name: 'Escama negra', text: 'La Escama negra. Nadas mucho más deprisa y te cansas la mitad.' },
    enemies: [['carpa', 226, 145.5], ['carpa', 236, 142], ['carpa', 231, 131.5]],
    islet: { x: 230.5, z: 139.5, r: 3.2, abs: 0.6 },
    pads: [
      { x: 230, z: 153.2 }, { x: 226.2, z: 150.2 }, { x: 222.3, z: 147.3 }, { x: 219.6, z: 143.3 }, { x: 224, z: 141.2 },
      { x: 236.6, z: 137.7 }, { x: 241.2, z: 138.8 }, { x: 229.5, z: 133.2 }, { x: 226.5, z: 129.4 },
    ].map((p) => ({ ...p, r: 1.6, abs: 0.22 })),
    // cada farol está en la orilla de un nenúfar grande
    lamps: [{ x: 218.6, z: 144.1, pad: 3 }, { x: 242.4, z: 139.1, pad: 6 }, { x: 226, z: 128.3, pad: 8 }],
  },
];

export const challenge = (id) => CHALLENGES.find((c) => c.id === id);
export const PRIZES = CHALLENGES.map((c) => c.prize);

// Marcas que se guardan
export const solvedFlag = (c) => `reto:${c.id}`;      // el reto está superado: el cofre se puede abrir
export const chestFlag = (c) => `cofre:reto-${c.id}`; // el cofre ya está abierto
export const lampFlag = (i) => `farol:${i}`;

// Altura (absoluta) de una pieza: donde se apoya
export function baseY(o) {
  if (o.abs !== undefined) return o.abs;
  const at = o.base ?? o;
  return terrainHeight(at.x, at.z) + (o.y ?? 0);
}

// Todo lo que estorba o se puede pisar. Nunca cambia: vale igual para el servidor y el navegador
export function challengeSolids() {
  const cyl = (o, r, y0, y1) => ({ kind: 'cyl', x: o.x, z: o.z, r, y0, y1 });
  const out = [];
  for (const c of CHALLENGES) {
    const y = baseY(c.chest);
    out.push({ kind: 'box', minX: c.chest.x - 0.48, maxX: c.chest.x + 0.48, minZ: c.chest.z - 0.34, maxZ: c.chest.z + 0.34, y0: y - 0.1, y1: y + 0.8 });
    for (const b of c.bells ?? []) out.push(cyl(b, 0.2, baseY(b) - 0.5, baseY(b) + 2.5));
    for (const s of c.slabs ?? []) out.push(cyl(s, s.r, baseY(s) - s.h, baseY(s)));
    // los nenúfares llegan "hasta el fondo": así nadie se queda debajo al salir del agua
    for (const p of c.pads ?? []) out.push(cyl(p, p.r, -0.9, p.abs));
    if (c.islet) out.push(cyl(c.islet, c.islet.r, -8, c.islet.abs));
    for (const l of c.lamps ?? []) out.push(cyl(l, 0.14, 0, c.pads[l.pad].abs + 2));
  }
  return out;
}
