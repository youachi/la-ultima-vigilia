// Los avisos del grupo: con una tecla se enseña a los demás lo que se está mirando, se pide ayuda al caer o se contesta a
// quien ha avisado. Solo en línea. El navegador dice a qué se apunta (src/calls.js); aquí se decide si vale y qué es:
//
//   foe     un enemigo          here    un sitio
//   chest   un cofre cerrado    hey     un compañero en pie: se le saluda
//   help    quien avisa está en el suelo
//   coming  contesta al aviso de otro, o va a por quien ha caído
//
// No cambia nada de la partida, salvo hacia dónde mira quien avisa, ni se guarda.

import { DUNGEON, inDungeon } from './dungeon-data.js';
import { PLACES, placeChestFlag } from './places-data.js';
import { chestSpot } from './places.js';
import { CHALLENGES, chestFlag } from './challenges-data.js';

export const CALL_RANGE = 130; // hasta dónde se puede señalar (m)
const HEARD = 260;             // hasta dónde llega el aviso
const GAP = 48;                // pasos entre dos avisos de la misma persona
const ANSWER = 9 * 60;         // pasos durante los que se puede contestar
const CHEST = 3;               // apuntar a esta distancia de un cofre es señalar el cofre
const ANSWERED = new Set(['foe', 'here', 'chest', 'help']);

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// El cofre cerrado que hay junto a ese punto, si hay alguno
function chestNear(at, s) {
  if (inDungeon(at.x)) return DUNGEON.chests.find((c) => !s.flags.has(`cofre:${c.id}`) && (!c.need || s.flags.has(c.need)) && flat(c, at) < CHEST);
  const q = PLACES.find((p) => flat(p, at) < 20 && !s.flags.has(placeChestFlag(p)) && flat(chestSpot(p), at) < CHEST);
  return q ? chestSpot(q) : CHALLENGES.find((c) => !s.flags.has(chestFlag(c)) && flat(c.chest, at) < CHEST)?.chest;
}

// aim: { foe: id }, { mate: id }, { to: id } (contestarle) o { at: [x, y, z] }. Viene de la red: puede ser cualquier cosa
function read(sim, p, aim) {
  if (p.down > 0) return { what: 'help', ...p.pos };
  if (!aim || typeof aim !== 'object') return null;
  const other = sim.players.get(aim.to ?? aim.mate);
  if (other) {
    if (other === p || other.away || other.dead) return null;
    const waiting = other.down > 0 || (sim.calls.get(other.id)?.until ?? 0) > sim.tick;
    if (aim.to !== undefined && !waiting) return null;
    return { what: aim.to !== undefined || other.down > 0 ? 'coming' : 'hey', id: other.id, ...p.pos };
  }
  if (aim.foe !== undefined) {
    const e = sim.enemies.find((q) => q.id === aim.foe && !q.dead);
    return e && flat(e.pos, p.pos) < CALL_RANGE ? { what: 'foe', id: e.id, foe: e.type, ...e.pos } : null;
  }
  if (!Array.isArray(aim.at) || aim.at.length !== 3 || !aim.at.every((v) => Number.isFinite(v) && Math.abs(v) < 5000)) return null;
  const at = { x: aim.at[0], y: aim.at[1], z: aim.at[2] };
  if (flat(at, p.pos) > CALL_RANGE + 10) return null; // unos metros de más: la cámara va por detrás
  const chest = chestNear(at, sim);
  return chest ? { what: 'chest', x: chest.x, y: at.y, z: chest.z } : { what: 'here', ...at };
}

export function call(sim, p, aim) {
  if (p.dead || p.away || sim.tick < (sim.calls.get(p.id)?.next ?? 0)) return;
  const c = read(sim, p, aim);
  if (!c) return;
  sim.calls.set(p.id, { next: sim.tick + GAP, until: ANSWERED.has(c.what) ? sim.tick + ANSWER : 0 });
  // quien está quieto se vuelve hacia lo que señala, o hacia quien le habla
  const to = sim.players.get(['hey', 'coming'].includes(c.what) ? c.id : null)?.pos ?? c;
  if (c.what !== 'help' && p.speed < 0.25 && p.attackT < 0 && p.rollT < 0 && flat(to, p.pos) > 0.5) p.facing = Math.atan2(-(to.x - p.pos.x), -(to.z - p.pos.z));
  sim.emit({ t: 'call', p: p.id, far: HEARD, ...c });
}
