// Lo que el juego recuerda en este navegador:
//  - la partida en solitario (localStorage)
//  - las partidas de grupo, firmadas por el servidor (localStorage): cualquiera del grupo puede
//    volver a abrirlas otro día. Sin la firma, el servidor no las acepta.
//  - lo que cada uno tenía señalado en el mapa, por partida (localStorage)
//  - el sitio en la partida en línea actual (sessionStorage): sirve para volver tras recargar.
//
// Los datos se limpian siempre al leerlos: ver sim/save-data.js.

import { cleanSave, SAVE_VERSION } from './sim/save-data.js';

const SOLO = 'tavi-nimbra-partida';
const OWNER = 'tavi-nimbra-pestana';
const GROUPS = 'tavi-nimbra-grupos';
const OLD_GROUP = 'tavi-nimbra-grupo'; // antes solo se guardaba una
const QUALITY = 'tavi-calidad';
const MAX_GROUPS = 6;
const MARKS = 'tavi-nimbra-marcas';
const MAX_MARKS = 12;
const SEAT = 'tavi-nimbra-asiento';

// El navegador puede tener el almacenamiento apagado (modo privado estricto): el juego sigue
const read = (store, key) => {
  try { return JSON.parse(globalThis[store].getItem(key)); } catch { return null; }
};
const write = (store, key, value) => {
  try {
    if (value === null) globalThis[store].removeItem(key);
    else globalThis[store].setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export const loadSave = () => cleanSave(read('localStorage', SOLO));
export const writeSave = (state) => write('localStorage', SOLO, { ...state, version: SAVE_VERSION, savedAt: Date.now() });

// Si el juego está abierto en dos pestañas, guarda solo la última que ha empezado a jugar: así
// una pestaña olvidada no puede machacar lo conseguido en la otra.
const thisTab = `${Date.now()}-${Math.random()}`;
export const takeSolo = () => write('localStorage', OWNER, thisTab);
export const ownsSolo = () => [null, thisTab].includes(read('localStorage', OWNER));

// ---------------- Partidas de grupo ----------------
// Cada una es { data, sig }: el texto y la firma del servidor. "info" es lo mismo ya legible.

function openGroup(s) {
  if (typeof s?.data !== 'string' || typeof s.sig !== 'string') return null;
  try {
    const info = cleanSave(JSON.parse(s.data));
    return info && { data: s.data, sig: s.sig, info };
  } catch {
    return null;
  }
}

// La más reciente, primero
export function loadGroupSaves() {
  const list = read('localStorage', GROUPS);
  return [...(Array.isArray(list) ? list : []), read('localStorage', OLD_GROUP)]
    .map(openGroup).filter(Boolean).sort((a, b) => b.info.savedAt - a.info.savedAt);
}

const marks = (info) => [...info.flags, ...info.talked, ...info.collected];

// Guarda una partida de grupo sin perder nunca otra: solo sustituye a una copia más antigua de
// ella misma. Devuelve true (guardada), false (el navegador no deja) o null (aún no hay nada
// conseguido que guardar).
export function writeGroupSave({ data, sig }) {
  const fresh = openGroup({ data, sig });
  if (!fresh) return false;
  const { info } = fresh;
  if (!info.coins && !info.talked.length && !info.collected.length && info.flags.every((f) => f.startsWith('visto:'))) return null;
  const now = new Set(marks(info));
  const others = loadGroupSaves().filter((g) => {
    const same = !g.info.group || g.info.group === info.group;
    return !(same && marks(g.info).every((k) => now.has(k)));
  });
  // si no caben más, se va la menos avanzada
  others.sort((a, b) => marks(b.info).length - marks(a.info).length);
  const list = [fresh, ...others.slice(0, MAX_GROUPS - 1)].map((g) => ({ data: g.data, sig: g.sig }));
  const ok = write('localStorage', GROUPS, list);
  if (ok) write('localStorage', OLD_GROUP, null);
  return ok;
}

// ---------------- Lo señalado en el mapa ----------------
// game: 'solo' o el nombre de la partida de grupo. mark: { quest }, { x, z } o null. No va dentro de la
// partida guardada: la de grupo la firma el servidor y es igual para todos; la marca es de cada uno.
const markList = () => {
  const list = read('localStorage', MARKS);
  return Array.isArray(list) ? list.filter(Array.isArray) : [];
};
export const loadMark = (game) => markList().find(([g]) => g === game)?.[1] ?? null;
export function writeMark(game, mark) {
  const others = markList().filter(([g]) => g !== game);
  write('localStorage', MARKS, mark ? [[game, mark], ...others].slice(0, MAX_MARKS) : others);
}

// ---------------- Calidad gráfica elegida ----------------
export function loadQuality() {
  try { return localStorage.getItem(QUALITY); } catch { return null; }
}
export function writeQuality(q) {
  try { localStorage.setItem(QUALITY, q); } catch { /* vale hasta cerrar la página */ }
}

export function loadSeat() {
  const s = read('sessionStorage', SEAT);
  return typeof s?.code === 'string' && typeof s.token === 'string' ? { code: s.code, token: s.token } : null;
}
export const writeSeat = (seat) => write('sessionStorage', SEAT, seat && { code: seat.code, token: seat.token });
