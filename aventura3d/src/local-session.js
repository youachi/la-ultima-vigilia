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
  }

  get id() { return this.me.id; }
  get players() { return this.sim.players; }
  get enemies() { return this.sim.enemies; }
  get npcs() { return this.sim.npcs; }
  get shots() { return this.sim.shots; }
  get pickups() { return this.sim.pickups; }
  get dungeon() { return this.sim.dungeon; }
  get challenges() { return this.sim.challenges; }
  get flags() { return this.sim.flags; }
  get talked() { return this.sim.talked; }
  get collected() { return this.sim.collected; }
  get kills() { return this.sim.kills; }
  get coins() { return this.sim.coins; }
  get hours() { return this.sim.hours; }
  get progress() { return this.sim.progress; }

  update(dt, cmd) {
    this.sim.stepPlayerInput(this.me, cmd ?? NO_CMD);
    this.sim.step(dt);
  }

  // Mundo en pausa (menús, diálogos): solo se mueven los habitantes
  idle(dt) { for (const n of this.sim.npcs) n.update(dt, this.sim.players, this.sim.hours); }

  takeEvents() { return this.sim.takeEvents(); }
  selectItem(i) { this.sim.selectItem(this.me, i); }
  journey(id) { return this.sim.journey(this.me, id); }
  rest(to) { return this.sim.rest(this.me, to); }
  buy(id) { this.sim.buy(this.me, id); }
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
