// Enemigos, sin dibujo (su aspecto está en src/views/enemy-view.js):
//  - slime   Babosa de niebla: deambula a saltitos. Tocarla quita medio corazón.
//  - crab    Cangrejo pinzarroja: persigue, levanta las pinzas (aviso) y pellizca.
//  - spitter Escupebruma: planta quieta que lanza bolas de niebla. Se puede atacar de lejos.
//  - boss    El Extinto: jefe de la cripta (ver boss.js).
//
// update(dt, sim) decide qué hacen. Los daños se piden a la simulación con sim.hurtPlayer().

import { moveBody } from './physics.js';
import { shortestAngle } from './player.js';
import { inDungeon } from './dungeon-data.js';

export const HIT_FLASH = 0.3;
export const ENTRANCE = 3.2;  // segundos que tarda un jefe en levantarse la primera vez
export const WAVE_TIME = 0.4; // lo que tarda en abrirse una onda (lo mismo que el anillo que se ve, ver 'slam' en game.js)
const WAVE_HEIGHT = 0.45;     // con los pies por encima, pasa por debajo

export class Enemy {
  constructor(phys, x, z, { hp, damage, radius, height }) {
    this.phys = phys;
    this.home = { x, z };
    this.body = { pos: { x, y: phys.standAt(x, z), z }, vy: 0, radius, height, onGround: true, swimming: false };
    this.hp = hp;
    this.maxHp = hp;
    this.damage = damage;
    this.facing = Math.random() * Math.PI * 2;
    this.flash = 0;       // acaba de recibir un golpe: destella (ver spared)
    this.struckBy = null; // quién le dio ese golpe
    this.stun = 0;        // aturdido por el golpe
    this.kbX = 0;
    this.kbZ = 0;
    this.speed = 0;
    this.mode = 'wander';
    this.modeT = 0;
    this.dead = false;
    this.mantle = 0;      // jirones de niebla que lo envuelven (mantle.js)
    this.wrapped = false; // lo llevaba, aunque ya se lo hayan quitado
  }

  get pos() { return this.body.pos; }
  get radius() { return this.body.radius; }
  get armored() { return false; } // ¿suena a duro cuando el golpe no le hace nada?

  setMode(mode) {
    this.mode = mode;
    this.modeT = 0;
  }

