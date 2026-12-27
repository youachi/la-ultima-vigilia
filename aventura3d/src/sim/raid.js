// El asalto: algunas tardes, mientras no arda Poniente, lo que vive en la niebla baja a la aldea a por
// comida. Bram toca a rebato en el yunque y los demás corren a casa. Pasa aunque no haya nadie:
//
//   se vencen todas    los vecinos salen y dan unas monedas        marca "aldea:defendida"
//   se acaba el tiempo se van con un saco de harina                marca "aldea:saqueada"
//
// Las marcas solo sirven para que los vecinos lo comenten (gossip-data.js). Una tarde sí y otra no.

import { SHOUTS, lineSeconds } from './gossip-data.js';

export const RAID_HOUR = 19;
export const RAID_COINS = 5;
const LASTS = 120;      // segundos que se quedan...
const LIMIT = 240;      // ...o hasta estos, si alguien les está plantando cara o viene de camino
const FIGHT = 45;       // a esta distancia (m) de alguna
export const RAID_HEARD = 260; // metros a los que se oye el yunque
const FIRST_RINGS = 3;  // los primeros toques, seguidos; después, de vez en cuando
const RING_FAST = 3;
const RING_SLOW = 14;
const SMITH = 'odon';

// Por dónde bajan. from: dónde aparecen; to: qué rondan. Con el faro encendido la luz espanta a las
// babosas y a los cangrejos, y solo se atreven los lobos.
export const RAIDS = [
  { id: 'este', where: 'el este', from: [46, 38], to: [19, 34] },   // el granero, a la vista de la hoguera
  { id: 'oeste', where: 'el oeste', from: [-46, 30], to: [-22, 28] }, // el huerto de Edda
];
const PACK = { dark: ['slime', 'slime', 'slime', 'crab'], lit: ['lobo', 'lobo', 'lobo'] };

export class RaidState {
  constructor() {
    this.raid = null;     // el de RAIDS que está en marcha
    this.foes = [];
    this.t = 0;
    this.skip = false;    // la tarde siguiente a un asalto, no hay otro
    this.hours = null;    // hora del paso anterior: para saber cuándo dan las siete
    this.rings = 0;
    this.ringT = 0;
    this.shout = null;
  }

  get on() { return this.raid !== null; }

  step(dt, sim) {
    const before = this.hours;
    this.hours = sim.hours;
    if (this.shout) this.speak(dt, sim);
    if (!this.on) {
      // un salto de hora (descansar, cargar una partida) no cuenta
      if (before === null || before >= RAID_HOUR || sim.hours < RAID_HOUR || sim.hours > RAID_HOUR + 0.5) return;
      if (!sim.has('cripta') || sim.has('poniente')) return;
      if (this.skip) { this.skip = false; return; }
      this.start(sim, RAIDS[Math.random() < 0.5 ? 0 : 1]);
      return;
    }
    this.t += dt;
    this.ring(dt, sim);
    if (this.foes.every((e) => e.dead)) this.finish(sim, true);
    else if (this.t > LASTS && (this.t > LIMIT || !this.foes.some((e) => !e.dead && sim.playerNear(e.pos.x, e.pos.z, FIGHT)))) this.finish(sim, false);
  }

  start(sim, raid) {
    this.raid = raid;
    this.t = this.rings = this.ringT = 0;
    this.skip = true;
    const [x, z] = raid.from;
    this.foes = PACK[sim.has('faro') ? 'lit' : 'dark'].map((type, i) => {
      const e = sim.addEnemy(type, x, z + (i - 1.5) * 2.5);
      e.home = { x: raid.to[0], z: raid.to[1] }; // van hacia "su casa", y la suya ahora es la aldea
      return e;
    });
    for (const n of sim.npcs) if (!n.def.town) n.alarm = true; // los de los caseríos están lejos
    this.say(raid.id);
    sim.emit({ t: 'raid', what: 'start', id: raid.id });
  }

  // El herrero no se esconde: golpea el yunque
  ring(dt, sim) {
    const smith = sim.npcs.find((n) => n.id === SMITH);
    if (smith.route.length || smith.talking) return;
    this.ringT -= dt;
    if (this.ringT > 0) return;
    this.ringT = ++this.rings < FIRST_RINGS ? RING_FAST : RING_SLOW;
    const { x, y, z } = smith.pos;
    sim.emit({ t: 'alarm', id: this.raid.id, far: RAID_HEARD, x, y, z });
  }

  finish(sim, won) {
    for (const e of this.foes) if (!e.dead) sim.emit({ t: 'puff', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    sim.enemies = sim.enemies.filter((e) => !this.foes.includes(e));
    for (const n of sim.npcs) n.alarm = false;
    this.raid = null;
    this.foes = [];
    if (won) sim.addCoins(RAID_COINS);
    sim.setFlag(won ? 'aldea:defendida' : 'aldea:saqueada');
    sim.progress++;
    this.say(won ? 'calma' : null);
    sim.emit({ t: 'raid', what: won ? 'won' : 'lost' });
  }

  // El tiempo salta o la partida vuelve a colocar a los enemigos: nadie los ha echado
  giveUp(sim) { if (this.on) this.finish(sim, false); }

  // ---------------- Lo que se gritan ----------------

  say(id) { this.shout = id ? { id, line: -1, t: 0.6 } : null; }

  speak(dt, sim) {
    const s = this.shout;
    s.t -= dt;
    if (s.t > 0) return;
    for (const n of sim.npcs) if (!n.chatting) n.speaking = false;
    const line = SHOUTS.find((c) => c.id === s.id).lines[++s.line];
    if (!line) { this.shout = null; return; }
    s.t = lineSeconds(line[1]);
    const n = sim.npcs.find((q) => q.id === line[0]);
    n.speaking = true;
    sim.emit({ t: 'gossip', chat: s.id, line: s.line, x: n.pos.x, y: n.pos.y, z: n.pos.z });
  }
}
