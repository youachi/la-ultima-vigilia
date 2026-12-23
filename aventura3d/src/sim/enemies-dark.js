// Los enemigos que rondan los lugares perdidos de la isla, sin dibujo (ver views/enemy-view-dark.js):
//  - lobo     Lobo de ceniza. Va en manada: te rodean y salta uno cada vez. Al caer del salto
//             queda un momento vendido.
//  - ahogado  Marinero que volvió del mar. Lento, pero sus zarpazos llegan lejos. Cuando cae hay que
//             rematarlo en el suelo: si no, se levanta.
//  - losero   Lleva una losa por escudo. De frente no se le hace nada: rodéalo, o esquiva su golpe
//             y aprovecha mientras la desclava. Una bomba le rompe la guardia.
// Y las cinco criaturas fuertes, una por zona (nombres, sitios y premios en elites-data.js).

import { Enemy, registerEnemy } from './enemies.js';
import { Rodapiedra, Candelilla } from './enemies-island.js';
import { shortestAngle } from './player.js';

const sameHeight = (e, p, h = 1.5) => Math.abs(p.pos.y - e.pos.y) < h;

// Lo que comparten los tres: pasear cerca de casa, perseguir y volver
class Walker extends Enemy {
  constructor(phys, x, z, stats) {
    super(phys, x, z, stats);
    this.sight = stats.sight ?? 13;
    this.leash = stats.leash ?? 26;
    this.stroll = 0;
    this.strollDir = null;
    this.cooldown = 0;
  }

  get fromHome() { return this.distanceTo(this.home); }
  sees(player, dist) { return !!player && dist < this.sight && this.fromHome < this.leash && sameHeight(this, player, 5); }

  wander(dt) {
    this.stroll -= dt;
    if (this.stroll <= 0) {
      this.stroll = 1.5 + Math.random() * 2.5;
      this.strollDir = this.fromHome > 5 ? this.angleTo(this.home) : Math.random() < 0.45 ? null : Math.random() * Math.PI * 2;
    }
    if (this.strollDir === null) return 0;
    this.turnTowards(this.strollDir, dt, 3);
    return this.fromHome > 9 ? 2.4 : 1;
  }

  walk(speed, dt) {
    if (this.stun > 0) speed = 0;
    const stuck = this.move(-Math.sin(this.facing) * speed, -Math.cos(this.facing) * speed, dt);
    if (stuck && this.mode === 'wander') this.stroll = 0;
    return stuck;
  }

  // Golpea a quien esté delante y al alcance
  strike(sim, reach, ahead = 0.35) {
    for (const p of sim.players.values()) {
      const d = this.distanceTo(p.pos);
      const front = (-(p.pos.x - this.pos.x) * Math.sin(this.facing) - (p.pos.z - this.pos.z) * Math.cos(this.facing)) / (d || 1);
      if (d < reach && front > ahead && sameHeight(this, p)) sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
    }
  }
}

// ---------------- Lobo de ceniza ----------------
class Lobo extends Walker {
  constructor(phys, x, z, stats) {
    super(phys, x, z, { hp: 3, damage: 1, radius: 0.5, height: 0.9, sight: 16, leash: 32, ...stats });
    this.side = Math.random() < 0.5 ? -1 : 1;
    this.wait = 0.8 + Math.random() * 1.6;
    this.jump = { speed: 11.5, time: 0.55 };
  }

  // Solo salta uno de la manada cada vez
  packBusy(sim) {
    return sim.enemies.some((e) => e !== this && !e.dead && e instanceof Lobo && (e.mode === 'aim' || e.mode === 'charge') && this.distanceTo(e.pos) < 14);
  }

  update(dt, sim) {
    this.tick(dt);
    const { player, dist } = sim.nearestTarget(this.pos);
    let speed = 0;
    switch (this.mode) {
      case 'wander':
        speed = this.wander(dt);
        if (this.sees(player, dist)) { this.setMode('chase'); sim.emit({ t: 'growl', kind: 'lobo', x: this.pos.x, y: this.pos.y, z: this.pos.z }); }
        break;
      case 'chase': { // corre en círculo a tu alrededor, buscando hueco
        if (!this.sees(player, dist * 0.7)) { this.setMode('wander'); break; }
        this.wait -= dt;
        if (dist > 7.5) { speed = 7; this.turnTowards(this.angleTo(player.pos), dt, 8); break; }
        const drift = dist < 4 ? 2.1 : dist > 5.5 ? 0.9 : 1.5; // más abierto si está demasiado cerca
        this.turnTowards(this.angleTo(player.pos) + this.side * drift, dt, 9);
        speed = 4.6;
        if (Math.random() < dt * 0.35) this.side *= -1;
        if (this.wait <= 0 && dist < 6.5 && !this.packBusy(sim)) this.setMode('aim');
        break;
      }
      case 'aim': // se agacha y enseña los dientes: va a saltar
        if (player) this.turnTowards(this.angleTo(player.pos), dt, 12);
        if (this.modeT > 0.55) {
          this.setMode('charge');
          this.hitSet = new Set();
          this.body.vy = 4.6;
          this.body.onGround = false;
        }
        break;
      case 'charge':
        speed = this.jump.speed;
        for (const p of sim.players.values()) {
          if (this.hitSet.has(p.id) || this.distanceTo(p.pos) > this.radius + 0.5 || !sameHeight(this, p)) continue;
          this.hitSet.add(p.id);
          sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
        }
        if (this.modeT > this.jump.time) this.setMode('dazed');
        break;
      case 'dazed': // resbala al caer
        if (this.modeT > 0.9) { this.setMode('chase'); this.wait = 1.4 + Math.random() * 1.6; }
        break;
    }
    if (this.walk(speed, dt) && this.mode === 'chase') this.side *= -1;
  }