  distanceTo(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  angleTo(p) { return Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)); }

  // Desde qué distancia nota a alguien, si en seco es "range". Con lluvia, menos: se puede pasar de largo o
  // acercarse más. Si ya le han herido está alerta, y bajo tierra no llueve.
  notices(range, sim) {
    return this.hp < this.maxHp || inDungeon(this.pos.x) ? range : range * sim.weather.hush;
  }

  // Ajusta la vida al número de jugadores (sin curar a los ya heridos)
  scaleHp(factor) {
    const frac = this.hp / this.maxHp;
    this.maxHp = Math.round(this.baseHp * factor);
    this.hp = Math.max(1, Math.round(this.maxHp * frac));
  }

  // Un jefe despierta: su vida depende de cuántos son y de si es un recuerdo (memory.js)
  wake(sim, tougher = 1) {
    this.scaleHp(sim.difficulty(0.6) * tougher);
    this.hp = this.maxHp;
    // la primera vez que se le ve se levanta despacio (la cámara lo presenta, ver scene-camera.js). En los
    // reintentos y en los recuerdos, que van a contrarreloj, no hace esperar
    this.long = !this.met && !this.recalled;
    this.met = true;
    this.setMode('roar');
  }

  // Segundos que dura el rugido, en los que no hace nada
  get roarTime() { return this.long ? ENTRANCE : 1.6; }

  // Mientras destella, quien le dio no puede darle otra vez. Sus compañeros sí: si no, cuatro
  // pegando a la vez harían el mismo daño que uno, contra un enemigo con más vida.
  spared(by) { return this.flash > 0 && (by === undefined || by === this.struckBy); }

  // Golpe del jugador "by" desde (fromX, fromZ). kind: 'sword' | 'arrow' | 'bomb'. Devuelve true si ha contado.
  hurt(amount, fromX, fromZ, kind = 'sword', by = undefined) {
    if (this.dead || (this.spared(by) && kind !== 'bomb')) return false;
    this.hp -= amount;
    this.flash = HIT_FLASH;
    this.stun = 0.25;
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    const push = kind === 'arrow' ? 5 : 10;
    this.kbX = (dx / len) * push;
    this.kbZ = (dz / len) * push;
    if (this.body.onGround) {
      this.body.vy = 3;
      this.body.onGround = false;
    }
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  // Rueda por el suelo: unos segundos sin poder hacer nada (ram.js)
  bowl(seconds) {
    this.stun = seconds;
    this.kbX *= 2.2;
    this.kbZ *= 2.2;
    this.body.vy = 4.5;
    this.body.onGround = false;
  }

  // Golpe en el suelo que levanta una onda de radio r. Mientras dura (modo 'slam'), spreadWave en cada paso.
  startWave(sim, r, y = this.pos.y) {
    this.setMode('slam');
    this.ring = { x: this.pos.x, y, z: this.pos.z, r, passed: new Set() }; // passed: a quién ha llegado ya
    sim.emit({ t: 'slam', x: this.pos.x, y, z: this.pos.z, r });
  }

  // Golpea a cada uno cuando le llega el anillo, y no a todos a la vez: así se puede saltar o
  // atravesar con una voltereta mirando la onda, también con retraso de red. Devuelve true al acabar.
  spreadWave(sim, players) {
    const { x, y, z, r, passed } = this.ring;
    const reach = Math.min(1, this.modeT / WAVE_TIME) * r;
    for (const p of players) {
      if (passed.has(p.id) || Math.hypot(p.pos.x - x, p.pos.z - z) > reach) continue;
      passed.add(p.id);
      if (p.pos.y < y + WAVE_HEIGHT && p.pos.y > y - 1.5) sim.hurtPlayer(p, this.damage, x, z);
    }
    return this.modeT >= WAVE_TIME + 0.05;
  }

  // Mueve con física; los enemigos no se meten en el agua. Devuelve true si está atascado.
  move(vx, vz, dt) {
    const decay = Math.exp(-dt * 7);
    this.kbX *= decay;
    this.kbZ *= decay;
    const bx = this.pos.x;
    const bz = this.pos.z;
    moveBody(this.phys, this.body, (vx + this.kbX) * dt, (vz + this.kbZ) * dt, dt, { avoidWater: true });
    this.speed = Math.hypot(vx, vz);
    return Math.hypot(this.pos.x - bx, this.pos.z - bz) < this.speed * dt * 0.3;
  }

  turnTowards(angle, dt, speed = 8) {
    this.facing += shortestAngle(this.facing, angle) * (1 - Math.exp(-dt * speed));
  }

  tick(dt) {
    this.modeT += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.stun > 0) this.stun -= dt;
  }
}

// ---------------- Babosa de niebla ----------------
class Slime extends Enemy {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 2, damage: 1, radius: 0.45, height: 0.8 });
    this.hopT = Math.random();
    this.dir = { x: 0, z: 0 };
  }

  update(dt, sim) {
    this.tick(dt);
    this.hopT -= dt;
    let vx = 0;
    let vz = 0;
    if (this.body.onGround && this.hopT <= 0) {
      // nuevo saltito: al azar, o hacia el jugador si está muy cerca, sin alejarse de casa
      this.hopT = 0.7 + Math.random() * 0.9;
      const toHome = Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z);
      const { player, dist } = sim.nearestTarget(this.pos);
      let a = Math.random() * Math.PI * 2;
      if (toHome > 7) a = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z);
      else if (player && dist < 5 && Math.random() < 0.6) a = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      this.dir = Math.random() < 0.2 ? { x: 0, z: 0 } : { x: Math.sin(a), z: Math.cos(a) };
      if (this.dir.x || this.dir.z) {
        this.body.vy = 4;
        this.body.onGround = false;
      }
    }
    if (!this.body.onGround && this.stun <= 0) {
      vx = this.dir.x * 2.4;
      vz = this.dir.z * 2.4;
      if (vx || vz) this.turnTowards(Math.atan2(-vx, -vz), dt);
    }
    if (this.move(vx, vz, dt)) this.hopT = 0;
    // daña al tocar
    for (const p of sim.players.values()) {
      if (this.touches(p)) sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
    }
  }

  touches(p) {
    return this.stun <= 0 && this.distanceTo(p.pos) < this.radius + 0.35 && Math.abs(p.pos.y - this.pos.y) < 1.2;
  }
}

