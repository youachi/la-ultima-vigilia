// Teclado y ratón. Guarda qué teclas están pulsadas y hacia dónde mira la cámara.
//
// Formas de girar la cámara (todas funcionan a la vez):
//  1) Clic en el juego -> el ratón queda "capturado" (Pointer Lock) y basta con moverlo. Esc lo suelta.
//  2) Si el navegador no permite capturarlo (p. ej. dentro de un iframe), mantener pulsado
//     cualquier botón del ratón y arrastrar.
//  3) Teclas Q / E para girar a izquierda / derecha.
// La rueda del ratón acerca o aleja la cámara.

const MOUSE_SENSITIVITY = 0.0025;
const KEY_TURN_SPEED = 2.2; // rad/s con Q/E

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.yaw = 0;       // giro horizontal (radianes)
    this.pitch = -0.3;  // inclinación vertical (negativo = mirando hacia abajo)
    this.zoom = 5;      // distancia de la cámara al personaje (metros)
    this.dragging = false;

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return; // no capturar si se escribe en un campo
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); // sin scroll
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    // Si la ventana pierde el foco, soltamos todas las teclas (si no, el jugador seguiría andando)
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
    });

    // --- Ratón ---
    canvas.addEventListener('mousedown', (e) => {
      this.dragging = true;
      e.preventDefault();
      if (e.button === 0 && !this.isLocked) {
        // requestPointerLock puede fallar (o no existir): entonces seguimos con "arrastrar"
        try {
          const p = canvas.requestPointerLock?.();
          p?.catch?.(() => {});
        } catch { /* sin pointer lock: no pasa nada */ }
      }
    });
    window.addEventListener('mouseup', () => (this.dragging = false));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // clic derecho sin menú

    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked && !this.dragging) return;
      this.rotate(e.movementX, e.movementY);
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.max(1.5, Math.min(12, this.zoom * (1 + Math.sign(e.deltaY) * 0.1)));
    }, { passive: false });
  }

  get isLocked() {
    return document.pointerLockElement === this.canvas;
  }

  rotate(dx, dy) {
    this.yaw -= dx * MOUSE_SENSITIVITY;
    this.pitch -= dy * MOUSE_SENSITIVITY;
    this.pitch = Math.max(-1.3, Math.min(0.6, this.pitch));
  }

  // Se llama cada fotograma: giro con teclas
  update(dt) {
    if (this.keys.has('KeyQ')) this.yaw += KEY_TURN_SPEED * dt;
    if (this.keys.has('KeyE')) this.yaw -= KEY_TURN_SPEED * dt;
  }

  // "Foto" de los controles en este instante. Es lo que se envía al servidor.
  sample() {
    const k = this.keys;
    return {
      f: k.has('KeyW') || k.has('ArrowUp'),
      b: k.has('KeyS') || k.has('ArrowDown'),
      l: k.has('KeyA') || k.has('ArrowLeft'),
      r: k.has('KeyD') || k.has('ArrowRight'),
      jump: k.has('Space'),
      yaw: this.yaw,
    };
  }
}
