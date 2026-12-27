// Enemigos propios de los cuatro retos de la isla, sin dibujo (ver views/enemy-view-island.js):
//  - vilano      Semilla gigante que flota fuera de tu alcance y cae en picado. Se clava en el
//                suelo: ese es el momento de golpearla. El arco la alcanza siempre.
//  - rodapiedra  Parece una roca... hasta que te acercas. Rueda en línea recta; solo se le hiere
//                cuando se marea y enseña la barriga (o con una bomba).
//  - candelilla  Lucecita que dispara bruma y se cambia de sitio.
//  - carpa       Vive en el lago. Salta por encima de los nenúfares para tirarte al agua.

import { Enemy, registerEnemy } from './enemies.js';
import { terrainHeight } from './terrain.js';
import { GRAVITY } from './config.js';

// ---------------- Los que vuelan: sin gravedad, pero chocan con lo sólido ----------------
class Flyer extends Enemy {
  constructor(...args) {
    super(...args);
    this.body.onGround = false;
  }

  fly(vx, vy, vz, dt) {
    const decay = Math.exp(-dt * 7);
    this.kbX *= decay;
    this.kbZ *= decay;
    const { pos } = this;
    pos.x += (vx + this.kbX) * dt;
    pos.z += (vz + this.kbZ) * dt;
    pos.y += vy * dt;
    this.phys.pushOut(pos, this.radius, this.body.height);
    this.body.vy = vy;
    this.speed = Math.hypot(vx, vz);
  }

  floor() { return this.phys.groundAt(this.pos.x, this.pos.z, this.pos.y); }

  // ¿Toca a alguien? (cuerpo contra cuerpo)
  hits(p, reach = 0.35) {
    const { pos } = this;
    return Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < this.radius + reach && pos.y < p.pos.y + 1.8 && pos.y + this.body.height > p.pos.y;
  }
}

// ---------------- Vilano ----------------
class Vilano extends Flyer {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 2, damage: 1, radius: 0.5, height: 0.8 });
    this.pos.y += 2.7;
    this.setMode('hover');
    this.angle = Math.random() * 6;
    this.wait = 1 + Math.random() * 3;
    this.dive = { x: 0, y: -1, z: 0 };
  }

  update(dt, sim) {
    this.tick(dt);
    const { player, dist } = sim.nearestTarget(this.pos);
    const fromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    const sees = player && dist < this.notices(16, sim) && fromHome < 26 && Math.abs(player.pos.y - this.pos.y) < 8;
    const height = this.pos.y - this.floor();
    let v = { x: 0, y: 0, z: 0 };
    const drift = (tx, tz, speed, up) => {
      const dx = tx - this.pos.x;
      const dz = tz - this.pos.z;
      const k = Math.min(speed, Math.hypot(dx, dz)) / (Math.hypot(dx, dz) || 1);
      v = { x: dx * k, y: Math.max(-3, Math.min(3, (up - height) * 3)), z: dz * k };
    };

    switch (this.mode) {
      case 'hover': // planea alrededor del jugador, demasiado alto para la espada
        this.angle += dt * 0.7;
        this.wait -= dt;
        if (sees) {
          drift(player.pos.x + Math.cos(this.angle) * 4.5, player.pos.z + Math.sin(this.angle) * 4.5, 3.6, 2.7);
          this.turnTowards(this.angleTo(player.pos), dt, 5);
          if (this.wait <= 0 && dist < 7.5 && height > 2) this.setMode('aim');
        } else drift(this.home.x + Math.cos(this.angle) * 3, this.home.z + Math.sin(this.angle) * 3, 1.6, 2.5);
        break;
      case 'aim': // se encoge y tiembla: va a caer
        v.y = 0.8;
        if (player) this.turnTowards(this.angleTo(player.pos), dt, 9);
        if (this.modeT > 0.65) {
          if (!player) { this.setMode('hover'); break; }
          const d = { x: player.pos.x - this.pos.x, y: player.pos.y + 0.5 - this.pos.y, z: player.pos.z - this.pos.z };
          const len = Math.hypot(d.x, d.y, d.z) || 1;
          this.dive = { x: d.x / len, y: Math.min(-0.25, d.y / len), z: d.z / len };
          this.setMode('charge');
        }
        break;
      case 'charge':
        v = { x: this.dive.x * 12, y: this.dive.y * 12, z: this.dive.z * 12 };
        for (const p of sim.players.values()) {
          if (this.hits(p) && sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z)) { this.wait = 3; this.setMode('hover'); break; }
        }
        if (this.mode === 'charge' && (height < 0.25 || this.modeT > 1.1)) this.setMode('dazed');
        break;
      case 'dazed': // clavado en el suelo
        v.y = Math.max(-8, -height * 10);
        if (this.modeT > 1.6) { this.setMode('hover'); this.wait = 2 + Math.random() * 2; }
        break;
    }
    this.fly(v.x, v.y, v.z, dt);
    this.pos.y = Math.max(this.pos.y, this.floor() + 0.05);
  }

  hurt(...args) {
    const ok = super.hurt(...args);
    if (ok && !this.dead && this.mode !== 'dazed') this.setMode('dazed'); // un flechazo lo derriba
    return ok;
  }
}

