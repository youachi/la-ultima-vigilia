// Genera lo que hay en la isla a partir de world-data.js: árboles, rocas y la lista de
// "sólidos" (todo aquello con lo que se choca). Siempre sale igual gracias a la semilla.
// No usa Three.js: la física y las pruebas lo pueden usar sin navegador.

import { WORLD } from './world-data.js';
import { NPCS } from './npcs-data.js';
import { DUNGEON } from './dungeon-data.js';
import { dungeonSolids } from './dungeon.js';
import { challengeSolids } from './challenges-data.js';
import { PLACES, PAD } from './places-data.js';
import { placeSolids } from './places.js';
import { ELITES } from './elites-data.js';
import { villageSolids, onVillage } from './village.js';
import { trailAt, volcanoHeight } from './volcano.js';
import { onHamlet, hamletHeight } from './hamlets-data.js';
import { terrainHeight, reliefHeight, seaCut, slopeAt, fbm, roadDistance, riverDistance } from './terrain.js';

// Generador pseudoaleatorio con semilla (mulberry32)
export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sitios donde no debe salir nada encima (enemigos, objetos, ruinas, faro, casas, claros)
function reservedSpots() {
  const spots = [
    ...WORLD.clearings,
    ...WORLD.enemies.map(([, x, z]) => ({ x, z, r: 2.5 })),
    ...WORLD.items.map(([, x, z]) => ({ x, z, r: 2 })),
    ...NPCS.filter((n) => !n.late).map((n) => ({ x: n.x, z: n.z, r: 2 + n.wander })),
    ...WORLD.props.filter((p) => !p.late).map((p) => ({ x: p.x, z: p.z, r: 2 })),
    { x: WORLD.lighthouse.x, z: WORLD.lighthouse.z, r: WORLD.lighthouse.r + 3 },
    { x: WORLD.start.x, z: WORLD.start.z, r: 4 },
    { ...DUNGEON.entrance, r: 2.5 },
  ];
  for (const p of WORLD.ruins) spots.push({ x: p.x, z: p.z, r: Math.max(p.w ?? 1, p.d ?? 1) / 2 + 2 });
  for (const h of WORLD.houses) if (h.plot) spots.push(h.plot);
  return spots;
}

// ¿Está (x, z) reservado o encima de un camino?
export function isReserved(spots, x, z, margin = 0) {
  if (roadDistance(x, z) < WORLD.roadWidth / 2 + margin + 0.5) return true;
  return spots.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + margin);
}

export { reservedSpots };

// Los lugares pequeños se despejan al final, quitando lo que cae encima: así añadir o mover uno no
// cambia de sitio todos los demás árboles de la isla
const inPlace = ({ x, z }, margin) => PLACES.some((p) => Math.abs(x - p.x) < 20 && Math.hypot(x - p.x, z - p.z) < PAD.flat + margin)
  || onVillage(x, z, margin)
  || onHamlet(x, z, margin)
  || Object.values(ELITES).some((e) => Math.hypot(x - e.x, z - e.z) < 7 + margin); // y sitio para pelear con las criaturas fuertes
const drowned = ({ x, z }) => seaCut(x, z) > 0.01; // lo que se llevó el mar
const nearLight2 = ({ x, z }) => Math.hypot(x - WORLD.lighthouse2.x, z - WORLD.lighthouse2.z) < 15;
// donde el volcán ha cambiado el suelo, o en su sendero
const onVolcano = ({ x, z }) => Math.abs(volcanoHeight(x, z, reliefHeight(x, z)) - reliefHeight(x, z)) > 0.02 || trailAt(x, z).d < 4;

// Medidas de choque de los objetos de la aldea
const PROP_SHAPES = {
  well: { kind: 'cyl', r: 1.15, h: 2.6 },  // incluye el tejadillo: no se puede subir encima
  lamp: { kind: 'cyl', r: 0.15, h: 3 },
  sign: { kind: 'cyl', r: 0.2, h: 2 },
  barrel: { kind: 'cyl', r: 0.45, h: 1.1 },
  crate: { kind: 'box', w: 1, d: 1, h: 1 },
  anvil: { kind: 'box', w: 0.8, d: 0.45, h: 0.7 },
  bench: { kind: 'box', w: 2, d: 0.8, h: 0.9 },
};

export function generateTrees() {
  const rand = rng(WORLD.seed * 31 + 1);
  const spots = reservedSpots();
  const R = WORLD.terrain.islandRadius * 0.92;
  const trees = [];
  // cuadrícula para comprobar rápido que no haya dos árboles pegados
  const grid = new Map();
  const key = (x, z) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
  const tooClose = (x, z) => {
    const cx = Math.floor(x / 6);
    const cz = Math.floor(z / 6);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const t of grid.get(`${cx + i},${cz + j}`) ?? []) {
          if (Math.hypot(t.x - x, t.z - z) < 4.2) return true;
        }
      }
    }
    return false;
  };

  for (let i = 0; i < 90000 && trees.length < 4200; i++) {
    const x = (rand() * 2 - 1) * R;
    const z = (rand() * 2 - 1) * R;
    const y = reliefHeight(x, z);
    if (y < 1.4 || y > 62) continue;               // ni en la playa ni en la alta montaña
    if (slopeAt(x, z, reliefHeight).mag > 0.8) continue;           // ni en laderas muy empinadas
    if (riverDistance(x, z) < 11) continue;          // ni dentro del cauce del río
    // Probabilidad de árbol: alta en los bosques, baja en campo abierto
    let p = fbm(x / 60 + 50, z / 60 + 50) > 0.12 ? 0.8 : 0.035;
    for (const f of WORLD.forests) {
      if (Math.hypot(x - f.x, z - f.z) < f.r) p = Math.max(p, f.density);
    }
    if (y > 30) p = Math.max(p, 0.35); // bosques de pinos en las faldas de las montañas
    if (rand() > p) continue;
    if (isReserved(spots, x, z, 1.5) || tooClose(x, z)) continue;

    const kind = y > 24 || rand() < 0.4 ? 'pine' : 'oak';
    const height = kind === 'pine' ? 8 + rand() * 8 : 6.5 + rand() * 6.5;
    const tree = { x, z, y, kind, height, rotation: rand() * Math.PI * 2 };
    trees.push(tree);
    const k = key(x, z);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(tree);
  }
  return trees.filter((t) => !inPlace(t, 1.5) && !nearLight2(t) && !onVolcano(t) && !drowned(t)).map(settle);
}

