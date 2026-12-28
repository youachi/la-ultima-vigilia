// Los recuerdos: con los dos faros encendidos arde una vela en la cámara de cada jefe. Quien se acerca puede recordar
// la pelea: el jefe vuelve a alzarse, más duro que la primera vez y golpeando el suelo dos veces seguidas, y se cuenta el tiempo. La mejor marca es del grupo y
// va en la partida guardada. Si la cámara se queda vacía, el recuerdo se deshace. Solo hay uno a la vez.
//
//   best   mejor marca de cada jefe, en décimas de segundo: { boss: 843, sira: 1207 }
//   party  cuántos eran en cada una: { boss: 1, sira: 4 }. Falta en las marcas de antes de apuntarlo
//   now    el que está en pie: { id, t } (t, en segundos), o null
//
// Vencerlo da unas monedas cada vez, y haber vencido a los dos, un corazón.
// En línea lo lleva el servidor; el navegador recibe "best" y "party" con el progreso y "now" con cada foto.

import { DUNGEON as D } from './dungeon-data.js';

export const MEMORIES = {
  boss: { x: 2005, z: -53, name: 'El Extinto', to: 'al Extinto', of: 'del Extinto', place: 'la cripta', flag: 'recuerdo:boss' },
  sira: { x: 2005, z: 124.5, name: 'La Celadora', to: 'a la Celadora', of: 'de la Celadora', place: 'el pozo de Poniente', flag: 'recuerdo:sira' },
};
export const MEMORY_IDS = Object.keys(MEMORIES);
export const MEMORY_NEEDS = 'poniente'; // la marca con la que se encienden las velas
export const MEMORY_COINS = 10;
export const MEMORY_HEART = 'corazon:recuerdos';
export const SLOWEST = 36000;           // una hora: más no se apunta
// El recuerdo se mide con lo fuerte que esté el grupo: aprieta igual recién acabada la historia que con todo conseguido
const tougher = (sim) => 1 + sim.swordDamage / 2;            // veces la vida de la historia: 1,5, 2 o 2,5
const bite = (sim) => Math.max(2, Math.round(sim.maxHp / 6)); // medios corazones por golpe: a los seis o siete, al suelo (con tres corazones, a los tres)
const REACH = 1.7;
const ALONE = 4; // segundos con la cámara vacía hasta que se deshace (menos de lo que tarda un jefe en volver a dormirse)

// 843 -> "1:24,3"
export const clock = (tenths) => `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')},${tenths % 10}`;

// Cuántos eran, detrás de un tiempo: "1:24,3 entre dos". Si no se sabe, nada
const COMPANY = ['', 'a solas', 'entre dos', 'entre tres', 'entre cuatro'];
export const timed = (tenths, n) => [clock(tenths), COMPANY[n]].filter(Boolean).join(' ');
export const bestMark = (memory, id) => timed(memory.best[id], memory.party[id]);
export const company = (n) => COMPANY[n][0].toUpperCase() + COMPANY[n].slice(1);

// ¿Hay un recuerdo en pie en esa cripta? (entonces no se sale por el centro de la cámara)
export const recalling = (s, crypt) => s.memory.now?.id === crypt.boss.type;

export function memoryInteraction(p, s) {
  if (!s.flags.has(MEMORY_NEEDS)) return null;
  const id = MEMORY_IDS.find((k) => Math.hypot(p.pos.x - MEMORIES[k].x, p.pos.z - MEMORIES[k].z) < REACH);
  if (!id || s.memory.now?.id === id) return null;
  if (s.memory.now) return { kind: 'recall', no: true, label: `Ahora se recuerda ${MEMORIES[s.memory.now.id].to}, en ${MEMORIES[s.memory.now.id].place}` };
  return { kind: 'recall', id, label: `Recordar ${MEMORIES[id].to}${s.memory.best[id] ? ` · mejor marca ${bestMark(s.memory, id)}` : ''}` };
}

// Lo hace. Devuelve true si era cosa de una vela
export function doMemory(sim, p, it) {
  if (it.kind !== 'recall') return false;
  if (!it.no) sim.memory.start(sim, p, it.id);
  return true;
}

export class MemoryState {
  constructor(best = {}, party = {}) {
    this.best = { ...best };
    this.party = { ...party };
    this.now = null;
    this.foe = null;
  }

  start(sim, p, id) {
    const { boss } = D.crypts.find((c) => c.boss.type === id);
    const e = sim.addEnemy(id, boss.x, boss.z);
    e.recalled = true;
    e.damage = bite(sim);
    e.mist = Math.floor(e.damage / 2);
    e.wake(sim, tougher(sim));
    this.foe = e;
    this.alone = 0;
    this.most = 1; // cuántos han llegado a estar a la vez en la cámara
    this.now = { id, t: 0 };
    sim.emit({ t: 'recalled', p: p.id, id });
  }

  step(dt, sim) {
    if (!this.now) return;
    this.now.t += dt;
    const { foe } = this;
    this.most = Math.max(this.most, [...sim.players.values()].filter((p) => !p.away && foe.inRoom(p)).length); // también los caídos
    this.alone = [...sim.players.values()].some((p) => p.active && foe.inRoom(p)) ? 0 : this.alone + dt;
    if (this.alone < ALONE && sim.enemies.includes(foe)) return; // puede faltar: tras una derrota se reponen todos
    sim.enemies = sim.enemies.filter((e) => e !== foe);
    sim.emit({ t: 'forgotten', id: this.now.id });
    this.now = this.foe = null;
  }

  // Vencido. El recuerdo no toca las marcas de la historia
  won(sim) {
    const { id, t } = this.now;
    const time = Math.max(1, Math.round(t * 10));
    const old = this.best[id];
    const oldParty = this.party[id];
    const party = this.most;
    const record = time <= SLOWEST && (!old || time < old);
    if (record) { this.best[id] = time; this.party[id] = party; }
    this.now = this.foe = null;
    sim.setFlag(MEMORIES[id].flag);
    sim.addCoins(MEMORY_COINS);
    const heart = MEMORY_IDS.every((k) => sim.has(MEMORIES[k].flag)) && sim.setFlag(MEMORY_HEART);
    sim.emit({ t: 'remembered', id, time, party, old, oldParty, record, heart });
  }
}