// ---------------- Cangrejo pinzarroja ----------------
class Crab extends Enemy {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 4, damage: 2, radius: 0.6, height: 0.7 });
    this.wanderDir = null; // ángulo hacia el que pasea (null = quieto)
    this.wanderT = 0;
    this.cooldown = 0;
  }

  bowl(seconds) {
    super.bowl(seconds);
    this.setMode('chase');
    this.cooldown = seconds; // sin pellizcar
  }

  update(dt, sim) {
    this.tick(dt);
    if (this.cooldown > 0) this.cooldown -= dt;
    const { player, dist } = sim.nearestTarget(this.pos);
    const toPlayer = player ? this.angleTo(player.pos) : this.facing;
    const fromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    let speed = 0;
    let dirAngle = this.facing;

    switch (this.mode) {
      case 'wander':
        if (player && dist < this.notices(12, sim) && fromHome < 20 && Math.abs(player.pos.y - this.pos.y) < 5) { this.setMode('chase'); break; }
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 1 + Math.random() * 2;
          const a = fromHome > 6 ? this.angleTo(this.home) : Math.random() * Math.PI * 2;
          this.wanderDir = Math.random() < 0.3 ? null : a;
        }
        if (this.wanderDir !== null) { speed = 1.4; dirAngle = this.wanderDir; }
        break;
      case 'chase':
        if (!player || dist > 18 || fromHome > 24) { this.setMode('wander'); break; }
        speed = 4.2;
        dirAngle = toPlayer;
        if (dist < 1.7 && this.cooldown <= 0) this.setMode('windup');
        break;
      case 'windup': // levanta las pinzas: ¡es el momento de esquivar o atacar!
        this.turnTowards(toPlayer, dt, 10);
        if (this.modeT > 0.45) {
          this.setMode('pinch');
          // ¿sigue alguien delante y cerca? -> pellizco
          for (const p of sim.players.values()) {
            const d = this.distanceTo(p.pos);
            const ahead = (-(p.pos.x - this.pos.x) * Math.sin(this.facing) - (p.pos.z - this.pos.z) * Math.cos(this.facing)) / (d || 1);
            if (d < 2.1 && ahead > 0.4 && Math.abs(p.pos.y - this.pos.y) < 1.3) sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
          }
        }
        break;
      case 'pinch':
        if (this.modeT > 0.35) { this.setMode('chase'); this.cooldown = 1.1; }
        break;
    }
    if (this.stun > 0) speed = 0;
    if (speed > 0) this.turnTowards(dirAngle, dt);
    if (this.move(-Math.sin(this.facing) * speed, -Math.cos(this.facing) * speed, dt) && this.mode === 'wander') this.wanderT = 0;
  }
}

// ---------------- Escupebruma ----------------
class Spitter extends Enemy {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 3, damage: 1, radius: 0.5, height: 1.2 });
    this.setMode('idle');
  }

  update(dt, sim) {
    this.tick(dt);
    const { player, dist } = sim.nearestTarget(this.pos);
    const sees = player && dist < this.notices(15, sim) && Math.abs(player.pos.y - this.pos.y) < 6;
    if (sees) this.turnTowards(this.angleTo(player.pos), dt, 6);
    if (this.mode === 'idle' && sees && this.modeT > 1.7) this.setMode('windup');
    else if (this.mode === 'windup' && this.modeT > 0.55) {
      this.setMode('idle');
      if (sees) {
        const from = { x: this.pos.x, y: this.pos.y + 0.9, z: this.pos.z };
        sim.shootMist(from, player.pos, 9, this.damage);
      }
    }
    this.kbX = this.kbZ = 0; // está plantado: los golpes no lo mueven
    this.move(0, 0, dt);
  }
}

const TYPES = { slime: Slime, crab: Crab, spitter: Spitter };
export const registerEnemy = (type, Class) => { TYPES[type] = Class; };
export const ENEMY_TYPES = () => Object.keys(TYPES);

export function createEnemy(type, phys, x, z, scale = 1) {
  const Type = TYPES[type];
  if (!Type) throw new Error(`Tipo de enemigo desconocido: ${type}`);
  const e = new Type(phys, x, z);
  e.type = type;
  e.baseHp = e.maxHp;
  if (scale !== 1) e.scaleHp(scale);
  return e;
}
