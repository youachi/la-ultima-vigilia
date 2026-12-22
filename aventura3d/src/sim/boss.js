// El Tragaluz: la criatura que robó la luz de los faros. Lleva el corazón de luz dentro de su
// caparazón y solo se le puede herir cuando está mareado y lo deja al descubierto.
// Tiene 3 fases, y cada una pide un objeto distinto:
//
//   Fase 1 (espada): te persigue y golpea el suelo. La onda se salta o se esquiva; tras el golpe
//                    se queda mareado unos segundos.
//   Fase 2 (arco):   flota fuera de tu alcance y escupe bolas de niebla. Un flechazo lo derriba.
//   Fase 3 (bombas): caparazón cerrado y embestidas. Una bomba lo marea, y si la pisa estalla
//                    al momento: basta con dejársela en su camino.

import { Enemy, registerEnemy } from './enemies.js';
import { DUNGEON } from './dungeon-data.js';

const HOVER = 3.2;       // altura a la que flota en la fase 2
const SLAM_RADIUS = 5;   // alcance de la onda del golpe
const DAZED = { 1: 2.6, 2: 3, 3: 3.4 };

export class Boss extends Enemy {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 24, damage: 2, radius: 1.3, height: 2.6 });
    this.room = DUNGEON.rooms.find((r) => r.id === DUNGEON.boss.room);
    this.reset();
  }

  reset() {
    this.phase = 1;
    this.hp = this.maxHp;
    this.setMode('sleep');
    this.lift = 0;       // altura extra mientras flota
    this.emptyT = 0;
    this.shotT = 0;
    this.summonT = 6;
    this.angle = 0;
    this.pos.x = this.home.x;
    this.pos.z = this.home.z;
    this.pos.y = DUNGEON.floor;
  }

  get armored() { return this.mode !== 'sleep'; }

  inRoom(p) {
    const r = this.room;
    return p.pos.x > r.x0 && p.pos.x < r.x1 && p.pos.z > r.z0 && p.pos.z < r.z1;
  }

  // Los golpes solo cuentan si está mareado. Si no, cada fase tiene su manera de marearlo.
  hurt(amount, fromX, fromZ, kind = 'sword') {
    if (this.dead || this.mode === 'sleep') return false;
    if (this.mode !== 'dazed') {
      if ((this.phase === 2 && kind === 'arrow') || (this.phase === 3 && kind === 'bomb')) {
        this.setMode('dazed');
        this.flash = 0.3;
        return true;
      }
      return false;
    }
    if (this.flash > 0) return false;
    // la vida no baja de golpe más allá del final de la fase: hay que pasar por las tres
    const floorHp = this.phase === 1 ? this.maxHp * (2 / 3) : this.phase === 2 ? this.maxHp / 3 : 0;
    this.hp = Math.max(floorHp, this.hp - amount);
    this.flash = 0.3;
    if (this.hp <= floorHp) {
      if (this.phase === 3) this.dead = true;
      else {
        this.phase++;
        this.setMode('roar');
      }
    }
    return true;
  }

  update(dt, sim) {
    this.tick(dt);
    const inside = [...sim.players.values()].filter((p) => p.active && this.inRoom(p));

    // Si no queda nadie en la sala, se recupera y vuelve a dormir
    if (inside.length === 0) {
      this.emptyT += dt;
      if (this.emptyT > 5 && this.mode !== 'sleep') this.reset();
      if (this.mode === 'sleep' || this.emptyT > 1) { this.pos.y = Math.max(DUNGEON.floor, this.pos.y - dt * 6); return; }
    } else this.emptyT = 0;

    let target = null;
    let dist = Infinity;
    for (const p of inside) {
      const d = this.distanceTo(p.pos);
      if (d < dist) { dist = d; target = p; }
    }
    let speed = 0;
    let vx = 0;
    let vz = 0;

    switch (this.mode) {
      case 'sleep':
        if (target && dist < 12) {
          this.scaleHp(sim.difficulty(0.6));
          this.hp = this.maxHp;
          this.setMode('roar');
        }
        break;
      case 'roar': // ruge al despertar y en cada cambio de fase: respiro para el jugador
        if (this.modeT < dt * 1.5) sim.emit({ t: 'roar', phase: this.phase, x: this.pos.x, y: this.pos.y + 2, z: this.pos.z });
        if (target) this.turnTowards(this.angleTo(target.pos), dt, 5);
        if (this.modeT > 1.6) this.setMode(this.phase === 2 ? 'hover' : 'chase');
        break;
      case 'chase':
        if (!target) break;
        speed = this.phase === 3 ? 3.4 : 3;
        this.turnTowards(this.angleTo(target.pos), dt, 4);
        if (this.phase === 1 && dist < 3.6) this.setMode('windup');
        if (this.phase === 3 && this.modeT > 1.6) this.setMode('aim');
        break;
      case 'windup': // se alza: ¡salta o aléjate!
        if (this.modeT > 0.8) {
          this.setMode('slam');
          sim.emit({ t: 'slam', x: this.pos.x, y: DUNGEON.floor, z: this.pos.z, r: SLAM_RADIUS });
          for (const p of inside) {
            if (this.distanceTo(p.pos) < SLAM_RADIUS && p.pos.y < DUNGEON.floor + 0.45) sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
          }
        }
        break;
      case 'slam':
        if (this.modeT > 0.25) this.setMode('dazed');
        break;
      case 'hover': { // da vueltas en el aire y escupe
        this.angle += dt * 0.5;
        const tx = this.home.x + Math.cos(this.angle) * 6;
        const tz = this.home.z + Math.sin(this.angle) * 6;
        vx = Math.max(-4, Math.min(4, tx - this.pos.x));
        vz = Math.max(-4, Math.min(4, tz - this.pos.z));
        if (target) this.turnTowards(this.angleTo(target.pos), dt, 5);
        this.shotT -= dt;
        if (this.shotT <= 0 && target && this.modeT > 0.8) {
          this.shotT = 2;
          const from = { x: this.pos.x, y: this.pos.y + 1.2, z: this.pos.z };
          for (const spread of [-0.22, 0, 0.22]) sim.shootMist(from, target.pos, 8.5, 1, spread);
        }
        break;
      }
      case 'aim': // embestida: primero apunta (tiembla)...
        if (target) this.turnTowards(this.angleTo(target.pos), dt, 9);
        if (this.modeT > 0.75) { this.setMode('charge'); this.hitSet = new Set(); sim.emit({ t: 'charge', x: this.pos.x, y: this.pos.y, z: this.pos.z }); }
        break;
      case 'charge': // ...y luego sale recto
        speed = 11;
        for (const p of inside) {
          if (!this.hitSet.has(p.id) && this.distanceTo(p.pos) < this.radius + 0.6 && p.pos.y < this.pos.y + 2.2) {
            this.hitSet.add(p.id);
            sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
          }
        }
        if (this.modeT > 1.3) this.setMode('chase');
        break;
      case 'dazed':
        if (this.modeT > DAZED[this.phase]) this.setMode(this.phase === 2 ? 'hover' : 'chase');
        break;
    }

    // En la fase 3 pide ayuda de vez en cuando
    if (this.phase === 3 && this.mode === 'chase') {
      this.summonT -= dt;
      if (this.summonT <= 0) {
        this.summonT = 14;
        sim.summon('slime', this.pos.x, this.pos.z, 1 + inside.length, this.room.id);
      }
    }

    if (speed > 0) {
      vx = -Math.sin(this.facing) * speed;
      vz = -Math.cos(this.facing) * speed;
    }
    this.kbX = this.kbZ = 0; // pesa demasiado para que los golpes lo muevan
    this.body.onGround = true;
    this.pos.y = DUNGEON.floor;
    const stuck = this.move(vx, vz, dt);
    if (stuck && this.mode === 'charge') this.setMode('chase');
    // subir y bajar suavemente en la fase 2
    const wanted = this.mode === 'hover' ? HOVER : 0;
    this.lift += Math.max(-dt * 9, Math.min(dt * 4, wanted - this.lift));
    this.pos.y = DUNGEON.floor + this.lift;
  }
}

registerEnemy('boss', Boss);