  hurt(...args) {
    const ok = super.hurt(...args);
    if (ok && this.mode !== 'charge') { this.setMode('dazed'); this.modeT = 0.45; }
    return ok;
  }
}

// ---------------- Ahogado ----------------
class Ahogado extends Walker {
  constructor(phys, x, z, stats) {
    super(phys, x, z, { hp: 4, damage: 2, radius: 0.45, height: 1.75, sight: 11, leash: 22, ...stats });
    this.lives = 1;       // veces que se levanta
    this.pace = 1.9;
    this.reach = 2.6;
  }

  get radius() { return this.mode === 'fallen' ? 0.7 : this.body.radius; }

  hurt(amount, x, z, kind) {
    if (this.mode === 'fallen') { // en el suelo, cualquier golpe lo remata
      if (this.dead || this.flash > 0 || this.modeT < 0.25) return false;
      this.flash = 0.3;
      this.dead = true;
      return true;
    }
    const ok = super.hurt(amount, x, z, kind);
    if (ok && this.dead && this.lives > 0) {
      this.lives--;
      this.dead = false;
      this.hp = 1;
      this.setMode('fallen');
    }
    return ok;
  }

  update(dt, sim) {
    this.tick(dt);
    if (this.cooldown > 0) this.cooldown -= dt;
    const { player, dist } = sim.nearestTarget(this.pos);
    let speed = 0;
    switch (this.mode) {
      case 'wander':
        speed = this.wander(dt) * 0.7;
        if (this.sees(player, dist)) { this.setMode('chase'); sim.emit({ t: 'growl', kind: 'ahogado', x: this.pos.x, y: this.pos.y, z: this.pos.z }); }
        break;
      case 'chase':
        if (!this.sees(player, dist * 0.6)) { this.setMode('wander'); break; }
        this.turnTowards(this.angleTo(player.pos), dt, 5);
        speed = dist > 1.3 ? this.pace : 0;
        if (dist < this.reach - 0.3 && this.cooldown <= 0) this.setMode('windup');
        break;
      case 'windup': // echa el brazo atrás despacio
        if (player && this.modeT < 0.5) this.turnTowards(this.angleTo(player.pos), dt, 6);
        if (this.modeT > 0.75) { this.setMode('pinch'); this.strike(sim, this.reach); }
        break;
      case 'pinch':
        speed = this.modeT < 0.15 ? 4 : 0; // se echa encima con el golpe
        if (this.modeT > 0.6) { this.setMode('chase'); this.cooldown = 0.9; }
        break;
      case 'fallen': // caído: se levanta si nadie lo remata
        if (this.modeT > 4) {
          this.hp = Math.max(1, Math.ceil(this.maxHp / 2));
          this.setMode('chase');
          this.cooldown = 1;
          sim.emit({ t: 'growl', kind: 'ahogado', x: this.pos.x, y: this.pos.y, z: this.pos.z });
        }
        break;
    }
    this.walk(speed, dt);
  }
}

// ---------------- Losero ----------------
const GUARD_ARC = 1.15; // a cada lado de donde mira, la losa lo tapa (radianes)

class Losero extends Walker {
  constructor(phys, x, z, stats) {
    super(phys, x, z, { hp: 5, damage: 2, radius: 0.6, height: 1.5, sight: 11, leash: 20, ...stats });
    this.wave = 0;        // alcance de la onda del golpe por todo el suelo (0 = solo pega delante)
    this.stuckTime = 1.7; // lo que tarda en desclavar la losa
  }

  get armored() { return true; }

  hurt(amount, x, z, kind) {
    if (this.dead || this.flash > 0) return false;
    if (this.mode !== 'dazed') {
      if (kind === 'bomb') this.setMode('dazed');
      else if (Math.abs(shortestAngle(this.facing, this.angleTo({ x, z }))) < GUARD_ARC) return false;
    }
    const ok = super.hurt(amount, x, z, kind);
    this.kbX *= 0.25; // pesa mucho
    this.kbZ *= 0.25;
    if (ok && this.mode === 'wander') this.setMode('chase');
    return ok;
  }

