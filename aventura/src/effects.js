// Efectos visuales cortos hechos con partículas: nube al morir un enemigo y destellos al
// recoger objetos o golpear.

import { PALETTE } from './palette.js';

export class Effects {
  constructor() {
    this.particles = [];
  }

  clear() {
    this.particles = [];
  }

  // Nubecilla de humo (enemigo derrotado)
  puff(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const speed = 25 + Math.random() * 25;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.4 + Math.random() * 0.2,
        size: 3,
        color: i % 2 ? PALETTE.w : PALETTE.s,
      });
    }
  }

  // Chispitas (golpe, recoger una moneda o un corazón)
  sparkle(x, y, colorKey = 'y', count = 6) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 40;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 20,
        life: 0.25 + Math.random() * 0.2,
        size: 1,
        color: PALETTE[colorKey],
      });
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  draw(ctx, ox, oy) {
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      const s = p.life < 0.15 ? Math.max(1, p.size - 1) : p.size;
      ctx.fillRect(Math.round(ox + p.x - s / 2), Math.round(oy + p.y - s / 2), s, s);
    }
  }
}
