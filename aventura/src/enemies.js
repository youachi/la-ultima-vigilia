// Enemigos. Todos comparten la base Enemy (vida, retroceso, destello al recibir un golpe)
// y cada tipo decide cómo se mueve en think().

import { SPR } from './sprites.js';
import { moveBox } from './map.js';

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const HIT_FLASH = 0.3;       // segundos de destello/invulnerabilidad tras un golpe
const KNOCKBACK_SPEED = 220;
const KNOCKBACK_TIME = 0.14;

class Enemy {
  constructor(x, y, { hp, damage }) {
    this.x = x;
    this.y = y;
    this.box = { ox: 2, oy: 4, w: 12, h: 11 }; // colisión con el mapa
    this.hp = hp;
    this.damage = damage;        // daño al tocar a Tavi (en medios corazones)
    this.dx = 0;                 // dirección actual (-1, 0 o 1 en cada eje)
    this.dy = 0;
    this.speed = 0;
    this.thinkT = Math.random(); // cuándo vuelve a decidir qué hacer
    this.anim = Math.random() * 10;
    this.flash = 0;
    this.kbT = 0;
    this.kbX = 0;
    this.kbY = 0;
    this.dead = false;
  }

  get cx() { return this.x + 8; }
  get cy() { return this.y + 10; }

  // Zona que hace daño al tocar y que recibe los espadazos
  get hitbox() {
    return { x: this.x + 2, y: this.y + 4, w: 12, h: 11 };
  }

  // Devuelve true si el golpe ha contado
  hurt(amount, fromX, fromY) {
    if (this.flash > 0 || this.dead) return false;
    this.hp -= amount;
    this.flash = HIT_FLASH;
    // Retroceso alejándose de quien golpea, solo en el eje principal (más "clásico")
    const dx = this.cx - fromX;
    const dy = this.cy - fromY;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.kbX = Math.sign(dx) * KNOCKBACK_SPEED;
      this.kbY = 0;
    } else {
      this.kbX = 0;
      this.kbY = (Math.sign(dy) || 1) * KNOCKBACK_SPEED;
    }
    this.kbT = KNOCKBACK_TIME;
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  update(dt, screen, player) {
    this.anim += dt;
    if (this.flash > 0) this.flash -= dt;

    if (this.kbT > 0) {
      this.kbT -= dt;
      moveBox(this, this.kbX * dt, this.kbY * dt, screen, true);
      return;
    }

    this.thinkT -= dt;
    this.think(dt, player);
    const res = moveBox(this, this.dx * this.speed * dt, this.dy * this.speed * dt, screen, true);
    if (res.blocked) this.onBlocked();
  }

  // Elige una dirección al azar (o quedarse quieto) durante un rato
  wander(speed) {
    if (this.thinkT > 0) return;
    this.thinkT = 0.6 + Math.random() * 1.2;
    if (Math.random() < 0.2) {
      this.dx = this.dy = 0;
    } else {
      [this.dx, this.dy] = DIRS[Math.floor(Math.random() * 4)];
    }
    this.speed = speed;
  }

  onBlocked() {
    this.thinkT = 0; // contra una pared: decidir otra cosa ya
  }

  draw(ctx, ox, oy) {
    const x = Math.round(ox + this.x);
    const y = Math.round(oy + this.y);
    ctx.fillStyle = 'rgba(26, 28, 44, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 15, 6, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    const frame = Math.floor(this.anim * this.animSpeed) % 2;
    const flashing = this.flash > 0 && Math.floor(this.flash * 30) % 2 === 0;
    ctx.drawImage((flashing ? this.flashSprites : this.sprites)[frame], x, y);
  }
}

// Babosa de niebla: lenta, deambula sin rumbo. 2 golpes. Quita medio corazón.
class Slime extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 2, damage: 1 });
    this.animSpeed = 3;
  }
  get sprites() { return SPR.slime; }
  get flashSprites() { return SPR.slimeFlash; }

  think() {
    this.wander(26);
  }
}

// Cangrejo pinzarroja: si te ve cerca, te persigue en línea recta. 3 golpes. Quita un corazón.
class Crab extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 3, damage: 2 });
    this.animSpeed = 6;
    this.axisLock = 0; // tras chocar, mantiene el otro eje un rato para rodear el obstáculo
  }
  get sprites() { return SPR.crab; }
  get flashSprites() { return SPR.crabFlash; }

  think(dt, player) {
    const ddx = player.cx - this.cx;
    const ddy = player.cy - this.cy;
    const dist = Math.hypot(ddx, ddy);
    if (player.hp <= 0 || dist > 88) {
      this.wander(20);
      return;
    }
    // Persecución en 4 direcciones: avanza por el eje en el que está más lejos
    this.speed = 46;
    if (this.axisLock > 0) {
      this.axisLock -= dt;
      return;
    }
    if (Math.abs(ddx) > Math.abs(ddy)) {
      this.dx = Math.sign(ddx); this.dy = 0;
    } else {
      this.dx = 0; this.dy = Math.sign(ddy);
    }
  }

  onBlocked() {
    // Si se atasca, prueba por el otro eje durante medio segundo
    if (this.dx !== 0) {
      this.dx = 0;
      this.dy = Math.random() < 0.5 ? -1 : 1;
    } else {
      this.dy = 0;
      this.dx = Math.random() < 0.5 ? -1 : 1;
    }
    this.axisLock = 0.5;
    this.thinkT = 0;
  }
}

const TYPES = { slime: Slime, crab: Crab };

export function createEnemy(type, x, y) {
  const Type = TYPES[type];
  if (!Type) throw new Error(`Tipo de enemigo desconocido: ${type}`);
  return new Type(x, y);
}
