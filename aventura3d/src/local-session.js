// Partida en solitario: la simulación entera corre en el navegador, sin servidor.
// Tiene la misma forma que NetSession (net/net-session.js).

import { Physics } from './sim/physics.js';
import { Simulation } from './sim/simulation.js';
import { NO_CMD } from './sim/player.js';

const NO_OFFSET = { x: 0, y: 0, z: 0 };

export class LocalSession {
  constructor(phys, save = null) {
    this.online = false;
    this.started = true;
    this.phys = new Physics(phys);
    this.sim = new Simulation({ phys: this.phys, save });
    this.me = this.sim.addPlayer({ name: 'Maren', look: 0, pos: save?.pos, hp: save?.hp });
    this.offset = NO_OFFSET;
    this.marks = new Map(); // ver marks.js
  }

  get id() { return this.me.id; }
  get players() { return this.sim.players; }
  get enemies() { return this.sim.enemies; }
  get npcs() { return this.sim.npcs; }
  get shots() { return this.sim.shots; }
  get pickups() { return this.sim.pickups; }
  get dungeon() { return this.sim.dungeon; }
  get challenges() { return this.sim.challenges; }
  get sereno() { return this.sim.sereno; }
  get flock() { return this.sim.flock; }
  get wildlife() { return this.sim.wildlife; }
  get ram() { return this.sim.ram; }
  get flags() { return this.sim.flags; }
  get talked() { return this.sim.talked; }
  get collected() { return this.sim.collected; }
  get kills() { return this.sim.kills; }
  get coins() { return this.sim.coins; }
  get meat() { return this.sim.meat; }
  get hours() { return this.sim.hours; }
  get rain() { return this.sim.weather.level; }
  get candles() { return this.sim.candles; }
  get memory() { return this.sim.memory; }
  get names() { return this.sim.names; }
  get progress() { return this.sim.progress; }

  update(dt, cmd) {
    this.sim.stepPlayerInput(this.me, cmd ?? NO_CMD);
    this.sim.step(dt);
  }

  // Mundo en pausa (menús, diálogos): solo se mueven los habitantes
  idle(dt) { this.sim.moveNpcs(dt); }

  takeEvents() { return this.sim.takeEvents(); }
  selectItem(i) { this.sim.selectItem(this.me, i); }
  journey(id) { return this.sim.journey(this.me, id); }
  rest(to) { return this.sim.rest(this.me, to); }
  buy(id) { this.sim.buy(this.me, id); }
  eat() { return this.sim.eat(this.me); }
  setMark(at) { if (at) this.marks.set(this.id, at); else this.marks.delete(this.id); }
  endTalk(cancel) { this.sim.endTalk(this.me, cancel); }

  // Tras la derrota: se vuelve a empezar desde la última hoguera (o la entrada de la cripta), con los
  // enemigos repuestos y sin perder nada de lo conseguido
  respawn() {
    this.sim.respawnPlayer(this.me);
    this.sim.populate();
  }

  toSave() { return this.sim.toSave(this.me); }
  close() {}
}
