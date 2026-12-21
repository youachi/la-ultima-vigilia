// Teclado, ratón y mando.
//  - isDown(acción): se mantiene pulsada
//  - wasPressed(acción): se acaba de pulsar (cuenta una sola vez por paso de juego)
//  - wasReleased(acción): se acaba de soltar
//  - move(): dirección de andar { x, z } (con el stick puede ser a medias)
// La cámara se gira moviendo el ratón capturado (clic en el juego), arrastrando o con el stick
// derecho. Las teclas se pueden cambiar (ver settings.js).

import { settings, onSettings, keysFor, ACTIONS } from './settings.js';

const MOUSE_SENSITIVITY = 0.0025;
const STICK_SPEED = 3.2;  // giro de la cámara con el stick (radianes por segundo)
const DEAD_ZONE = 0.18;

// Mando estándar: botón -> acción
const PAD = {
  0: 'jump', 1: 'roll', 2: 'attack', 3: 'interact', 4: 'item', 5: 'use', 6: 'lock', 7: 'sprint', 8: 'map', 9: 'menu', 10: 'sprint', 11: 'lock',
  12: 'menuUp', 13: 'menuDown', 14: 'menuLeft', 15: 'menuRight',
};
const MOUSE = { 0: 'attack', 1: 'lock', 2: 'use' };

// ¿La tecla es para el control elegido (escribir, mover un deslizador...)? Esc solo lo es al escribir
const isTyping = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')
  && !(e.code === 'Escape' && /^(range|checkbox)$/.test(e.target.type));

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.codes = new Set();     // teclas pulsadas
    this.buttons = new Set();   // acciones pulsadas con el ratón
    this.pad = new Set();       // acciones pulsadas con el mando
    this.stick = { x: 0, z: 0 };
    this.pressed = new Set();
    this.released = new Set();
    this.yaw = 0;
    this.pitch = -0.28;
    this.zoom = 6;
    this.dragging = false;
    this.dragDistance = 0;
    this.onFirstInput = null;
    this.usingPad = false;
    this.enabled = true;        // false mientras se elige una tecla nueva
    this.onUnlock = null;       // el navegador ha soltado el ratón (tecla Esc)
    let wasLocked = false;
    document.addEventListener('pointerlockchange', () => {
      // la captura tarda un poco: si mientras tanto se ha abierto un menú, se suelta
      if (this.isLocked && !this.wantLock) { this.free(); return; }
      if (wasLocked && !this.isLocked && !this.freeing) this.onUnlock?.();
      wasLocked = this.isLocked;
      this.freeing = false;
    });
    onSettings(() => {
      this.bindings = {};
      for (const a of Object.keys(ACTIONS)) for (const code of keysFor(a)) this.bindings[code] = a;
    });

    window.addEventListener('keydown', (e) => {
      const action = this.bindings[e.code];
      if (!action || !this.enabled || isTyping(e) || e.ctrlKey || e.metaKey) return;
      // en los menús, Intro y Espacio pulsan el botón elegido y Tab salta de uno a otro
      const onButton = e.target?.tagName === 'BUTTON';
      if (onButton && ['Enter', 'NumpadEnter', 'Space', 'Tab'].includes(e.code)) return;
      e.preventDefault();
      this.usingPad = false;
      this.onFirstInput?.();
      if (e.repeat) return;
      this.codes.add(e.code);
      this.pressed.add(action);
    });
    window.addEventListener('keyup', (e) => {
      if (this.codes.delete(e.code) && this.bindings[e.code]) this.released.add(this.bindings[e.code]);
    });
    window.addEventListener('blur', () => this.releaseAll());

    // Ratón: izquierdo = espada, derecho = objeto, central = fijar. El primer clic captura el
    // ratón. Si el navegador no deja capturarlo, arrastrar gira la cámara y un clic corto ataca.
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      document.activeElement?.blur?.();
      this.usingPad = false;
      this.onFirstInput?.();
      this.dragging = true;
      this.dragDistance = 0;
      const action = MOUSE[e.button];
      if (this.isLocked || e.button !== 0) {
        if (action) {
          this.buttons.add(action);
          this.pressed.add(action);
        }
      } else this.capture();
    });
    window.addEventListener('mouseup', (e) => {
      const action = MOUSE[e.button];
      if (this.buttons.delete(action)) this.released.add(action);
      else if (this.dragging && e.button === 0 && !this.isLocked && this.dragDistance < 6) this.pressed.add('attack');
      this.dragging = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked && !this.dragging) return;
      this.dragDistance += Math.abs(e.movementX) + Math.abs(e.movementY);
      const k = MOUSE_SENSITIVITY * settings.sensitivity;
      this.look(-e.movementX * k, -e.movementY * k);
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.max(2.5, Math.min(14, this.zoom * (1 + Math.sign(e.deltaY) * 0.1)));
    }, { passive: false });
  }

  capture() {
    this.wantLock = true;
    try {
      this.canvas.requestPointerLock?.()?.catch?.(() => {});
    } catch { /* sin captura: se puede arrastrar */ }
  }

  free() {
    this.wantLock = false;
    if (!this.isLocked) return;
    this.freeing = true;
    document.exitPointerLock?.();
  }
  get isLocked() { return document.pointerLockElement === this.canvas; }

  look(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = Math.max(-1.2, Math.min(0.75, this.pitch + (settings.invertY ? -dPitch : dPitch)));
  }

  releaseAll() {
    this.codes.clear();
    this.buttons.clear();
    this.dragging = false;
  }

  // Lee el mando (hay que preguntarle en cada paso; no avisa solo)
  pollPad(dt) {
    const gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected && g.mapping === 'standard');
    if (!gp) {
      this.pad.clear();
      this.stick.x = this.stick.z = 0;
      return;
    }
    const axis = (i) => {
      const v = gp.axes[i] ?? 0;
      return Math.abs(v) < DEAD_ZONE ? 0 : (v - Math.sign(v) * DEAD_ZONE) / (1 - DEAD_ZONE);
    };
    this.stick.x = axis(0);
    this.stick.z = axis(1);
    const rx = axis(2);
    const ry = axis(3);
    if (rx || ry) this.look(-rx * Math.abs(rx) * STICK_SPEED * settings.sensitivity * dt, -ry * Math.abs(ry) * STICK_SPEED * 0.6 * settings.sensitivity * dt);
    const now = new Set();
    gp.buttons.forEach((b, i) => { if (PAD[i] && (b.pressed || b.value > 0.4)) now.add(PAD[i]); });
    for (const a of now) {
      if (this.pad.has(a)) continue;
      this.pressed.add(a);
      if (a === 'jump') this.pressed.add('padAccept'); // A también acepta en los menús
      this.onFirstInput?.();
    }
    for (const a of this.pad) if (!now.has(a)) this.released.add(a);
    if (now.size || rx || ry || this.stick.x || this.stick.z) this.usingPad = true;
    this.pad = now;
  }

  isDown(action) {
    if (this.pad.has(action) || this.buttons.has(action)) return true;
    for (const code of this.codes) if (this.bindings[code] === action) return true;
    return false;
  }

  move() {
    let x = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
    let z = (this.isDown('back') ? 1 : 0) - (this.isDown('forward') ? 1 : 0);
    if (!x && !z) ({ x, z } = this.stick);
    const len = Math.hypot(x, z);
    return len > 1 ? { x: x / len, z: z / len } : { x, z };
  }

  wasPressed(action) { return this.pressed.has(action); }
  wasReleased(action) { return this.released.has(action); }

  endStep() {
    this.pressed.clear();
    this.released.clear();
  }
}
