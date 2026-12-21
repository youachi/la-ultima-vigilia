// Convierte el pixel art de sprite-data.js en imágenes (canvas) que se pueden dibujar rápido.
// Se hace una sola vez al arrancar: buildSprites() rellena el objeto SPR.

import { PALETTE } from './palette.js';
import * as D from './sprite-data.js';

export const SPR = {};

// Filas de letras -> canvas
export function paint(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      ctx.fillStyle = PALETTE[ch];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

// Imagen en espejo horizontal (para mirar a la izquierda)
function flipH(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

// Silueta blanca del sprite: se usa para el "destello" cuando un enemigo recibe un golpe
function whiteSilhouette(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in'; // pinta solo donde ya hay píxeles
  ctx.fillStyle = PALETTE.w;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// Cambia unas letras por otras en las columnas indicadas (para los corazones medio/vacío)
function recolor(rows, from, to, fromCol = 0) {
  return rows.map((row) =>
    [...row].map((ch, x) => (x >= fromCol && from.includes(ch) ? to : ch)).join(''));
}

export function buildSprites() {
  const tavi = (top, legs) => [paint([...top, ...legs.stand]), paint([...top, ...legs.walkA]), paint([...top, ...legs.walkB])];
  SPR.tavi = {
    down: tavi(D.TAVI_DOWN, D.LEGS_FRONT),
    up: tavi(D.TAVI_UP, D.LEGS_FRONT),
    right: tavi(D.TAVI_SIDE, D.LEGS_SIDE),
  };
  SPR.tavi.left = SPR.tavi.right.map(flipH);

  SPR.sword = paint(D.SWORD);

  SPR.slime = D.SLIME.map(paint);
  SPR.crab = D.CRAB.map(paint);
  SPR.slimeFlash = SPR.slime.map(whiteSilhouette);
  SPR.crabFlash = SPR.crab.map(whiteSilhouette);

  SPR.heart = paint(D.HEART);
  SPR.coin = D.COIN.map(paint);

  SPR.heartFull = paint(D.HEART_SMALL);
  SPR.heartHalf = paint(recolor(D.HEART_SMALL, 'rw', 'd', 4)); // mitad derecha vacía
  SPR.heartEmpty = paint(recolor(D.HEART_SMALL, 'rw', 'd'));

  SPR.tree = paint(D.TREE);
  SPR.rock = paint(D.ROCK);
  SPR.bush = paint(D.BUSH);
}
