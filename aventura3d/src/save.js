// Lo que el juego recuerda en este navegador:
//  - la partida en solitario (localStorage)
//  - la partida de grupo, firmada por el servidor (localStorage): cualquiera del grupo puede
//    volver a abrirla otro día. Sin la firma, el servidor no la acepta.
//  - el sitio en la partida en línea actual (sessionStorage): sirve para volver tras recargar.
//
// Los datos se limpian siempre al leerlos: ver sim/save-data.js.

import { cleanSave, SAVE_VERSION } from './sim/save-data.js';

const SOLO = 'tavi-nimbra-partida';
const GROUP = 'tavi-nimbra-grupo';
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

// Partida de grupo: { data, sig }. Devuelve también "info", ya legible, para el menú.
export function loadGroupSave() {
  const s = read('localStorage', GROUP);
  if (typeof s?.data !== 'string' || typeof s.sig !== 'string') return null;
  try {
    const info = cleanSave(JSON.parse(s.data));
    return info ? { data: s.data, sig: s.sig, info } : null;
  } catch {
    return null;
  }
}
export const writeGroupSave = ({ data, sig }) => write('localStorage', GROUP, { data, sig });

export function loadSeat() {
  const s = read('sessionStorage', SEAT);
  return typeof s?.code === 'string' && typeof s.token === 'string' ? { code: s.code, token: s.token } : null;
}
export const writeSeat = (seat) => write('sessionStorage', SEAT, seat && { code: seat.code, token: seat.token });
