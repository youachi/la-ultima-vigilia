// Las hogueras: la de la plaza, que arde siempre, y las de los campamentos (places-data.js), que
// están muertas hasta que alguien las enciende. Encendidas sirven para:
//   - descansar: curan y reponen flechas y bombas, y se puede dejar pasar el tiempo
//   - viajar: desde el mapa, en cualquier sitio tranquilo, se va a una de ellas
//   - volver: si caes, apareces junto a la última que hayáis usado
//   - ahuyentar: a los enemigos de un campamento con el fuego encendido no se les vuelve a ver
//
// Lo usan la simulación (que manda), el mapa y los menús.

import { PLACES, placePoint } from './places-data.js';
import { YARD } from './village-data.js';
import { terrainHeight } from './terrain.js';
import { inDungeon, cryptAt } from './dungeon-data.js';
import { safeSpot } from './physics.js';

export const REST_TIMES = [
  { id: 'amanecer', name: 'Hasta el amanecer', done: 'Amanece.', hours: 7 },
  { id: 'mediodia', name: 'Hasta el mediodía', done: 'Es mediodía.', hours: 12.5 },
  { id: 'noche', name: 'Hasta que anochezca', done: 'Ha anochecido.', hours: 20.5 },
];
const REACH = 2.2;     // a esta distancia del fuego se puede usar
const GUARD = 13;      // con un enemigo a esta distancia del fuego, no
export const DANGER = 16;     // y con uno a esta distancia de ti no se puede viajar
export const TOGETHER = 15; // en grupo, el tiempo solo pasa si estáis todos a esta distancia del fuego

const HEARTH = { x: 0, z: 0.6 }; // dónde está el fuego en un campamento
const SEATS = [-0.6, 0.9, -2.1, 2.4]; // sitio de cada jugador al llegar, al otro lado del tronco
const plaza = YARD.find((p) => p.type === 'campfire');

export const CAMPFIRES = [
  { id: 'aldea', name: 'La aldea', x: plaza.x, z: plaza.z, always: true, seats: SEATS.map((s) => ({ x: plaza.x - 2.6, z: plaza.z + s })) },
  ...PLACES.filter((p) => p.kind === 'campamento').map((p) => ({
    id: p.id, name: p.fire, place: p, ...placePoint(p, HEARTH), seats: SEATS.map((x) => placePoint(p, { x, z: 4.3 })),
  })),
];

export const fireFlag = (id) => `hoguera:${id}`;
export const campfire = (id) => CAMPFIRES.find((f) => f.id === id);
export const isLit = (f, flags) => !!f.always || flags.has(fireFlag(f.id));
export const firesLit = (s) => CAMPFIRES.filter((f) => isLit(f, s.flags)).length;
export const fireY = (f) => terrainHeight(f.x, f.z);

export const enemyNear = (s, o, r) => s.enemies.some((e) => !e.dead && Math.hypot(e.pos.x - o.x, e.pos.z - o.z) < r);
const fireAt = (p) => CAMPFIRES.find((f) => Math.hypot(p.pos.x - f.x, p.pos.z - f.z) < REACH && Math.abs(p.pos.y - fireY(f)) < 1.5);

// Qué se puede hacer aquí al pulsar E (lo usa interactions.js)
export function campInteraction(p, s) {
  const f = fireAt(p);
  if (!f) return null;
  if (enemyNear(s, f, GUARD)) return { kind: 'guarded', id: f.id, label: 'No es seguro: hay enemigos cerca' };
  return isLit(f, s.flags) ? { kind: 'camp', id: f.id, label: 'Descansar junto al fuego' } : { kind: 'kindle', id: f.id, label: 'Encender la hoguera' };
}

// Lo hace. Devuelve true si era cosa de una hoguera
export function doCamp(sim, p, it) {
  if (it.kind === 'camp') { sim.emit({ t: 'camp', p: p.id, id: it.id }); return true; }
  if (it.kind !== 'kindle') return false;
  const f = campfire(it.id);
  if (sim.setFlag(fireFlag(f.id))) {
    sim.fire = f.id;
    // los que queden por allí huyen del fuego
    for (const s of sim.spawns) {
      if (s.place !== f.id || !s.enemy || s.enemy.dead) continue;
      sim.emit({ t: 'puff', x: s.enemy.pos.x, y: s.enemy.pos.y, z: s.enemy.pos.z });
      sim.enemies = sim.enemies.filter((e) => e !== s.enemy);
      s.enemy = null;
    }
    sim.emit({ t: 'kindle', p: p.id, id: f.id, x: f.x, y: fireY(f), z: f.z });
  }
  return true;
}

