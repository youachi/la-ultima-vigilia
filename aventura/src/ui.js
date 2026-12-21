// Interfaz: HUD (corazones y monedas), cartel con el nombre de la zona, pantalla de título
// y pantalla de "has caído".
//
// Se dibuja en dos pasadas:
//  1) Lo gráfico (barra, corazones, iconos) en el lienzo pequeño de 256x208, con el pixel art.
//  2) El texto en el lienzo grande ya ampliado, para que las letras se lean nítidas.

import { SPR } from './sprites.js';
import { PALETTE } from './palette.js';
import { SCREEN_W, SCREEN_H, HUD_H } from './config.js';
import { WORLD } from './world-data.js';
import { getScreen } from './map.js';
import { drawScreen } from './tiles.js';

// Texto en el lienzo grande. x, y, size van en píxeles "retro" y se multiplican por la escala S.
export function text(ctx, S, str, x, y, { color = PALETTE.w, align = 'left', size = 8 } = {}) {
  ctx.font = `bold ${size * S}px 'Courier New', monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.k; // sombra
  ctx.fillText(str, x * S + S, y * S + S);
  ctx.fillStyle = color;
  ctx.fillText(str, x * S, y * S);
}

// ---------- HUD ----------
export function drawHud(ctx, game) {
  ctx.fillStyle = PALETTE.k;
  ctx.fillRect(0, 0, SCREEN_W, HUD_H);
  ctx.fillStyle = PALETTE.d;
  ctx.fillRect(0, HUD_H - 2, SCREEN_W, 2);

  // Corazones: cada uno vale 2 puntos de vida (lleno, medio o vacío)
  const p = game.player;
  const hearts = p.maxHp / 2;
  for (let i = 0; i < hearts; i++) {
    const v = p.hp - i * 2;
    const sprite = v >= 2 ? SPR.heartFull : v === 1 ? SPR.heartHalf : SPR.heartEmpty;
    ctx.drawImage(sprite, 10 + i * 9, 17);
  }

  // Icono de moneda (el dibujo ocupa las filas 4-11 de su sprite de 16x16)
  ctx.drawImage(SPR.coin[0], 194, 6);
}

export function drawHudText(ctx, S, game) {
  text(ctx, S, 'VIDA', 10, 5, { color: PALETTE.r, size: 8 });
  text(ctx, S, String(game.coins).padStart(3, '0'), 212, 12, { size: 9 });
  text(ctx, S, 'MONEDAS', 186, 2, { color: PALETTE.y, size: 6 });
}

// Cartel con el nombre de la zona al entrar en una pantalla
export function drawBanner(ctx, S, banner) {
  if (!banner || banner.t <= 0) return;
  const alpha = Math.min(1, banner.t);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(26, 28, 44, 0.75)';
  const w = banner.text.length * 6 + 16;
  ctx.fillRect((SCREEN_W / 2 - w / 2) * S, (HUD_H + 6) * S, w * S, 14 * S);
  text(ctx, S, banner.text, SCREEN_W / 2, HUD_H + 9, { align: 'center', size: 9, color: PALETTE.y });
  ctx.globalAlpha = 1;
}

// ---------- Título ----------
export function drawTitle(ctx, game) {
  // de fondo, la pradera inicial oscurecida
  drawScreen(ctx, getScreen(WORLD.start.sx, WORLD.start.sy), 0, HUD_H, game.time);
  ctx.fillStyle = 'rgba(26, 28, 44, 0.72)';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const frame = [1, 0, 2, 0][Math.floor(game.time * 6) % 4];
  ctx.drawImage(SPR.tavi.down[frame], SCREEN_W / 2 - 8, 120);
}

export function drawTitleText(ctx, S, game) {
  text(ctx, S, 'TAVI', SCREEN_W / 2, 26, { align: 'center', size: 28, color: PALETTE.y });
  text(ctx, S, 'y los Faros de Nimbra', SCREEN_W / 2, 58, { align: 'center', size: 10, color: PALETTE.a });
  text(ctx, S, 'La niebla se ha tragado los faros', SCREEN_W / 2, 80, { align: 'center', size: 7, color: PALETTE.s });
  text(ctx, S, 'de las islas. Alguien tiene que ir a ver.', SCREEN_W / 2, 90, { align: 'center', size: 7, color: PALETTE.s });
  if (Math.floor(game.time * 2) % 2 === 0) {
    text(ctx, S, 'Pulsa ENTER para empezar', SCREEN_W / 2, 150, { align: 'center', size: 8 });
  }
  text(ctx, S, 'WASD/flechas: moverse   Espacio: espada', SCREEN_W / 2, 184, { align: 'center', size: 6, color: PALETTE.s });
}

// ---------- Has caído ----------
export function drawGameOver(ctx) {
  ctx.fillStyle = 'rgba(26, 28, 44, 0.8)';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
}

export function drawGameOverText(ctx, S, game) {
  text(ctx, S, 'Tavi ha caído...', SCREEN_W / 2, 80, { align: 'center', size: 12, color: PALETTE.r });
  text(ctx, S, `Monedas: ${game.coins}`, SCREEN_W / 2, 104, { align: 'center', size: 8, color: PALETTE.y });
  if (Math.floor(game.time * 2) % 2 === 0) {
    text(ctx, S, 'Pulsa ENTER para volver a intentarlo', SCREEN_W / 2, 130, { align: 'center', size: 8 });
  }
}
