// Relieve de la isla: una función que, para cualquier punto (x, z), devuelve la altura del suelo.
// La usan el dibujo del terreno, la física, la colocación de árboles, enemigos y objetos.
// No usa Three.js, así que se puede probar sin navegador.

import { WORLD } from './world-data.js';
import { DUNGEON } from './dungeon-data.js';
import { PLACES, PAD } from './places-data.js';
import { volcanoHeight } from './volcano.js';
import { cutAt, reachAt, SHORE } from './coast-data.js';
import { hamletHeight } from './hamlets-data.js';

const SEED = WORLD.seed;

// "Hash": convierte dos enteros en un número pseudoaleatorio entre 0 y 1 (siempre el mismo)
function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(SEED, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Ruido de valor: colinas suaves interpolando números aleatorios en una cuadrícula
function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
}

// "fbm": varias capas de ruido (grandes + pequeñas) -> relieve natural. Devuelve -1..1
export function fbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (valueNoise(x * freq, z * freq) * 2 - 1);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// Ruido "de crestas": 1 en las crestas, 0 en los valles. Da montañas con aristas afiladas
function ridged(x, z) {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < 5; i++) {
    const n = 1 - Math.abs(valueNoise(x * freq, z * freq) * 2 - 1);
    sum += amp * n * n;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

// Distancia de (x, z) a una línea quebrada [[x, z], ...]
function polylineDistance(points, x, z) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

// Rectángulo que abarca cada río con sus orillas: fuera de él no hace falta calcular la distancia
const riverBoxes = WORLD.rivers.map((r) => {
  const edge = r.halfWidth + r.bank;
  const xs = r.points.map((p) => p[0]);
  const zs = r.points.map((p) => p[1]);
  return { r, x0: Math.min(...xs) - edge, x1: Math.max(...xs) + edge, z0: Math.min(...zs) - edge, z1: Math.max(...zs) + edge };
});

// Los lugares pequeños (places-data.js) se apoyan en un rellano a la altura que ya tenía su centro
const pads = PLACES.map((p) => ({ x: p.x, z: p.z, y: null }));

// Altura del terreno en (x, z)
export function terrainHeight(x, z) {
  if (x > DUNGEON.minX) return DUNGEON.floor; // la cripta es una zona aparte con el suelo liso
  const cut = seaCut(x, z);
  if (cut === 1) return -9; // mar abierto: más de la mitad del cuadrado que se calcula al cargar
  let h = volcanoHeight(x, z, reliefHeight(x, z));
  // Hoyos rellenos hasta donde ya se puede salir de ellos
  for (const [fx, fz, r, y] of WORLD.fills) if (h < y && Math.hypot(x - fx, z - fz) < r) h = y;
  return hamletHeight(x, z, cut > 0 ? Math.min(h, lerp(h, -9, cut)) : h);
}

// Cuánto se ha comido el mar en (x, z): 0 nada, 1 todo (ver coast-data.js)
export function seaCut(x, z) {
  const d2 = x * x + z * z;
  if (d2 < 90000) return 0;
  const over = Math.sqrt(d2) - reachAt(x, z); // el ruido de la orilla solo hace falta en la propia orilla
  if (over <= 0) return 0;
  return over >= SHORE + 20 ? 1 : cutAt(x, z, fbm(x / 45 + 3, z / 45 - 8, 3));
}

// Lo mismo sin el volcán, los caseríos ni el recorte de la costa, que llegaron después: con esta altura se reparten los árboles y las rocas (world-gen.js),
// para que siguieran todos en su sitio
export function reliefHeight(x, z) {
  const h = naturalHeight(x, z);
  for (const p of pads) {
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx > PAD.edge || dx < -PAD.edge || dz > PAD.edge || dz < -PAD.edge) continue;
    p.y ??= Math.max(1.35, naturalHeight(p.x, p.z));
    return lerp(h, p.y, 1 - smoothstep(PAD.flat, PAD.edge, Math.hypot(dx, dz)));
  }
  return h;
}