// ---------------- Rodapiedra ----------------
export class Rodapiedra extends Enemy {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 4, damage: 2, radius: 0.6, height: 0.95 });
    this.setMode('sleep');
  }

  get armored() { return true; } // los golpes que no cuentan suenan a piedra

  hurt(amount, x, z, kind, by) {
    if (this.mode === 'sleep' && !this.dead) this.setMode('windup'); // despertarla a golpes no le hace nada
    if (kind === 'bomb') this.setMode('dazed');
    if (this.mode !== 'dazed') return false;
    return super.hurt(amount, x, z, kind, by);
  }

  update(dt, sim) {
    this.tick(dt);
    const { player, dist } = sim.nearestTarget(this.pos);
    const fromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    const sees = player && Math.abs(player.pos.y - this.pos.y) < 3;
    let speed = 0;
    switch (this.mode) {
      case 'sleep':
        if (sees && dist < this.notices(6.5, sim)) this.setMode('windup');
        break;
      case 'windup': // se levanta y coge impulso
        if (player) this.turnTowards(this.angleTo(player.pos), dt, 9);
        if (this.modeT > 0.8) {
          this.setMode('charge');
          this.hitSet = new Set();
          sim.emit({ t: 'roll-stone', x: this.pos.x, y: this.pos.y, z: this.pos.z });
        }
        break;
      case 'charge': // rueda recto: basta con apartarse
        speed = this.rush ?? 10;
        for (const p of sim.players.values()) {
          if (this.hitSet.has(p.id) || this.distanceTo(p.pos) > this.radius + 0.45 || Math.abs(p.pos.y - this.pos.y) > 1) continue;
          this.hitSet.add(p.id);
          sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
        }
        if (this.modeT > 1.3) {
          // el Yunque, malherido, embiste otra vez sin pararse
          this.again = !!this.twice && !this.again && this.hp <= this.maxHp / 2;
          this.setMode(this.again ? 'windup' : 'dazed');
        }
        break;
      case 'dazed': // panza arriba: ¡ahora!
        if (this.modeT > 2.4) this.setMode('idle');
        break;
      case 'idle': // recupera el aliento; si no hay nadie, vuelve a su sitio a hacerse la roca
        if (this.modeT < 0.6) break;
        if (sees && dist < 14 && fromHome < 22) this.setMode('windup');
        else if (fromHome > 1.5) { speed = 1.6; this.turnTowards(this.angleTo(this.home), dt); if (this.modeT > 25) this.setMode('sleep'); } else this.setMode('sleep');
        break;
    }
    const stuck = this.move(-Math.sin(this.facing) * speed, -Math.cos(this.facing) * speed, dt);
    if (stuck && this.mode === 'charge' && this.modeT > 0.1) {
      sim.emit({ t: 'thud', x: this.pos.x, y: this.pos.y + 0.5, z: this.pos.z });
      this.setMode('dazed');
    }
  }
}

