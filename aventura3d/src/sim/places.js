// Reglas de los lugares de la isla (los datos, en places-data.js): con qué se choca, cuándo se
// descubren y qué pasa al abrir su cofre o leer su nota.

import { PLACES, KINDS, placePoint, placeFlag, placeChestFlag, place } from './places-data.js';
import { ISLAND_NOTES } from './notes-data.js';
import { terrainHeight } from './terrain.js';

const FOUND = 13;    // a esta distancia se da por descubierto
const GUARD = 13;    // con un enemigo a esta distancia del centro no se puede abrir el cofre

// Altura del suelo de un lugar (está allanado: es la misma en todo él)
export const placeY = (p) => terrainHeight(p.x, p.z);

export function chestSpot(p) {
  const c = KINDS[p.kind].chest;
  return { ...placePoint(p, c), y: placeY(p) + (c.y ?? 0) };
}
export function noteSpot(n) {
  const p = place(n.place);
  return { ...placePoint(p, KINDS[p.kind].note), y: placeY(p) };
}

export function placeSolids() {
  const out = [];
  for (const p of PLACES) {
    const y = placeY(p);
    const odd = p.turn % 2 === 1;
    const add = (at, w, d, y0, y1) => {
      const [hw, hd] = odd ? [d / 2, w / 2] : [w / 2, d / 2];
      out.push({ kind: 'box', minX: at.x - hw, maxX: at.x + hw, minZ: at.z - hd, maxZ: at.z + hd, y0, y1 });
    };
    for (const q of KINDS[p.kind].pieces) {
      if (!q.hit) continue;
      const at = placePoint(p, q);
      const y0 = y + q.y - (q.y > 1 ? 0 : 0.5); // lo que apoya en el suelo se hunde un poco
      if (q.hit === true) add(at, q.w, q.d, y0, y + q.y + q.h);
      else if (q.line) {
        // tumbado: una fila de cilindros cortos, uno junto a otro
        const a = q.rz ? q.ry ?? 0 : (q.ry ?? 0) - Math.PI / 2;
        const n = Math.ceil(q.line / q.hit);
        for (let i = 0; i < n; i++) {
          const k = ((i + 0.5) / n - 0.5) * q.line;
          const c = placePoint(p, { x: q.x + Math.cos(a) * k, z: q.z - Math.sin(a) * k });
          out.push({ kind: 'cyl', ...c, r: q.hit, y0, y1: y + q.y + q.r });
        }
      }
      else out.push({ kind: 'cyl', ...at, r: q.hit, y0, y1: y + (q.top ?? q.y + q.h) });
    }
    const c = chestSpot(p);
    add(c, 0.95, 0.68, c.y - 0.1, c.y + 0.8);
  }
  for (const n of ISLAND_NOTES) {
    const s = noteSpot(n);
    out.push({ kind: 'cyl', x: s.x, z: s.z, r: 0.3, y0: s.y - 0.3, y1: s.y + 0.9 });
  }
  return out;
}

const at = (pos, o, r) => Math.hypot(pos.x - o.x, pos.z - o.z) < r && Math.abs(pos.y - o.y) < 1.2;

// Qué se puede hacer aquí al pulsar E (lo usa interactions.js)
export function placeInteraction(p, s) {
  for (const q of PLACES) {
    if (Math.abs(p.pos.x - q.x) > 12 || Math.abs(p.pos.z - q.z) > 12) continue;
    if (!s.flags.has(placeChestFlag(q)) && at(p.pos, chestSpot(q), 1.8)) {
      const guarded = s.enemies.some((e) => !e.dead && Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < GUARD);
      return guarded ? { kind: 'guarded', id: q.id, label: 'No es seguro: hay enemigos cerca' } : { kind: 'cache', id: q.id, label: 'Abrir el cofre' };
    }
    const n = ISLAND_NOTES.find((i) => i.place === q.id);
    if (n && at(p.pos, noteSpot(n), 1.7)) return { kind: 'note', id: n.id, label: 'Leer' };
  }
  return null;
}

// Lo hace. Devuelve true si era cosa de un lugar
export function doPlace(sim, p, it) {
  if (it.kind === 'guarded') return true;
  if (it.kind !== 'cache') return false;
  const q = place(it.id);
  if (sim.setFlag(placeChestFlag(q))) {
    sim.addCoins(q.coins);
    sim.emit({ t: 'cache', p: p.id, id: q.id, n: q.coins, ...chestSpot(q) });
  }
  return true;
}

// Marca los lugares a los que llega alguien
export function discover(sim) {
  for (const p of sim.players.values()) {
    if (!p.active) continue;
    const q = PLACES.find((o) => Math.hypot(p.pos.x - o.x, p.pos.z - o.z) < FOUND);
    if (q && sim.setFlag(placeFlag(q))) sim.emit({ t: 'place', id: q.id });
  }
}

export const placesFound = (s) => PLACES.filter((p) => s.flags.has(placeFlag(p))).length;
export const cachesOpen = (s) => PLACES.filter((p) => s.flags.has(placeChestFlag(p))).length;
