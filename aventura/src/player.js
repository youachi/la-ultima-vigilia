// Tavi: movimiento en 4 direcciones, espada, daño con retroceso y parpadeo de invulnerabilidad.

import { SPR } from './sprites.js';
import { moveBox, isFree } from './map.js';

const SPEED = 84;            // píxeles por segundo
const ATTACK_TIME = 0.26;    // duración total del espadazo
const SWING_TIME = 0.1;      // parte del espadazo en la que la hoja barre el arco
const INVULN_TIME = 1.0;     // segundos invulnerable tras recibir daño
const KNOCKBACK_SPEED = 170;
const KNOCKBACK_TIME = 0.16;
const NUDGE = 6;             // ayuda para doblar esquinas (píxeles)

const DIR_VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_ANGLE = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
const WALK_CYCLE = [1, 0, 2, 0]; // fotogramas: paso A, quieta, paso B, quieta

export class Player {
  constructor(x, y) {
    // Caja de colisión con el mapa: solo los pies (como en los clásicos, la cabeza puede
    // "solaparse" con lo que hay detrás)
    this.box = { ox: 3, oy: 8, w: 10, h: 7 };
    this.maxHp = 6; // en medios corazones: 6 = 3 corazones
    this.respawn(x, y);
  }

  respawn(x, y) {
    this.x = x;
    this.y = y;
    this.dir = 'down';
    this.hp = this.maxHp;
    this.attackT = 0;
    this.invuln = 0;
    this.kbT = 0;
    this.kbX = 0;
    this.kbY = 0;
    this.walkT = 0;
    this.moving = false;
    this.hitThisSwing = new Set(); // enemigos ya golpeados en este espadazo
  }

  get cx() { return this.x + 8; }
  get cy() { return this.y + 10; }
  get attacking() { return this.attackT > 0; }

  // Zona en la que Tavi recibe daño
  get hurtbox() {
    return { x: this.x + 3, y: this.y + 3, w: 10, h: 12 };
  }

  // Zona que golpea la espada (delante de Tavi), solo mientras ataca
  get swordBox() {
    if (!this.attacking) return null;
    const { x, y } = this;
    switch (this.dir) {
      case 'up': return { x: x - 1, y: y - 10, w: 18, h: 16 };
      case 'down': return { x: x - 1, y: y + 12, w: 18, h: 14 };
      case 'left': return { x: x - 11, y: y - 1, w: 16, h: 18 };
      default: return { x: x + 11, y: y - 1, w: 16, h: 18 };
    }
  }

  update(dt, input, screen, sfx) {
    if (this.invuln > 0) this.invuln -= dt;

    // 1) Si nos han golpeado, el retroceso manda
    if (this.kbT > 0) {
      this.kbT -= dt;
      moveBox(this, this.kbX * dt, this.kbY * dt, screen, false);
      this.moving = false;
      return;
    }

    // 2) Mientras se blande la espada no se puede andar
    if (this.attackT > 0) {
      this.attackT -= dt;
      this.moving = false;
      return;
    }

    if (input.wasPressed('attack')) {
      this.attackT = ATTACK_TIME;
      this.hitThisSwing.clear();
      this.moving = false;
      sfx.sword();
      return;
    }

    // 3) Andar
    const dir = input.direction();
    if (!dir) {
      this.moving = false;
      this.walkT = 0;
      return;
    }
    this.dir = dir;
    this.moving = true;
    this.walkT += dt;
    const [vx, vy] = DIR_VEC[dir];
    const step = SPEED * dt;
    const res = moveBox(this, vx * step, vy * step, screen, false);
    if (res.blocked) this.nudgeAroundCorner(vx, vy, step, screen);
  }

  // Si chocamos casi alineados con un hueco, empujamos a Tavi un poco hacia los lados
  // para que entre por él. Sin esto, pasar entre dos árboles sería desesperante.
  nudgeAroundCorner(vx, vy, step, screen) {
    for (let o = 1; o <= NUDGE; o++) {
      for (const s of [-1, 1]) {
        const tx = this.x + (vx === 0 ? s * o : vx);
        const ty = this.y + (vy === 0 ? s * o : vy);
        if (isFree(this, tx, ty, screen, false)) {
          const amount = Math.min(step, o);
          moveBox(this, vx === 0 ? s * amount : 0, vy === 0 ? s * amount : 0, screen, false);
          return;
        }
      }
    }
  }

  // Recibir daño (en medios corazones) desde el punto (fromX, fromY)
  damage(amount, fromX, fromY, sfx) {
    if (this.invuln > 0 || this.hp <= 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = INVULN_TIME;
    this.attackT = 0;
    let dx = this.cx - fromX;
    let dy = this.cy - fromY;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) {
      [dx, dy] = DIR_VEC[this.dir].map((v) => -v);
    } else {
      dx /= len;
      dy /= len;
    }
    this.kbX = dx * KNOCKBACK_SPEED;
    this.kbY = dy * KNOCKBACK_SPEED;
    this.kbT = KNOCKBACK_TIME;
    sfx.hurt();
    return true;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  draw(ctx, ox, oy) {
    const x = Math.round(ox + this.x);
    const y = Math.round(oy + this.y);

    // sombra
    ctx.fillStyle = 'rgba(26, 28, 44, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 15, 5, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // parpadeo de invulnerabilidad: nos saltamos fotogramas alternos
    if (this.invuln > 0 && Math.floor(this.invuln * 20) % 2 === 0) return;

    const frame = this.moving ? WALK_CYCLE[Math.floor(this.walkT * 8) % 4] : 0;
    const sprite = SPR.tavi[this.dir][frame];

    if (this.attacking && this.dir === 'up') this.drawSword(ctx, x, y); // la espada queda detrás
    ctx.drawImage(sprite, x, y);
    if (this.attacking && this.dir !== 'up') this.drawSword(ctx, x, y);
  }

  // La espada barre un cuarto de círculo y luego se queda apuntando al frente
  drawSword(ctx, x, y) {
    const elapsed = ATTACK_TIME - this.attackT;
    const p = Math.min(1, elapsed / SWING_TIME);
    const angle = DIR_ANGLE[this.dir] - (1 - p) * (Math.PI / 2);
    const [vx, vy] = DIR_VEC[this.dir];
    const handX = x + 8 + vx * 3;
    const handY = y + 10 + vy * 3;
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(angle);
    ctx.drawImage(SPR.sword, -8, -12); // la empuñadura (8, 12) queda en la mano
    ctx.restore();
  }
}
