// Guardar y cargar la partida en el navegador (localStorage).
// Se guarda: dónde está Tavi, su vida, sus monedas, qué objetos del mapa ya ha recogido
// y con quién ha hablado. Los enemigos siempre vuelven a aparecer al cargar.
//
// Nunca nos fiamos de lo que haya guardado: puede ser de una versión antigua del mapa o estar
// estropeado. cleanSave() repara lo que se pueda y descarta lo que no tenga sentido.

import { WORLD } from './sim/world-data.js';
import { PLAYER as P } from './sim/config.js';

const KEY = 'tavi-nimbra-partida';
const VERSION = 1;

// Número entero entre min y max; si no es un número, el valor por defecto
const int = (v, min, max, def) => (Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : def);
// Lista de textos cortos sin repetir
const strings = (v) => (Array.isArray(v) ? [...new Set(v.filter((s) => typeof s === 'string' && s.length < 40))].slice(0, 500) : []);

export function cleanSave(data) {
  if (!data || typeof data !== 'object' || data.version !== VERSION) return null;
  const okPos = Number.isFinite(data.pos?.x) && Number.isFinite(data.pos?.z) && Math.hypot(data.pos.x, data.pos.z) < 700;
  return {
    version: VERSION,
    pos: okPos ? { x: data.pos.x, z: data.pos.z } : { ...WORLD.start },
    hp: int(data.hp, 2, P.maxHp, P.maxHp),
    coins: int(data.coins, 0, 9999, 0),
    collected: strings(data.collected),
    talked: strings(data.talked),
    region: typeof data.region === 'string' ? data.region : '',
    savedAt: Number.isFinite(data.savedAt) ? data.savedAt : Date.now(),
  };
}

export function loadSave() {
  try {
    return cleanSave(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return null; // sin localStorage (modo privado estricto) o texto ilegible: empezamos de cero
  }
}

export function writeSave(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, version: VERSION, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function deleteSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nada que borrar
  }
}
