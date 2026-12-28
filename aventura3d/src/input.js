// Teclado, ratón y mando.
//  - isDown(acción): se mantiene pulsada
//  - wasPressed(acción): se acaba de pulsar (cuenta una sola vez por paso de juego)
//  - wasReleased(acción): se acaba de soltar
//  - move(): dirección de andar { x, z } (con el stick puede ser a medias)
// La cámara se gira moviendo el ratón capturado (clic en el juego), arrastrando o con el stick
// derecho. Las teclas se pueden cambiar (ver settings.js).

import { settings, onSettings, keysFor, ACTIONS } from './settings.js';
import { PAD, PLAYING, padKind, setPadKind } from './pad.js';

const MOUSE_SENSITIVITY = 0.0025;
const STICK_SPEED = 3.2;  // giro de la cámara con el stick (radianes por segundo)
const AIM_SPEED = 0.45;   // apuntando con el arco gira más despacio: con el stick, un conejo a veinte metros es muy pequeño
const DEAD_ZONE = 0.18;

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
    this.rumbleForce = 0;       // la vibración en marcha: su fuerza y cuándo acaba
    this.rumbleEnd = 0;
    this.scroll = 0;            // stick derecho, arriba o abajo, en los menús
    this.pressed = new Set();
    this.released = new Set();
    this.yaw = 0;
    this.pitch = -0.28;
    this.zoom = 6;
    this.dragging = false;
    this.dragDistance = 0;
    this.onFirstInput = null;
    this.device = null;         // con qué se juega: 'xbox', 'play' (mandos) o null (teclado y ratón)
    this.onDevice = null;       // se ha pasado del teclado al mando o al revés
    this.onPadLost = null;      // el mando con el que se jugaba se ha apagado o desconectado
    this.aiming = false;        // con el arco tensado (lo dice game.js)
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
      this.setDevice(null);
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
      this.setDevice(null);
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

  get usingPad() { return this.device !== null; }

  setDevice(device) {
    if (device === this.device) return;
    this.device = device;
    setPadKind(device);
    this.onDevice?.(device);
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

  findPad() { return [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected && g.mapping === 'standard'); }

  // Lee el mando (hay que preguntarle en cada paso; no avisa solo). inMenu: el stick derecho no gira la cámara
  pollPad(dt, inMenu = false) {
    const gp = this.findPad();
    if (!gp) {
      this.pad.clear();
      this.stick.x = this.stick.z = this.scroll = 0;
      if (this.usingPad) { this.setDevice(null); this.onPadLost?.(); }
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
    this.scroll = inMenu ? ry : 0;
    const turn = STICK_SPEED * settings.sensitivity * (this.aiming ? AIM_SPEED : 1) * dt;
    if ((rx || ry) && !inMenu) this.look(-rx * Math.abs(rx) * turn, -ry * Math.abs(ry) * 0.6 * turn);
    const now = new Set();
    gp.buttons.forEach((b, i) => { if (PAD[i] && (b.pressed || b.value > 0.4)) now.add(PAD[i]); });
    for (const a of now) {
      if (this.pad.has(a)) continue;
      this.pressed.add(a);
      if (PLAYING[a] && !inMenu) this.pressed.add(PLAYING[a]);
      if (a === 'jump') this.pressed.add('padAccept'); // en los menús, A acepta y B vuelve
      if (a === 'roll') this.pressed.add('padBack');
      this.onFirstInput?.();
    }
    for (const a of this.pad) if (!now.has(a)) this.released.add(a);
    // un stick gastado que se mueve solo no cuenta: cambiaría los rótulos a quien juega con teclado
    if (now.size || Math.max(...[rx, ry, this.stick.x, this.stick.z].map(Math.abs)) > 0.3) this.setDevice(padKind(gp.id));
    this.pad = now;
  }

  // Vibra el mando con el que se juega. force: 0..1. Un golpe flojo no corta la vibración de uno más fuerte
  rumble(force) {
    if (!this.usingPad || !settings.rumble || !(force >= 0.08)) return;
    const now = performance.now();
    if (now < this.rumbleEnd && force < this.rumbleForce) return;
    const gp = this.findPad();
    const strong = Math.min(1, force * 1.1);
    const weak = Math.min(1, 0.25 + force * 0.6);
    const duration = Math.round(60 + Math.min(1, force) * 260);
    this.rumbleForce = force;
    this.rumbleEnd = now + duration;
    try {
      if (gp?.vibrationActuator?.playEffect) gp.vibrationActuator.playEffect('dual-rumble', { duration, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
      else gp?.hapticActuators?.[0]?.pulse?.(strong, duration)?.catch?.(() => {}); // Firefox
    } catch { /* un mando que no vibra */ }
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