// El relieve sin los rellanos
function naturalHeight(x, z) {
  const T = WORLD.terrain;
  let h = T.baseHeight
    + fbm(x / T.hillScale, z / T.hillScale) * T.hillAmplitude
    + fbm(x / T.bigHillScale + 31, z / T.bigHillScale - 17, 3) * T.bigHillAmplitude;

  // Montañas, mesetas y lagos
  for (const f of T.features) {
    if (f.type === 'flat') continue;
    const dx = x - f.x;
    const dz = z - f.z;
    const d2 = dx * dx + dz * dz;
    if (f.type === 'plateau') {
      const d = Math.sqrt(d2);
      if (d >= f.radius && d >= f.radius + f.rampLength) continue; // demasiado lejos: no influye
      // ¿estamos en el sector de la cuesta de subida?
      let ang = Math.atan2(dz, dx) - f.rampAngle;
      ang = Math.atan2(Math.sin(ang), Math.cos(ang));
      const inRamp = 1 - smoothstep(f.rampWidth * 0.6, f.rampWidth, Math.abs(ang));
      const cliff = 1 - smoothstep(f.radius - f.edge, f.radius, d);
      const ramp = 1 - smoothstep(f.radius - 4, f.radius + f.rampLength, d);
      h += f.height * Math.max(cliff, ramp * inRamp);
      continue;
    }
    const sigma = f.radius * (f.type === 'lake' ? 0.5 : 0.45);
    const reach = d2 / (9 * sigma * sigma);
    if (reach > 1) continue; // demasiado lejos: no influye
    // se apaga poco a poco al llegar al borde: cortarlo en seco dejaba un escalón por el que no se podía subir
    const g = Math.exp(-d2 / (2 * sigma * sigma)) * (1 - smoothstep(0.65, 1, reach));
    if (f.type === 'lake') {
      h -= f.depth * g;
    } else if (f.ridged) {
      h += f.height * g * (0.55 + 0.75 * ridged(x / 70 + f.x, z / 70 + f.z));
    } else {
      h += f.height * g * (1 + 0.15 * fbm(x / 16 + 100, z / 16));
    }
  }

  // Zonas aplanadas (se aplican después para que manden)
  for (const f of T.features) {
    if (f.type !== 'flat') continue;
    const d = Math.hypot(x - f.x, z - f.z);
    if (d > f.radius) continue;
    h = lerp(h, f.height, 1 - smoothstep(f.radius * 0.6, f.radius, d));
  }

  // Ríos: excavan un cauce con orillas en pendiente
  for (const { r, x0, x1, z0, z1 } of riverBoxes) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const d = polylineDistance(r.points, x, z);
    if (d > r.halfWidth + r.bank) continue;
    const w = 1 - smoothstep(r.halfWidth, r.halfWidth + r.bank, d);
    h = Math.min(h, lerp(h, r.depth, w));
  }

  // Los caminos pasan siempre en seco: si cruzan una orilla o una charca, van por un terraplén
  if (h < 1.1) {
    const rd = roadDistance(x, z, 8);
    if (rd < 8) h = lerp(h, 1.1, 1 - smoothstep(2, 8, rd));
  }

  // Costa: el terreno se hunde bajo el mar. Donde la transición es corta hay acantilados;
  // donde es larga, playas
  const dist = Math.hypot(x, z) / T.islandRadius + fbm(x / 170 + 9, z / 170 - 4, 3) * 0.1;
  const width = 0.05 + 0.13 * (fbm(x / 260 - 30, z / 260 + 12, 2) * 0.5 + 0.5);
  const coast = smoothstep(0.88, 0.88 + width, dist);
  return lerp(h, -9, coast);
}

// Pendiente en (x, z): cuánto sube el terreno por metro en cada eje
export function slopeAt(x, z, height = terrainHeight) {
  const e = 0.5;
  const dx = (height(x + e, z) - height(x - e, z)) / (2 * e);
  const dz = (height(x, z + e) - height(x, z - e)) / (2 * e);
  return { dx, dz, mag: Math.hypot(dx, dz) };
}

// Distancia (m) desde (x, z) al camino más cercano. Con "far", los que estén más lejos ni se miran (es mucho más rápido)
const roadBoxes = WORLD.roads.map((road) => ({ road, x0: Math.min(...road.map((p) => p[0])), x1: Math.max(...road.map((p) => p[0])), z0: Math.min(...road.map((p) => p[1])), z1: Math.max(...road.map((p) => p[1])) }));
export function roadDistance(x, z, far = Infinity) {
  let best = Infinity;
  for (const { road, x0, x1, z0, z1 } of roadBoxes) {
    if (x < x0 - far || x > x1 + far || z < z0 - far || z > z1 + far) continue;
    best = Math.min(best, polylineDistance(road, x, z));
  }
  return best;
}

// Distancia (m) al río más cercano
export function riverDistance(x, z) {
  let best = Infinity;
  for (const r of WORLD.rivers) best = Math.min(best, polylineDistance(r.points, x, z));
  return best;
}

// Nombre de la zona en la que está el punto (x, z)
export function regionAt(x, z) {
  for (const r of WORLD.regions) {
    if (Math.hypot(x - r.x, z - r.z) < r.r) return r.name;
  }
  if (riverDistance(x, z) < 20) return 'Río Arlan';
  if (Math.hypot(x, z) > Math.min(WORLD.terrain.islandRadius * 0.82, reachAt(x, z) - 25)) return 'Costa de Halmar';
  return WORLD.defaultRegion;
}
