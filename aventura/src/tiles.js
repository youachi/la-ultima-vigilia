// Dibujo de las casillas del mapa. La hierba, la arena, el camino, el agua y los muros
// se pintan píxel a píxel con código; los árboles, rocas y arbustos usan sprites.
// Cada casilla distinta se dibuja una vez y se guarda en caché.

import { PALETTE } from './palette.js';
import { SPR } from './sprites.js';
import { TILE, COLS, ROWS } from './config.js';
import { tileAtWorld } from './map.js';

const cache = new Map();

// Números pseudoaleatorios con semilla: la misma variante siempre sale igual
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function newTile() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE;
  const ctx = canvas.getContext('2d');
  const px = (x, y, c) => {
    ctx.fillStyle = PALETTE[c];
    ctx.fillRect(x, y, 1, 1);
  };
  const fill = (c) => {
    ctx.fillStyle = PALETTE[c];
    ctx.fillRect(0, 0, TILE, TILE);
  };
  return { canvas, ctx, px, fill };
}

function paintGrass(t, variant) {
  t.fill('g');
  const r = rng(variant + 1);
  // matitas: un píxel claro encima de uno oscuro
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(r() * 15);
    const y = Math.floor(r() * 14) + 1;
    t.px(x, y, 'l');
    t.px(x + 1, y + 1, 't');
  }
  for (let i = 0; i < 3; i++) t.px(Math.floor(r() * 16), Math.floor(r() * 16), 't');
}

function paintFlowers(t, variant) {
  paintGrass(t, variant);
  const r = rng(variant + 50);
  for (let i = 0; i < 2; i++) {
    const x = 2 + Math.floor(r() * 11);
    const y = 2 + Math.floor(r() * 11);
    const petal = i === 0 ? 'w' : 'r';
    t.px(x, y, 'y');
    t.px(x - 1, y, petal); t.px(x + 1, y, petal);
    t.px(x, y - 1, petal); t.px(x, y + 1, petal);
  }
}

function paintPath(t, variant) {
  t.fill('z');
  const r = rng(variant + 100);
  for (let i = 0; i < 10; i++) t.px(Math.floor(r() * 16), Math.floor(r() * 16), 'Z');
  for (let i = 0; i < 4; i++) t.px(Math.floor(r() * 16), Math.floor(r() * 16), 'y');
}

function paintSand(t, variant) {
  t.fill('y');
  const r = rng(variant + 200);
  for (let i = 0; i < 8; i++) t.px(Math.floor(r() * 16), Math.floor(r() * 16), 'z');
  for (let i = 0; i < 2; i++) t.px(Math.floor(r() * 16), Math.floor(r() * 16), 'w');
}

// mask: lados que dan a tierra (1 = arriba, 2 = derecha, 4 = abajo, 8 = izquierda)
function paintWater(t, mask, frame) {
  t.fill('b');
  // olas: rayitas claras que se desplazan entre los dos fotogramas
  const waves = [[2, 3], [9, 7], [4, 12]];
  for (const [wx, wy] of waves) {
    const x = (wx + frame * 2) % 14;
    t.px(x, wy, 'c'); t.px(x + 1, wy, 'c'); t.px(x + 2, wy - 1, 'c');
  }
  // orilla: espuma + agua clara junto a la tierra
  for (let i = 0; i < TILE; i++) {
    if (mask & 1) { t.px(i, 0, 'a'); t.px(i, 1, 'c'); }
    if (mask & 4) { t.px(i, 15, 'a'); t.px(i, 14, 'c'); }
    if (mask & 8) { t.px(0, i, 'a'); t.px(1, i, 'c'); }
    if (mask & 2) { t.px(15, i, 'a'); t.px(14, i, 'c'); }
  }
  // la espuma "late" un poco entre fotogramas
  if (frame && mask) {
    for (let i = 1; i < TILE; i += 4) {
      if (mask & 1) t.px(i, 2, 'c');
      if (mask & 4) t.px(i, 13, 'c');
      if (mask & 8) t.px(2, i, 'c');
      if (mask & 2) t.px(13, i, 'c');
    }
  }
}

// Muro de piedra: dos hileras de bloques, la de abajo desplazada
function paintWall(t, variant) {
  t.fill('d');
  const r = rng(variant + 300);
  const block = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (x < 0 || x > 15) continue;
        let c = 'm';
        if (y === y0) c = 's';                           // borde de arriba iluminado
        else if (y === y0 + h - 1 || x === x0 + w - 1) c = 'd'; // sombra abajo/derecha
        t.px(x, y, c);
      }
    }
    t.px(x0 + 2 + Math.floor(r() * 3), y0 + 3, 'd'); // grietita
  };
  block(0, 0, 8, 8); block(8, 0, 8, 8);
  block(-4, 8, 8, 8); block(4, 8, 8, 8); block(12, 8, 8, 8);
}

function makeTile(ch, variant, mask, frame) {
  const t = newTile();
  switch (ch) {
    case ',': paintFlowers(t, variant); break;
    case 'p': paintPath(t, variant); break;
    case 's': paintSand(t, variant); break;
    case 'W': paintWater(t, mask, frame); break;
    case '#': paintWall(t, variant); break;
    case 'T': paintGrass(t, variant); t.ctx.drawImage(SPR.tree, 0, 0); break;
    case 'R': paintGrass(t, variant); t.ctx.drawImage(SPR.rock, 0, 0); break;
    case 'b': paintGrass(t, variant); t.ctx.drawImage(SPR.bush, 0, 0); break;
    default: paintGrass(t, variant);
  }
  return t.canvas;
}

function getTile(ch, variant, mask, frame) {
  const key = `${ch}|${variant}|${mask}|${frame}`;
  let c = cache.get(key);
  if (!c) {
    c = makeTile(ch, variant, mask, frame);
    cache.set(key, c);
  }
  return c;
}

// Dibuja una pantalla completa con su esquina superior izquierda en (ox, oy)
export function drawScreen(ctx, screen, ox, oy, time) {
  const frame = Math.floor(time * 1.5) % 2;
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const ch = screen.tiles[ty][tx];
      const variant = (tx * 7 + ty * 13 + screen.sx * 3 + screen.sy * 5) & 3;
      let mask = 0;
      if (ch === 'W') {
        if (tileAtWorld(screen, tx, ty - 1) !== 'W') mask |= 1;
        if (tileAtWorld(screen, tx + 1, ty) !== 'W') mask |= 2;
        if (tileAtWorld(screen, tx, ty + 1) !== 'W') mask |= 4;
        if (tileAtWorld(screen, tx - 1, ty) !== 'W') mask |= 8;
      }
      ctx.drawImage(getTile(ch, variant, mask, ch === 'W' ? frame : 0), ox + tx * TILE, oy + ty * TILE);
    }
  }
}
