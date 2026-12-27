// Calidad automática: vigila cuánto tarda cada fotograma y avisa si el ordenador va justo.
// Mira ventanas de 2 segundos y usa la mediana, para que un tirón suelto no cuente.

const WINDOW_MS = 2000;
const SLOW_MS = 24;       // más lento que esto (menos de ~42 fps) es "va justo"
const VERY_SLOW_MS = 40;  // y con esto (menos de 25 fps) se baja del todo, sin probar la calidad media
const LONGEST_MS = 500;   // un parón más largo (la pestaña estaba oculta) cuenta como esto
const FEWEST = 4;         // con menos imágenes no se decide nada
const WARMUP_MS = 4000;   // al principio siempre hay tirones (se están preparando cosas)

export function createAutoQuality(enabled) {
  let active = enabled;
  let elapsed = 0;
  let sum = 0;
  let times = [];
  return {
    stop() { active = false; },
    // Se llama una vez por fotograma. Devuelve cuántos niveles conviene bajar la calidad (0, 1 o 2).
    drop(gap) {
      if (!active) return 0;
      const ms = Math.min(gap, LONGEST_MS);
      elapsed += ms;
      if (elapsed < WARMUP_MS) return 0;
      times.push(ms);
      sum += ms;
      if (sum < WINDOW_MS || times.length < FEWEST) return 0;
      const median = times.sort((a, b) => a - b)[times.length >> 1];
      times = [];
      sum = 0;
      if (median <= SLOW_MS) return 0;
      elapsed = 0; // tras cambiar, vuelve a dejar un margen
      return median > VERY_SLOW_MS ? 2 : 1;
    },
  };
}