// ---------------- Candelilla ----------------
export class Candelilla extends Flyer {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 3, damage: 1, radius: 0.4, height: 0.9 });
    this.pos.y += 0.6;
    this.setMode('idle');
    this.wait = 1 + Math.random() * 1.5;
    this.angle = Math.random() * 6;
  }

  update(dt, sim) {
    this.tick(dt);
    const { player, dist } = sim.nearestTarget(this.pos);
    const sees = player && dist < this.notices(14, sim) && Math.abs(player.pos.y - this.pos.y) < 5;
    if (sees) this.turnTowards(this.angleTo(player.pos), dt, 7);
    this.angle += dt;
    let vx = 0;
    let vz = 0;
    switch (this.mode) {
      case 'idle':
        vx = Math.cos(this.angle) * 0.7;
        vz = Math.sin(this.angle * 1.3) * 0.7;
        if (!sees) break;
        this.wait -= dt;
        if (this.wait <= 0) this.setMode('windup');
        break;
      case 'windup': // se hincha de luz antes de disparar
        if (this.modeT > 0.7) {
          if (sees) for (const spread of this.volley ?? [0]) sim.shootMist({ x: this.pos.x, y: this.pos.y + 0.5, z: this.pos.z }, player.pos, 8.5, this.damage, spread);
          this.setMode('dazed');
        }
        break;
      case 'dazed': // apagada: tarda un momento en poder escaparse
        if (this.modeT > 1.3) this.vanish(sim);
        break;
      case 'blink':
        if (this.modeT > 0.35) {
          this.appear(sim, player);
          this.setMode('idle');
          this.wait = 0.9 + Math.random() * 0.9;
        }
        break;
    }
    const height = this.pos.y - this.floor();
    this.fly(vx, Math.max(-4, Math.min(4, (0.6 + Math.sin(this.angle * 2) * 0.15 - height) * 5)), vz, dt);
  }

  vanish(sim) {
    sim.emit({ t: 'pop', x: this.pos.x, y: this.pos.y + 0.5, z: this.pos.z });
    this.setMode('blink');
  }

  // Reaparece a 4-7 m del jugador, sin alejarse de casa ni meterse en nada
  appear(sim, player) {
    const c = player && Math.hypot(player.pos.x - this.home.x, player.pos.z - this.home.z) < 12 ? player.pos : this.home;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 3;
      const at = { x: c.x + Math.cos(a) * r, y: 0, z: c.z + Math.sin(a) * r };
      const ground = terrainHeight(at.x, at.z);
      if (ground < 0.4 || Math.hypot(at.x - this.home.x, at.z - this.home.z) > 14) continue;
      at.y = ground + 0.6;
      const x0 = at.x;
      const z0 = at.z;
      this.phys.pushOut(at, 0.5, 0.9);
      if (Math.hypot(at.x - x0, at.z - z0) > 0.01) continue;
      Object.assign(this.pos, at);
      break;
    }
    sim.emit({ t: 'pop', x: this.pos.x, y: this.pos.y + 0.5, z: this.pos.z });
  }

  hurt(...args) {
    return this.mode !== 'blink' && super.hurt(...args); // mientras no está, no se le puede dar
  }
}

// ---------------- Carpa saltarina ----------------
const SWIM_Y = -0.95;    // a esta altura nada (los pies de quien nada están a -1,05)
const LEAP_TIME = 0.95;  // lo que dura el salto

