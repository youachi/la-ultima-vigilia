// Guardar y cargar la partida en el navegador (localStorage).
// Se guarda: dónde está Tavi, su vida, sus monedas, qué objetos del mapa ya ha recogido
// y con quién ha hablado. Los enemigos siempre vuelven a aparecer al cargar.

const KEY = 'tavi-nimbra-partida';
const VERSION = 1;

export function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data && data.version === VERSION) return data;
  } catch {
    // sin localStorage (modo privado estricto) o datos corruptos: empezamos de cero
  }
  return null;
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