  update(dt, sim) {
    this.tick(dt);
    if (this.cooldown > 0) this.cooldown -= dt;
    const { player, dist } = sim.nearestTarget(this.pos);
    let speed = 0;
    switch (this.mode) {
      case 'wander':
        speed = this.wander(dt) * 0.8;
        if (this.sees(player, dist)) this.setMode('chase');
        break;
      case 'chase': // gira despacio: hay tiempo de rodearlo
        if (!this.sees(player, dist * 0.6)) { this.setMode('wander'); break; }
        this.turnTowards(this.angleTo(player.pos), dt, 1.9);
        speed = dist > 1.6 ? 2.3 : 0;
        if (dist < 2.3 && this.cooldown <= 0) this.setMode('windup');
        break;
      case 'windup': // levanta la losa por encima de la cabeza
        if (player && this.modeT < 0.35) this.turnTowards(this.angleTo(player.pos), dt, 4);
        if (this.modeT > 0.8) {
          this.setMode('slam');
          const r = this.wave || 1.6;
          const f = this.wave ? 0 : 1.2; // sin onda, el golpe cae delante
          const at = { x: this.pos.x - Math.sin(this.facing) * f, z: this.pos.z - Math.cos(this.facing) * f };
          sim.emit({ t: 'slam', x: at.x, y: this.pos.y, z: at.z, r });
          for (const p of sim.players.values()) {
            // la onda va por el suelo: saltando se pasa por encima
            if (Math.hypot(p.pos.x - at.x, p.pos.z - at.z) < r && p.pos.y < this.pos.y + 0.5 && p.pos.y > this.pos.y - 1.5) sim.hurtPlayer(p, this.damage, this.pos.x, this.pos.z);
          }
        }
        break;
      case 'slam':
        if (this.modeT > 0.2) this.setMode('dazed');
        break;
      case 'dazed': // la losa se ha clavado en el suelo: ¡ahora!
        if (this.modeT > this.stuckTime) { this.setMode('chase'); this.cooldown = 0.9; }
        break;
    }
    this.walk(speed, dt);
  }
}

// ---------------- Las cinco criaturas fuertes ----------------

const grow = (e, { hp, damage, radius, height }) => {
  e.hp = e.maxHp = hp;
  e.damage = damage;
  e.body.radius = radius;
  e.body.height = height;
};

// La Loba Cenicienta: salta más lejos y, a media vida, aúlla y llegan dos lobos
class Loba extends Lobo {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 16, damage: 2, radius: 0.85, height: 1.5, sight: 18, leash: 34 });
    this.jump = { speed: 13, time: 0.62 };
    this.howled = false;
  }

  update(dt, sim) {
    if (!this.howled && this.hp <= this.maxHp / 2 && (this.mode === 'chase' || this.mode === 'dazed')) {
      this.howled = true;
      this.setMode('roar');
      sim.emit({ t: 'howl', x: this.pos.x, y: this.pos.y, z: this.pos.z });
      for (const s of [-1, 1]) {
        const a = this.facing + s * 1.6;
        const e = sim.addEnemy('lobo', this.pos.x - Math.sin(a) * 4, this.pos.z - Math.cos(a) * 4);
        e.guest = true; // se va cuando no queda nadie cerca
        sim.emit({ t: 'puff', x: e.pos.x, y: e.pos.y, z: e.pos.z });
      }
    }
    if (this.mode === 'roar') {
      this.tick(dt);
      this.walk(0, dt);
      if (this.modeT > 1.3) this.setMode('chase');
      return;
    }
    super.update(dt, sim);
  }
}

// El Enlosador: su golpe levanta una onda por todo el suelo. Se salta
class Enlosador extends Losero {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 16, damage: 2, radius: 1, height: 2.5, sight: 14, leash: 24 });
    this.wave = 5;
    this.stuckTime = 2.1;
  }
}

// El capitán de la Perpetua: se levanta dos veces, y cada vez camina más deprisa
class Capitan extends Ahogado {
  constructor(phys, x, z) {
    super(phys, x, z, { hp: 12, damage: 2, radius: 0.65, height: 2.5, sight: 14, leash: 24 });
    this.lives = 2;
    this.reach = 3.4;
  }

  hurt(...args) {
    const before = this.lives;
    const ok = super.hurt(...args);
    if (this.lives < before) this.pace += 0.9;
    return ok;
  }
}

// El Yunque: rueda más deprisa y, malherido, embiste dos veces seguidas antes de marearse
class Yunque extends Rodapiedra {
  constructor(phys, x, z) {
    super(phys, x, z);
    grow(this, { hp: 14, damage: 2, radius: 1.1, height: 1.8 });
    this.rush = 12.5;
    this.twice = true;
  }
}

// La Luz Verde: tres bolas de niebla en abanico
class LuzVerde extends Candelilla {
  constructor(phys, x, z) {
    super(phys, x, z);
    grow(this, { hp: 12, damage: 1, radius: 0.8, height: 1.6 });
    this.volley = [-0.24, 0, 0.24];
  }
}

for (const [type, Class] of Object.entries({
  lobo: Lobo, ahogado: Ahogado, losero: Losero, loba: Loba, enlosador: Enlosador, capitan: Capitan, yunque: Yunque, luzverde: LuzVerde,
})) registerEnemy(type, Class);
