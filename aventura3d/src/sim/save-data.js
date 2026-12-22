// Limpieza de partidas guardadas. La usan el navegador (partida en solitario) y el servidor
// (partida de grupo). Nunca nos fiamos de lo guardado: puede ser de una versión antigua del
// mapa o estar estropeado. Se repara lo que se pueda y se descarta lo que no tenga sentido.

import { WORLD } from './world-data.js';
import { PLAYER as P } from './config.js';
import { inDungeon, DUNGEON } from './dungeon-data.js';
import { ENEMY_TYPES } from './enemies.js';
import './boss.js';
import './enemies-island.js';

export const SAVE_VERSION = 2;

// Número entero entre min y max; si no es un número, el valor por defecto
const int = (v, min, max, def) => (Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : def);
// Lista de textos cortos sin repetir
const strings = (v) => (Array.isArray(v) ? [...new Set(v.filter((s) => typeof s === 'string' && s.length < 40))].slice(0, 500) : []);

export function cleanSave(data) {
  // la versión 1 (antes de la cripta) vale: solo le faltan marcas y derrotas
  if (!data || typeof data !== 'object' || ![1, 2].includes(data.version)) return null;
  const { x, z } = data.pos ?? {};
  const okPos = Number.isFinite(x) && Number.isFinite(z)
    && (inDungeon(x) ? x < DUNGEON.minX + 700 && Math.abs(z) < 200 : Math.hypot(x, z) < 700);
  const kills = {};
  if (data.kills && typeof data.kills === 'object') {
    for (const type of ENEMY_TYPES()) kills[type] = int(data.kills[type], 0, 9999, 0);
  }
  const flags = strings(data.flags);
  const hearts = flags.filter((f) => f.startsWith('corazon:')).length;
  return {
    version: SAVE_VERSION,
    pos: okPos ? { x, z } : { ...WORLD.start },
    hp: int(data.hp, 2, P.maxHp + 2 * hearts, P.maxHp),
    coins: int(data.coins, 0, 9999, 0),
    collected: strings(data.collected),
    talked: strings(data.talked),
    flags,
    kills,
    hours: Number.isFinite(data.hours) ? ((data.hours % 24) + 24) % 24 : 9.5,
    region: typeof data.region === 'string' ? data.region.slice(0, 40) : '',
    // partida de grupo: a cuál pertenece (la pone el servidor)
    ...(/^[a-z0-9]{8,32}$/.test(data.group) && { group: data.group }),
    savedAt: Number.isFinite(data.savedAt) ? data.savedAt : Date.now(),
  };
}
