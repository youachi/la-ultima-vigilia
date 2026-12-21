// Habitantes: pasean un poco (o se quedan quietos), miran a Tavi cuando se acerca
// y gesticulan mientras hablan. Su aspecto y sus frases están en npcs-data.js.

import { createHuman } from './character.js';
import { moveBody } from './sim/physics.js';

const LOOK_AT_DISTANCE = 5; // a esta distancia se giran para mirar a Tavi
export const TALK_DISTANCE = 2.4;

export class Npc {
  constructor(scene, phys, def) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.phys = phys;
    this.model = createHuman(def.look);
    scene.add(this.model.root);
    this.home = { x: def.x, z: def.z };
    this.body = {
      pos: { x: def.x, y: phys.groundAt(def.x, def.z, 1000), z: def.z },
      vy: 0, radius: 0.32, height: 1.7, onGround: true, swimming: false,
    };
    this.facing = Math.random() * Math.PI * 2;
    this.target = null;   // punto al que camina
    this.waitT = Math.random() * 3;
    this.speed = 0;
    this.talking = false;
  }

  get pos() { return this.body.pos; }

  distanceTo(p) {
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }

  turnTowards(angle, dt, rate = 6) {
    let d = (angle - this.facing) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    this.facing += d * (1 - Math.exp(-dt * rate));
  }

  update(dt, player) {
    const dist = this.distanceTo(player.pos);
    const toPlayer = Math.atan2(-(player.pos.x - this.pos.x), -(player.pos.z - this.pos.z));
    let vx = 0;
    let vz = 0;

    if (this.talking || dist < LOOK_AT_DISTANCE) {
      // se para y mira a Tavi
      this.turnTowards(toPlayer, dt);
      this.target = null;
    } else if (this.def.wander > 0) {
      if (!this.target) {
        this.waitT -= dt;
        if (this.waitT <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * this.def.wander;
          this.target = { x: this.home.x + Math.cos(a) * r, z: this.home.z + Math.sin(a) * r };
        }
      } else {
        const dx = this.target.x - this.pos.x;
        const dz = this.target.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.3) {
          this.target = null;
          this.waitT = 1.5 + Math.random() * 3;
        } else {
          const speed = this.def.speed ?? 1.3;
          vx = (dx / d) * speed;
          vz = (dz / d) * speed;
          this.turnTowards(Math.atan2(-vx, -vz), dt, 8);
        }
      }
    }

    const before = { x: this.pos.x, z: this.pos.z };
    moveBody(this.phys, this.body, vx * dt, vz * dt, dt, { avoidWater: true });
    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
    if (this.target && moved < Math.hypot(vx, vz) * dt * 0.3) {
      this.target = null; // atascado (con el pozo, una casa...): elige otro sitio
      this.waitT = 0.5;
    }
    this.speed = moved / dt;

    const root = this.model.root;
    root.position.set(this.pos.x, this.pos.y, this.pos.z);
    root.rotation.y = this.facing;
    this.model.animate(dt, {
      speed: this.speed, onGround: this.body.onGround, swimming: false, vy: 0, attack: -1, talking: this.talking,
    });
  }

  // Empuja a Tavi fuera del habitante (para que no lo atraviese)
  pushOut(playerPos, playerRadius) {
    const dx = playerPos.x - this.pos.x;
    const dz = playerPos.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const min = playerRadius + this.body.radius;
    if (d >= min || Math.abs(playerPos.y - this.pos.y) > 1.5) return;
    const nx = d > 1e-6 ? dx / d : 1;
    const nz = d > 1e-6 ? dz / d : 0;
    playerPos.x = this.pos.x + nx * min;
    playerPos.z = this.pos.z + nz * min;
  }
}
