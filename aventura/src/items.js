// Objetos que se recogen al tocarlos: monedas y corazones.
// Los colocados en el mapa tienen un "id" para recordar que ya se cogieron.
// Los que sueltan los enemigos son temporales: parpadean y desaparecen a los 9 segundos.

import { SPR } from './sprites.js';

const TEMP_LIFE = 9;

export class Pickup {
  constructor(kind, x, y, { id = null, temporary = false } = {}) {
    this.kind = kind; // 'coin' o 'heart'
    this.x = x;
    this.y = y;
    this.id = id;
    this.life = temporary ? TEMP_LIFE : Infinity;
    this.t = 0;
    this.hop = temporary ? 0.3 : 0; // los que suelta un enemigo dan un saltito al aparecer
  }

  get box() {
    return { x: this.x + 4, y: this.y + 4, w: 8, h: 8 };
  }

  get expired() {
    return this.life <= 0;
  }

  update(dt) {
    this.t += dt;
    this.life -= dt;
    if (this.hop > 0) this.hop -= dt;
  }

  draw(ctx, ox, oy) {
    // los temporales parpadean cuando les quedan menos de 2 segundos
    if (this.life < 2 && Math.floor(this.t * 12) % 2 === 0) return;
    const x = Math.round(ox + this.x);
    const lift = this.hop > 0 ? Math.sin((this.hop / 0.3) * Math.PI) * 6 : Math.round(Math.sin(this.t * 4));
    const y = Math.round(oy + this.y - lift);
    ctx.fillStyle = 'rgba(26, 28, 44, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x + 8, oy + this.y + 13, 3, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const sprite = this.kind === 'coin' ? SPR.coin[Math.floor(this.t * 5) % 2] : SPR.heart;
    ctx.drawImage(sprite, x, y);
  }
}
