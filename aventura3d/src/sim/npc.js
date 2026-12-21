// Habitantes, sin dibujo: pasean un poco (o se quedan quietos) y miran a quien se acerca.
// Sus frases y su aspecto están en npcs-data.js.

import { moveBody } from './physics.js';
import { shortestAngle } from './player.js';

const LOOK_AT_DISTANCE = 5; // a esta distancia se giran para mirarte

export class NpcState {
  constructor(phys, def) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.phys = phys;
    this.home = { x: def.x, z: def.z };
    this.body = {
      pos: { x: def.x, y: phys.standAt(def.x, def.z), z: def.z },
      vy: 0, radius: 0.32, height: 1.7, onGround: true, swimming: false,
    };
    this.facing = Math.random() * Math.PI * 2;
    this.target = null;   // punto al que camina
    this.waitT = Math.random() * 3;
    this.speed = 0;
    this.talking = 0;     // con cuántos jugadores está hablando
  }

  get pos() { return this.body.pos; }

  turnTowards(angle, dt, rate = 6) {
    this.facing += shortestAngle(this.facing, angle) * (1 - Math.exp(-dt * rate));
  }

  update(dt, players) {
    let near = null;
    let dist = Infinity;
    this.talking = 0;
    for (const p of players.values()) {
      if (p.away) continue;
      if (p.talkingTo === this.id) this.talking++;
      const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      if (d < dist) { dist = d; near = p; }
    }
    if (dist > 120) return; // nadie lo ve
    let vx = 0;
    let vz = 0;

    if (this.talking || dist < LOOK_AT_DISTANCE) {
      this.turnTowards(Math.atan2(-(near.pos.x - this.pos.x), -(near.pos.z - this.pos.z)), dt);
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

    const bx = this.pos.x;
    const bz = this.pos.z;
    moveBody(this.phys, this.body, vx * dt, vz * dt, dt, { avoidWater: true });
    const moved = Math.hypot(this.pos.x - bx, this.pos.z - bz);
    if (this.target && moved < Math.hypot(vx, vz) * dt * 0.3) {
      this.target = null; // atascado (con el pozo, una casa...): elige otro sitio
      this.waitT = 0.5;
    }
    this.speed = moved / dt;
  }
}

// Empuja a un jugador fuera de un habitante (para que no lo atraviese)
export function pushOutOfNpc(npcPos, pos, radius) {
  const dx = pos.x - npcPos.x;
  const dz = pos.z - npcPos.z;
  const d = Math.hypot(dx, dz);
  const min = radius + 0.32;
  if (d >= min || Math.abs(pos.y - npcPos.y) > 1.5) return;
  const nx = d > 1e-6 ? dx / d : 1;
  const nz = d > 1e-6 ? dz / d : 0;
  pos.x = npcPos.x + nx * min;
  pos.z = npcPos.z + nz * min;
}
