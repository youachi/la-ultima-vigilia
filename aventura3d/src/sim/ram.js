// La Abuela en el asalto (raid.js). Si la cabra vieja de los Arce ya vive en la aldea, no se esconde: sale
// a cortarles el paso y embiste a lo que se acerque. Lo tumba un momento, y ahí es fácil darle. Le quita
// algo de vida, pero nunca lo remata: ella sola no salva la aldea.
//
//   va       sale hacia su puesto, entre las casas y lo que baja
//   guarda   quieta, mirando por dónde vienen
//   escarba  ha elegido a uno: baja la cabeza y escarba. Es el aviso
//   embiste  carrera recta; se acaba al darle, al chocar o al pasarse de largo
//   vuelve   ya no hay asalto: a su sitio
//   fuera    está en la aldea como las demás (la mueve cada navegador, ver views/flock-view.js)
//
// En línea la lleva el servidor. No se guarda: solo la marca de la primera vez, para que lo comenten.

import { moveBody } from './physics.js';
import { shortestAngle } from './player.js';
import { GOATS } from './flock.js';

export const RAM = GOATS.findIndex((g) => g.id === 'abuela');
export const DOWN = 1.8;         // segundos que pasa en el suelo quien la recibe
export const RAM_FLAG = 'abuela:embiste';
const { home, flag } = GOATS[RAM];
const POSTS = { este: { x: 13.5, z: 35.2 }, oeste: { x: -15.5, z: 28 } }; // según por dónde bajan (RAIDS)
const REACH = 11;      // a esta distancia (m) se fija en uno
const TROT = 5;
const CHARGE = 10.5;
const PAW = 0.8;       // segundos escarbando
const RUSH = 1.3;      // ...y corriendo, como mucho
const REST = 5;        // ...y entre dos embestidas
const STUCK = 0.6;
const MODES = ['va', 'guarda', 'escarba', 'embiste', 'vuelve'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

export class RamState {
  constructor() {
    this.mode = 'fuera';
    this.body = { pos: { x: home.x, y: 0, z: home.z }, vy: 0, radius: 0.4, height: 0.9, onGround: true, swimming: false };
    this.facing = 0;
    this.speed = 0;
    this.t = 0;
    this.rest = 0;
    this.stuck = 0;
    this.post = home;
    this.foe = null;
  }

  get pos() { return this.body.pos; }
  get out() { return this.mode !== 'fuera'; }

  setMode(mode) { this.mode = mode; this.t = this.stuck = this.speed = 0; }

  step(dt, sim) {
    const { on, raid, foes } = sim.raid;
    this.phys = sim.phys;
    if (!this.out) {
      if (!on || !sim.has(flag)) return;
      Object.assign(this.pos, { x: home.x, y: sim.phys.standAt(home.x, home.z), z: home.z });
      this.rest = 0;
      this.setMode('va');
    }
    if (on) this.post = POSTS[raid.id];
    else if (this.mode !== 'vuelve') this.setMode('vuelve');
    this.t += dt;
    this.rest -= dt;
    const { pos } = this;
    switch (this.mode) {
      case 'va':
        if (this.walk(this.post, dt)) this.setMode('guarda');
        else this.look(sim, foes);
        break;
      case 'guarda':
        this.turn(angle(pos, { x: raid.from[0], z: raid.from[1] }), dt, 4);
        if (this.rest <= 0) this.look(sim, foes);
        break;
      case 'escarba':
        if (this.foe.dead || flat(this.foe.pos, pos) > REACH + 3) { this.setMode('va'); break; }
        this.turn(angle(pos, this.foe.pos), dt, 9);
        if (this.t > PAW) this.setMode('embiste');
        break;
      case 'embiste': {
        if (!this.foe.dead && flat(this.foe.pos, pos) > 1.5) this.turn(angle(pos, this.foe.pos), dt, 3); // corrige poco: se la puede esquivar
        const blocked = this.run(CHARGE, dt);
        const hit = foes.find((e) => !e.dead && flat(e.pos, pos) < e.radius + 0.75 && Math.abs(e.pos.y - pos.y) < 1.5);
        if (hit) this.butt(sim, hit);
        if (hit || blocked || this.t > RUSH) { this.rest = REST; this.setMode('va'); }
        break;
      }
      case 'vuelve':
        if (this.walk(home, dt)) this.setMode('fuera');
        break;
    }
  }

  // El más cercano que tenga a tiro, sin una pared en medio
  look(sim, foes) {
    if (this.rest > 0) return;
    const { pos } = this;
    let best = REACH;
    let foe = null;
    for (const e of foes) {
      const d = flat(e.pos, pos);
      if (e.dead || d > best || Math.abs(e.pos.y - pos.y) > 2) continue;
      const dir = { x: (e.pos.x - pos.x) / (d || 1), y: 0, z: (e.pos.z - pos.z) / (d || 1) };
      if (sim.phys.raycast({ x: pos.x, y: pos.y + 0.6, z: pos.z }, dir, d, 0.35) < d) continue;
      best = d;
      foe = e;
    }
    if (!foe) return;
    this.foe = foe;
    this.setMode('escarba');
    sim.emit({ t: 'ram', what: 'paw', ...pos });
  }

  butt(sim, e) {
    const { x, y, z } = e.pos;
    e.hurt(Math.max(0, Math.min(1, e.hp - 1)), this.pos.x, this.pos.z, 'horn', 'cabra');
    e.bowl(DOWN);
    const first = sim.setFlag(RAM_FLAG);
    sim.emit({ t: 'ram', what: 'hit', id: e.id, ...(first && { first }), x, y, z });
  }

  turn(a, dt, rate) { this.facing += shortestAngle(this.facing, a) * (1 - Math.exp(-dt * rate)); }

  // Un paso hacia donde mira. Devuelve true si algo se lo impide
  run(speed, dt) {
    const { x, z } = this.pos;
    moveBody(this.phys, this.body, -Math.sin(this.facing) * speed * dt, -Math.cos(this.facing) * speed * dt, dt, { avoidWater: true });
    this.speed = Math.hypot(this.pos.x - x, this.pos.z - z) / dt;
    this.stuck = this.speed < speed * 0.3 ? this.stuck + dt : 0;
    return this.stuck > 0.1;
  }

  // Al trote hasta un punto. Devuelve true al llegar, o si no puede seguir
  walk(to, dt) {
    if (flat(this.pos, to) < 0.4) return true;
    this.turn(angle(this.pos, to), dt, 10);
    this.run(TROT, dt);
    return this.stuck > STUCK;
  }

  // ---------------- Por la red ----------------

  encode() {
    const r = (v) => Math.round(v * 100) / 100;
    return [MODES.indexOf(this.mode), r(this.pos.x), r(this.pos.y), r(this.pos.z), r(this.facing), r(this.speed)];
  }
  decode(a) {
    this.mode = a ? MODES[a[0]] : 'fuera';
    if (a) [, this.pos.x, this.pos.y, this.pos.z, this.facing, this.speed] = a;
  }
}
