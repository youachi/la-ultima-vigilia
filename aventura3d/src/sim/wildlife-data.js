// Los animales de la isla como DATOS: cómo es cada uno y dónde vive. Cómo se portan: wildlife.js · Cómo se ven: views/wildlife-view.js
//
//   name:   con su artículo, para los avisos          hp: golpes de espada (sin templar) que aguanta
//   radius, height, walk, run: medidas (m) y velocidades (m/s). Maren anda a 4,5 y corre a 7,5
//   notice: a cuántos metros te nota si CORRES. Andando, algo más de la mitad; si te quedas quieta, casi nada
//   trust:  segundos que tarda en fiarse de quien está quieto cerca. Sin este dato, no se fía nunca
//   meat:   piezas de carne que deja       coins: monedas que valen su piel
//   price, owner: es de alguien: matarlo se paga con estas monedas
//   pet:    perros y gatos. No se les puede hacer daño
//   charges: no huye, embiste (y quita esa vida, en medios corazones)
//   swims:  vive en el agua
// El orden va por la red: los nuevos, al final

import { HAMLETS } from './hamlets-data.js';

export const ANIMALS = {
  ciervo: { name: 'el ciervo', a: 'al ciervo', hp: 3, radius: 0.5, height: 1.5, walk: 1.1, run: 9.4, notice: 21, trust: 9, meat: 2 },
  conejo: { name: 'el conejo', a: 'al conejo', hp: 1, radius: 0.22, height: 0.4, walk: 1.5, run: 8.8, notice: 13, trust: 6, meat: 1 },
  zorro: { name: 'el zorro', a: 'al zorro', hp: 2, radius: 0.3, height: 0.6, walk: 1.5, run: 9, notice: 16, trust: 5, coins: 2 },
  jabali: { name: 'el jabalí', a: 'al jabalí', hp: 5, radius: 0.5, height: 0.9, walk: 0.9, run: 9.2, notice: 9, meat: 2, charges: 1 },
  pato: { name: 'el pato', a: 'al pato', hp: 1, radius: 0.28, height: 0.5, walk: 0.7, run: 7.5, notice: 13, trust: 6, meat: 1, swims: true },
  oveja: { name: 'la oveja', a: 'a la oveja', hp: 2, radius: 0.42, height: 0.9, walk: 0.7, run: 4.6, notice: 4, meat: 1, price: 4, owner: 'de los pastores' },
  vaca: { name: 'la vaca', a: 'a la vaca', hp: 6, radius: 0.62, height: 1.4, walk: 0.6, run: 4.4, notice: 3, meat: 3, price: 10, owner: 'de los vecinos' },
  cerdo: { name: 'el cerdo', a: 'al cerdo', hp: 3, radius: 0.45, height: 0.7, walk: 0.7, run: 4.8, notice: 3.5, meat: 2, price: 5, owner: 'de los vecinos' },
  gallina: { name: 'la gallina', a: 'a la gallina', hp: 1, radius: 0.18, height: 0.4, walk: 0.55, run: 4, notice: 3, meat: 1, price: 2, owner: 'de los vecinos' },
  perro: { name: 'el perro', a: 'al perro', hp: 1, radius: 0.3, height: 0.65, walk: 1.7, run: 8.4, notice: 0, pet: true },
  gato: { name: 'el gato', a: 'al gato', hp: 1, radius: 0.2, height: 0.35, walk: 1.2, run: 6.5, notice: 5, trust: 1.5, pet: true },
};
export const ANIMAL_TYPES = Object.keys(ANIMALS);
export const GAME = ANIMAL_TYPES.filter((t) => !ANIMALS[t].pet); // los que se pueden matar

// Dónde viven: tipo, centro y, si hay varios, cuántos (n) repartidos en r metros. Cada uno pasea por su trozo (roam).
//   pen: de ahí no salen (la valla del corral)      roof: dónde se resguarda si llueve
const pen = (type, x, z, w, d, n) => ({ type, x, z, n, r: Math.min(w, d) / 2 - 1.2, roam: Math.max(w, d) / 2, pen: { x0: x - w / 2 + 0.8, x1: x + w / 2 - 0.8, z0: z - d / 2 + 0.8, z1: z + d / 2 - 0.8 } });
const hen = (x, z, roam, roof) => ({ type: 'gallina', x, z, roam, roof, pen: { x0: x - roam, x1: x + roam, z0: z - roam, z1: z + roam } });

// Animales de un caserío: [tipo, x, z, roam, n, r], en metros desde su centro
const near = (id, ...list) => {
  const h = HAMLETS.find((q) => q.id === id);
  return list.map(([type, x, z, roam, n, r]) => ({ type, x: h.x + x, z: h.z + z, roam, ...(n && { n, r }) }));
};

