// Cuántas imágenes por segundo se dibujan. Sin límite, la gráfica trabajaría a tope para enseñar un
// menú quieto o una ventana que nadie está mirando.
//   límite del jugador (Opciones) · menús: 60 · otra ventana delante: 30

const IN_MENUS = 60;
const AWAY = 30;

export function createFrameLimit() {
  let next = 0;
  return {
    // ¿Toca dibujar en este refresco de la pantalla?
    ready(now, { chosen, menu, away }) {
      const max = Math.min(chosen || Infinity, menu ? IN_MENUS : Infinity, away ? AWAY : Infinity);
      if (max === Infinity) { next = now; return true; }
      if (now < next - 1) return false; // 1 ms de margen: los refrescos no son exactos
      next = Math.max(next + 1000 / max, now); // sin acumular retraso
      return true;
    },
  };
}
