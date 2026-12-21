// Punto de entrada: prepara los lienzos, crea el juego y lanza el bucle principal.
//
// Dibujamos en un lienzo pequeño (256x208, la resolución "retro") y luego lo copiamos
// ampliado x3 (o el entero que quepa en la ventana) al lienzo visible, sin suavizar.

import { SCREEN_W, SCREEN_H, DT } from './config.js';
import { buildSprites } from './sprites.js';
import { Input } from './input.js';
import { initAudio, sfx } from './audio.js';
import { Game } from './game.js';

buildSprites();

const display = document.getElementById('screen');
const dctx = display.getContext('2d');
const buffer = document.createElement('canvas');
buffer.width = SCREEN_W;
buffer.height = SCREEN_H;
const bctx = buffer.getContext('2d');

let scale = 3;
function resize() {
  // la mayor escala entera que quepa (mínimo 1); x3 en una pantalla normal
  const fit = Math.floor(Math.min((window.innerWidth - 16) / SCREEN_W, (window.innerHeight - 48) / SCREEN_H));
  scale = Math.max(1, Math.min(fit, 4));
  display.width = SCREEN_W * scale;
  display.height = SCREEN_H * scale;
}
resize();
window.addEventListener('resize', resize);

const input = new Input();
input.onFirstInput = initAudio;
const game = new Game(input, sfx);
if (import.meta.env.DEV) window.__game = game; // para depurar desde la consola

// Bucle: la lógica avanza en pasos fijos de 1/60 s; el dibujo, una vez por fotograma
let last = performance.now();
let accumulator = 0;

function frame(now) {
  accumulator += Math.min((now - last) / 1000, 0.25);
  last = now;
  while (accumulator >= DT) {
    game.update(DT);
    accumulator -= DT;
  }

  bctx.imageSmoothingEnabled = false;
  game.render(bctx);

  dctx.imageSmoothingEnabled = false;
  dctx.drawImage(buffer, 0, 0, SCREEN_W * scale, SCREEN_H * scale);
  game.renderText(dctx, scale);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
