// Con qué se choca en la aldea: paredes con el hueco de la puerta, muebles, vallas, pasarela...
// Los datos están en village-data.js. No usa Three.js.

import { HOUSES, FURNITURE, GARDENS, YARD, PIER } from './village-data.js';
import { BRIDGE } from './hamlets-more-data.js';
import { terrainHeight } from './terrain.js';

export const WALL = 0.22;       // grosor de las paredes
export const DOOR = 1.3;        // ancho del hueco de la puerta
export const DOOR_HEIGHT = 2.2;
export const FLOOR = 0.12;      // el suelo de las casas queda un poco por encima del terreno

const box = (x, z, w, d, y0, y1, extra) => ({ kind: 'box', minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y0, y1, ...extra });

export const houseBase = (h) => terrainHeight(h.x, h.z);

// La casa en la que está el punto (x, z), o null
export const houseAt = (x, z) => HOUSES.find((h) => Math.abs(x - h.x) < h.w / 2 && Math.abs(z - h.z) < h.d / 2) ?? null;

// Punto justo fuera (o dentro, con "out" negativo) de la puerta
export function doorPoint(h, out = 0) {
  const [nx, nz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[h.door];
  return { x: h.x + nx * (h.w / 2 + out), z: h.z + nz * (h.d / 2 + out) };
}

function houseSolids(h) {
  const y = houseBase(h);
  const top = y + h.h;
  const out = [box(h.x, h.z, h.w, h.d, y - 1, y + FLOOR, { indoor: true })];
  for (const side of ['n', 's', 'e', 'w']) {
    const alongX = side === 'n' || side === 's';
    const sign = side === 'n' || side === 'w' ? -1 : 1;
    const len = alongX ? h.w : h.d;
    const cx = alongX ? h.x : h.x + sign * (h.w / 2 - WALL / 2);
    const cz = alongX ? h.z + sign * (h.d / 2 - WALL / 2) : h.z;
    const piece = (along, size, y0, y1) => out.push(alongX ? box(cx + along, cz, size, WALL, y0, y1) : box(cx, cz + along, WALL, size, y0, y1));
    if (side !== h.door) piece(0, len, y - 0.5, top);
    else {
      const rest = (len - DOOR) / 2;
      for (const s of [-1, 1]) piece(s * (DOOR + rest) / 2, rest, y - 0.5, top);
      piece(0, DOOR, y + DOOR_HEIGHT, top);
    }
  }
  // techo y tejado. "roof": quien aparece en la casa sale en el suelo, no aquí arriba
  out.push(box(h.x, h.z, h.w, h.d, top, top + (h.loft ?? 0) + h.rise * 0.8, { roof: true }));
  for (const [type, x, z, turn] of h.inside) {
    const f = FURNITURE[type];
    if (!f.w) continue;
    const [w, d] = turn % 2 ? [f.d, f.w] : [f.w, f.d];
    out.push(box(h.x + x, h.z + z, w, d, y, y + FLOOR + Math.min(f.h, h.h - FLOOR)));
  }
  if (h.porch) for (const p of porchPosts(h)) out.push({ kind: 'cyl', ...p, r: 0.1, y0: y - 0.5, y1: top });
  if (h.awning) for (const p of awningPosts(h)) out.push({ kind: 'cyl', ...p, r: 0.1, y0: y - 0.5, y1: top });
  return out;
}

// Postes del porche (delante de la puerta) y del cobertizo de la herrería (al sur)
export function porchPosts(h) {
  const at = doorPoint(h, 1);
  const side = h.door === 'e' || h.door === 'w';
  return [-1.55, 1.55].map((s) => (side ? { x: at.x, z: at.z + s } : { x: at.x + s, z: at.z }));
}
export const awningPosts = (h) => [-3.4, 0.9].map((s) => ({ x: h.x + s, z: h.z + h.d / 2 + 2.5 }));

// Tramos de valla alrededor de cada huerto, con un hueco para entrar
export function gardenFences(g) {
  const [x0, x1, z0, z1] = [g.x - g.w / 2, g.x + g.w / 2, g.z - g.d / 2, g.z + g.d / 2];
  const gap = 0.75;
  const sides = { n: [x0, z0, x1, z0], s: [x0, z1, x1, z1], w: [x0, z0, x0, z1], e: [x1, z0, x1, z1] };
  const out = [];
  for (const [side, [ax, az, bx, bz]] of Object.entries(sides)) {
    if (side !== g.gate) { out.push([ax, az, bx, bz]); continue; }
    if (az === bz) out.push([ax, az, g.x - gap, bz], [g.x + gap, az, bx, bz]);
    else out.push([ax, az, bx, g.z - gap], [ax, g.z + gap, bx, bz]);
  }
  return out;
}

export function villageSolids() {
  const out = HOUSES.flatMap(houseSolids);
  for (const [ax, az, bx, bz] of GARDENS.flatMap(gardenFences)) {
    const y = terrainHeight((ax + bx) / 2, (az + bz) / 2);
    out.push(box((ax + bx) / 2, (az + bz) / 2, bx - ax + 0.12, bz - az + 0.12, y - 0.5, y + 0.85));
  }
  for (const p of YARD) {
    const y = terrainHeight(p.x, p.z);
    out.push(box(p.x, p.z, p.w, p.d, y - 0.5, y + p.h));
  }
  // la pasarela: por debajo se puede nadar
  out.push(box((PIER.x0 + PIER.x1) / 2, PIER.z, PIER.x1 - PIER.x0, PIER.width, PIER.top - 0.3, PIER.top));
  out.push(box((BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.z, BRIDGE.x1 - BRIDGE.x0, BRIDGE.width, BRIDGE.top - 0.35, BRIDGE.top));
  for (const [x, z] of PIER.lamps) out.push({ kind: 'cyl', x, z, r: 0.12, y0: -4, y1: PIER.top + 2.4 });
  for (const b of PIER.boats) out.push(box(b.x, b.z, b.len * 0.86, b.beam * 0.86, -0.6, 0.55)); // todas van de este a oeste
  for (const [type, x, z] of PIER.goods) {
    const y = terrainHeight(x, z);
    out.push(type === 'barrel' ? { kind: 'cyl', x, z, r: 0.45, y0: y - 0.5, y1: y + 1.05 } : box(x, z, 1, 1, y - 0.5, y + 1));
  }
  return out;
}

// ¿Cae (x, z) sobre algo añadido a la aldea después de repartir árboles y rocas?
export function onVillage(x, z, margin = 0) {
  const inside = (o, w, d) => Math.abs(x - o.x) < w / 2 + margin && Math.abs(z - o.z) < d / 2 + margin;
  return HOUSES.some((h) => h.late && inside(h, h.w + 2, h.d + 2))
    || GARDENS.some((g) => inside(g, g.w, g.d))
    || YARD.some((p) => inside(p, p.w, p.d))
    || inside({ x: (BRIDGE.x0 + BRIDGE.x1) / 2, z: BRIDGE.z }, BRIDGE.x1 - BRIDGE.x0, BRIDGE.width)
    || inside({ x: -51, z: -16 }, 22, 11);
}
