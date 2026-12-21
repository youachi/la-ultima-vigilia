// Teclado. Traduce teclas a "acciones" (up, attack...) y distingue entre:
//  - isDown(acción): se mantiene pulsada ahora mismo
//  - wasPressed(acción): se acaba de pulsar (solo cuenta una vez)
// Para moverse en 4 direcciones manda la ÚLTIMA dirección pulsada, como en los clásicos.

const BINDINGS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'attack', KeyJ: 'attack',
  KeyE: 'interact',
  KeyQ: 'item',
  Enter: 'start', NumpadEnter: 'start',
};
const DIRECTIONS = ['up', 'down', 'left', 'right'];

export class Input {
  constructor() {
    this.codes = new Set();     // teclas físicas pulsadas
    this.pressed = new Set();   // acciones recién pulsadas (se vacía tras cada paso de juego)
    this.dirOrder = [];         // direcciones pulsadas, la más reciente primero
    this.onFirstInput = null;   // para activar el audio (el navegador lo exige tras una tecla)

    window.addEventListener('keydown', (e) => {
      const action = BINDINGS[e.code];
      if (!action) return;
      e.preventDefault(); // que las flechas y el espacio no muevan la página
      this.onFirstInput?.();
      if (e.repeat) return;
      this.codes.add(e.code);
      this.pressed.add(action);
      if (DIRECTIONS.includes(action)) {
        this.dirOrder = [action, ...this.dirOrder.filter((d) => d !== action)];
      }
    });

    window.addEventListener('keyup', (e) => {
      const action = BINDINGS[e.code];
      if (!action) return;
      this.codes.delete(e.code);
      if (!this.isDown(action)) this.dirOrder = this.dirOrder.filter((d) => d !== action);
    });

    // Si la ventana pierde el foco, soltamos todo (si no, Tavi seguiría andando sola)
    window.addEventListener('blur', () => {
      this.codes.clear();
      this.dirOrder = [];
    });
  }

  isDown(action) {
    for (const code of this.codes) if (BINDINGS[code] === action) return true;
    return false;
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  // Dirección activa (la última pulsada que sigue apretada) o null
  direction() {
    return this.dirOrder[0] ?? null;
  }

  // Se llama al final de cada paso de lógica
  endStep() {
    this.pressed.clear();
  }
}
