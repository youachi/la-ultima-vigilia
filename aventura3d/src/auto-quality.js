// Calidad automática: vigila cuánto tarda cada fotograma y avisa si el ordenador va justo.
// Mira ventanas de 2 segundos y usa la mediana, para que un tirón suelto no cuente.

const WINDOW_MS = 2000;
const SLOW_MS = 24;       // más lento que esto (menos de ~42 fps) es "va justo"
const WARMUP_MS = 4000;   // al principio siempre hay tirones (se están preparando cosas)

export function createAutoQuality(enabled) {
  let active = enabled;
  let elapsed = 0;
  let sum = 0;
  let times = [];
  return {
    stop() { active = false; },
    // Se llama una vez por fotograma. Devuelve true si conviene bajar la calidad.
    tooSlow(ms) {
      if (!active) return false;
      if (ms > 500) return false; // la pestaña estaba oculta: no cuenta
      elapsed += ms;
      if (elapsed < WARMUP_MS) return false;
      times.push(ms);
      sum += ms;
      if (sum < WINDOW_MS) return false;
      const median = times.sort((a, b) => a - b)[times.length >> 1];
      times = [];
      sum = 0;
      if (median <= SLOW_MS) return false;
      elapsed = 0; // tras cambiar, vuelve a dejar un margen
      return true;
    },
  };
}
