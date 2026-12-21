// Lógica del mapa: qué casilla hay en cada sitio, qué es sólido y cómo moverse chocando.
// No dibuja nada (eso está en tiles.js), así que se puede probar sin navegador.

import { TILE, COLS, ROWS } from './config.js';
import { WORLD } from './world-data.js';

// Propiedades de cada tipo de casilla
export const TILE_INFO = {
  '.': { name: 'hierba', solid: false },
  ',': { name: 'flores', solid: false },
  p: { name: 'camino', solid: false },
  s: { name: 'arena', solid: false },
  T: { name: 'árbol', solid: true },
  R: { name: 'roca', solid: true },
  b: { name: 'arbusto', solid: true },
  W: { name: 'agua', solid: true },
  '#': { name: 'muro', solid: true },
};

// Guardamos en cada pantalla sus coordenadas (sx, sy) para no tener que pasarlas aparte
for (const [key, screen] of Object.entries(WORLD.screens)) {
  const [sx, sy] = key.split(',').map(Number);
  screen.sx = sx;
  screen.sy = sy;
}

export function getScreen(sx, sy) {
  return WORLD.screens[`${sx},${sy}`] ?? null;
}

// Casilla en (tx, ty). Si cae fuera de la pantalla, mira en la pantalla vecina
// (sirve para dibujar bien la orilla del agua en los bordes).
export function tileAtWorld(screen, tx, ty) {
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) return screen.tiles[ty][tx];
  const nsx = screen.sx + Math.floor(tx / COLS);
  const nsy = screen.sy + Math.floor(ty / ROWS);
  const other = getScreen(nsx, nsy);
  const lx = ((tx % COLS) + COLS) % COLS;
  const ly = ((ty % ROWS) + ROWS) % ROWS;
  if (other) return other.tiles[ly][lx];
  // fuera del mundo: repetimos la casilla del borde
  return screen.tiles[Math.min(Math.max(ty, 0), ROWS - 1)][Math.min(Math.max(tx, 0), COLS - 1)];
}

// ¿Es sólida la casilla (tx, ty)?
// Fuera de la pantalla: para los enemigos siempre (no pueden salir); para Tavi solo si
// no hay otra pantalla en esa dirección (así puede cruzar al vecino).
function solidAt(screen, tx, ty, edgeSolid) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) {
    if (edgeSolid) return true;
    const dx = tx < 0 ? -1 : tx >= COLS ? 1 : 0;
    const dy = ty < 0 ? -1 : ty >= ROWS ? 1 : 0;
    return !getScreen(screen.sx + dx, screen.sy + dy);
  }
  return TILE_INFO[screen.tiles[ty][tx]].solid;
}

// ¿Una caja (en píxeles) toca alguna casilla sólida?
export function boxHitsSolid(screen, x, y, w, h, edgeSolid) {
  const x0 = Math.floor(x / TILE);
  const x1 = Math.floor((x + w - 0.001) / TILE);
  const y0 = Math.floor(y / TILE);
  const y1 = Math.floor((y + h - 0.001) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (solidAt(screen, tx, ty, edgeSolid)) return true;
    }
  }
  return false;
}

// ¿Cabe la entidad en (x, y)? Cada entidad tiene una caja de colisión "box"
// relativa a su esquina: { ox, oy, w, h } (normalmente los pies, no el sprite entero).
export function isFree(ent, x, y, screen, edgeSolid) {
  const b = ent.box;
  return !boxHitsSolid(screen, x + b.ox, y + b.oy, b.w, b.h, edgeSolid);
}

// Mueve una entidad chocando con el mapa. Primero en X y luego en Y: así, si chocas
// en diagonal contra una pared, resbalas a lo largo de ella en vez de quedarte pegado.
export function moveBox(ent, dx, dy, screen, edgeSolid) {
  const b = ent.box;
  let blockedX = false;
  let blockedY = false;

  if (dx !== 0) {
    ent.x += dx;
    if (boxHitsSolid(screen, ent.x + b.ox, ent.y + b.oy, b.w, b.h, edgeSolid)) {
      const left = ent.x + b.ox;
      if (dx > 0) {
        const col = Math.floor((left + b.w - 0.001) / TILE);
        ent.x = col * TILE - b.w - b.ox; // pegado al borde izquierdo de la casilla
      } else {
        const col = Math.floor(left / TILE);
        ent.x = (col + 1) * TILE - b.ox; // pegado al borde derecho de la casilla
      }
      blockedX = true;
    }
  }

  if (dy !== 0) {
    ent.y += dy;
    if (boxHitsSolid(screen, ent.x + b.ox, ent.y + b.oy, b.w, b.h, edgeSolid)) {
      const top = ent.y + b.oy;
      if (dy > 0) {
        const row = Math.floor((top + b.h - 0.001) / TILE);
        ent.y = row * TILE - b.h - b.oy;
      } else {
        const row = Math.floor(top / TILE);
        ent.y = (row + 1) * TILE - b.oy;
      }
      blockedY = true;
    }
  }

  return { blockedX, blockedY, blocked: blockedX || blockedY };
}

// Solapamiento de dos rectángulos {x, y, w, h}
export function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