class Carpa extends Flyer {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 3, damage: 1, radius: 0.45, height: 0.6 });
    this.pos.y = SWIM_Y;
    this.setMode('wander');
    this.angle = Math.random() * 6;
    this.wait = 1.5 + Math.random() * 2;
    this.to = null;
  }

  deep(x, z) { return terrainHeight(x, z) < -1.35; }
  // ¿Se puede caer ahí? Hondo y sin nenúfares ni islote
  clear(x, z) {
    const at = { x, y: SWIM_Y, z };
    this.phys.pushOut(at, this.radius, this.body.height);
    return this.deep(x, z) && Math.hypot(at.x - x, at.z - z) < 0.01;
  }

  // Quien esté sobre el agua (en un nenúfar o nadando), no quien pasee por la orilla
  prey(sim) {
    let best = null;
    let bestD = 13;
    for (const p of sim.players.values()) {
      if (!p.active || terrainHeight(p.pos.x, p.pos.z) > -0.5) continue;
      const d = this.distanceTo(p.pos);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  // Punto de salto: a un lado de la presa, con sitio para caer justo al otro
  plan(p) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3.4 + Math.random() * 1.6;
      const from = { x: p.pos.x + Math.cos(a) * r, z: p.pos.z + Math.sin(a) * r };
      if (this.clear(from.x, from.z) && this.clear(p.pos.x * 2 - from.x, p.pos.z * 2 - from.z)) return from;
    }
    return null;
  }

  update(dt, sim) {
    this.tick(dt);
    const { pos } = this;
    let vx = 0;
    let vz = 0;
    const swim = (to, speed) => {
      const d = this.distanceTo(to);
      if (d < 0.1) return;
      vx = ((to.x - pos.x) / d) * Math.min(speed, d * 4);
      vz = ((to.z - pos.z) / d) * Math.min(speed, d * 4);
      this.turnTowards(this.angleTo(to), dt, 8);
    };
    switch (this.mode) {
      case 'wander': {
        this.angle += dt * 0.5;
        swim({ x: this.home.x + Math.cos(this.angle) * 2.5, z: this.home.z + Math.sin(this.angle) * 2.5 }, 1.8);
        this.wait -= dt;
        const p = this.wait <= 0 && this.prey(sim);
        if (p) {
          this.to = this.plan(p);
          if (this.to) { this.target = p.id; this.setMode('chase'); } else this.wait = 0.5;
        }
        break;
      }
      case 'chase': // va hasta su punto de salto
        swim(this.to, 5.5);
        if (this.distanceTo(this.to) < 0.5) this.setMode('aim');
        else if (this.modeT > 3) { this.setMode('wander'); this.wait = 0.6; }
        break;
      case 'aim': { // burbujas: ¡aviso!
        const p = sim.players.get(this.target);
        if (p) this.turnTowards(this.angleTo(p.pos), dt, 9);
        if (this.modeT < dt * 1.5) sim.emit({ t: 'bubbles', x: pos.x, y: 0, z: pos.z });
        if (this.modeT > 0.75) { this.leap(p, sim); return; }
        break;
      }
      case 'charge': { // en el aire
        const y = pos.y;
        this.body.vy -= GRAVITY * dt;
        pos.x += this.jump.x * dt;
        pos.z += this.jump.z * dt;
        pos.y += this.body.vy * dt;
        this.speed = Math.hypot(this.jump.x, this.jump.z);
        for (const p of sim.players.values()) {
          if (this.hitSet.has(p.id) || !this.hits(p, 0.4)) continue;
          this.hitSet.add(p.id);
          sim.hurtPlayer(p, this.damage, pos.x - this.jump.x, pos.z - this.jump.z);
        }
        if (y > 0 && pos.y <= 0) sim.emit({ t: 'splash', x: pos.x, y: 0, z: pos.z });
        if (pos.y <= SWIM_Y) {
          pos.y = SWIM_Y;
          this.setMode('wander');
          this.wait = 1.8 + Math.random() * 1.4;
        }
        return;
      }
    }
    // nadando: nunca sale de lo hondo
    const before = { x: pos.x, z: pos.z };
    this.fly(vx, (SWIM_Y - pos.y) * 4, vz, dt);
    if (!this.deep(pos.x, pos.z)) {
      Object.assign(pos, before);
      this.kbX = this.kbZ = 0;
      if (this.mode === 'chase') { this.setMode('wander'); this.wait = 0.4; }
    }
  }

  leap(p, sim) {
    // si la presa se ha movido, salta hacia donde está ahora... si puede caer en el agua
    const end = p ? { x: p.pos.x * 2 - this.pos.x, z: p.pos.z * 2 - this.pos.z } : null;
    if (!end || Math.hypot(end.x - this.pos.x, end.z - this.pos.z) > 13 || !this.clear(end.x, end.z)) { this.setMode('wander'); this.wait = 0.5; return; }
    this.jump = { x: (end.x - this.pos.x) / LEAP_TIME, z: (end.z - this.pos.z) / LEAP_TIME };
    this.body.vy = (GRAVITY * LEAP_TIME) / 2;
    this.hitSet = new Set();
    this.setMode('charge');
    sim.emit({ t: 'splash', x: this.pos.x, y: 0, z: this.pos.z });
  }
}

registerEnemy('vilano', Vilano);
registerEnemy('rodapiedra', Rodapiedra);
registerEnemy('candelilla', Candelilla);
registerEnemy('carpa', Carpa);
