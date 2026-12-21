// Definición del mapa. Lo usan:
//  - el servidor, para calcular colisiones (es quien manda)
//  - el cliente, para dibujarlo y para predecir su propio movimiento
//
// Cada caja se define por su CENTRO (x, y, z), su TAMAÑO (w = ancho en X, h = alto en Y,
// d = fondo en Z) y su MATERIAL (qué textura se le pone al dibujarla).
// El suelo está en y = 0. Un salto sube ≈ 1,1 m: los muros bajos y cajas de 1 m se pueden
// subir; lo que mida más de 1,1 m no.

export const MAP_SIZE = 60; // el patio mide 60 x 60 m

export const MAP_BOXES = [
  // Suelo (caja de 1 m de grosor cuya cara superior está en y = 0)
  { x: 0, y: -0.5, z: 0, w: MAP_SIZE, h: 1, d: MAP_SIZE, material: 'grass', ground: true },

  // Murallas de piedra del perímetro (3,5 m)
  { x: 0, y: 1.75, z: -30.5, w: 62, h: 3.5, d: 1, material: 'stone' },
  { x: 0, y: 1.75, z: 30.5, w: 62, h: 3.5, d: 1, material: 'stone' },
  { x: -30.5, y: 1.75, z: 0, w: 1, h: 3.5, d: 60, material: 'stone' },
  { x: 30.5, y: 1.75, z: 0, w: 1, h: 3.5, d: 60, material: 'stone' },

  // Torre central en ruinas (3 m) con escalones de piedra por el lado +X
  { x: 0, y: 1.5, z: 0, w: 4, h: 3, d: 4, material: 'stone' },
  { x: 3, y: 1, z: 0, w: 2, h: 2, d: 3, material: 'stone' },
  { x: 5, y: 0.5, z: 0, w: 2, h: 1, d: 3, material: 'stone' },

  // Casa en ruinas sin tejado (esquina -X -Z): paredes de yeso con una puerta en la fachada
  { x: -18, y: 1.4, z: -21, w: 8.4, h: 2.8, d: 0.4, material: 'plaster' }, // pared trasera
  { x: -22, y: 1.4, z: -18, w: 0.4, h: 2.8, d: 6, material: 'plaster' },   // pared izquierda
  { x: -14, y: 1.4, z: -18, w: 0.4, h: 2.8, d: 6, material: 'plaster' },   // pared derecha
  { x: -20.4, y: 1.4, z: -15, w: 3.6, h: 2.8, d: 0.4, material: 'plaster' }, // fachada (izq.)
  { x: -15.6, y: 1.4, z: -15, w: 3.6, h: 2.8, d: 0.4, material: 'plaster' }, // fachada (dcha.)
  { x: -18, y: 2.5, z: -15, w: 1.2, h: 0.6, d: 0.4, material: 'plaster' },   // dintel de la puerta

  // Cajas de madera (1 m: se pueden saltar) y pilas de cajas (2 m: no)
  { x: -10, y: 0.5, z: -8, w: 1, h: 1, d: 1, material: 'wood' },
  { x: -8.8, y: 0.5, z: -8.3, w: 1, h: 1, d: 1, material: 'wood' },
  { x: -9.4, y: 1.5, z: -8.1, w: 1, h: 1, d: 1, material: 'wood' },
  { x: 14, y: 0.5, z: 14, w: 1.2, h: 1, d: 1.2, material: 'wood' },
  { x: 15.3, y: 0.5, z: 14.2, w: 1.2, h: 1, d: 1.2, material: 'wood' },
  { x: -6, y: 0.5, z: 22, w: 1, h: 1, d: 1, material: 'wood' },

  // Muros bajos de piedra (0,9 m: se pueden saltar)
  { x: -12, y: 0.45, z: 10, w: 8, h: 0.9, d: 0.8, material: 'stone' },
  { x: 12, y: 0.45, z: 24, w: 0.8, h: 0.9, d: 7, material: 'stone' },
  { x: 20, y: 0.45, z: -6, w: 6, h: 0.9, d: 0.8, material: 'stone' },

  // Paredes de ladrillo altas (2,4 m): sirven de cobertura, hay que rodearlas
  { x: 10, y: 1.2, z: -12, w: 0.5, h: 2.4, d: 8, material: 'brick' },
  { x: 18, y: 1.2, z: 6, w: 5, h: 2.4, d: 0.5, material: 'brick' },
  { x: 4, y: 1.2, z: 18, w: 6, h: 2.4, d: 0.5, material: 'brick' },
  { x: -22, y: 1.2, z: 12, w: 0.5, h: 2.4, d: 6, material: 'brick' },

  // Escalones hacia una plataforma alta en la esquina +X -Z
  { x: 22, y: 0.5, z: -20, w: 3, h: 1, d: 3, material: 'stone' },
  { x: 22, y: 1, z: -23, w: 3, h: 2, d: 3, material: 'stone' },
  { x: 22, y: 1.5, z: -26.5, w: 6, h: 3, d: 4, material: 'stone' },
];

// Puntos de aparición (en el suelo, lejos de los obstáculos)
export const SPAWN_POINTS = [
  { x: -5, z: -5 },
  { x: 5, z: 5 },
  { x: -5, z: 5 },
  { x: 5, z: -5 },
  { x: 0, z: -14 },
  { x: 0, z: 14 },
  { x: -14, z: 0 },
  { x: 14, z: 0 },
];

// ---------- Árboles ----------
// Se colocan "al azar" pero con una SEMILLA fija: así el servidor y todos los clientes
// generan exactamente los mismos árboles en los mismos sitios.
function seededRandom(seed) {
  // mulberry32: generador pseudoaleatorio pequeño y determinista
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateTrees() {
  const rand = seededRandom(1234);
  const trees = [];
  const half = MAP_SIZE / 2 - 2.5;
  for (let attempt = 0; attempt < 2000 && trees.length < 24; attempt++) {
    const x = (rand() * 2 - 1) * half;
    const z = (rand() * 2 - 1) * half;
    const kind = rand() < 0.55 ? 'oak' : 'pine';
    const height = 3.5 + rand() * 2.5;
    const rotation = rand() * Math.PI * 2;

    const nearSpawn = SPAWN_POINTS.some((p) => Math.hypot(p.x - x, p.z - z) < 3.5);
    const nearTree = trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5);
    const nearCenter = Math.hypot(x, z) < 9; // plaza central despejada
    const nearBox = MAP_BOXES.some((b) => !b.ground &&
      Math.abs(b.x - x) < b.w / 2 + 2 && Math.abs(b.z - z) < b.d / 2 + 2);
    const insideHouse = x > -23 && x < -13 && z > -22 && z < -14;
    if (nearSpawn || nearTree || nearCenter || nearBox || insideHouse) continue;

    trees.push({ x, z, kind, height, rotation });
  }
  return trees;
}

export const TREES = generateTrees();

// Todo lo que es sólido: las cajas del mapa + el tronco de cada árbol
// (la copa no choca: puedes pasar por debajo de las ramas).
export const COLLIDERS = [
  ...MAP_BOXES,
  ...TREES.map((t) => ({ x: t.x, y: 2, z: t.z, w: 0.5, h: 4, d: 0.5 })),
];
