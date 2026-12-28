// Limpieza de partidas guardadas. La usan el navegador (partida en solitario) y el servidor
// (partida de grupo). Nunca nos fiamos de lo guardado: puede ser de una versión antigua del
// mapa o estar estropeado. Se repara lo que se pueda y se descarta lo que no tenga sentido.

import { MAX_MEAT } from './bag.js';
import { GAME } from './wildlife-data.js';
import { WORLD } from './world-data.js';
import { PLAYER as P, MAX_NAMES } from './config.js';
import { inDungeon, DUNGEON } from './dungeon-data.js';
import { campfire, isLit } from './campfires.js';
import { ENEMY_TYPES } from './enemies.js';
import './boss.js';
import './boss-sira.js';
import './enemies-island.js';
import './enemies-dark.js';
import { EXTRA } from './vigil.js';
import { MEMORY_IDS, SLOWEST } from './memory.js';
import { cleanName, MAX_PLAYERS } from '../net/protocol.js';

export const SAVE_VERSION = 2;

// Los lugares se guardan por su nombre. Si cambias uno en world-data.js, apunta aquí el antiguo: así
// quien ya lo visitó no pierde ese progreso.
const RENAMED = {
  'Templo de los Vientos': 'Santuario de las Campanas',
  'Meseta de los Vientos': 'Meseta Yerma',
  'Torre del Sur': 'Torre de los Caídos',
  'Círculo de Piedras': 'Círculo de los Juramentos',
  'Lago Espejo': 'Lago Hondo',
  'Laguna Azul': 'Laguna Fría',
  'Lago del Ciervo': 'Lago de los Ahogados',
  'Pradera de Nimbra': 'Campos de Halmar',
  'Pico Brumoso': 'Pico Velado',
  'Riscos del Este': 'Riscos Quebrados',
  'Bosque Antiguo': 'Bosque Viejo',
  'Cordillera Albina': 'Cordillera Blanca',
  'Colinas Doradas': 'Colinas Pardas',
  'Guarida del Tragaluz': 'Cámara del Extinto',
  'Aldea de Nimbra': 'Aldea de Halmar',
  'Llanuras de Nimbra': 'Llanuras de Halmar',
  'Costa de Nimbra': 'Costa de Halmar',
  'Río Sereno': 'Río Arlan',
};
const renamed = (place) => RENAMED[place] ?? place;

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
    for (const type of [...ENEMY_TYPES(), ...GAME]) kills[type] = int(data.kills[type], 0, 9999, 0);
  }
  const flags = [...new Set(strings(data.flags).map((f) => (f.startsWith('visto:') ? `visto:${renamed(f.slice(6))}` : f)))];
  const best = Object.fromEntries(MEMORY_IDS.map((id) => [id, int(data.best?.[id], 0, SLOWEST, 0)]).filter(([, t]) => t > 0));
  const party = Object.fromEntries(Object.keys(best).map((id) => [id, int(data.party?.[id], 0, MAX_PLAYERS, 0)]).filter(([, n]) => n > 0)); // las marcas antiguas no lo dicen
  const names = [...new Set(strings(data.names).filter((n) => n.trim()).map(cleanName))].slice(0, MAX_NAMES);
  const fire = campfire(data.fire); // solo vale una que esté encendida
  const hearts = flags.filter((f) => f.startsWith('corazon:')).length;
  return {
    version: SAVE_VERSION,
    pos: okPos ? { x, z } : { ...WORLD.start },
    hp: int(data.hp, 2, P.maxHp + 2 * hearts, P.maxHp),
    coins: int(data.coins, 0, 9999, 0),
    ...(int(data.meat, 0, MAX_MEAT, 0) > 0 && { meat: int(data.meat, 0, MAX_MEAT, 0) }),
    collected: strings(data.collected),
    talked: strings(data.talked),
    flags,
    kills,
    hours: Number.isFinite(data.hours) ? ((data.hours % 24) + 24) % 24 : 9.5,
    ...(int(data.candles, 0, EXTRA, 0) > 0 && { candles: int(data.candles, 0, EXTRA, 0) }),
    ...(names.length > 0 && { names }),
    ...(Object.keys(best).length > 0 && { best }),
    ...(Object.keys(party).length > 0 && { party }),
    fire: fire && isLit(fire, new Set(flags)) ? fire.id : 'aldea',
    region: typeof data.region === 'string' ? renamed(data.region.slice(0, 40)) : '',
    // partida de grupo: a cuál pertenece (la pone el servidor)
    ...(/^[a-z0-9]{8,32}$/.test(data.group) && { group: data.group }),
    savedAt: Number.isFinite(data.savedAt) ? data.savedAt : Date.now(),
  };
}