export const HERDS = [
  // Halmar. Las gallinas están donde no hay paredes, vallas ni cajas (lo comprueba gallinas.test.mjs)
  hen(5.6, 44.2, 1.8, [9.46, 43.6]), hen(5.2, 46, 1.8, [9.46, 44.1]), hen(3.2, 46, 1.8, [9.46, 44.65]), hen(14.9, 24.6, 1.2, [13.9, 22.25]), hen(16.4, 31.3, 1.3, [18.24, 28.6]),
  { type: 'perro', x: 5, z: 38.4, roam: 5 },
  { type: 'gato', x: -5.6, z: 45.4, roam: 4 },
  // Los Rediles
  pen('oveja', 11.5, 200, 13, 11, 6),
  { type: 'oveja', x: 2, z: 217, n: 4, r: 5, roam: 7 },
  { type: 'perro', x: -1.5, z: 197, roam: 6 },
  // Tala Honda
  { type: 'perro', x: -199, z: 111, roam: 5 },
  { type: 'gallina', x: -206, z: 111, n: 3, r: 1.5, roam: 2.4 },
  // Las Albarradas
  pen('cerdo', 438.5, 193, 11, 9, 5),
  { type: 'gallina', x: 451, z: 187, n: 4, r: 1.6, roam: 2.6 },
  { type: 'gato', x: 454, z: 184.5, roam: 4 },
  // La Vaguada
  pen('vaca', 95, 26.5, 16, 11, 4),
  { type: 'gallina', x: 87.5, z: 15, n: 5, r: 1.8, roam: 3 },
  { type: 'gato', x: 99, z: 10.5, roam: 4 },
  // Los caseríos nuevos (los centros, en hamlets-more-data.js)
  ...near('portazgo', ['perro', 4, 4, 5], ['gallina', -11, 9.6, 1.4, 3, 1], ['gato', 11.6, -8.6, 3]),
  ...near('eras', ['gallina', -5, 9.6, 2, 4, 1.4], ['gato', 6, -5, 3], ['perro', -4, -6, 4]),
  ...near('carboneras', ['perro', 4, 7, 4], ['gallina', -5, -6, 1.6, 3, 1]),
  ...near('colmenar', ['gato', -4, 12, 3], ['gallina', 5.6, -7, 1.6, 3, 1], ['conejo', 22, 16, 7, 3, 5]),
  ...near('huertas', ['perro', -4, 5, 4], ['gallina', -7, 1, 1.8, 4, 1.3], ['conejo', 24, 10, 7, 3, 5]),
  pen('oveja', 26.8, 434, 8, 6.4, 4),
  ...near('salgueros', ['oveja', 6, 27, 8, 5, 5], ['perro', -4, -7, 5], ['gallina', -6, 1, 1.6, 3, 1]),
  ...near('penalba', ['gato', 5, 5, 3], ['gallina', -4, 5, 1.6, 3, 1], ['ciervo', -26, 20, 10, 3, 7]),
  ...near('boca', ['gato', 6, -4, 3], ['gato', 5, 7, 3], ['gallina', -5, 1, 1.6, 3, 1]),
  ...near('rompiente', ['perro', -5, 2, 5], ['gallina', 5, 3.4, 1.6, 3, 1]),
  ...near('tejos', ['gato', -5, 5, 3], ['gallina', -5, -7, 1.6, 4, 1], ['ciervo', -28, -14, 10, 3, 7]),
  ...near('rambla', ['perro', 4, 5, 4], ['gallina', -6, -5, 1.6, 4, 1], ['vaca', -28, 18, 8, 3, 5]),
  ...near('salinas', ['gato', 5, 3, 3], ['gallina', -5, -4, 1.6, 4, 1], ['perro', -6, 2, 5]),
  // El monte
  ...[[-95, 95, 4], [-250, 80, 5], [45, 215, 3], [-130, 300, 5], [80, -95, 3], [270, 60, 4], [-60, 150, 3]].map(([x, z, n]) => ({ type: 'ciervo', x, z, n, r: 9, roam: 14 })),
  ...[[25, 82, 2], [-45, 72, 3], [65, 130, 3], [-25, 145, 3], [140, 30, 3], [60, 238, 2], [-90, 200, 3], [420, 215, 3]].map(([x, z, n]) => ({ type: 'conejo', x, z, n, r: 7, roam: 9 })),
  ...[[-75, 130], [65, 265], [-170, 165], [320, 150], [475, 215]].map(([x, z]) => ({ type: 'zorro', x, z, roam: 20 })),
  ...[[-240, 122, 3], [-85, 260, 3], [340, 290, 3]].map(([x, z, n]) => ({ type: 'jabali', x, z, n, r: 7, roam: 11 })),
  // Los lagos
  { type: 'pato', x: -80, z: -34, n: 5, r: 10, roam: 22 },
  { type: 'pato', x: 108, z: 61, n: 3, r: 4, roam: 9 },
  { type: 'pato', x: 231, z: 141, n: 4, r: 6, roam: 12 },
];

// Uno por uno. El número de cada animal es su sitio en esta lista: el navegador y el servidor tienen la misma
export const HEADS = HERDS.flatMap((h, herd) => Array.from({ length: h.n ?? 1 }, (_, i) => {
  const a = i * 2.4 + herd;
  const r = h.n > 1 ? h.r * Math.sqrt((i + 0.5) / h.n) : 0;
  return { type: h.type, herd, x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r, center: { x: h.x, z: h.z }, roam: h.roam, pen: h.pen, roof: h.roof };
}));

// La primera caricia a cada especie deja esta marca. Las cabras de los Arce (flock.js) también cuentan
export const petFlag = (type) => `caricia:${type}`;
export const pettedKinds = (flags) => [...flags].filter((f) => f.startsWith('caricia:')).length;
