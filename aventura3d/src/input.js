// Teclado y ratón.
//  - isDown(acción): se mantiene pulsada
//  - wasPressed(acción): se acaba de pulsar (cuenta una sola vez por paso de juego)
// La cámara se gira moviendo el ratón capturado (clic en el juego) o arrastrando.

const BINDINGS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'jump',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyJ: 'attack', KeyK: 'attack',
  KeyE: 'interact',
  KeyQ: 'item',
  Enter: 'start', NumpadEnter: 'start',
  KeyN: 'newgame',
};

const MOUSE_SENSITIVITY = 0.0025;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.codes = new Set();
    this.pressed = new Set();
    this.yaw = 0;
    this.pitch = -0.28;
    this.zoom = 6;
    this.dragging = false;
    this.dragDistance = 0;
    this.onFirstInput = null;

    window.addEventListener('keydown', (e) => {
      const action = BINDINGS[e.code];
      if (!action) return;
      e.preventDefault();
      this.onFirstInput?.();
      if (e.repeat) return;
      this.codes.add(e.code);
      this.pressed.add(action);
    });
    window.addEventListener('keyup', (e) => this.codes.delete(e.code));
    window.addEventListener('blur', () => {
      this.codes.clear();
      this.dragging = false;
    });

    // Ratón: clic izquierdo = espadazo (y captura el ratón si el navegador lo permite).
    // Arrastrar con cualquier botón también gira la cámara.
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      this.onFirstInput?.();
      this.dragging = true;
      this.dragDistance = 0;
      if (e.button === 0) {
        if (this.isLocked) this.pressed.add('attack');
        else {
          try {
            canvas.requestPointerLock?.()?.catch?.(() => {});
          } catch { /* sin captura: se puede arrastrar */ }
        }
      }
    });
    window.addEventListener('mouseup', (e) => {
      // un clic corto sin arrastrar también ataca (para cuando no se puede capturar el ratón)
      if (this.dragging && e.button === 0 && !this.isLocked && this.dragDistance < 6) this.pressed.add('attack');
      this.dragging = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked && !this.dragging) return;
      this.dragDistance += Math.abs(e.movementX) + Math.abs(e.movementY);
      this.yaw -= e.movementX * MOUSE_SENSITIVITY;
      this.pitch = Math.max(-1.2, Math.min(0.5, this.pitch - e.movementY * MOUSE_SENSITIVITY));
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.max(2.5, Math.min(14, this.zoom * (1 + Math.sign(e.deltaY) * 0.1)));
    }, { passive: false });
  }

  get isLocked() {
    return document.pointerLockElement === this.canvas;
  }

  isDown(action) {
    for (const code of this.codes) if (BINDINGS[code] === action) return true;
    return false;
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  endStep() {
    this.pressed.clear();
  }
}