// Alrededor de un caserío el suelo ha cambiado un poco: lo que queda se apoya en el de ahora
const settle = (o) => ({ ...o, y: hamletHeight(o.x, o.z, o.y) });

const STUCK = 1.4; // pendiente a partir de la que una roca no se sostiene

export function generateRocks() {
  const rand = rng(WORLD.seed * 57 + 3);
  const spots = reservedSpots();
  const R = WORLD.terrain.islandRadius * 0.95;
  const rocks = [];
  for (let i = 0; i < 40000 && rocks.length < 900; i++) {
    const x = (rand() * 2 - 1) * R;
    const z = (rand() * 2 - 1) * R;
    const y = reliefHeight(x, z);
    if (y < 0.3 || y > 75) continue; // en las cumbres se verían como manchas flotando
    // más rocas en zonas altas y empinadas; en las laderas, grandes peñascos
    const steep = slopeAt(x, z, reliefHeight).mag;
    if (rand() > 0.12 + steep * 0.6 + (y > 25 ? 0.25 : 0)) continue;
    if (isReserved(spots, x, z, 1)) continue;
    const big = steep > 0.6 && steep < 1.4 && rand() < 0.5;
    const size = big ? 2 + rand() * 3 : 0.5 + rand() * rand() * 2.2;
    rocks.push({ x, z, y, size, rotation: rand() * Math.PI * 2 });
  }
  // en una pared casi vertical se quedarían pegadas, con la base al aire. Se quitan al final para que las demás no cambien de sitio
  return rocks.filter((r) => !inPlace(r, r.size * 0.8) && !nearLight2(r) && !onVolcano(r) && !drowned(r) && slopeAt(r.x, r.z).mag < STUCK).map(settle);
}

// Altura inferior y superior de una pieza de ruina. Las que apoyan en el suelo se hunden
// medio metro (por si el terreno no es plano); las elevadas ("y") flotan a esa altura.
export function ruinSpan(p) {
  const ground = terrainHeight(p.x, p.z);
  if (p.y) return { y0: ground + p.y, y1: ground + p.y + p.h };
  return { y0: ground - 0.5, y1: ground + p.h };
}

// Todo lo sólido, en dos formas sencillas:
//   cyl: cilindro vertical (árboles, rocas, columnas, faro) -> x, z, r, y0, y1
//   box: caja alineada con los ejes (muros)                  -> minX, maxX, minZ, maxZ, y0, y1
export function buildSolids(trees, rocks) {
  const solids = [];
  for (const t of trees) solids.push({ kind: 'cyl', x: t.x, z: t.z, r: 0.4, y0: t.y - 1, y1: t.y + t.height, tree: true });
  for (const r of rocks) {
    if (r.size < 0.7) continue; // las piedrecitas no estorban
    solids.push({ kind: 'cyl', x: r.x, z: r.z, r: r.size * 0.8, y0: r.y - 1, y1: r.y + r.size * 0.75 });
  }
  for (const p of WORLD.ruins) {
    const { y0, y1 } = ruinSpan(p);
    if (p.type === 'column') {
      solids.push({ kind: 'cyl', x: p.x, z: p.z, r: p.r, y0, y1, ruin: p });
    } else {
      solids.push({
        kind: 'box',
        minX: p.x - p.w / 2, maxX: p.x + p.w / 2,
        minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2,
        y0, y1, ruin: p,
      });
    }
  }
  for (const L of WORLD.lighthouses) {
    const ly = terrainHeight(L.x, L.z) - 0.5;
    solids.push({ kind: 'cyl', x: L.x, z: L.z, r: L.r, y0: ly, y1: ly + 0.5 + L.h });
  }
  const well = DUNGEON.crypts[1].entrance; // el brocal del pozo de Poniente
  const wy = terrainHeight(well.x, well.z);
  solids.push({ kind: 'cyl', x: well.x, z: well.z, r: 1.4, y0: wy - 1, y1: wy + 1 });

  for (const p of WORLD.props) {
    const s = PROP_SHAPES[p.type];
    const y0 = terrainHeight(p.x, p.z) - 0.2;
    if (s.kind === 'cyl') solids.push({ kind: 'cyl', x: p.x, z: p.z, r: s.r, y0, y1: y0 + 0.2 + s.h });
    else {
      solids.push({
        kind: 'box', minX: p.x - s.w / 2, maxX: p.x + s.w / 2, minZ: p.z - s.d / 2, maxZ: p.z + s.d / 2,
        y0, y1: y0 + 0.2 + s.h,
      });
    }
  }
  solids.push(...villageSolids(), ...challengeSolids(), ...placeSolids(), ...dungeonSolids());
  return solids;
}