// Por qué no se puede viajar ahora mismo (o null si se puede)
export function travelBlock(p, s) {
  if (inDungeon(p.pos.x)) return 'Desde aquí abajo no se puede viajar. Sal antes a la superficie.';
  if (!p.active) return 'Ahora no puedes viajar.';
  if (p.swimming || !p.onGround) return 'Pisa tierra firme para poder viajar.';
  if (enemyNear(s, p.pos, DANGER)) return 'Hay enemigos cerca. Aléjate de ellos para poder viajar.';
  return null;
}

// Viajar a una hoguera encendida
export function journey(sim, p, id) {
  const f = campfire(id);
  if (!f || !isLit(f, sim.flags) || travelBlock(p, sim)) return false;
  sim.fire = f.id;
  sim.progress++;
  const at = seatFor(sim, p, f);
  const facing = Math.atan2(-(f.x - at.x), -(f.z - at.z)); // mirando al fuego
  sim.moveTo(p, at.x, at.z, facing);
  p.invuln = 2;
  sim.emit({ t: 'journey', p: p.id, id: f.id, facing });
  return true;
}

export function seatFor(sim, p, f) {
  const slot = sim.players.has(p.id) ? [...sim.players.keys()].indexOf(p.id) : sim.players.size;
  return f.seats[slot % f.seats.length];
}

// Un sitio en el suelo a pocos pasos de "from", empezando por esa dirección. Nunca encima de algo: ni en un tejado ni en
// las losas de la Torre, que se saltaría la prueba
function groundBy(phys, from, angle) {
  for (const r of [2.5, 4, 6, 9, 13]) {
    for (let i = 0; i < 12; i++) {
      const a = angle + (i / 12) * Math.PI * 2;
      const at = safeSpot(phys, from.x - Math.sin(a) * r, from.z - Math.cos(a) * r, 0);
      if (at && phys.standAt(at.x, at.z) - terrainHeight(at.x, at.z) < 0.6) return at;
    }
  }
  return null;
}

// Dónde aparece quien llega con la partida empezada: al lado de un compañero al que no ronde nadie; si no, a la entrada
// de la cripta donde esté el grupo; y si están peleando fuera, en la hoguera encendida más cercana a ellos
export function joinPoint(sim, p) {
  const mates = [...sim.players.values()].filter((q) => q !== p && !q.away && !q.dead);
  for (const q of mates) {
    if (inDungeon(q.pos.x) || enemyNear(sim, q.pos, DANGER)) continue;
    const at = groundBy(sim.phys, q.lastSafe, q.facing + 2.4 + p.id * 0.8); // detrás, y cada uno por un lado
    if (at && !enemyNear(sim, at, DANGER)) return { ...at, facing: Math.atan2(-(q.pos.x - at.x), -(q.pos.z - at.z)) };
  }
  const below = mates.find((q) => inDungeon(q.pos.x));
  if (below) return sim.spawnPoint(p, cryptAt(below.pos.z));
  if (!mates.length) return sim.spawnPoint(p);
  const far = (f) => Math.hypot(f.x - mates[0].pos.x, f.z - mates[0].pos.z);
  const fires = CAMPFIRES.filter((f) => isLit(f, sim.flags) && !enemyNear(sim, f, GUARD));
  return fires.length ? seatFor(sim, p, fires.reduce((a, b) => (far(b) < far(a) ? b : a))) : sim.spawnPoint(p);
}

// Descansar. "to" es una de REST_TIMES, o nada para curarse sin que pase el tiempo
export function rest(sim, p, to) {
  const f = p.active ? fireAt(p) : null;
  if (!f || !isLit(f, sim.flags) || enemyNear(sim, f, GUARD)) return false;
  const all = [...sim.players.values()].filter((q) => !q.away);
  const time = REST_TIMES.find((r) => r.id === to);
  const passes = !!time && all.every((q) => q.active && Math.hypot(q.pos.x - f.x, q.pos.z - f.z) < TOGETHER);
  for (const q of passes ? all : [p]) {
    q.hp = q.maxHp;
    q.stamina = q.staminaMax;
    q.tired = false;
    sim.refill(q);
  }
  sim.fire = f.id;
  sim.progress++;
  if (passes) sim.passTime(time.hours);
  sim.emit({ t: 'rest', p: p.id, ...(time && { to: time.id }), ...(passes && { passes }) });
  return true;
}
