// Estado del juego y reglas: qué pantalla se ve, quién golpea a quién, recoger objetos,
// cambiar de pantalla y morir.
//
// El juego es una pequeña "máquina de estados":
//   title -> play <-> slide (deslizando a otra pantalla)
//              play -> dying -> gameover -> play

import { TILE, VIEW_W, VIEW_H, HUD_H, SCREEN_W, SCREEN_H, SLIDE_TIME } from './config.js';
import { PALETTE } from './palette.js';
import { WORLD } from './world-data.js';
import { getScreen, overlap } from './map.js';
import { drawScreen } from './tiles.js';
import { Player } from './player.js';
import { createEnemy } from './enemies.js';
import { Pickup } from './items.js';
import { Effects } from './effects.js';
import * as ui from './ui.js';

const SPIN = ['down', 'left', 'up', 'right'];
const DROP_COIN = 0.35;  // probabilidad de que un enemigo suelte una moneda
const DROP_HEART = 0.15; // ... o un corazón

const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class Game {
  constructor(input, sfx) {
    this.input = input;
    this.sfx = sfx;
    this.time = 0;
    this.state = 'title';
    this.stateT = 0;
    this.coins = 0;
    this.collected = new Set(); // ids de los objetos del mapa ya recogidos
    this.player = new Player(0, 0);
    this.effects = new Effects();
    this.respawn();
  }

  get screen() {
    return getScreen(this.sx, this.sy);
  }

  setState(state) {
    this.state = state;
    this.stateT = 0;
  }

  // Vuelve al principio: pantalla inicial y vida llena (las monedas se conservan)
  respawn() {
    const st = WORLD.start;
    this.sx = st.sx;
    this.sy = st.sy;
    this.player.respawn(st.x * TILE, st.y * TILE);
    this.slide = null;
    this.loadScreenContents();
  }

  // Coloca los enemigos y objetos de la pantalla actual
  loadScreenContents() {
    const sc = this.screen;
    this.enemies = sc.enemies.map(([type, tx, ty]) => createEnemy(type, tx * TILE, ty * TILE));
    this.pickups = sc.items
      .map(([kind, tx, ty], i) => new Pickup(kind, tx * TILE, ty * TILE, { id: `${sc.sx},${sc.sy}:${i}` }))
      .filter((p) => !this.collected.has(p.id));
    this.effects.clear();
    this.banner = { text: sc.name, t: 2.5 };
  }

  // ---------------- Lógica ----------------

  update(dt) {
    this.time += dt;
    this.stateT += dt;
    const { input } = this;

    switch (this.state) {
      case 'title':
        if (input.wasPressed('start')) {
          this.sfx.start();
          this.banner = { text: this.screen.name, t: 2.5 };
          this.setState('play');
        }
        break;
      case 'play':
        this.updatePlay(dt);
        break;
      case 'slide':
        this.updateSlide(dt);
        break;
      case 'dying':
        this.updateDying(dt);
        break;
      case 'gameover':
        if (input.wasPressed('start')) {
          this.respawn();
          this.sfx.start();
          this.setState('play');
        }
        break;
    }
    input.endStep();
  }

  updatePlay(dt) {
    const p = this.player;
    const screen = this.screen;
    p.update(dt, this.input, screen, this.sfx);

    // ¿Ha salido Tavi por un borde? -> deslizamos a la pantalla vecina
    if (p.x + 8 > VIEW_W) return this.startSlide(1, 0);
    if (p.x + 8 < 0) return this.startSlide(-1, 0);
    if (p.y + 10 > VIEW_H) return this.startSlide(0, 1);
    if (p.y + 10 < 0) return this.startSlide(0, -1);

    for (const e of this.enemies) e.update(dt, screen, p);

    // Espadazos: cada enemigo solo puede recibir un golpe por espadazo
    const sword = p.swordBox;
    if (sword) {
      for (const e of this.enemies) {
        if (e.dead || p.hitThisSwing.has(e) || !overlap(sword, e.hitbox)) continue;
        p.hitThisSwing.add(e);
        if (e.hurt(1, p.cx, p.cy)) {
          this.sfx.hit();
          this.effects.sparkle(e.cx, e.cy, 'w', 5);
          if (e.dead) this.killEnemy(e);
        }
      }
    }

    // Tocar a un enemigo hace daño
    for (const e of this.enemies) {
      if (!e.dead && overlap(p.hurtbox, e.hitbox)) p.damage(e.damage, e.cx, e.cy, this.sfx);
    }
    this.enemies = this.enemies.filter((e) => !e.dead);

    // Recoger objetos
    for (const item of this.pickups) {
      item.update(dt);
      if (item.hop > 0 || !overlap(p.hurtbox, item.box)) continue;
      if (item.kind === 'coin') {
        this.coins++;
        this.sfx.coin();
        this.effects.sparkle(item.x + 8, item.y + 8, 'y');
      } else {
        p.heal(2);
        this.sfx.heart();
        this.effects.sparkle(item.x + 8, item.y + 8, 'r');
      }
      if (item.id) this.collected.add(item.id);
      item.life = 0;
    }
    this.pickups = this.pickups.filter((item) => !item.expired);

    this.effects.update(dt);
    if (this.banner) this.banner.t -= dt;

    if (p.hp <= 0) {
      this.sfx.death();
      this.setState('dying');
    }
  }

  killEnemy(e) {
    this.effects.puff(e.cx, e.cy);
    this.sfx.enemyDie();
    const r = Math.random();
    const kind = r < DROP_COIN ? 'coin' : r < DROP_COIN + DROP_HEART ? 'heart' : null;
    if (kind) this.pickups.push(new Pickup(kind, e.x, e.y, { temporary: true }));
  }

  // Empieza el deslizamiento hacia la pantalla (sx + dx, sy + dy)
  startSlide(dx, dy) {
    const p = this.player;
    const old = { screen: this.screen, enemies: this.enemies, pickups: this.pickups };
    this.sx += dx;
    this.sy += dy;

    // Pasamos la posición de Tavi a coordenadas de la pantalla nueva y elegimos dónde acaba:
    // un poco dentro del borde por el que entra.
    let fromX = p.x, fromY = p.y, toX = p.x, toY = p.y;
    if (dx === 1) { fromX = p.x - VIEW_W; toX = 2; }
    if (dx === -1) { fromX = p.x + VIEW_W; toX = VIEW_W - 18; }
    if (dy === 1) { fromY = p.y - VIEW_H; toY = -2; }
    if (dy === -1) { fromY = p.y + VIEW_H; toY = VIEW_H - 16; }

    this.slide = { dx, dy, t: 0, eased: 0, old, fromX, fromY, toX, toY };
    this.enemies = [];
    this.pickups = [];
    this.effects.clear();
    p.attackT = 0;
    p.kbT = 0;
    this.setState('slide');
  }

  updateSlide(dt) {
    const s = this.slide;
    const p = this.player;
    s.t = Math.min(1, s.t + dt / SLIDE_TIME);
    s.eased = easeInOut(s.t);
    p.x = lerp(s.fromX, s.toX, s.eased);
    p.y = lerp(s.fromY, s.toY, s.eased);
    p.moving = true;
    p.walkT += dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (s.t >= 1) {
      this.slide = null;
      p.moving = false;
      this.loadScreenContents();
      this.setState('play');
    }
  }

  updateDying(dt) {
    const p = this.player;
    p.invuln = 0;
    p.moving = false;
    if (this.stateT < 1.2) p.dir = SPIN[Math.floor(this.stateT * 12) % 4]; // Tavi gira y cae
    this.effects.update(dt);
    if (this.stateT > 2) this.setState('gameover');
  }

  // ---------------- Dibujo ----------------

  // Pasada 1: todo lo de pixel art en el lienzo pequeño
  render(ctx) {
    ctx.fillStyle = PALETTE.k;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    if (this.state === 'title') {
      ui.drawTitle(ctx, this);
      return;
    }

    // El mundo solo se ve dentro de su recuadro (debajo del HUD)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HUD_H, VIEW_W, VIEW_H);
    ctx.clip();

    if (this.slide) {
      const s = this.slide;
      const nx = Math.round(s.dx * (1 - s.eased) * VIEW_W);
      const ny = Math.round(s.dy * (1 - s.eased) * VIEW_H);
      const ox = nx - s.dx * VIEW_W;
      const oy = ny - s.dy * VIEW_H;
      drawScreen(ctx, s.old.screen, ox, HUD_H + oy, this.time);
      this.drawEntities(ctx, ox, HUD_H + oy, s.old.enemies, s.old.pickups, false);
      drawScreen(ctx, this.screen, nx, HUD_H + ny, this.time);
      this.player.draw(ctx, nx, HUD_H + ny);
    } else {
      drawScreen(ctx, this.screen, 0, HUD_H, this.time);
      this.drawEntities(ctx, 0, HUD_H, this.enemies, this.pickups, true);
      this.effects.draw(ctx, 0, HUD_H);
    }

    if (this.state === 'dying') {
      ctx.fillStyle = `rgba(177, 62, 83, ${Math.min(0.5, this.stateT * 0.4)})`;
      ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H);
    }
    ctx.restore();

    ui.drawHud(ctx, this);
    if (this.state === 'gameover') ui.drawGameOver(ctx);
  }

  // Objetos debajo; enemigos y Tavi ordenados por altura (el de más abajo se dibuja delante)
  drawEntities(ctx, ox, oy, enemies, pickups, withPlayer) {
    for (const item of pickups) item.draw(ctx, ox, oy);
    const actors = withPlayer ? [...enemies, this.player] : [...enemies];
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.draw(ctx, ox, oy);
  }

  // Pasada 2: textos sobre el lienzo ampliado
  renderText(ctx, S) {
    if (this.state === 'title') {
      ui.drawTitleText(ctx, S, this);
      return;
    }
    ui.drawHudText(ctx, S, this);
    if (this.state === 'play') ui.drawBanner(ctx, S, this.banner);
    if (this.state === 'gameover') ui.drawGameOverText(ctx, S, this);
  }
}
